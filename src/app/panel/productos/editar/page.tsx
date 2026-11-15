import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductoEditor } from "@/components/panel/ProductoEditor";

export const metadata: Metadata = { title: "Editar pieza" };

export default function PaginaEditarProducto() {
  return (
    <Suspense>
      <ProductoEditor />
    </Suspense>
  );
}
