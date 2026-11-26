import type { Metadata } from "next";
import { Providers } from "../providers";
import { TrabajadoresListClient } from "./TrabajadoresListClient";

export const metadata: Metadata = {
  title: "Portal de trabajadores | Urban Moto Gleam",
  description: "Selecciona tu perfil para ver tus vehículos asignados y escanear los QR de inicio y fin.",
};

export default function TrabajadoresPage() {
  return (
    <Providers>
      <TrabajadoresListClient />
    </Providers>
  );
}
