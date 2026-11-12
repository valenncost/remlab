import type { Metadata, Viewport } from "next";
import { Archivo, Martian_Mono } from "next/font/google";
import { FondoVivo } from "@/components/sitio/FondoVivo";
import { Footer } from "@/components/sitio/Footer";
import { Header } from "@/components/sitio/Header";
import { negocio } from "@/data/tienda";
import { linkWhatsApp } from "@/lib/whatsapp";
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

export const metadata: Metadata = {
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
};

export const viewport: Viewport = {
  themeColor: "#090a0c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className={`${archivo.variable} ${martian.variable}`}>
      <body className="flex min-h-svh flex-col">
        <FondoVivo />
        <Header whatsapp={linkWhatsApp()} />
        <main id="contenido" className="flex-1">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
