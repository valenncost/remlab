import type { Metadata } from "next";
import { MarcoPanel } from "@/components/panel/Marco";

export const metadata: Metadata = {
  title: { default: "Panel", template: "%s · Panel REMLAB" },
  description: "Panel de la tienda: pedidos, productos y datos del negocio.",
  robots: { index: false, follow: false },
  // El panel se puede instalar como app (ver src/lib/panel/app.ts).
  manifest: "/panel.webmanifest",
  appleWebApp: { capable: true, title: "REMLAB", statusBarStyle: "black-translucent" },
  icons: { apple: "/app-panel/apple-touch-icon.png" },
};

export default function LayoutPanel({ children }: { children: React.ReactNode }) {
  return <MarcoPanel>{children}</MarcoPanel>;
}
