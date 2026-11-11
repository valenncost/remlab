import { negocio } from "@/data/tienda";
import { buscarProducto, colorPorId, nombreDeOpcion } from "./catalogo";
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

export function mensajeConsultaPrecio(nombreProducto: string): string {
  return `Hola ${negocio.nombre}, quería consultar precio y disponibilidad de: ${nombreProducto}.`;
}

export type Entrega = "envio" | "retiro";

export const TEXTO_ENTREGA: Record<Entrega, string> = {
  envio: `Envío por ${negocio.envios.empresa} (a coordinar por WhatsApp)`,
  retiro: `${negocio.retiro.publico} (${negocio.retiro.costo.toLowerCase()})`,
};

export function mensajePedido(lineas: LineaCarrito[], entrega: Entrega): string {
  let total = 0;
  const detalle = lineas.flatMap((linea) => {
    const producto = buscarProducto(linea.slug);
    if (!producto || producto.precio === null) return [];
    const subtotal = producto.precio * linea.cantidad;
    total += subtotal;

    const variantes: string[] = [];
    if (linea.color) variantes.push(`color ${colorPorId(linea.color)?.nombre ?? linea.color}`);
    if (linea.opcion && producto.opcion) {
      const valor = nombreDeOpcion(producto, linea.opcion) ?? linea.opcion;
      variantes.push(`${producto.opcion.nombre.toLowerCase()} ${valor.toLowerCase()}`);
    }
    const extra = variantes.length ? `, ${variantes.join(", ")}` : "";
    return [`• ${linea.cantidad} × ${producto.nombre}${extra}: ${precio(subtotal)}`];
  });

  return [
    `Hola ${negocio.nombre}, quiero hacer este pedido:`,
    "",
    ...detalle,
    "",
    `Total sin envío: ${precio(total)}`,
    `Entrega: ${TEXTO_ENTREGA[entrega]}`,
    "",
    entrega === "envio"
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
