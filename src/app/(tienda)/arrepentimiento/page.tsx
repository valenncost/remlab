import type { Metadata } from "next";
import { FormularioArrepentimiento } from "@/components/legal/FormularioArrepentimiento";
import { PaginaLegal } from "@/components/legal/PaginaLegal";

export const metadata: Metadata = {
  title: "Botón de arrepentimiento",
  description: "Pedí la devolución de una compra dentro de los 10 días de haberla recibido.",
  alternates: { canonical: "/arrepentimiento" },
};

export default function Arrepentimiento() {
  return (
    <PaginaLegal
      titulo="Botón de arrepentimiento"
      bajada="Tenés 10 días corridos desde que recibís la pieza para devolverla, sin explicar el motivo y sin costo. No aplica a piezas hechas a tu medida ni a las ya usadas."
    >
      <FormularioArrepentimiento />
    </PaginaLegal>
  );
}
