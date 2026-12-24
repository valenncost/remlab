import { navidad } from "../data/navidad";
import { vueltas } from "../data/vueltas";
import { pintura, type Pintura } from "./pintura";
import type { CategoriaId, Filamento, Foto, Producto, Tienda } from "./tipos";

export type { Foto } from "./tipos";

export function buscarProducto(tienda: Tienda, slug: string): Producto | undefined {
  return tienda.productos.find((p) => p.slug === slug);
}

export function productosEstrella(tienda: Tienda): Producto[] {
  return tienda.productos.filter((p) => p.estrella);
}

/** Las piezas de la sección de Navidad que están a la vista, en el orden de src/data/navidad.ts. */
export function piezasDeNavidad(tienda: Tienda): Producto[] {
  return navidad.piezas.flatMap((slug) => buscarProducto(tienda, slug) ?? []);
}

/** Dirección (sin extensión) de la vuelta de 360° de un producto, si la tiene. */
export function vueltaDe(producto: Producto): string | undefined {
  return vueltas.has(producto.slug) ? `/vueltas/${producto.slug}` : undefined;
}

export function productosDeCategoria(tienda: Tienda, id: CategoriaId | null): Producto[] {
  return id ? tienda.productos.filter((p) => p.categoria === id) : tienda.productos;
}

export function nombreCategoria(tienda: Tienda, id: CategoriaId): string {
  return tienda.categorias.find((c) => c.id === id)?.nombre ?? id;
}

export function esCategoria(tienda: Tienda, valor: string | null | undefined): valor is CategoriaId {
  return tienda.categorias.some((c) => c.id === valor);
}

export interface ColorDeProducto extends Filamento {
  id: string;
}

/** Colores de un producto, ya resueltos contra la lista de filamentos. */
export function coloresDe(tienda: Tienda, producto: Producto): ColorDeProducto[] {
  return producto.colores
    .filter((id) => tienda.filamentos[id])
    .map((id) => ({ id, ...tienda.filamentos[id] }));
}

export function colorPorId(tienda: Tienda, id: string): ColorDeProducto | undefined {
  return tienda.filamentos[id] ? { id, ...tienda.filamentos[id] } : undefined;
}

/** `true` si el cliente puede elegir entre varios colores (y se muestra el selector). */
export function tieneSelectorDeColor(producto: Producto): boolean {
  return producto.colorModo === "elegir" && producto.colores.length > 1;
}

export function nombreDeOpcion(producto: Producto, valorId: string): string | undefined {
  return producto.opcion?.valores.find((v) => v.id === valorId)?.nombre;
}

export function pinturaDe(
  tienda: Tienda,
  producto: Producto,
  colorId?: string | null,
  opcionId?: string | null,
): Pintura {
  return pintura(producto, tienda.filamentos, colorId, opcionId);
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

/** Fotos del producto, en orden. */
export function fotosDe(producto: Producto): Foto[] {
  return producto.fotos;
}

/** Imagen chica del producto: su primera foto o, si no tiene, la portada del modelo 3D. */
export function miniatura(producto: Producto, color?: string): string {
  return producto.fotos.length > 0 ? producto.fotos[0].mini : rutaPoster(producto, color);
}

/** Dirección completa de un archivo: las fotos subidas desde el panel ya la traen; las del sitio no. */
export function urlAbsoluta(dominio: string, ruta: string): string {
  return /^https?:\/\//.test(ruta) ? ruta : `https://${dominio}${ruta}`;
}
