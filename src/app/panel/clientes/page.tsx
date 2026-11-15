import type { Metadata } from "next";
import { Clientes } from "@/components/panel/Clientes";

export const metadata: Metadata = { title: "Clientes" };

export default function PaginaClientes() {
  return <Clientes />;
}
