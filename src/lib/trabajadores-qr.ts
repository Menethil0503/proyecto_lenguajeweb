import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Types } from "mongoose";
import { Reserva } from "./models/Reserva";
import { Trabajador } from "./models/Trabajador";
import { formatoFechaISO, parseFechaISO, type EstadoReserva } from "./reservas";

export type ServicioResumenQR = {
  id: string;
  codigo: string;
  cliente: string;
  placa: string;
  marca: string;
  modelo: string;
  servicio: string;
  fecha: string;
  hora: string;
  estado: EstadoReserva;
  observaciones: string;
  iniciadaEn: string | null;
  iniciadaPorQr: boolean;
  completadaEn: string | null;
  completadaPorQr: boolean;
};

export type ReservaParaQR = {
  _id: { toString(): string };
  codigo: string;
  nombre: string;
  placa: string;
  marca: string;
  modelo: string;
  servicio: string;
  fecha: Date;
  hora: string;
  estado: string;
  observaciones?: string | null;
  iniciadaEn?: Date | null;
  iniciadaPorQr?: boolean | null;
  completadaEn?: Date | null;
  completadaPorQr?: boolean | null;
};

export function generarQrToken(): string {
  return crypto.randomBytes(16).toString("hex");
}

export async function asegurarTokensQrTrabajador(trabajador: {
  _id: Types.ObjectId | string;
  qrToken?: string | null;
  qrTokenIniciar?: string | null;
  qrTokenFinalizar?: string | null;
}): Promise<{ qrTokenIniciar: string; qrTokenFinalizar: string }> {
  const actualIniciar = trabajador.qrTokenIniciar?.trim() || "";
  const actualFinalizar = trabajador.qrTokenFinalizar?.trim() || "";
  const legacyToken = trabajador.qrToken?.trim() || "";

  if (actualIniciar && actualFinalizar) {
    return { qrTokenIniciar: actualIniciar, qrTokenFinalizar: actualFinalizar };
  }

  const nuevoIniciar = actualIniciar || generarQrToken();
  const nuevoFinalizar =
    actualFinalizar ||
    (legacyToken && legacyToken !== nuevoIniciar ? legacyToken : generarQrToken());

  const cambios: Record<string, string> = {};
  if (!actualIniciar) cambios.qrTokenIniciar = nuevoIniciar;
  if (!actualFinalizar) {
    cambios.qrTokenFinalizar = nuevoFinalizar;
    if (!legacyToken) cambios.qrToken = nuevoFinalizar;
  }

  if (Object.keys(cambios).length > 0) {
    await Trabajador.updateOne({ _id: trabajador._id }, { $set: cambios });
  }

  const actualizado = await Trabajador.findById(trabajador._id, {
    qrTokenIniciar: 1,
    qrTokenFinalizar: 1,
  }).lean();

  return {
    qrTokenIniciar: actualizado?.qrTokenIniciar?.trim() || nuevoIniciar,
    qrTokenFinalizar: actualizado?.qrTokenFinalizar?.trim() || nuevoFinalizar,
  };
}

export async function asegurarQrTokenTrabajador(trabajador: {
  _id: Types.ObjectId | string;
  qrToken?: string | null;
  qrTokenIniciar?: string | null;
  qrTokenFinalizar?: string | null;
}): Promise<string> {
  const { qrTokenFinalizar } = await asegurarTokensQrTrabajador(trabajador);
  return qrTokenFinalizar;
}

