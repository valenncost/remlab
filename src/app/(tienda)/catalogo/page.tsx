import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogoFiltrable, VistaCatalogo } from "@/components/producto/Catalogo";

export const metadata: Metadata = {
  title: "Catálogo",
  description:
    "Todas las piezas de REMLAB: lámparas, decoración, escritorio y oficina, fidgets y juguetes impresos en 3D.",
  alternates: { canonical: "/catalogo" },
};

export default function Catalogo() {
  return (
    <div className="ancho pt-[calc(var(--alto-header)+2.5rem)] pb-24 lg:pt-[calc(var(--alto-header)+4rem)]">
      <h1 className="titular titular-xl">Catálogo</h1>
      <p className="mt-5 max-w-[46ch] text-lg text-tinta-2">
        Piezas en stock y piezas que imprimimos a pedido. Entrá a cada una para
        girarla y verla de todos lados.
      </p>
      {/* Mientras se lee la categoría de la dirección, se muestra el catálogo completo. */}
      <Suspense fallback={<VistaCatalogo categoria={null} />}>
        <CatalogoFiltrable />
      </Suspense>
    </div>
  );
}
