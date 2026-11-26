import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { connectDB } from "@/src/lib/mongodb";
import { Trabajador } from "@/src/lib/models/Trabajador";
import {
  asegurarTokensQrTrabajador,
  buscarHistorialHoyTrabajador,
  buscarServiciosActivosTrabajador,
  obtenerHostsLan,
  obtenerSugerenciaHostLan,
  obtenerUrlPublicaTunnel,
} from "@/src/lib/trabajadores-qr";

export const dynamic = "force-dynamic";

type Contexto = { params: Promise<{ id: string }> };

/**
 * GET /api/trabajadores/[id] — perfil público del trabajador con sus vehículos asignados
 * y sus códigos QR de inicio y finalización para mostrar en pantalla.
 */
export async function GET(_request: Request, contexto: Contexto) {
  const { id } = await contexto.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Identificador de trabajador inválido." }, { status: 400 });
  }

  try {
    await connectDB();
    const trabajador = await Trabajador.findById(id).lean();
    if (!trabajador) {
      return NextResponse.json({ error: "El trabajador no existe." }, { status: 404 });
    }

    const [{ qrTokenIniciar, qrTokenFinalizar }, { activos }, completadosHoy] = await Promise.all([
      asegurarTokensQrTrabajador(trabajador),
      buscarServiciosActivosTrabajador(trabajador._id),
      buscarHistorialHoyTrabajador(trabajador._id),
    ]);

    return NextResponse.json({
      trabajador: {
        id: trabajador._id.toString(),
        nombre: trabajador.nombre,
        activo: trabajador.activo,
        qrTokenIniciar,
        qrTokenFinalizar,
      },
      serviciosActivos: activos,
      completadosHoy,
      sugerenciaHostLan: obtenerSugerenciaHostLan(),
      hostsLan: obtenerHostsLan(),
      urlTunnelPublica: obtenerUrlPublicaTunnel(),
    });
  } catch (error) {
    console.error("[api/trabajadores/:id] GET", error);
    return NextResponse.json({ error: "No se pudo cargar el perfil del trabajador." }, { status: 503 });
  }
}
