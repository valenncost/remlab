import { revalidateTag } from "next/cache";
import { conexion, hayConexion } from "@/data/conexion";

/**
 * El panel llama acá después de guardar un cambio: la tienda descarta lo que tenía
 * guardado y vuelve a leer la base en la próxima visita.
 * Solo lo puede usar alguien con sesión iniciada en la base (se verifica la llave).
 */
export async function POST(pedido: Request) {
  const llave = pedido.headers.get("authorization");
  if (!hayConexion || !llave?.startsWith("Bearer ")) {
    return Response.json({ ok: false }, { status: 401 });
  }

  try {
    const respuesta = await fetch(`${conexion.url}/auth/v1/user`, {
      headers: { apikey: conexion.clave, Authorization: llave },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!respuesta.ok) return Response.json({ ok: false }, { status: 401 });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }

  revalidateTag("tienda", { expire: 0 });
  return Response.json({ ok: true });
}
