import type { Metadata } from "next";
import { Providers } from "../../../providers";
import { AccionQrClient } from "./AccionQrClient";

export const metadata: Metadata = {
  title: "Confirmar acción QR | Urban Moto Gleam",
  description: "Confirmación móvil de inicio o finalización de servicio mediante código QR.",
  robots: { index: false, follow: false },
};

export default async function AccionQrPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ reserva?: string }>;
}) {
  const { token } = await params;
  const { reserva } = await searchParams;

  return (
    <Providers>
      <AccionQrClient token={token} reservaId={reserva ?? null} />
    </Providers>
  );
}
