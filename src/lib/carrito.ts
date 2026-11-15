"use client";

import { useSyncExternalStore } from "react";
import { buscarProducto } from "./catalogo";
import type { Tienda } from "./tipos";

export interface LineaCarrito {
  slug: string;
  /** Id del filamento elegido. Vacío en los productos sin selector de color. */
  color: string;
  /** Valor de la opción extra (ej. luz cálida). Vacío si el producto no tiene. */
  opcion: string;
  cantidad: number;
}

const CLAVE = "remlab-carrito-v2";
const MAXIMO_POR_LINEA = 99;
const VACIO: LineaCarrito[] = [];

let lineas: LineaCarrito[] = VACIO;
let cargado = false;
const oyentes = new Set<() => void>();

function leer(): LineaCarrito[] {
  try {
    const crudo = window.localStorage.getItem(CLAVE);
    if (!crudo) return VACIO;
    const datos: unknown = JSON.parse(crudo);
    if (!Array.isArray(datos)) return VACIO;
    // Descarta líneas rotas. Las de productos que ya no existen se filtran al mostrar
    // (lineasVigentes), porque el catálogo llega del servidor.
    return datos.filter(
      (l): l is LineaCarrito =>
        typeof l?.slug === "string" &&
        typeof l?.color === "string" &&
        typeof l?.opcion === "string" &&
        Number.isInteger(l?.cantidad) &&
        l.cantidad > 0,
    );
  } catch {
    return VACIO;
  }
}

function guardar(nuevas: LineaCarrito[]) {
  lineas = nuevas;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(nuevas));
  } catch {
    // Sin almacenamiento (modo privado, cuota llena): el carrito vive solo en memoria.
  }
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  const alCambiarOtraPestana = (e: StorageEvent) => {
    if (e.key === CLAVE || e.key === null) {
      lineas = leer();
      avisar();
    }
  };
  window.addEventListener("storage", alCambiarOtraPestana);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", alCambiarOtraPestana);
  };
}

function foto(): LineaCarrito[] {
  if (!cargado) {
    lineas = leer();
    cargado = true;
  }
  return lineas;
}

const fotoServidor = () => VACIO;

/** Líneas del carrito. En el servidor y en el primer render siempre está vacío. */
export function useCarrito(): LineaCarrito[] {
  return useSyncExternalStore(suscribir, foto, fotoServidor);
}

const sinSuscripcion = () => () => {};

/** `false` en el servidor y durante la hidratación; `true` cuando el carrito guardado ya se leyó. */
export function useCarritoListo(): boolean {
  return useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false,
  );
}

const misma = (a: LineaCarrito, slug: string, color: string, opcion: string) =>
  a.slug === slug && a.color === color && a.opcion === opcion;

const acotar = (n: number) => Math.max(1, Math.min(MAXIMO_POR_LINEA, Math.round(n)));

export function agregar(slug: string, color: string, opcion: string, cantidad = 1) {
  const actuales = foto();
  const existe = actuales.some((l) => misma(l, slug, color, opcion));
  guardar(
    existe
      ? actuales.map((l) =>
          misma(l, slug, color, opcion) ? { ...l, cantidad: acotar(l.cantidad + cantidad) } : l,
        )
      : [...actuales, { slug, color, opcion, cantidad: acotar(cantidad) }],
  );
}

export function cambiarCantidad(slug: string, color: string, opcion: string, cantidad: number) {
  guardar(
    foto().map((l) => (misma(l, slug, color, opcion) ? { ...l, cantidad: acotar(cantidad) } : l)),
  );
}

export function quitar(slug: string, color: string, opcion: string) {
  guardar(foto().filter((l) => !misma(l, slug, color, opcion)));
}

export function vaciar() {
  guardar(VACIO);
}

/** Las líneas cuyo producto sigue en el catálogo y tiene precio. */
export function lineasVigentes(tienda: Tienda, carrito: LineaCarrito[]): LineaCarrito[] {
  return carrito.filter((l) => {
    const producto = buscarProducto(tienda, l.slug);
    return producto !== undefined && producto.precio !== null;
  });
}

export function unidades(carrito: LineaCarrito[]): number {
  return carrito.reduce((suma, l) => suma + l.cantidad, 0);
}

export function total(tienda: Tienda, carrito: LineaCarrito[]): number {
  return carrito.reduce(
    (suma, l) => suma + (buscarProducto(tienda, l.slug)?.precio ?? 0) * l.cantidad,
    0,
  );
}
