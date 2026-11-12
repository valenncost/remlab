"use client";

import { useEffect, useRef } from "react";
import { useSinMovimiento } from "@/lib/medios";
import { crearFondo } from "./fondo-vivo";

/**
 * Fondo de toda la tienda, detrás del contenido: dos luces que derivan despacio (una roja,
 * una blanca), el campo de puntos que reacciona al cursor y un resplandor rojo que lo sigue.
 * Es decorativo: no recibe clics ni lo leen los lectores de pantalla.
 */
export function FondoVivo() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const brillo = useRef<HTMLDivElement>(null);
  const quieto = useSinMovimiento();

  useEffect(() => {
    if (!lienzo.current || !brillo.current) return;
    return crearFondo({ lienzo: lienzo.current, brillo: brillo.current, quieto });
  }, [quieto]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh overflow-hidden">
      <div className="fondo-luz fondo-luz-roja" />
      <div className="fondo-luz fondo-luz-blanca" />
      <canvas ref={lienzo} className="absolute inset-0 size-full" />
      <div ref={brillo} className="fondo-brillo" />
    </div>
  );
}
