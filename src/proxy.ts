import { NextResponse, type NextRequest } from "next/server";
import { leerTiendaDeLaBase, tiendaDeRespaldo } from "@/lib/tienda-base";

// Las direcciones de producto que existen, guardadas un minuto en memoria.
let slugs: Set<string> | null = null;
let leido = 0;

async function leerSlugs(): Promise<void> {
  try {
    const tienda = (await leerTiendaDeLaBase()) ?? tiendaDeRespaldo();
    slugs = new Set(tienda.productos.map((p) => p.slug));
  } catch {
    // Si la base no responde, se sigue con la última lista conocida.
  }
  leido = Date.now();
}

async function existe(slug: string): Promise<boolean> {
  if (!slugs || Date.now() - leido > 60_000) await leerSlugs();
  // Sin lista (la base nunca respondió) no se frena nada.
  if (!slugs || slugs.has(slug)) return true;
  // Puede ser una pieza recién creada en el panel: se vuelve a leer, como mucho cada 5 segundos.
  if (Date.now() - leido > 5_000) await leerSlugs();
  return slugs.has(slug);
}

// Una dirección de producto que no existe responde con un 404 real
// (así los buscadores no la toman como una página válida).
export async function proxy(pedido: NextRequest) {
  const slug = pedido.nextUrl.pathname.split("/")[2];
  if (!slug) return;
  if (!(await existe(decodeURIComponent(slug)))) {
    return NextResponse.rewrite(new URL("/pagina-no-encontrada", pedido.url), { status: 404 });
  }
}

export const config = { matcher: "/producto/:slug" };
