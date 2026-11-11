"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SelectorColor } from "@/components/visor/SelectorColor";
import { useSinMovimiento } from "@/lib/medios";
import type { ColorDeProducto } from "@/lib/catalogo";
import type { Escena, EstadoImpresion } from "./escena-impresora";

export interface PiezaDelInicio {
  slug: string;
  codigo: string;
  nombre: string;
  precio: string;
  medidas: string;
  modelo: string;
  colores: ColorDeProducto[];
}

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Minutos de impresión por capa, para el reloj del timelapse. */
const MINUTOS_POR_CAPA = 0.62;

function reloj(capa: number) {
  const minutos = Math.round(capa * MINUTOS_POR_CAPA);
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

const TEXTO_FASE: Record<EstadoImpresion["fase"], string> = {
  espera: "En pausa",
  imprime: "Imprimiendo",
  lista: "Pieza lista",
};

export function HeroImpresion({ frase, pieza }: { frase: string; pieza: PiezaDelInicio }) {
  const pista = useRef<HTMLElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const escena = useRef<Escena | null>(null);
  const bloques = useRef<(HTMLDivElement | null)[]>([]);
  const capaRef = useRef<HTMLSpanElement>(null);
  const relojRef = useRef<HTMLSpanElement>(null);
  const faseRef = useRef<HTMLSpanElement>(null);
  const barraRef = useRef<HTMLSpanElement>(null);

  const [color, setColor] = useState(pieza.colores[0]);
  const [cargada, setCargada] = useState(false);
  const quieto = useSinMovimiento();

  useEffect(() => {
    const sinMovimiento = quieto;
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
        const p = sinMovimiento
          ? 0.8
          : recorrido > 0
            ? Math.min(1, Math.max(0, -caja.top / recorrido))
            : 0;
        escena.current?.progreso(p);

        // Cada bloque de texto entra y sale en su tramo del scroll.
        const opacidades = sinMovimiento
          ? [1, 0, 0]
          : [
              1 - suave(0.035, 0.11, p),
              suave(0.17, 0.25, p) * (1 - suave(0.6, 0.69, p)),
              suave(0.86, 0.94, p),
            ];
        bloques.current.forEach((bloque, i) => {
          if (!bloque) return;
          const o = opacidades[i];
          bloque.style.opacity = String(o);
          bloque.style.transform = `translate3d(0, ${(1 - o) * (i === 0 ? -18 : 18)}px, 0)`;
          bloque.inert = o < 0.5;
        });
      });
    };

    import("./escena-impresora")
      .then(({ crearEscena }) => {
        if (cancelado || !lienzo.current) return;
        escena.current = crearEscena({
          lienzo: lienzo.current,
          modelo: pieza.modelo,
          color: pieza.colores[0].hex,
          quieto: sinMovimiento,
          alCargar: () => setCargada(true),
          alCambiar: ({ capa, capas, fase }) => {
            if (capaRef.current) {
              capaRef.current.textContent = `${String(capa).padStart(3, "0")} / ${capas}`;
            }
            if (relojRef.current) relojRef.current.textContent = `${reloj(capa)} h`;
            if (faseRef.current) faseRef.current.textContent = TEXTO_FASE[fase];
            if (barraRef.current) barraRef.current.style.transform = `scaleX(${capa / capas})`;
          },
        });
        alScroll();
      })
      .catch(() => setCargada(true)); // Sin WebGL: queda el texto sobre el fondo.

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
  }, [pieza.modelo, pieza.colores, quieto]);

  const elegirColor = (nuevo: ColorDeProducto) => {
    setColor(nuevo);
    escena.current?.color(nuevo.hex);
  };

  return (
    <section
      ref={pista}
      className={quieto ? "relative h-svh" : "relative h-[400svh]"}
      aria-label="Así se imprime una pieza"
    >
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* Luz del taller: rojo a un lado, azul al otro */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60%_55%_at_78%_38%,rgb(47_107_255/0.13),transparent_70%),radial-gradient(45%_50%_at_38%_30%,rgb(229_38_43/0.09),transparent_70%)]"
        />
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

        {/* Tablero de la impresión */}
        <div
          aria-hidden
          className="dato pointer-events-none absolute top-[calc(var(--alto-header)+0.75rem)] right-5 flex flex-col items-end gap-1.5 text-tinta-2 md:top-auto md:right-10 md:bottom-10"
        >
          <span ref={faseRef} className="text-tinta">
            En pausa
          </span>
          <span>
            Capa <span ref={capaRef} className="text-tinta">000 / 000</span>
          </span>
          <span className="block h-px w-36 bg-linea">
            <span ref={barraRef} className="block h-px origin-left scale-x-0 bg-azul-claro" />
          </span>
          <span ref={relojRef}>00:00 h</span>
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
            <p className="entra mt-5 max-w-[30rem] text-[1.0625rem] text-tinta-2 md:text-lg" style={{ "--orden": 1 } as React.CSSProperties}>
              Piezas impresas en 3D, en stock o hechas a tu medida. Girala, elegí el color y mirala
              en tu casa antes de pedirla.
            </p>
            <div className="entra mt-7 flex flex-col gap-3 xs:flex-row" style={{ "--orden": 2 } as React.CSSProperties}>
              <Link href="/catalogo" className="boton boton-rojo">
                Ver el catálogo
              </Link>
              <Link href="/personalizados" className="boton boton-linea">
                Pedir una pieza a medida
              </Link>
            </div>
            {!quieto && (
              <p className="dato entra mt-7 flex items-center gap-3 text-tinta-2" style={{ "--orden": 3 } as React.CSSProperties}>
                <span aria-hidden className="relative block h-7 w-px overflow-hidden bg-linea">
                  <span className="absolute inset-x-0 top-0 h-3 animate-[bajar_1.8s_var(--ease-ida-vuelta)_infinite] bg-tinta" />
                </span>
                Bajá para imprimirla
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
              El pico deposita un hilo de plástico de 0,2 mm, una vuelta sobre la otra. Lo que acá
              pasa con tu scroll, en el taller lleva horas.
            </p>
          </div>

          {/* 3. La pieza terminada */}
          <div
            ref={(el) => {
              bloques.current[2] = el;
            }}
            inert
            className="pointer-events-auto absolute bottom-8 left-5 right-5 opacity-0 will-change-transform md:bottom-14 md:left-10 md:right-auto md:max-w-[30rem]"
          >
            <p className="dato text-tinta-2">{pieza.codigo}</p>
            <h2 className="titular titular-l mt-2">{pieza.nombre}</h2>
            <p className="mt-3 text-[1.0625rem] text-tinta-2 md:text-lg">
              Recién salida. Arrastrala para girarla y probá otro color.
            </p>
            <div className="mt-5">
              <SelectorColor
                nombre="color-inicio"
                colores={pieza.colores}
                elegido={color.id}
                alElegir={elegirColor}
              />
            </div>
            <div className="mt-6 flex flex-col gap-3 xs:flex-row xs:items-center">
              <Link href={`/producto/${pieza.slug}?color=${color.id}`} className="boton boton-rojo">
                Ver esta pieza · {pieza.precio}
              </Link>
              <Link href="/catalogo" className="boton boton-linea">
                Ver todo el catálogo
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
