import type { Metadata } from "next";
import { Suspense } from "react";
import { Productos } from "@/components/panel/Productos";

export const metadata: Metadata = { title: "Productos" };

export default function PaginaProductos() {
  return (
    <Suspense>
      <Productos />
    </Suspense>
  );
}
