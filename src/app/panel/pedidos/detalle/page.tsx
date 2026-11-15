import type { Metadata } from "next";
import { Suspense } from "react";
import { PedidoDetalle } from "@/components/panel/PedidoDetalle";

export const metadata: Metadata = { title: "Pedido" };

export default function PaginaPedido() {
  return (
    <Suspense>
      <PedidoDetalle />
    </Suspense>
  );
}
