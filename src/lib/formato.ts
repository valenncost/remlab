import type { Medidas } from "./tipos";

const pesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

/** 7500 → "$ 7.500" */
export function precio(valor: number): string {
  return pesos.format(valor);
}

/** { ancho: 62, alto: 18, profundidad: 54 } → "62 × 54 × 18 mm" (ancho × profundidad × alto) */
export function medidas(m: Medidas): string {
  return `${m.ancho} × ${m.profundidad} × ${m.alto} mm`;
}
