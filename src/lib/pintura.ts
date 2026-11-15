// Qué color lleva cada parte del modelo 3D. Sin imports de código: lo usan
// tanto la tienda como el script que genera las portadas.
import type { Filamento, Producto } from "./tipos";

/** Lo que hace falta saber del producto para pintarlo (sirve también para los datos de arranque). */
type ProductoPintable = Pick<Producto, "colorModo" | "colores" | "opcion">;

/**
 * Convención de nombres de material en los GLB:
 *  - "filamento":     la pieza entera (un solo color o color elegido por el cliente)
 *  - "filamento-1…3": cada parte de una combinación fija, en el orden de `colores`
 *  - "luz":           la parte que brilla (lámpara)
 */
export interface Pintura {
  materiales: Record<string, string>;
  /** Color del brillo del material "luz", ya atenuado; null si no hay. */
  emision: string | null;
}

function atenuar(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const canal = (desde: number) =>
    Math.round(((n >> desde) & 255) * factor)
      .toString(16)
      .padStart(2, "0");
  return `#${canal(16)}${canal(8)}${canal(0)}`;
}

export function pintura(
  producto: ProductoPintable,
  filamentos: Record<string, Filamento>,
  colorId?: string | null,
  opcionId?: string | null,
): Pintura {
  const hex = (id: string) => filamentos[id]?.hex;
  const materiales: Record<string, string> = {};

  if (producto.colorModo === "elegir") {
    const id = colorId && producto.colores.includes(colorId) ? colorId : producto.colores[0];
    const color = hex(id);
    if (color) materiales["filamento"] = color;
  } else if (producto.colores.length === 1) {
    const color = hex(producto.colores[0]);
    if (color) materiales["filamento"] = color;
  } else {
    producto.colores.forEach((id, i) => {
      const color = hex(id);
      if (color) materiales[`filamento-${i + 1}`] = color;
    });
  }

  let emision: string | null = null;
  if (producto.opcion) {
    const valor =
      producto.opcion.valores.find((v) => v.id === opcionId) ?? producto.opcion.valores[0];
    if (materiales["filamento"]) materiales["luz"] = materiales["filamento"];
    if (valor?.hex) emision = atenuar(valor.hex, 0.55);
  }

  return { materiales, emision };
}
