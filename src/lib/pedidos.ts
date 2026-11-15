// Guarda en la base el pedido que arma el carrito, para que aparezca en el panel.
import { conexion, hayConexion } from "@/data/conexion";
import type { LineaCarrito } from "./carrito";
import type { Entrega } from "./whatsapp";

export interface PedidoNuevo {
  nombre: string;
  telefono: string;
  entrega: Entrega;
  direccion: string;
  nota: string;
  lineas: LineaCarrito[];
}

/** `true` si la tienda puede guardar pedidos (hay base conectada). */
export const guardaPedidos = hayConexion;

/**
 * Guarda el pedido y devuelve su número. Los precios los pone la base, no el navegador.
 * Tira error si la base no está conectada, no responde o rechaza el pedido.
 */
export async function guardarPedido(pedido: PedidoNuevo): Promise<{ numero: number }> {
  if (!hayConexion) throw new Error("Sin base de datos conectada");

  const respuesta = await fetch(`${conexion.url}/rest/v1/rpc/crear_pedido`, {
    method: "POST",
    headers: {
      apikey: conexion.clave,
      Authorization: `Bearer ${conexion.clave}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      datos: {
        nombre: pedido.nombre,
        telefono: pedido.telefono,
        entrega: pedido.entrega,
        direccion: pedido.direccion,
        nota: pedido.nota,
        items: pedido.lineas.map(({ slug, color, opcion, cantidad }) => ({ slug, color, opcion, cantidad })),
      },
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => "");
    throw new Error(`No se pudo guardar el pedido (${respuesta.status}): ${detalle.slice(0, 200)}`);
  }
  const datos = (await respuesta.json()) as { numero?: number };
  if (typeof datos?.numero !== "number") throw new Error("La base no devolvió el número del pedido");
  return { numero: datos.numero };
}
