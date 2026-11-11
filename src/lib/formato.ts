import type { Medidas } from "./tipos";

/** 49990 → "$49.990" */
export function precio(valor: number): string {
  return `$${String(Math.round(valor)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

/** Precio del producto, o "Consultar precio" si todavía no tiene. */
export function precioOConsulta(valor: number | null): string {
  return valor === null ? "Consultar precio" : precio(valor);
}

/** [10, 9, 10] → "10 × 9 × 10 cm" */
export function medidas(m: Medidas): string {
  return `${m.join(" × ")} cm`;
}

/** 1 → "1 día", 2 → "2 días" */
export function dias(n: number): string {
  return `${n} ${n === 1 ? "día" : "días"}`;
}