export function extraerTokenDesdeQr(contenido: string): {
  token: string;
  accionSugerida: "iniciar" | "finalizar" | null;
  reservaId: string | null;
} {
  const texto = contenido.trim();
  if (!texto) {
    return { token: "", accionSugerida: null, reservaId: null };
  }

  const prefijoMatch = /^(iniciar|finalizar):([a-f0-9]{16,64})$/i.exec(texto);
  if (prefijoMatch) {
    return {
      token: prefijoMatch[2],
      accionSugerida: prefijoMatch[1].toLowerCase() as "iniciar" | "finalizar",
      reservaId: null,
    };
  }

  if (/^[a-f0-9]{16,64}$/i.test(texto)) {
    return { token: texto, accionSugerida: null, reservaId: null };
  }

  try {
    const url = new URL(texto, "http://local.umg");
    const qrParam = url.searchParams.get("qr")?.trim() ?? "";
    const accionParam = url.searchParams.get("accion")?.trim().toLowerCase();
    const reservaParam = url.searchParams.get("reserva")?.trim() ?? null;
    const accionSugerida =
      accionParam === "iniciar" || accionParam === "finalizar" ? accionParam : null;

    if (qrParam && /^[a-f0-9]{16,64}$/i.test(qrParam)) {
      return { token: qrParam, accionSugerida, reservaId: reservaParam };
    }

    const liberarMatch = /\/liberar\/([a-f0-9]{16,64})/i.exec(url.pathname);
    if (liberarMatch) {
      return { token: liberarMatch[1], accionSugerida, reservaId: reservaParam };
    }
  } catch {
    // Si no es una URL válida, continúa con fallback de regex.
  }

  const fallbackToken = /([a-f0-9]{32,64})/i.exec(texto);
  return {
    token: fallbackToken ? fallbackToken[1] : "",
    accionSugerida: null,
    reservaId: null,
  };
}

const ADAPTADORES_VIRTUALES =
  /(virtualbox|vbox|vmware|vethernet|hyper-v|wsl|docker|tailscale|zerotier|hamachi|vpn|loopback|tap-|tun)/i;

function puntuarInterfazLan(nombre: string, ip: string): number {
  if (ip.startsWith("169.254.") || ip.startsWith("127.")) return -100;
  if (ADAPTADORES_VIRTUALES.test(nombre) || ip.startsWith("192.168.56.")) return -50;
  if (/^(wi-?fi|wlan|wireless|inal[aá]mbrica)/i.test(nombre)) return 100;
  if (/^ethernet(\s*\d*)?$/i.test(nombre)) return 60;
  if (ip.startsWith("192.168.") || ip.startsWith("10.")) return 30;
  return 10;
}

export function obtenerHostsLan(): { nombre: string; ip: string }[] {
  const interfaces = os.networkInterfaces();
  const candidatos: { nombre: string; ip: string; score: number }[] = [];

  for (const [nombre, entradas] of Object.entries(interfaces)) {
    if (!entradas) continue;
    for (const entrada of entradas) {
      if (entrada.family !== "IPv4" || entrada.internal) continue;
      const score = puntuarInterfazLan(nombre, entrada.address);
      if (score < 0) continue;
      candidatos.push({ nombre, ip: entrada.address, score });
    }
  }

  return candidatos
    .sort((a, b) => b.score - a.score)
    .map(({ nombre, ip }) => ({ nombre, ip }));
}

export function obtenerSugerenciaHostLan(): string | null {
  return obtenerHostsLan()[0]?.ip ?? null;
}

export function obtenerUrlPublicaTunnel(): string | null {
  const desdeEnv = process.env.TUNNEL_URL?.trim();
  if (desdeEnv && /^https?:\/\//i.test(desdeEnv)) {
    return desdeEnv.replace(/\/+$/, "");
  }

  try {
    const archivo = path.join(process.cwd(), ".tunnel-url");
    if (!fs.existsSync(archivo)) return null;
    const contenido = fs.readFileSync(archivo, "utf8").trim();
    if (/^https:\/\//i.test(contenido)) {
      return contenido.replace(/\/+$/, "");
    }
  } catch {
    // Si no se puede leer, continúa con el fallback de LAN.
  }

  return null;
}

