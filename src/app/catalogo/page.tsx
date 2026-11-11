import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogoFiltrable, VistaCatalogo } from "@/components/producto/Catalogo";

export const metadata: Metadata = {
  title: "Catálogo",
  description:
    "Todas las piezas de REMLAB: decoración, lámparas, fidgets, llaveros y accesorios de escritorio impresos en 3D. Girá cada una en 3D antes de elegir.",
  alternates: { canonical: "/catalogo" },
};

export default function Catalogo() {
  return (
    <div className="ancho pt-[calc(var(--alto-header)+2.5rem)] pb-24 lg:pt-[calc(var(--alto-header)+4rem)]">
      <h1 className="titular titular-xl">Catálogo</h1>
      <p className="mt-5 max-w-[46ch] text-lg text-tinta-2">
        Piezas listas para enviar y piezas que imprimimos cuando las pedís. Todas se pueden girar
        en 3D y vienen en el color que elijas.
      </p>
      {/* Mientras se lee la categoría de la dirección, se muestra el catálogo completo. */}
      <Suspense fallback={<VistaCatalogo categoria={null} />}>
        <CatalogoFiltrable />
      </Suspense>
    </div>
  );
}
