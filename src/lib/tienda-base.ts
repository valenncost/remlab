// Lectura de la tienda desde la base de datos, y los datos de respaldo.
// Sin imports de Next ni de React: lo usan el servidor, el proxy y el panel.
import { conexion, hayConexion } from "../data/conexion";
import {
  categorias as categoriasDeArranque,
  filamentos as filamentosDeArranque,
  modelosProvisorios,
  negocio as negocioDeArranque,
  productos as productosDeArranque,
} from "../data/tienda";
import type {
  Categoria,
  Disponibilidad,
  Filamento,
  Foto,
  Medidas,
  Negocio,
  OpcionProducto,
  Producto,
  ProductoSemilla,
  Tienda,
} from "./tipos";

/** Una fila de la tabla `productos`. */
export interface FilaProducto {
  id: string;
  slug: string;
  nombre: string;
  categoria: string;
  precio: number | null;
  color_modo: "elegir" | "fijo";
  colores: string[];
  medidas: number[] | null;
  disponibilidad: Disponibilidad;
  demora_dias: number | null;
  descripcion: string;
  estrella: boolean;
  visible: boolean;
  fotos: Foto[];
  modelo: string | null;
  opcion: OpcionProducto | null;
  orden: number;
}

export const COLUMNAS_PRODUCTO =
  "id,slug,nombre,categoria,precio,color_modo,colores,medidas,disponibilidad,demora_dias,descripcion,estrella,visible,fotos,modelo,opcion,orden";

export function filaAProducto(fila: FilaProducto): Producto {
  return {
    id: fila.id,
    slug: fila.slug,
    nombre: fila.nombre,
    categoria: fila.categoria,
    precio: fila.precio,
    colorModo: fila.color_modo,
    colores: fila.colores ?? [],
    medidas: fila.medidas?.length === 3 ? (fila.medidas.map(Number) as Medidas) : undefined,
    disponibilidad: fila.disponibilidad,
    demoraDias: fila.demora_dias ?? undefined,
    descripcion: fila.descripcion,
    estrella: fila.estrella,
    visible: fila.visible,
    fotos: Array.isArray(fila.fotos) ? fila.fotos.filter((f) => f?.grande && f?.mini) : [],
    modelo: fila.modelo ?? undefined,
    opcion: fila.opcion?.valores?.length ? fila.opcion : undefined,
  };
}

/** Lo que se guarda en la base a partir de un producto (sin el id). */
export function productoAFila(producto: Producto, orden: number): Omit<FilaProducto, "id"> {
  return {
    slug: producto.slug,
    nombre: producto.nombre,
    categoria: producto.categoria,
    precio: producto.precio,
    color_modo: producto.colorModo,
    colores: producto.colores,
    medidas: producto.medidas ?? null,
    disponibilidad: producto.disponibilidad,
    demora_dias: producto.demoraDias ?? null,
    descripcion: producto.descripcion,
    estrella: producto.estrella,
    visible: producto.visible,
    fotos: producto.fotos,
    modelo: producto.modelo ?? null,
    opcion: producto.opcion ?? null,
    orden,
  };
}

/** Las fotos de arranque están en /public/fotos como <slug>-1.webp, <slug>-1-m.webp… */
function productoDeArranque(p: ProductoSemilla): Producto {
  return {
    ...p,
    visible: true,
    fotos: Array.from({ length: p.fotos }, (_, i) => ({
      grande: `/fotos/${p.slug}-${i + 1}.webp`,
      mini: `/fotos/${p.slug}-${i + 1}-m.webp`,
    })),
  };
}

/** La tienda tal como está escrita en src/data/tienda.ts. */
export function tiendaDeRespaldo(): Tienda {
  return {
    negocio: negocioDeArranque,
    categorias: categoriasDeArranque,
    filamentos: filamentosDeArranque,
    productos: productosDeArranque.map(productoDeArranque),
    modelosProvisorios,
  };
}

/** Completa con los datos de arranque cualquier campo que le falte a lo guardado en la base. */
export function completarNegocio(guardado: Partial<Negocio> | null | undefined): Negocio {
  const base = negocioDeArranque;
  const g = guardado ?? {};
  return {
    ...base,
    ...g,
    envios: { ...base.envios, ...g.envios },
    retiro: { ...base.retiro, ...g.retiro },
    personalizados: { ...base.personalizados, ...g.personalizados },
    transferencia: { ...base.transferencia, ...g.transferencia },
    legales: { ...base.legales, ...g.legales },
    mediosDePago: Array.isArray(g.mediosDePago) ? g.mediosDePago : base.mediosDePago,
  };
}

async function pedir<T>(ruta: string): Promise<T> {
  const respuesta = await fetch(`${conexion.url}/rest/v1/${ruta}`, {
    headers: { apikey: conexion.clave, Authorization: `Bearer ${conexion.clave}` },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!respuesta.ok) throw new Error(`La base respondió ${respuesta.status} en ${ruta.split("?")[0]}`);
  return respuesta.json() as Promise<T>;
}

/**
 * Lee la tienda pública de la base. Devuelve `null` si la base no está conectada
 * o todavía no se cargó (no tiene los datos del negocio). Si la base no responde, tira error.
 */
export async function leerTiendaDeLaBase(): Promise<Tienda | null> {
  if (!hayConexion) return null;

  const [ajustes, categorias, filamentos, productos] = await Promise.all([
    pedir<{ id: string; valor: unknown }[]>("ajustes?select=id,valor"),
    pedir<(Categoria & { orden: number })[]>("categorias?select=id,nombre&order=orden,nombre"),
    pedir<(Filamento & { id: string })[]>("filamentos?select=id,nombre,hex&order=orden,nombre"),
    pedir<FilaProducto[]>(`productos?select=${COLUMNAS_PRODUCTO}&visible=eq.true&order=orden,creado`),
  ]);

  const negocio = ajustes.find((a) => a.id === "negocio")?.valor as Partial<Negocio> | undefined;
  if (!negocio) return null;
  const opciones = ajustes.find((a) => a.id === "tienda")?.valor as
    | { modelosProvisorios?: boolean }
    | undefined;

  return {
    negocio: completarNegocio(negocio),
    categorias: categorias.map(({ id, nombre }) => ({ id, nombre })),
    filamentos: Object.fromEntries(filamentos.map(({ id, nombre, hex }) => [id, { nombre, hex }])),
    productos: productos.map(filaAProducto),
    modelosProvisorios: opciones?.modelosProvisorios ?? modelosProvisorios,
  };
}
