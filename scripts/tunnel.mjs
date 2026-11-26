import fs from "node:fs";
import path from "node:path";
import { Tunnel, bin, install } from "cloudflared";

const TARGET_URL = process.env.TUNNEL_TARGET || "http://localhost:3000";
const TUNNEL_FILE = path.join(process.cwd(), ".tunnel-url");

function limpiarArchivo() {
  try {
    if (fs.existsSync(TUNNEL_FILE)) fs.unlinkSync(TUNNEL_FILE);
  } catch {
    // Ignorar errores al limpiar en cierre.
  }
}

async function iniciar() {
  if (!fs.existsSync(bin)) {
    console.log("[tunnel] Descargando binario de cloudflared...");
    await install(bin);
  }

  console.log(`[tunnel] Abriendo túnel Cloudflare hacia ${TARGET_URL} ...`);
  const instancia = Tunnel.quick(TARGET_URL);

  instancia.on("url", (url) => {
    fs.writeFileSync(TUNNEL_FILE, url.trim(), "utf8");
    console.log(`\n[tunnel] URL pública lista: ${url}\n`);
  });

  instancia.on("connected", (conn) => {
    console.log(`[tunnel] Conectado (${conn.location || "Cloudflare Edge"})`);
  });

  instancia.on("stderr", (linea) => {
    if (/err|fail/i.test(linea)) {
      console.error("[tunnel]", linea.trim());
    }
  });

  instancia.on("error", (err) => {
    console.error("[tunnel] Error:", err.message);
  });

  instancia.on("exit", (code) => {
    limpiarArchivo();
    process.exit(code ?? 0);
  });

  const cerrar = () => {
    limpiarArchivo();
    instancia.stop();
  };

  process.on("SIGINT", cerrar);
  process.on("SIGTERM", cerrar);
}

void iniciar();
