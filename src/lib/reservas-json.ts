import { formatoFechaISO, type EstadoReserva } from "./reservas";

/** Representación plana de una reserva para enviar al cliente por JSON. */
export type ReservaJSON = {
  id: string;
  codigo: string;
  nombre: string;
  cedula: string;
  celular: string;
  email: string;
  placa: string;
  marca: string;
  modelo: string;
  servicio: string;
  fecha: string; // YYYY-MM-DD
  hora: string;
  trabajadorId: string | null;
  trabajador: string;
  observaciones: string;
  estado: EstadoReserva;
  whatsappEnviado: boolean;
  iniciadaPorQr: boolean;
  iniciadaEn: string | null;
  completadaPorQr: boolean;
  completadaEn: string | null;
  creadaEn: string;
};

type ReservaOrigen = {
  _id: { toString(): string };
  codigo: string;
  nombre: string;
  cedula: string;
  celular: string;
  email?: string | null;
  placa: string;
  marca: string;
  modelo: string;
  servicio: string;
  fecha: Date;
  hora: string;
  trabajadorId?: { toString(): string } | null;
  trabajadorNombre?: string | null;
  observaciones?: string | null;
  estado: string;
  whatsappEnviado?: boolean | null;
  iniciadaPorQr?: boolean | null;
  iniciadaEn?: Date | null;
  completadaPorQr?: boolean | null;
  completadaEn?: Date | null;
  createdAt?: Date | null;
};

/** Convierte un documento de Mongoose (o un objeto `lean`) a `ReservaJSON`. */
export function serializarReserva(reserva: ReservaOrigen): ReservaJSON {
  return {
    id: reserva._id.toString(),
    codigo: reserva.codigo,
    nombre: reserva.nombre,
    cedula: reserva.cedula,
    celular: reserva.celular,
    email: reserva.email ?? "",
    placa: reserva.placa,
    marca: reserva.marca,
    modelo: reserva.modelo,
    servicio: reserva.servicio,
    fecha: formatoFechaISO(reserva.fecha),
    hora: reserva.hora,
    trabajadorId: reserva.trabajadorId ? reserva.trabajadorId.toString() : null,
    trabajador: reserva.trabajadorNombre ?? "Sin asignar",
    observaciones: reserva.observaciones ?? "",
    estado: reserva.estado as EstadoReserva,
    whatsappEnviado: Boolean(reserva.whatsappEnviado),
    iniciadaPorQr: Boolean(reserva.iniciadaPorQr),
    iniciadaEn: reserva.iniciadaEn ? new Date(reserva.iniciadaEn).toISOString() : null,
    completadaPorQr: Boolean(reserva.completadaPorQr),
    completadaEn: reserva.completadaEn ? new Date(reserva.completadaEn).toISOString() : null,
    creadaEn: (reserva.createdAt ?? new Date()).toISOString(),
  };
}
