import { negocio } from "@/data/tienda";
import { buscarProducto, colorPorId } from "./catalogo";
import { precio } from "./formato";
import type { LineaCarrito } from "./carrito";

/** Link que abre WhatsApp con el mensaje ya escrito. */
export function linkWhatsApp(mensaje?: string): string {
  const base = `https://wa.me/${negocio.whatsapp}`;
  return mensaje ? `${base}?text=${encodeURIComponent(mensaje)}` : base;
}

export function mensajeConsulta(nombreProducto: string): string {
  return `Hola ${negocio.nombre}, quería consultar por: ${nombreProducto}.`;
}

export function mensajePedido(lineas: LineaCarrito[]): string {
  let total = 0;
  const detalle = lineas.flatMap((linea) => {
    const producto = buscarProducto(linea.slug);
    if (!producto) return [];
    const color = colorPorId(linea.color)?.nombre ?? linea.color;
    const subtotal = producto.precio * linea.cantidad;
    total += subtotal;
    return [
      `• ${linea.cantidad} × ${producto.nombre} (${producto.codigo}), color ${color}: ${precio(subtotal)}`,
    ];
  });

  return [
    `Hola ${negocio.nombre}, quiero hacer este pedido:`,
    "",
    ...detalle,
    "",
    `Total sin envío: ${precio(total)}`,
    "",
    "¿Me pasan el costo de envío y cómo pagar?",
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

export function mensajePersonalizado(p: PedidoPersonalizado): string {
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
