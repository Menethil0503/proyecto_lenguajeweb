import { NextResponse } from "next/server";
import { connectDB } from "@/src/lib/mongodb";
import { exigirSesion } from "@/src/lib/auth-servidor";
import { Reserva } from "@/src/lib/models/Reserva";
import { Trabajador } from "@/src/lib/models/Trabajador";
import {
  asegurarTokensQrTrabajador,
  generarQrToken,
  obtenerSugerenciaHostLan,
  obtenerUrlPublicaTunnel,
  priorizarReservasActivas,
  serializarServicioResumen,
  type ReservaParaQR,
} from "@/src/lib/trabajadores-qr";

export const dynamic = "force-dynamic";

type ReservaActivaConTrabajador = ReservaParaQR & {
  trabajadorId?: { toString(): string } | null;
};

export async function GET() {
  const sinSesion = await exigirSesion();
  if (sinSesion) return sinSesion;

  try {
    await connectDB();
    const trabajadores = await Trabajador.find().sort({ nombre: 1 }).lean();
    const paresTokens = await Promise.all(
      trabajadores.map((trabajador) => asegurarTokensQrTrabajador(trabajador)),
    );

    const reservasActivas = (await Reserva.find({
      activa: true,
      estado: { $nin: ["cancelada", "completada"] },
      trabajadorId: { $exists: true, $ne: null },
    }).lean()) as unknown as ReservaActivaConTrabajador[];

    const reservasPorTrabajador = new Map<string, ReservaActivaConTrabajador[]>();
    for (const reserva of reservasActivas) {
      const clave = reserva.trabajadorId?.toString();
      if (!clave) continue;
      const lista = reservasPorTrabajador.get(clave);
      if (lista) lista.push(reserva);
      else reservasPorTrabajador.set(clave, [reserva]);
    }

    return NextResponse.json({
      trabajadores: trabajadores.map((trabajador, index) => {
        const id = trabajador._id.toString();
        const activas = priorizarReservasActivas(reservasPorTrabajador.get(id) ?? []);
        const actual = activas[0] ?? null;

        return {
          id,
          nombre: trabajador.nombre,
          activo: trabajador.activo,
          qrToken: paresTokens[index].qrTokenFinalizar,
          qrTokenIniciar: paresTokens[index].qrTokenIniciar,
          qrTokenFinalizar: paresTokens[index].qrTokenFinalizar,
          ocupado: activas.length > 0,
          enProceso: activas.some((r) => r.estado === "en_proceso"),
          serviciosActivos: activas.length,
          servicioActual: actual ? serializarServicioResumen(actual) : null,
        };
      }),
      sugerenciaHostLan: obtenerSugerenciaHostLan(),
      urlTunnelPublica: obtenerUrlPublicaTunnel(),
    });
  } catch (error) {
    console.error("[api/admin/trabajadores] GET", error);
    return NextResponse.json({ error: "No se pudieron consultar los trabajadores." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const sinSesion = await exigirSesion();
  if (sinSesion) return sinSesion;

  let cuerpo: { nombre?: string };
  try {
    cuerpo = (await request.json()) as { nombre?: string };
  } catch {
    return NextResponse.json({ error: "El cuerpo de la petición no es JSON válido." }, { status: 400 });
  }

  const nombre = (cuerpo.nombre ?? "").trim().replace(/\s+/g, " ");
  if (nombre.length < 2 || nombre.length > 80) {
    return NextResponse.json({ error: "El nombre debe tener entre 2 y 80 caracteres." }, { status: 400 });
  }

  try {
    await connectDB();
    const qrTokenIniciar = generarQrToken();
    const qrTokenFinalizar = generarQrToken();
    const trabajador = await Trabajador.create({
      nombre,
      activo: true,
      qrToken: qrTokenFinalizar,
      qrTokenIniciar,
      qrTokenFinalizar,
    });
    return NextResponse.json(
      {
        trabajador: {
          id: trabajador.id,
          nombre: trabajador.nombre,
          activo: trabajador.activo,
          qrToken: qrTokenFinalizar,
          qrTokenIniciar,
          qrTokenFinalizar,
          ocupado: false,
          enProceso: false,
          serviciosActivos: 0,
          servicioActual: null,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[api/admin/trabajadores] POST", error);
    return NextResponse.json({ error: "No se pudo registrar el trabajador." }, { status: 503 });
  }
}
