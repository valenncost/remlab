import { categorias, filamentos, productos } from "@/data/tienda";
import { pintura, type Pintura } from "./pintura";
import type { CategoriaId, Filamento, Producto } from "./tipos";

export function buscarProducto(slug: string): Producto | undefined {
  return productos.find((p) => p.slug === slug);
}

export function productosEstrella(): Producto[] {
  return productos.filter((p) => p.estrella);
}

export function productosDeCategoria(id: CategoriaId | null): Producto[] {
  return id ? productos.filter((p) => p.categoria === id) : productos;
}

export function nombreCategoria(id: CategoriaId): string {
  return categorias.find((c) => c.id === id)?.nombre ?? id;
}

export function esCategoria(valor: string | null | undefined): valor is CategoriaId {
  return categorias.some((c) => c.id === valor);
}

export interface ColorDeProducto extends Filamento {
  id: string;
}

/** Colores de un producto, ya resueltos contra la lista de filamentos. */
export function coloresDe(producto: Producto): ColorDeProducto[] {
  return producto.colores
    .filter((id) => filamentos[id])
    .map((id) => ({ id, ...filamentos[id] }));
}

export function colorPorId(id: string): ColorDeProducto | undefined {
  return filamentos[id] ? { id, ...filamentos[id] } : undefined;
}

/** `true` si el cliente puede elegir entre varios colores (y se muestra el selector). */
export function tieneSelectorDeColor(producto: Producto): boolean {
  return producto.colorModo === "elegir" && producto.colores.length > 1;
}

export function nombreDeOpcion(producto: Producto, valorId: string): string | undefined {
  return producto.opcion?.valores.find((v) => v.id === valorId)?.nombre;
}

export function pinturaDe(
  producto: Producto,
  colorId?: string | null,
  opcionId?: string | null,
): Pintura {
  return pintura(producto, filamentos, colorId, opcionId);
}

/**
 * Imagen liviana del modelo 3D; la genera `npm run posters`.
 * Los productos con selector de color tienen una por color; el resto, una sola.
 */
export function rutaPoster(producto: Producto, color?: string): string {
  if (producto.colorModo !== "elegir") return `/posters/${producto.slug}.webp`;
  const id = color && producto.colores.includes(color) ? color : producto.colores[0];
  return `/posters/${producto.slug}-${id}.webp`;
}

export interface Foto {
  /** Para la galería del producto. */
  grande: string;
  /** Para tarjetas, carrito y tiras de miniaturas. */
  mini: string;
}

/** Fotos del producto, en orden. Las arma `npm run fotos`. */
export function fotosDe(producto: Producto): Foto[] {
  return Array.from({ length: producto.fotos }, (_, i) => ({
    grande: `/fotos/${producto.slug}-${i + 1}.webp`,
    mini: `/fotos/${producto.slug}-${i + 1}-m.webp`,
  }));
}

/** Imagen chica del producto: su primera foto o, si no tiene, la portada del modelo 3D. */
export function miniatura(producto: Producto, color?: string): string {
  return producto.fotos > 0 ? fotosDe(producto)[0].mini : rutaPoster(producto, color);
}
