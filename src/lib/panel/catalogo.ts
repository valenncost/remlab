"use client";

// Lectura del catálogo completo para el panel (incluye los productos ocultos).
import { COLUMNAS_PRODUCTO, type FilaProducto } from "@/lib/tienda-base";
import type { Disponibilidad } from "@/lib/tipos";
import { base, sacar } from "./base";

export interface FilaCategoria {
  id: string;
  nombre: string;
  orden: number;
}

export interface FilaFilamento {
  id: string;
  nombre: string;
  hex: string;
  orden: number;
}

export interface CatalogoPanel {
  categorias: FilaCategoria[];
  filamentos: FilaFilamento[];
  productos: FilaProducto[];
}

export async function cargarCatalogo(): Promise<CatalogoPanel> {
  const b = base();
  const [categorias, filamentos, productos] = await Promise.all([
    sacar<FilaCategoria[]>(b.from("categorias").select("id,nombre,orden").order("orden").order("nombre")),
    sacar<FilaFilamento[]>(b.from("filamentos").select("id,nombre,hex,orden").order("orden").order("nombre")),
    sacar<FilaProducto[]>(b.from("productos").select(COLUMNAS_PRODUCTO).order("orden").order("creado")),
  ]);
  return { categorias, filamentos, productos };
}

export const DISPONIBILIDADES: { id: Disponibilidad; nombre: string; detalle: string }[] = [
  { id: "stock-y-pedido", nombre: "En stock y a pedido", detalle: "Hay unidades listas y también se imprime a pedido." },
  { id: "a-pedido", nombre: "A pedido", detalle: "Se imprime cuando la piden." },
  { id: "a-consultar", nombre: "A confirmar", detalle: "Todavía no está definido; se consulta por WhatsApp." },
];

export function nombreDisponibilidad(id: string): string {
  return DISPONIBILIDADES.find((d) => d.id === id)?.nombre ?? id;
}
