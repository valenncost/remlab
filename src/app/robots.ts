import type { MetadataRoute } from "next";
import { obtenerTienda } from "@/lib/tienda";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const { negocio } = await obtenerTienda();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/carrito", "/pagar", "/pedido", "/panel", "/api/"] },
    sitemap: `https://${negocio.dominio}/sitemap.xml`,
  };
}
