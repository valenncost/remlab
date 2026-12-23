"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSinGpu, useSinMovimiento } from "@/lib/medios";
import type { Escena, EstadoImpresion } from "./escena-impresora";

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const TEXTO_FASE: Record<EstadoImpresion["fase"], string> = {
  espera: "En pausa",
  imprime: "Imprimiendo",
  lista: "Logo listo",
};

/**
 * Inicio: una impresora 3D fabrica el logo de REMLAB capa por capa a medida
 * que se baja con el scroll. Los productos vienen después, más abajo.
 */
export function HeroImpresion({ frase }: { frase: string }) {
  const pista = useRef<HTMLElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const escena = useRef<Escena | null>(null);
  const bloques = useRef<(HTMLDivElement | null)[]>([]);
  const capaRef = useRef<HTMLSpanElement>(null);
  const porcentajeRef = useRef<HTMLSpanElement>(null);
  const faseRef = useRef<HTMLSpanElement>(null);
  const barraRef = useRef<HTMLSpanElement>(null);
  const sombraRef = useRef<HTMLDivElement>(null);

  const [cargada, setCargada] = useState(false);
  const quieto = useSinMovimiento();
  // Sin placa de video la escena 3D traba la página: va una foto de la impresora con el logo listo.
  const foto = useSinGpu();

  useEffect(() => {
    let cancelado = false;
    let cuadro = 0;

    const alScroll = () => {
      if (cuadro) return;
      cuadro = requestAnimationFrame(() => {
        cuadro = 0;
        const seccion = pista.current;
        if (!seccion) return;
        const caja = seccion.getBoundingClientRect();
        const recorrido = caja.height - window.innerHeight;
        const p = quieto ? 0.8 : recorrido > 0 ? Math.min(1, Math.max(0, -caja.top / recorrido)) : 0;
        escena.current?.progreso(p);

        // Cada bloque de texto entra y sale en su tramo del scroll.
        const opacidades = quieto
          ? [1, 0, 0]
          : [
              1 - suave(0.04, 0.12, p),
              suave(0.18, 0.27, p) * (1 - suave(0.6, 0.69, p)),
              suave(0.86, 0.94, p),
            ];
        // De cerca el gabinete claro queda detrás del texto: esta sombra lo tapa.
        if (sombraRef.current) sombraRef.current.style.opacity = String(Math.max(opacidades[1], opacidades[2]));
        bloques.current.forEach((bloque, i) => {
          if (!bloque) return;
          const o = opacidades[i];
          bloque.style.opacity = String(o);
          bloque.style.transform = `translate3d(0, ${(1 - o) * (i === 0 ? -18 : 18)}px, 0)`;
          bloque.inert = o < 0.5;
        });
      });
    };

    const cargarEscena = foto ? Promise.reject(new Error("sin placa de video")) : import("./escena-impresora");
    cargarEscena
      .then(({ crearEscena }) => {
        if (cancelado || !lienzo.current) return;
        escena.current = crearEscena({
          lienzo: lienzo.current,
          quieto,
          alCargar: () => setCargada(true),
          alCambiar: ({ capa, capas, fase }) => {
            if (capaRef.current) {
              capaRef.current.textContent = `${String(capa).padStart(2, "0")} / ${capas}`;
            }
            if (porcentajeRef.current) {
              porcentajeRef.current.textContent = `${Math.round((capa / capas) * 100)} %`;
            }
            if (faseRef.current) faseRef.current.textContent = TEXTO_FASE[fase];
            if (barraRef.current) barraRef.current.style.transform = `scaleX(${capa / capas})`;
          },
        });
        alScroll();
      })
      .catch(() => setCargada(true)); // Sin WebGL o sin placa de video: queda la foto o el texto sobre el fondo.

    window.addEventListener("scroll", alScroll, { passive: true });
    window.addEventListener("resize", alScroll);
    alScroll();

    return () => {
      cancelado = true;
      cancelAnimationFrame(cuadro);
      window.removeEventListener("scroll", alScroll);
      window.removeEventListener("resize", alScroll);
      escena.current?.destruir();
      escena.current = null;
    };
  }, [quieto, foto]);

  const estilo = (orden: number) => ({ "--orden": orden }) as React.CSSProperties;

  return (
    <section
      ref={pista}
      // Fondo propio y opaco: tapa el fondo animado de la tienda, que se pausa mientras tanto.
      data-tapa-fondo
      className={quieto ? "relative h-svh bg-fondo" : "relative h-[260svh] bg-fondo"}
      aria-label="Así se fabrica una pieza en REMLAB"
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* Luz del taller: rojo de la marca a un lado, blanca al otro */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60%_55%_at_78%_30%,rgb(255_255_255/0.06),transparent_70%),radial-gradient(45%_50%_at_38%_26%,rgb(229_38_43/0.1),transparent_70%)]"
        />
        {/* La foto va siempre en el HTML y la muestra el CSS cuando el script del layout marcó
            html[data-gpu=no]: así se pide apenas carga la página, sin esperar al JavaScript. */}
        <picture>
          <source media="(max-aspect-ratio: 85/100)" srcSet="/marca/impresora-celu.webp" />
          <img
            src="/marca/impresora-compu.webp"
            alt=""
            aria-hidden
            decoding="async"
            className="absolute inset-0 hidden size-full object-cover [[data-gpu=no]_&]:block"
          />
        </picture>
        <canvas
          ref={lienzo}
          aria-hidden
          className="absolute inset-0 size-full touch-pan-y transition-opacity duration-700 ease-out"
          style={{ opacity: cargada ? 1 : 0 }}
        />
        {/* Sombra para que el texto de abajo siempre se lea sobre la escena */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-linear-to-t from-fondo via-fondo/75 to-transparent md:h-full md:w-[58%] md:bg-linear-to-r md:from-fondo/90 md:via-fondo/40"
        />

        <div
          ref={sombraRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-[linear-gradient(to_top,var(--color-fondo)_62%,transparent)] opacity-0 md:h-full md:w-[62%] md:bg-[linear-gradient(to_right,var(--color-fondo)_38%,transparent)]"
        />

        {/* Tablero de la impresión (con la foto no hay impresión que contar) */}
        <div
          hidden={foto}
          aria-hidden
          className="dato pointer-events-none absolute top-[calc(var(--alto-header)+0.75rem)] left-5 flex flex-col items-start gap-1.5 rounded-lg bg-fondo/80 px-3 py-2.5 text-tinta-2 backdrop-blur-sm md:top-auto md:right-10 md:bottom-10 md:left-auto md:items-end"
        >
          <span ref={faseRef} className="text-tinta">
            En pausa
          </span>
          <span>
            Capa <span ref={capaRef} className="text-tinta">00 / 72</span>
          </span>
          <span className="block h-px w-36 bg-linea">
            <span ref={barraRef} className="block h-px origin-left scale-x-0 bg-rojo-vivo" />
          </span>
          <span ref={porcentajeRef}>0 %</span>
        </div>

        <div className="ancho pointer-events-none absolute inset-x-0 bottom-0 h-full">
          {/* 1. La frase */}
          <div
            ref={(el) => {
              bloques.current[0] = el;
            }}
            className="pointer-events-auto absolute bottom-8 left-5 right-5 will-change-transform md:bottom-14 md:left-10 md:right-auto md:max-w-[38rem]"
          >
            <h1 className="titular titular-xl entra max-w-[11ch]">{frase}</h1>
            <p className="entra mt-5 max-w-[30rem] text-[1.0625rem] text-tinta-2 md:text-lg" style={estilo(1)}>
              Piezas impresas en 3D, en stock o hechas a tu medida, con envío o retiro en persona.
            </p>
            <div className="entra mt-7 flex flex-col gap-3 xs:flex-row" style={estilo(2)}>
              <Link href="/catalogo" className="boton boton-rojo">
                Ver el catálogo
              </Link>
              <Link href="/personalizados" className="boton boton-linea">
                Pedir una pieza a medida
              </Link>
            </div>
            {!quieto && !foto && (
              <p className="dato entra mt-7 flex items-center gap-3 text-tinta-2" style={estilo(3)}>
                <span aria-hidden className="relative block h-7 w-px overflow-hidden bg-linea">
                  <span className="absolute inset-x-0 top-0 h-3 animate-[bajar_1.8s_var(--ease-ida-vuelta)_infinite] bg-tinta" />
                </span>
                Bajá y mirá cómo se imprime
              </p>
            )}
          </div>

          {/* 2. Mientras imprime */}
          <div
            ref={(el) => {
              bloques.current[1] = el;
            }}
            inert
            className="pointer-events-auto absolute bottom-10 left-5 right-5 opacity-0 will-change-transform md:bottom-14 md:left-10 md:right-auto md:max-w-[30rem]"
          >
            <h2 className="titular titular-l">Cada pieza nace capa por capa</h2>
            <p className="mt-4 text-[1.0625rem] text-tinta-2 md:text-lg">
              El pico deposita el plástico fundido, una capa sobre la otra, hasta que aparece la
              pieza. Lo que acá pasa con tu scroll, en el taller lleva horas.
            </p>
          </div>

          {/* 3. El logo terminado */}
          <div
            ref={(el) => {
              bloques.current[2] = el;
            }}
            inert
            className="pointer-events-auto absolute bottom-8 left-5 right-5 opacity-0 will-change-transform md:bottom-14 md:left-10 md:right-auto md:max-w-[30rem]"
          >
            <h2 className="titular titular-l">Recién salido de la impresora</h2>
            <p className="mt-3 text-[1.0625rem] text-tinta-2 md:text-lg">
              {foto ? "" : "Arrastralo para girarlo. "}Así fabricamos cada pieza: las nuestras y la que nos pidas.
            </p>
            <div className="mt-6 flex flex-col gap-3 xs:flex-row xs:items-center">
              <Link
                href="/#piezas"
                onClick={(e) => {
                  // Baja suave a "Piezas estrella" (con "reducir movimiento" salta directo).
                  const seccion = document.getElementById("piezas");
                  if (!seccion) return;
                  e.preventDefault();
                  seccion.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
                  history.replaceState(null, "", "/#piezas");
                }}
                className="boton boton-rojo"
              >
                Ver las piezas
              </Link>
              <Link href="/personalizados" className="boton boton-linea">
                Pedir una pieza a medida
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
