import type { Metadata } from "next";
import { Suspense } from "react";
import { Pedidos } from "@/components/panel/Pedidos";

export const metadata: Metadata = { title: "Pedidos" };

export default function PaginaPedidos() {
  return (
    <Suspense>
      <Pedidos />
    </Suspense>
  );
}
