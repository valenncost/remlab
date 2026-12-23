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
  /** "Tarjeta", "Transferencia" o "Efectivo"; vacío si el carrito no preguntó. */
  medioPago?: string;
  email?: string;
  dni?: string;
}

/** `true` si la tienda puede guardar pedidos (hay base conectada). */
export const guardaPedidos = hayConexion;

/**
 * Guarda el pedido y devuelve su número. Los precios los pone la base, no el navegador.
 * Tira error si la base no está conectada, no responde o rechaza el pedido.
 */
export async function guardarPedido(
  pedido: PedidoNuevo,
): Promise<{ numero: number; seguimiento?: string; total?: number }> {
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
        medio_pago: pedido.medioPago ?? "",
        email: pedido.email ?? "",
        dni: pedido.dni ?? "",
        items: pedido.lineas.map(({ slug, color, opcion, cantidad }) => ({ slug, color, opcion, cantidad })),
      },
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => "");
    throw new Error(`No se pudo guardar el pedido (${respuesta.status}): ${detalle.slice(0, 200)}`);
  }
  const datos = (await respuesta.json()) as { numero?: number; seguimiento?: string; total?: number };
  if (typeof datos?.numero !== "number") throw new Error("La base no devolvió el número del pedido");
  return { numero: datos.numero, seguimiento: datos.seguimiento, total: datos.total };
}

const cabeceras = {
  apikey: conexion.clave,
  Authorization: `Bearer ${conexion.clave}`,
  "Content-Type": "application/json",
};

async function rpc<T>(funcion: string, cuerpo: object = {}): Promise<T> {
  const respuesta = await fetch(`${conexion.url}/rest/v1/rpc/${funcion}`, {
    method: "POST",
    headers: cabeceras,
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(12000),
  });
  if (!respuesta.ok) throw new Error(`La base respondió ${respuesta.status}`);
  return (await respuesta.json()) as T;
}

async function funcionPagos<T>(cuerpo: object): Promise<T> {
  const respuesta = await fetch(`${conexion.url}/functions/v1/pagos`, {
    method: "POST",
    headers: cabeceras,
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(25000),
  });
  const datos = (await respuesta.json().catch(() => ({}))) as T & { error?: string };
  if (!respuesta.ok) throw new Error(datos.error || "No se pudo abrir el pago. Probá de nuevo en un rato.");
  return datos;
}

/** Guarda un pedido del botón de arrepentimiento y devuelve su código. */
export async function pedirArrepentimiento(datos: {
  nombre: string;
  email: string;
  telefono: string;
  pedido: string;
  motivo: string;
}): Promise<string> {
  if (!hayConexion) throw new Error("Sin base de datos conectada");
  return (await rpc<{ codigo: string }>("pedir_arrepentimiento", { datos })).codigo;
}

/** Si la tienda cobra en línea (Mercado Pago), y si está en modo prueba (tarjetas de prueba, no se cobra). */
export interface EstadoPasarela {
  activa: boolean;
  prueba: boolean;
  proveedor: string;
}

export function leerPasarela(): Promise<EstadoPasarela | null> {
  if (!hayConexion) return Promise.resolve(null);
  return rpc<EstadoPasarela>("pasarela_publica").catch(() => null);
}

/** Arma el cobro del pedido en la pasarela y devuelve a dónde mandar al cliente. */
export function abrirPago(datos: { seguimiento: string; email: string }) {
  return funcionPagos<{ url?: string; pagado?: boolean }>({ accion: "crear", ...datos });
}

/** Le pregunta a la pasarela cómo quedó el pago (al volver de pagar). */
export function verificarPago(seguimiento: string) {
  return funcionPagos<{ pago: "pendiente" | "pagado"; estado: string }>({ accion: "verificar", seguimiento });
}

/** Lo que el cliente ve de su pedido en /pedido. */
export interface PedidoPublico {
  numero: number;
  creado: string;
  estado: "nuevo" | "confirmado" | "en-produccion" | "listo" | "enviado" | "entregado" | "cancelado";
  pago: "pendiente" | "pagado";
  medio_pago: string;
  entrega: Entrega;
  nombre: string;
  subtotal: number;
  costo_envio: number;
  descuento: number;
  total: number;
  envio_empresa: string;
  envio_codigo: string;
  envio_link: string;
  despachado: string | null;
  items: { nombre: string; variante: string; precio: number; cantidad: number; foto: string }[];
}

export function verPedido(codigo: string): Promise<PedidoPublico | null> {
  return rpc<PedidoPublico | null>("ver_pedido", { codigo });
}
