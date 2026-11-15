import type { Metadata } from "next";
import { PedidoNuevo } from "@/components/panel/PedidoNuevo";

export const metadata: Metadata = { title: "Cargar un pedido" };

export default function PaginaPedidoNuevo() {
  return <PedidoNuevo />;
}
