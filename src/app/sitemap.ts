import type { MetadataRoute } from "next";
import { navidad } from "@/data/navidad";
import { urlAbsoluta } from "@/lib/catalogo";
import { obtenerTienda } from "@/lib/tienda";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { negocio, productos } = await obtenerTienda();
  const base = `https://${negocio.dominio}`;
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/catalogo`, changeFrequency: "weekly", priority: 0.9 },
    ...(navidad.activa
      ? [{ url: `${base}/navidad`, changeFrequency: "weekly" as const, priority: 0.9 }]
      : []),
    { url: `${base}/personalizados`, changeFrequency: "monthly", priority: 0.8 },
    ...["terminos", "privacidad", "arrepentimiento"].map((r) => ({
      url: `${base}/${r}`,
      changeFrequency: "yearly" as const,
      priority: 0.2,
    })),
    ...productos.map((p) => ({
      url: `${base}/producto/${p.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      // Las fotos de cada pieza, para que Google las asocie a su página.
      images: p.fotos.map((f) => urlAbsoluta(negocio.dominio, f.grande)),
    })),
  ];
}
