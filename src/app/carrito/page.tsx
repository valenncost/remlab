import type { Metadata } from "next";
import { Carrito } from "@/components/carrito/Carrito";

export const metadata: Metadata = {
  title: "Carrito",
  description: "Las piezas que elegiste, listas para pedir por WhatsApp.",
  robots: { index: false },
};

export default function PaginaCarrito() {
  return (
    <div className="ancho min-h-[70svh] pt-[calc(var(--alto-header)+2.5rem)] pb-24 lg:pt-[calc(var(--alto-header)+4rem)]">
      <h1 className="titular titular-xl">Tu carrito</h1>
      <Carrito />
    </div>
  );
}
