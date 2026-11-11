import { NextResponse, type NextRequest } from "next/server";
import { productos } from "@/data/tienda";

// Una dirección de producto que no existe responde con un 404 real
// (así los buscadores no la toman como una página válida).
export function proxy(pedido: NextRequest) {
  const slug = pedido.nextUrl.pathname.split("/")[2];
  if (slug && !productos.some((p) => p.slug === slug)) {
    return NextResponse.rewrite(new URL("/pagina-no-encontrada", pedido.url), { status: 404 });
  }
}

export const config = { matcher: "/producto/:slug" };
