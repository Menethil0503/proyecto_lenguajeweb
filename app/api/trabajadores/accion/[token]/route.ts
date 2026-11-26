import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/src/lib/mongodb";
import { Reserva } from "@/src/lib/models/Reserva";
import { Trabajador } from "@/src/lib/models/Trabajador";
import {
  asegurarTokensQrTrabajador,
  buscarServiciosActivosTrabajador,
  serializarServicioResumen,
  type ReservaParaQR,
} from "@/src/lib/trabajadores-qr";

export const dynamic = "force-dynamic";

type Contexto = { params: Promise<{ token: string }> };

const PATRON_TOKEN = /^[a-f0-9]{16,64}$/i;

async function resolverTrabajadorPorToken(token: string) {
  const trabajador = await Trabajador.findOne({
    $or: [{ qrTokenIniciar: token }, { qrTokenFinalizar: token }, { qrToken: token }],
  }).lean();

  if (!trabajador) return null;

  const { qrTokenIniciar, qrTokenFinalizar } = await asegurarTokensQrTrabajador(trabajador);
  const accion: "iniciar" | "finalizar" =
    token === qrTokenIniciar ? "iniciar" : "finalizar";

  return { trabajador, accion, qrTokenIniciar, qrTokenFinalizar };
}

export async function GET(request: Request, contexto: Contexto) {
  const { token } = await contexto.params;
  if (!PATRON_TOKEN.test(token)) {
    return NextResponse.json({ error: "Código QR inválido." }, { status: 400 });
  }

  const reservaParam = new URL(request.url).searchParams.get("reserva");

  try {
    await connectDB();
    const resuelto = await resolverTrabajadorPorToken(token);
    if (!resuelto) {
      return NextResponse.json(
        { error: "Código QR inválido o regenerado por el administrador." },
        { status: 404 },
      );
    }

    const { trabajador, accion } = resuelto;
    const { activos } = await buscarServiciosActivosTrabajador(trabajador._id, reservaParam);

    let reservaConsultada = null;
    if (reservaParam && Types.ObjectId.isValid(reservaParam)) {
      const encontrada = (await Reserva.findOne({
        _id: reservaParam,
        trabajadorId: trabajador._id,
      }).lean()) as unknown as ReservaParaQR | null;
      if (encontrada) {
        reservaConsultada = serializarServicioResumen(encontrada);
      }
    }

    const servicioObjetivo =
      reservaConsultada ??
      (accion === "iniciar"
        ? activos.find((r) => r.estado === "pendiente" || r.estado === "confirmada") ??
          activos[0] ??
          null
        : activos.find((r) => r.estado === "en_proceso") ?? activos[0] ?? null);

    return NextResponse.json({
      accion,
      trabajador: {
        id: trabajador._id.toString(),
        nombre: trabajador.nombre,
        activo: trabajador.activo,
      },
      servicioObjetivo,
      serviciosActivos: activos.length,
    });
  } catch (error) {
    console.error("[api/trabajadores/accion/:token] GET", error);
    return NextResponse.json({ error: "No se pudo consultar el código QR." }, { status: 503 });
  }
}

