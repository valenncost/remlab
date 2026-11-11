import type { Producto } from "@/lib/tipos";

/**
 * El estado se distingue por la marca, no por el color:
 * punto lleno = en stock, aro vacío = a pedido.
 */
export function EstadoStock({ producto, detalle = false }: { producto: Producto; detalle?: boolean }) {
  const enStock = producto.disponibilidad === "en-stock";
  return (
    <span className="inline-flex items-center gap-2 text-[0.9375rem] text-tinta-2">
      <span
        aria-hidden
        className={`size-2 shrink-0 rounded-full ${enStock ? "bg-tinta" : "border-[1.5px] border-tinta-2"}`}
      />
      <span>
        <span className="text-tinta">{enStock ? "En stock" : "A pedido"}</span>
        {detalle && enStock && producto.stock ? ` · ${producto.stock} unidades` : ""}
        {detalle ? ` · ${producto.demora}` : ""}
      </span>
    </span>
  );
}
