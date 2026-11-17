import { buscarProducto, colorPorId, nombreDeOpcion } from "./catalogo";
import { precio } from "./formato";
import type { LineaCarrito } from "./carrito";
import type { Negocio, Tienda } from "./tipos";

/** Link que abre WhatsApp con el mensaje ya escrito. */
export function linkWhatsApp(negocio: Negocio, mensaje?: string): string {
  const base = `https://wa.me/${negocio.whatsapp}`;
  return mensaje ? `${base}?text=${encodeURIComponent(mensaje)}` : base;
}

export function mensajeConsulta(negocio: Negocio, nombreProducto: string): string {
  return `Hola ${negocio.nombre}, quería consultar por: ${nombreProducto}.`;
}

export function mensajeConsultaPrecio(negocio: Negocio, nombreProducto: string): string {
  return `Hola ${negocio.nombre}, quería consultar precio y disponibilidad de: ${nombreProducto}.`;
}

export type Entrega = "envio" | "retiro";

export function textoEntrega(negocio: Negocio, entrega: Entrega): string {
  return entrega === "envio"
    ? `Envío por ${negocio.envios.empresa} (a coordinar por WhatsApp)`
    : `${negocio.retiro.publico} (${negocio.retiro.costo.toLowerCase()})`;
}

/** Texto de la variante elegida: "color rojo, luz cálida". Vacío si la pieza no tiene variantes. */
export function varianteDeLinea(tienda: Tienda, linea: LineaCarrito): string {
  const producto = buscarProducto(tienda, linea.slug);
  if (!producto) return "";
  const variantes: string[] = [];
  if (linea.color) variantes.push(`color ${colorPorId(tienda, linea.color)?.nombre ?? linea.color}`);
  if (linea.opcion && producto.opcion) {
    const valor = nombreDeOpcion(producto, linea.opcion) ?? linea.opcion;
    variantes.push(`${producto.opcion.nombre.toLowerCase()} ${valor.toLowerCase()}`);
  }
  return variantes.join(", ");
}

export interface DatosDelPedido {
  entrega: Entrega;
  /** Número del pedido guardado en el panel. Sin número, el pedido viaja solo por WhatsApp. */
  numero?: number;
  nombre?: string;
  direccion?: string;
  nota?: string;
  /** Cómo eligió pagar y, si hubo, el descuento por transferencia. */
  medioPago?: string;
  descuento?: { porcentaje: number; monto: number };
}

export function mensajePedido(tienda: Tienda, lineas: LineaCarrito[], datos: DatosDelPedido): string {
  const { negocio } = tienda;
  let total = 0;
  const detalle = lineas.flatMap((linea) => {
    const producto = buscarProducto(tienda, linea.slug);
    if (!producto || producto.precio === null) return [];
    const subtotal = producto.precio * linea.cantidad;
    total += subtotal;
    const variante = varianteDeLinea(tienda, linea);
    return [`• ${linea.cantidad} × ${producto.nombre}${variante ? `, ${variante}` : ""}: ${precio(subtotal)}`];
  });

  const dato = (etiqueta: string, valor?: string) =>
    valor?.trim() ? [`${etiqueta}: ${valor.trim()}`] : [];

  return [
    datos.numero
      ? `Hola ${negocio.nombre}, hice el pedido #${datos.numero} en la web:`
      : `Hola ${negocio.nombre}, quiero hacer este pedido:`,
    "",
    ...detalle,
    "",
    ...(datos.descuento && datos.descuento.monto > 0
      ? [
          `Subtotal: ${precio(total)}`,
          `Descuento por transferencia (${datos.descuento.porcentaje}% OFF): -${precio(datos.descuento.monto)}`,
          `Total sin envío: ${precio(total - datos.descuento.monto)}`,
        ]
      : [`Total sin envío: ${precio(total)}`]),
    ...dato("Pago", datos.medioPago),
    `Entrega: ${textoEntrega(negocio, datos.entrega)}`,
    ...dato("Dirección", datos.entrega === "envio" ? datos.direccion : ""),
    ...dato("Nombre", datos.nombre),
    ...dato("Nota", datos.nota),
    "",
    datos.medioPago === "Transferencia"
      ? datos.entrega === "envio"
        ? "¿Me pasan el costo del envío y los datos para transferir?"
        : "¿Me pasan los datos para transferir?"
      : datos.entrega === "envio"
        ? "¿Me pasan el costo del envío y cómo pagar?"
        : "¿Me confirman el pedido y cómo pagar?",
  ].join("\n");
}

export interface PedidoPersonalizado {
  nombre: string;
  idea: string;
  uso: string;
  tamano: string;
  color: string;
  cantidad: string;
  tieneFoto: boolean;
}

export function mensajePersonalizado(negocio: Negocio, p: PedidoPersonalizado): string {
  const dato = (etiqueta: string, valor: string) =>
    valor.trim() ? [`${etiqueta}: ${valor.trim()}`] : [];

  return [
    `Hola ${negocio.nombre}, soy ${p.nombre.trim() || "un cliente"} y quiero una pieza personalizada.`,
    "",
    `Idea: ${p.idea.trim()}`,
    ...dato("Para qué es", p.uso),
    ...dato("Tamaño aproximado", p.tamano),
    ...dato("Color", p.color),
    ...dato("Cantidad", p.cantidad),
    "",
    p.tieneFoto
      ? "Tengo una foto de referencia: la adjunto en este chat."
      : "No tengo foto de referencia.",
  ].join("\n");
}
