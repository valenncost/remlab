"use client";

import { createContext, useContext } from "react";
import type { Tienda } from "@/lib/tipos";

const Contexto = createContext<Tienda | null>(null);

/** Pone los datos de la tienda al alcance de los componentes que corren en el navegador. */
export function ProveedorTienda({ tienda, children }: { tienda: Tienda; children: React.ReactNode }) {
  return <Contexto.Provider value={tienda}>{children}</Contexto.Provider>;
}

/** Negocio, categorías, colores y productos, tal como los leyó el servidor. */
export function useTienda(): Tienda {
  const tienda = useContext(Contexto);
  if (!tienda) throw new Error("useTienda se usó fuera de la tienda pública (falta <ProveedorTienda>).");
  return tienda;
}
