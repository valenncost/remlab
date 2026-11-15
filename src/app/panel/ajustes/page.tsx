import type { Metadata } from "next";
import { Ajustes } from "@/components/panel/Ajustes";

export const metadata: Metadata = { title: "Ajustes" };

export default function PaginaAjustes() {
  return <Ajustes />;
}
