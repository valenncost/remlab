import type { Metadata } from "next";
import { Suspense } from "react";
import { SeguimientoPedido } from "@/components/carrito/SeguimientoPedido";

export const metadata: Metadata = {
  title: "Tu pedido",
  description: "Cómo va tu pedido: el pago y el envío.",
  robots: { index: false, follow: false },
};

export default function PaginaPedido() {
  return (
    <div className="ancho min-h-[70svh] pt-[calc(var(--alto-header)+2.5rem)] pb-24 lg:pt-[calc(var(--alto-header)+4rem)]">
      <Suspense fallback={<div aria-busy="true" className="h-72 animate-pulse rounded-2xl bg-panel" />}>
        <SeguimientoPedido />
      </Suspense>
    </div>
  );
}