export function serializarServicioResumen(reserva: ReservaParaQR): ServicioResumenQR {
  return {
    id: reserva._id.toString(),
    codigo: reserva.codigo,
    cliente: reserva.nombre,
    placa: reserva.placa,
    marca: reserva.marca,
    modelo: reserva.modelo,
    servicio: reserva.servicio,
    fecha: formatoFechaISO(reserva.fecha),
    hora: reserva.hora,
    estado: reserva.estado as EstadoReserva,
    observaciones: reserva.observaciones ?? "",
    iniciadaEn: reserva.iniciadaEn ? new Date(reserva.iniciadaEn).toISOString() : null,
    iniciadaPorQr: Boolean(reserva.iniciadaPorQr),
    completadaEn: reserva.completadaEn ? new Date(reserva.completadaEn).toISOString() : null,
    completadaPorQr: Boolean(reserva.completadaPorQr),
  };
}

export function priorizarReservasActivas<
  T extends { estado: string; fecha: Date; hora: string },
>(reservas: T[]): T[] {
  const hoyISO = formatoFechaISO(new Date());

  return [...reservas].sort((a, b) => {
    const aEnProceso = a.estado === "en_proceso" ? 0 : 1;
    const bEnProceso = b.estado === "en_proceso" ? 0 : 1;
    if (aEnProceso !== bEnProceso) return aEnProceso - bEnProceso;

    const fechaA = formatoFechaISO(a.fecha);
    const fechaB = formatoFechaISO(b.fecha);

    const aHoyOAnterior = fechaA <= hoyISO ? 0 : 1;
    const bHoyOAnterior = fechaB <= hoyISO ? 0 : 1;
    if (aHoyOAnterior !== bHoyOAnterior) return aHoyOAnterior - bHoyOAnterior;

    const cmpFecha = fechaA.localeCompare(fechaB);
    if (cmpFecha !== 0) return cmpFecha;

    return a.hora.localeCompare(b.hora);
  });
}

export async function buscarServiciosActivosTrabajador(
  trabajadorId: Types.ObjectId | string,
  reservaIdOpcional?: string | null,
): Promise<{
  servicioActual: ServicioResumenQR | null;
  siguientes: ServicioResumenQR[];
  activos: ServicioResumenQR[];
  totalActivos: number;
}> {
  const reservas = (await Reserva.find({
    trabajadorId,
    activa: true,
    estado: { $nin: ["cancelada", "completada"] },
  }).lean()) as unknown as ReservaParaQR[];

  const ordenadas = priorizarReservasActivas(reservas);
  let indiceElegido = 0;

  if (reservaIdOpcional && Types.ObjectId.isValid(reservaIdOpcional)) {
    const idx = ordenadas.findIndex((item) => item._id.toString() === reservaIdOpcional);
    if (idx >= 0) indiceElegido = idx;
  }

  const actual = ordenadas[indiceElegido] ?? null;
  const siguientes = ordenadas.filter((_, idx) => idx !== indiceElegido);

  return {
    servicioActual: actual ? serializarServicioResumen(actual) : null,
    siguientes: siguientes.map(serializarServicioResumen),
    activos: ordenadas.map(serializarServicioResumen),
    totalActivos: ordenadas.length,
  };
}

export async function buscarHistorialHoyTrabajador(
  trabajadorId: Types.ObjectId | string,
): Promise<ServicioResumenQR[]> {
  const hoyISO = formatoFechaISO(new Date());
  const inicioHoy = parseFechaISO(hoyISO) ?? new Date();
  const finHoy = new Date(inicioHoy.getTime() + 86_400_000);

  const completadas = (await Reserva.find({
    trabajadorId,
    estado: "completada",
    $or: [
      { completadaEn: { $gte: inicioHoy, $lt: finHoy } },
      { fecha: inicioHoy },
    ],
  })
    .sort({ completadaEn: -1, updatedAt: -1 })
    .limit(20)
    .lean()) as unknown as ReservaParaQR[];

  return completadas.map(serializarServicioResumen);
}
