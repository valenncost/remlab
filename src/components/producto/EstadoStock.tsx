import { dias } from "@/lib/formato";
import type { Producto } from "@/lib/tipos";

const TEXTO: Record<Producto["disponibilidad"], string> = {
  "stock-y-pedido": "En stock y a pedido",
  "a-pedido": "A pedido",
  "a-consultar": "Disponibilidad a confirmar",
};

/**
 * El estado se distingue por la marca, no por el color:
 * punto lleno = hay en stock, aro vacío = a pedido o a consultar.
 */
export function EstadoStock({ producto, detalle = false }: { producto: Producto; detalle?: boolean }) {
  const hayStock = producto.disponibilidad === "stock-y-pedido";
  return (
    <span className="inline-flex items-center gap-2 text-[0.9375rem] text-tinta-2">
      <span
        aria-hidden
        className={`size-2 shrink-0 rounded-full ${hayStock ? "bg-tinta" : "border-[1.5px] border-tinta-2"}`}
      />
      <span>
        <span className="text-tinta">{TEXTO[producto.disponibilidad]}</span>
        {detalle && producto.demoraDias ? ` · Demora ${dias(producto.demoraDias)}` : ""}
      </span>
    </span>
  );
}
