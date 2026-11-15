import type { Metadata, Viewport } from "next";
import { Archivo, Martian_Mono } from "next/font/google";
import { obtenerTienda } from "@/lib/tienda";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

const martian = Martian_Mono({
  variable: "--font-martian",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { negocio } = await obtenerTienda();
  return {
    metadataBase: new URL(`https://${negocio.dominio}`),
    title: {
      default: `${negocio.nombre} · Impresión 3D: ${negocio.frase.toLowerCase()}`,
      template: `%s · ${negocio.nombre}`,
    },
    description: negocio.descripcion,
    openGraph: {
      type: "website",
      locale: "es_AR",
      siteName: negocio.nombre,
      title: `${negocio.nombre} · ${negocio.frase}`,
      description: negocio.descripcion,
      images: [{ url: "/og.jpg", width: 1200, height: 630, alt: `${negocio.nombre}: ${negocio.frase}` }],
    },
    twitter: { card: "summary_large_image", images: ["/og.jpg"] },
    applicationName: negocio.nombre,
    category: "shopping",
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#090a0c",
  colorScheme: "dark",
};

// El marco de la tienda (header, fondo animado, pie) está en (tienda)/layout.tsx;
// el del panel, en panel/layout.tsx. Acá solo va lo que comparten.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${archivo.variable} ${martian.variable}`}>
      <body className="flex min-h-svh flex-col">{children}</body>
    </html>
  );
}
