import type { MetadataRoute } from "next";
import { negocio, productos } from "@/data/tienda";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = `https://${negocio.dominio}`;
  return [
    { url: base, priority: 1 },
    { url: `${base}/catalogo`, priority: 0.9 },
    { url: `${base}/personalizados`, priority: 0.8 },
    ...productos.map((p) => ({ url: `${base}/producto/${p.slug}`, priority: 0.7 })),
  ];
}
