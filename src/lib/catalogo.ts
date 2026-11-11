import { categorias, filamentos, productos } from "@/data/tienda";
import type { CategoriaId, Filamento, Producto } from "./tipos";

export function buscarProducto(slug: string): Producto | undefined {
  return productos.find((p) => p.slug === slug);
}

export function productosEstrella(): Producto[] {
  return productos.filter((p) => p.estrella);
}

export function productosDeCategoria(id: CategoriaId | null): Producto[] {
  return id ? productos.filter((p) => p.categorias.includes(id)) : productos;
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

/** Imagen liviana del modelo en un color (por defecto, el primero); las genera `npm run posters`. */
export function rutaPoster(producto: Producto, color?: string): string {
  const id = color && producto.colores.includes(color) ? color : producto.colores[0];
  return `/posters/${producto.slug}-${id}.webp`;
}

export function colorPorId(id: string): ColorDeProducto | undefined {
  return filamentos[id] ? { id, ...filamentos[id] } : undefined;
}
