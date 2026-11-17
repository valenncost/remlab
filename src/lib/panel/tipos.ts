// Tipos y textos de pedidos y clientes, tal como los guarda la base.

export type EstadoPedido = "nuevo" | "confirmado" | "en-produccion" | "listo" | "enviado" | "entregado" | "cancelado";
export type EstadoPago = "pendiente" | "pagado";
export type EntregaPedido = "envio" | "retiro";

export interface Pedido {
  id: string;
  numero: number;
  creado: string;
  actualizado: string;
  origen: "web" | "manual";
  estado: EstadoPedido;
  pago: EstadoPago;
  medio_pago: string;
  entrega: EntregaPedido;
  cliente_id: string | null;
  nombre: string;
  telefono: string;
  direccion: string;
  nota_cliente: string;
  nota_interna: string;
  subtotal: number;
  costo_envio: number;
  descuento: number;
  total: number;
  /** Código de la página pública del pedido (/pedido?c=...). */
  seguimiento: string;
  email: string;
  dni: string;
  /** Pago con tarjeta: último estado que informó la pasarela y su número de operación. */
  pasarela_estado: string;
  pasarela_operacion: string;
  envio_empresa: string;
  envio_codigo: string;
  envio_link: string;
  despachado: string | null;
}

export interface PedidoItem {
  id: string;
  pedido_id: string;
  producto_id: string | null;
  nombre: string;
  variante: string;
  precio: number;
  cantidad: number;
  foto: string;
  orden: number;
}

export interface PedidoEvento {
  id: number;
  creado: string;
  tipo: "creado" | "estado" | "pago";
  de: string;
  a: string;
  autor: string;
}

export interface Cliente {
  id: string;
  nombre: string;
  telefono: string;
  telefono_clave: string | null;
  notas: string;
  creado: string;
}

export const COLUMNAS_PEDIDO =
  "id,numero,creado,actualizado,origen,estado,pago,medio_pago,entrega,cliente_id,nombre,telefono,direccion,nota_cliente,nota_interna,subtotal,costo_envio,descuento,total,seguimiento,email,dni,pasarela_estado,pasarela_operacion,envio_empresa,envio_codigo,envio_link,despachado";

/** Los estados en el orden en que avanza un pedido. */
export const ESTADOS: { id: EstadoPedido; nombre: string; plural: string }[] = [
  { id: "nuevo", nombre: "Nuevo", plural: "Nuevos" },
  { id: "confirmado", nombre: "Confirmado", plural: "Confirmados" },
  { id: "en-produccion", nombre: "Imprimiendo", plural: "Imprimiendo" },
  { id: "listo", nombre: "Listo", plural: "Listos" },
  { id: "enviado", nombre: "Enviado", plural: "Enviados" },
  { id: "entregado", nombre: "Entregado", plural: "Entregados" },
  { id: "cancelado", nombre: "Cancelado", plural: "Cancelados" },
];

export function nombreEstado(id: string): string {
  return ESTADOS.find((e) => e.id === id)?.nombre ?? id;
}

/** El paso que sigue a cada estado, con el texto del botón que lo hace. */
export const SIGUIENTE: Partial<Record<EstadoPedido, { a: EstadoPedido; accion: string }>> = {
  nuevo: { a: "confirmado", accion: "Confirmar pedido" },
  confirmado: { a: "en-produccion", accion: "Pasar a impresión" },
  "en-produccion": { a: "listo", accion: "Marcar como listo" },
  listo: { a: "entregado", accion: "Marcar como entregado" },
  enviado: { a: "entregado", accion: "Marcar como entregado" },
};

export const NOMBRE_PAGO: Record<EstadoPago, string> = { pendiente: "Sin cobrar", pagado: "Cobrado" };
export const NOMBRE_ENTREGA: Record<EntregaPedido, string> = { envio: "Envío", retiro: "Retiro" };

/** Un pedido cuenta como venta si no está cancelado. */
export const esVenta = (p: Pick<Pedido, "estado">) => p.estado !== "cancelado";
/** Pedidos que todavía hay que atender. */
export const estaAbierto = (p: Pick<Pedido, "estado">) => p.estado !== "entregado" && p.estado !== "cancelado";
