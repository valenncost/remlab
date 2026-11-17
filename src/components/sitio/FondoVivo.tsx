"use client";

import { useEffect, useRef } from "react";
import { useSinGpu, useSinMovimiento } from "@/lib/medios";
import { crearFondo } from "./fondo-vivo";

/**
 * Fondo de toda la tienda, detrás del contenido: dos luces que derivan despacio (una roja,
 * una blanca), el campo de puntos que reacciona al cursor y un resplandor rojo que lo sigue.
 * Es decorativo: no recibe clics ni lo leen los lectores de pantalla.
 * Si la compu no llega a dibujarlo fluido, baja solo de nivel (ver fondo-vivo.ts).
 */
export function FondoVivo() {
  const contenedor = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const brillo = useRef<HTMLDivElement>(null);
  // Sin placa de video el fondo queda dibujado una vez, quieto.
  const sinMovimiento = useSinMovimiento();
  const sinGpu = useSinGpu();
  const quieto = sinMovimiento || sinGpu;

  useEffect(() => {
    if (!contenedor.current || !lienzo.current || !brillo.current) return;
    return crearFondo({
      contenedor: contenedor.current,
      lienzo: lienzo.current,
      brillo: brillo.current,
      quieto,
    });
  }, [quieto]);

  return (
    <div
      ref={contenedor}
      aria-hidden
      className="fondo-vivo pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh overflow-hidden"
    >
      <div className="fondo-luz fondo-luz-roja" />
      <div className="fondo-luz fondo-luz-blanca" />
      <canvas ref={lienzo} className="absolute inset-0 size-full" />
      <div ref={brillo} className="fondo-brillo" />
    </div>
  );
}
