import type { Metadata } from "next";
import { Providers } from "../../providers";
import { TrabajadorPerfilClient } from "./TrabajadorPerfilClient";

export const metadata: Metadata = {
  title: "Perfil del trabajador | Urban Moto Gleam",
  description: "Vehículos asignados y códigos QR de inicio y finalización.",
};

export default async function TrabajadorPerfilPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Providers>
      <TrabajadorPerfilClient trabajadorId={id} />
    </Providers>
  );
}