export async function POST(request: Request, contexto: Contexto) {
  const { token } = await contexto.params;
  if (!PATRON_TOKEN.test(token)) {
    return NextResponse.json({ error: "Código QR inválido." }, { status: 400 });
  }

  let reservaId: string | null = null;
  try {
    const cuerpo = (await request.json()) as { reservaId?: string };
    if (typeof cuerpo?.reservaId === "string" && cuerpo.reservaId.trim()) {
      reservaId = cuerpo.reservaId.trim();
    }
  } catch {
    // Puede enviarse sin cuerpo JSON.
  }

  try {
    await connectDB();
    const resuelto = await resolverTrabajadorPorToken(token);
    if (!resuelto) {
      return NextResponse.json(
        { error: "Código QR inválido o regenerado por el administrador." },
        { status: 404 },
      );
    }

    const { trabajador, accion } = resuelto;
    const trabajadorJson = {
      id: trabajador._id.toString(),
      nombre: trabajador.nombre,
      activo: trabajador.activo,
    };

    if (accion === "iniciar") {
      let targetId: string | null = null;

      if (reservaId && Types.ObjectId.isValid(reservaId)) {
        const reserva = (await Reserva.findOne({
          _id: reservaId,
          trabajadorId: trabajador._id,
        }).lean()) as unknown as ReservaParaQR | null;

        if (!reserva) {
          return NextResponse.json(
            { error: "La cita indicada no existe o no pertenece a este trabajador." },
            { status: 404 },
          );
        }
        if (reserva.estado === "en_proceso") {
          return NextResponse.json({
            accion,
            yaAplicado: true,
            mensaje: "Este servicio ya fue iniciado y está En proceso.",
            trabajador: trabajadorJson,
            reserva: serializarServicioResumen(reserva),
          });
        }
        if (reserva.estado === "completada" || reserva.estado === "cancelada") {
          return NextResponse.json({ error: "Esta cita ya está cerrada." }, { status: 400 });
        }
        targetId = reserva._id.toString();
      } else {
        const { activos } = await buscarServiciosActivosTrabajador(trabajador._id);
        const pendiente = activos.find(
          (item) => item.estado === "pendiente" || item.estado === "confirmada",
        );
        if (!pendiente) {
          const enProceso = activos.find((item) => item.estado === "en_proceso");
          if (enProceso) {
            return NextResponse.json({
              accion,
              yaAplicado: true,
              mensaje: "Tu servicio actual ya está En proceso.",
              trabajador: trabajadorJson,
              reserva: enProceso,
            });
          }
          return NextResponse.json(
            { error: "No tienes ningún servicio pendiente por iniciar." },
            { status: 400 },
          );
        }
        targetId = pendiente.id;
      }

      const actualizada = (await Reserva.findOneAndUpdate(
        {
          _id: targetId,
          trabajadorId: trabajador._id,
          activa: true,
          estado: { $in: ["pendiente", "confirmada"] },
        },
        {
          $set: {
            estado: "en_proceso",
            iniciadaEn: new Date(),
            iniciadaPorQr: true,
          },
        },
        { new: true },
      ).lean()) as unknown as ReservaParaQR | null;

      if (!actualizada) {
        return NextResponse.json(
          { error: "No se pudo iniciar el servicio porque su estado cambió." },
          { status: 409 },
        );
      }

      return NextResponse.json({
        accion,
        yaAplicado: false,
        mensaje: "Servicio iniciado. El pedido cambió a En proceso en el panel de administración.",
        trabajador: trabajadorJson,
        reserva: serializarServicioResumen(actualizada),
      });
    }

    // accion === "finalizar"
    let targetId: string | null = null;

    if (reservaId && Types.ObjectId.isValid(reservaId)) {
      const reserva = (await Reserva.findOne({
        _id: reservaId,
        trabajadorId: trabajador._id,
      }).lean()) as unknown as ReservaParaQR | null;

      if (!reserva) {
        return NextResponse.json(
          { error: "La cita indicada no existe o no pertenece a este trabajador." },
          { status: 404 },
        );
      }
      if (reserva.estado === "completada") {
        return NextResponse.json({
          accion,
          yaAplicado: true,
          mensaje: "Este servicio ya fue completado y el trabajador está libre.",
          trabajador: trabajadorJson,
          reserva: serializarServicioResumen(reserva),
        });
      }
      if (reserva.estado === "cancelada") {
        return NextResponse.json({ error: "Esta cita está cancelada." }, { status: 400 });
      }
      if (reserva.estado !== "en_proceso") {
        return NextResponse.json(
          { error: "Primero debes escanear el QR de INICIO antes de finalizar este servicio." },
          { status: 400 },
        );
      }
      targetId = reserva._id.toString();
    } else {
      const { activos } = await buscarServiciosActivosTrabajador(trabajador._id);
      const enProceso = activos.find((item) => item.estado === "en_proceso");
      if (!enProceso) {
        if (activos.length > 0) {
          return NextResponse.json(
            { error: "Primero debes escanear el QR de INICIO antes de finalizar un servicio." },
            { status: 400 },
          );
        }
        return NextResponse.json({
          accion,
          yaAplicado: true,
          mensaje: `${trabajador.nombre} ya está libre y sin servicios en proceso.`,
          trabajador: trabajadorJson,
          reserva: null,
        });
      }
      targetId = enProceso.id;
    }

    const actualizada = (await Reserva.findOneAndUpdate(
      {
        _id: targetId,
        trabajadorId: trabajador._id,
        activa: true,
        estado: "en_proceso",
      },
      {
        $set: {
          estado: "completada",
          activa: false,
          completadaEn: new Date(),
          completadaPorQr: true,
        },
      },
      { new: true },
    ).lean()) as unknown as ReservaParaQR | null;

    if (!actualizada) {
      return NextResponse.json(
        { error: "No se pudo finalizar el servicio porque su estado cambió." },
        { status: 409 },
      );
    }

    return NextResponse.json({
      accion,
      yaAplicado: false,
      mensaje: "Servicio completado y trabajador liberado para nuevas citas.",
      trabajador: trabajadorJson,
      reserva: serializarServicioResumen(actualizada),
    });
  } catch (error) {
    console.error("[api/trabajadores/accion/:token] POST", error);
    return NextResponse.json({ error: "No se pudo completar la acción del QR." }, { status: 503 });
  }
}
