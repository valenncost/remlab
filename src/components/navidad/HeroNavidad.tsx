"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useSinGpu, useSinMovimiento } from "@/lib/medios";
import { ArbolNavidad } from "./ArbolNavidad";

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Entrada de /navidad: el arbolito se imprime mientras se baja y al final se prende. */
export function HeroNavidad({ whatsapp }: { whatsapp: string }) {
  const pista = useRef<HTMLElement>(null);
  const bloques = useRef<(HTMLDivElement | null)[]>([]);
  const capaRef = useRef<HTMLSpanElement>(null);
  const tableroRef = useRef<HTMLDivElement>(null);
  const barraRef = useRef<HTMLSpanElement>(null);
  const sinMovimiento = useSinMovimiento();
  const foto = useSinGpu();
  // Quieto: el árbol ya está terminado, así que alcanza con una pantalla.
  const quieto = sinMovimiento || foto;

  const avance = () => {
    const caja = pista.current?.getBoundingClientRect();
    if (!caja) return 0;
    const recorrido = caja.height - window.innerHeight;
    return recorrido > 0 ? Math.min(1, Math.max(0, -caja.top / recorrido)) : 0;
  };

  useEffect(() => {
    let cuadro = 0;
    const mover = () => {
      cuadro ||= requestAnimationFrame(() => {
        cuadro = 0;
        const p = avance();
        const opacidades = quieto ? [1, 0] : [1 - suave(0.16, 0.28, p), suave(0.8, 0.92, p)];
        // Con el árbol terminado no hay más capas que contar.
        if (tableroRef.current) tableroRef.current.style.opacity = String(1 - suave(0.68, 0.76, p));
        bloques.current.forEach((bloque, i) => {
          if (!bloque) return;
          const o = opacidades[i];
          bloque.style.opacity = String(o);
          bloque.style.transform = `translate3d(0, ${(1 - o) * (i === 0 ? -18 : 18)}px, 0)`;
          bloque.inert = o < 0.5;
        });
      });
    };
    mover();
    window.addEventListener("scroll", mover, { passive: true });
    window.addEventListener("resize", mover);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener("scroll", mover);
      window.removeEventListener("resize", mover);
    };
  }, [quieto]);

  const estilo = (orden: number) => ({ "--orden": orden }) as React.CSSProperties;

  return (
    <section
      ref={pista}
      data-tapa-fondo
      className={quieto ? "relative h-svh bg-fondo" : "relative h-[260svh] bg-fondo"}
      aria-label="Navidad en REMLAB"
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        <ArbolNavidad
          avance={avance}
          alCambiar={(capa, capas) => {
            if (capaRef.current) capaRef.current.textContent = `${String(capa).padStart(3, "0")} / ${capas}`;
            if (barraRef.current) barraRef.current.style.transform = `scaleX(${capa / capas})`;
          }}
        />
        {/* Sombra para que el texto se lea sobre la escena */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-linear-to-t from-fondo from-45% via-fondo/80 via-70% to-transparent md:h-full md:w-[52%] md:bg-linear-to-r md:from-fondo/85 md:from-0% md:via-fondo/40"
        />

        <div
          ref={tableroRef}
          hidden={quieto}
          aria-hidden
          className="dato pointer-events-none absolute top-[calc(var(--alto-header)+0.75rem)] left-5 flex flex-col items-start gap-1.5 rounded-lg bg-fondo/80 px-3 py-2.5 text-tinta-2 md:top-auto md:right-10 md:bottom-10 md:left-auto md:items-end"
        >
          <span>
            Capa <span ref={capaRef} className="text-tinta">000 / 120</span>
          </span>
          <span className="block h-px w-36 bg-linea">
            <span ref={barraRef} className="block h-px origin-left scale-x-0 bg-rojo-vivo" />
          </span>
        </div>

        <div className="ancho pointer-events-none absolute inset-0">
          <div
            ref={(el) => {
              bloques.current[0] = el;
            }}
            className="pointer-events-auto absolute right-5 bottom-8 left-5 will-change-transform md:right-auto md:bottom-14 md:left-10 md:max-w-[38rem]"
          >
            <h1 className="titular titular-xl entra">
              Navidad <span className="text-rojo-vivo">recién impresa</span>
            </h1>
            <p className="entra mt-5 max-w-[30rem] text-[1.0625rem] text-tinta-2 md:text-lg" style={estilo(1)}>
              Gnomos, arbolitos y adornos para colgar, hechos en 3D capa por capa.
            </p>
            <div className="entra mt-7 flex flex-col gap-3 xs:flex-row" style={estilo(2)}>
              <Link href="#piezas-navidad" className="boton boton-rojo">
                Ver las piezas
              </Link>
            </div>
            {!quieto && (
              <p className="dato entra mt-7 flex items-center gap-3 text-tinta-2" style={estilo(3)}>
                <span aria-hidden className="relative block h-7 w-px overflow-hidden bg-linea">
                  <span className="absolute inset-x-0 top-0 h-3 animate-[bajar_1.8s_var(--ease-ida-vuelta)_infinite] bg-tinta" />
                </span>
                Bajá y mirá cómo se arma el árbol
              </p>
            )}
          </div>

          <div
            ref={(el) => {
              bloques.current[1] = el;
            }}
            inert
            className="pointer-events-auto absolute right-5 bottom-8 left-5 opacity-0 will-change-transform md:right-auto md:bottom-14 md:left-10 md:max-w-[30rem]"
          >
            <h2 className="titular titular-l">Ya está el árbol. Ahora elegí lo tuyo</h2>
            <p className="mt-4 text-[1.0625rem] text-tinta-2 md:text-lg">
              Todo se imprime a pedido. Escribinos y te decimos para cuándo lo tenés.
            </p>
            <div className="mt-6 flex flex-col gap-3 xs:flex-row">
              <Link href="#piezas-navidad" className="boton boton-rojo">
                Ver las piezas
              </Link>
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="boton boton-linea">
                Consultar por WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
