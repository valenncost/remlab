import type { Metadata } from "next";
import { PagoMuestra } from "@/components/carrito/PagoMuestra";

export const metadata: Metadata = {
  title: "Pagar",
  description: "Pago del pedido con tarjeta.",
  robots: { index: false },
};

export default function PaginaPagar() {
  return (
    <div className="ancho min-h-[70svh] pt-[calc(var(--alto-header)+2.5rem)] pb-24 lg:pt-[calc(var(--alto-header)+4rem)]">
      <PagoMuestra />
    </div>
  );
}
