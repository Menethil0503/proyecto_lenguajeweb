import { NextResponse } from "next/server";
import { connectDB } from "@/src/lib/mongodb";
import { Reserva } from "@/src/lib/models/Reserva";
import { Trabajador } from "@/src/lib/models/Trabajador";
import {
  priorizarReservasActivas,
  serializarServicioResumen,
  type ReservaParaQR,
} from "@/src/lib/trabajadores-qr";

export const dynamic = "force-dynamic";

type ReservaActivaConTrabajador = ReservaParaQR & {
  trabajadorId?: { toString(): string } | null;
};

/**
 * GET /api/trabajadores — listado público para el portal de trabajadores (sin tokens QR).
 */
export async function GET() {
  try {
    await connectDB();
    const trabajadores = await Trabajador.find({ activo: true }).sort({ nombre: 1 }).lean();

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
      trabajadores: trabajadores.map((trabajador) => {
        const id = trabajador._id.toString();
        const activas = priorizarReservasActivas(reservasPorTrabajador.get(id) ?? []);
        const actual = activas[0] ?? null;

        return {
          id,
          nombre: trabajador.nombre,
          ocupado: activas.length > 0,
          enProceso: activas.some((r) => r.estado === "en_proceso"),
          serviciosActivos: activas.length,
          servicioActual: actual ? serializarServicioResumen(actual) : null,
        };
      }),
    });
  } catch (error) {
    console.error("[api/trabajadores] GET", error);
    return NextResponse.json({ error: "No se pudieron cargar los trabajadores." }, { status: 503 });
  }
}
