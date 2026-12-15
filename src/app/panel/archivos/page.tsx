import type { Metadata } from "next";
import { Suspense } from "react";
import { Archivos } from "@/components/panel/Archivos";

export const metadata: Metadata = { title: "Archivos STL" };

export default function PaginaArchivos() {
  return (
    <Suspense>
      <Archivos />
    </Suspense>
  );
}
