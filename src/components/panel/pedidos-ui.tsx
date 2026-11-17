// Piezas chicas que se repiten donde se muestran pedidos.
import { NOMBRE_PAGO, nombreEstado, type EstadoPago, type EstadoPedido } from "@/lib/panel/tipos";
import { Insignia, type Tono } from "./ui";

const TONO_ESTADO: Record<EstadoPedido, Tono> = {
  nuevo: "rojo",
  confirmado: "neutro",
  "en-produccion": "aviso",
  listo: "claro",
  enviado: "neutro",
  entregado: "ok",
  cancelado: "apagado",
};

export function InsigniaEstado({ estado }: { estado: EstadoPedido }) {
  return <Insignia tono={TONO_ESTADO[estado] ?? "neutro"}>{nombreEstado(estado)}</Insignia>;
}

export function InsigniaPago({ pago }: { pago: EstadoPago }) {
  return <Insignia tono={pago === "pagado" ? "ok" : "aviso"}>{NOMBRE_PAGO[pago]}</Insignia>;
}

/** Foto chica de un producto o de un ítem de pedido; si no hay, un cuadro vacío del mismo tamaño. */
export function Miniatura({ src, className }: { src?: string | null; className?: string }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-lg bg-white/6 ${className ?? "size-12"}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- miniatura ya optimizada
        <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
      ) : null}
    </span>
  );
}
