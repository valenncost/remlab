import type { MetadataRoute } from "next";
import { negocio } from "@/data/tienda";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/carrito" },
    sitemap: `https://${negocio.dominio}/sitemap.xml`,
  };
}
