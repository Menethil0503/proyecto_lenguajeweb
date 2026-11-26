import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function LiberarPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ reserva?: string }>;
}) {
  const { token } = await params;
  const { reserva } = await searchParams;

  const query = reserva ? `?reserva=${encodeURIComponent(reserva)}` : "";
  redirect(`/trabajadores/accion/${encodeURIComponent(token)}${query}`);
}
