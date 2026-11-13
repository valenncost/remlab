import type { MetadataRoute } from "next";
import { negocio, productos } from "@/data/tienda";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = `https://${negocio.dominio}`;
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/catalogo`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/personalizados`, changeFrequency: "monthly", priority: 0.8 },
    ...productos.map((p) => ({
      url: `${base}/producto/${p.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      // Las fotos de cada pieza, para que Google las asocie a su página.
      images: Array.from({ length: p.fotos }, (_, i) => `${base}/fotos/${p.slug}-${i + 1}.webp`),
    })),
  ];
}
