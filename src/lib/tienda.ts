// Los datos de la tienda para las páginas del servidor.
import { cacheLife, cacheTag } from "next/cache";
import { leerTiendaDeLaBase, tiendaDeRespaldo } from "./tienda-base";
import type { Tienda } from "./tipos";

/** La última lectura buena de la base: se usa si la base deja de responder un rato. */
let ultimaBuena: Tienda | null = null;

/**
 * La tienda (negocio, categorías, colores y productos), leída de la base de datos.
 *
 * Se guarda un minuto: un cambio hecho en el panel aparece en la tienda enseguida
 * (el panel avisa con /api/actualizar) o, a lo sumo, en un minuto.
 * Sin base conectada, o si la base no responde y no hay una lectura anterior,
 * devuelve los datos de respaldo de src/data/tienda.ts.
 */
export async function obtenerTienda(): Promise<Tienda> {
  "use cache";
  cacheTag("tienda");
  cacheLife({ stale: 60, revalidate: 60, expire: 86400 });

  try {
    const tienda = await leerTiendaDeLaBase();
    if (tienda) ultimaBuena = tienda;
    return tienda ?? tiendaDeRespaldo();
  } catch (error) {
    console.error("[tienda] No se pudo leer la base de datos:", error);
    return ultimaBuena ?? tiendaDeRespaldo();
  }
}
