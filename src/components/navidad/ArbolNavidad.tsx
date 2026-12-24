"use client";

import { useEffect, useRef, useState } from "react";
import { useSinGpu, useSinMovimiento } from "@/lib/medios";
import type { EscenaArbol } from "./escena-arbol";

interface Props {
  /** Avance de la impresión (de 0 a 1) según dónde esté la sección en la pantalla. */
  avance: () => number;
  alCambiar?: (capa: number, capas: number) => void;
}

/**
 * El arbolito 3D que se imprime con el scroll. Llena a su contenedor (que va `relative`).
 * La escena existe solo cerca de la pantalla: así en el inicio no quedan dos escenas 3D
 * prendidas a la vez. Sin placa de video va una foto de la misma escena, ya terminada.
 */
export function ArbolNavidad(props: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  const foto = useSinGpu();

  useEffect(() => {
    if (!caja.current || foto) return;
    // Si la página venía trabada llegan varios avisos juntos: vale el último.
    const observador = new IntersectionObserver((avisos) => setCerca(avisos.at(-1)!.isIntersecting), {
      rootMargin: "50% 0px",
    });
    observador.observe(caja.current);
    return () => observador.disconnect();
  }, [foto]);

  return (
    <div ref={caja} aria-hidden className="absolute inset-0">
      <picture>
        <source media="(max-aspect-ratio: 85/100)" srcSet="/navidad/arbol-celu.webp" />
        <img
          src="/navidad/arbol-compu.webp"
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 hidden size-full object-cover object-top [[data-gpu=no]_&]:block"
        />
      </picture>
      {cerca && !foto && <Lienzo {...props} />}
    </div>
  );
}

function Lienzo({ avance, alCambiar }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [cargada, setCargada] = useState(false);
  const quieto = useSinMovimiento();
  // Siempre las últimas funciones, sin volver a crear la escena.
  const funciones = useRef({ avance, alCambiar });
  useEffect(() => {
    funciones.current = { avance, alCambiar };
  });

  useEffect(() => {
    let cancelado = false;
    let cuadro = 0;
    let escena: EscenaArbol | undefined;

    const mover = () => {
      cuadro ||= requestAnimationFrame(() => {
        cuadro = 0;
        escena?.progreso(quieto ? 1 : funciones.current.avance());
      });
    };

    import("./escena-arbol")
      .then(({ crearArbol }) => {
        if (cancelado || !lienzo.current) return;
        escena = crearArbol({
          lienzo: lienzo.current,
          quieto,
          alCargar: () => setCargada(true),
          alCambiar: (capa, capas) => funciones.current.alCambiar?.(capa, capas),
        });
        mover();
      })
      .catch(() => {}); // Sin WebGL: queda el texto sobre el fondo.

    window.addEventListener("scroll", mover, { passive: true });
    window.addEventListener("resize", mover);
    return () => {
      cancelado = true;
      cancelAnimationFrame(cuadro);
      window.removeEventListener("scroll", mover);
      window.removeEventListener("resize", mover);
      escena?.destruir();
    };
  }, [quieto]);

  return (
    <canvas
      ref={lienzo}
      className="absolute inset-0 size-full touch-pan-y transition-opacity duration-700 ease-out"
      style={{ opacity: cargada ? 1 : 0 }}
    />
  );
}
