"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Pintura } from "@/lib/pintura";
import { useSinMovimiento } from "@/lib/medios";

/** Lo mínimo que usamos de la API de <model-viewer>. */
interface ElementoVisor extends HTMLElement {
  model?: {
    materials: {
      name: string;
      pbrMetallicRoughness: { setBaseColorFactor(color: string): void };
      setEmissiveFactor(color: string): void;
    }[];
  };
  loaded: boolean;
}

// La librería (~1 MB) se pide una sola vez, recién cuando algún visor está por entrar en pantalla.
let libreria: Promise<void> | undefined;
function cargarLibreria() {
  libreria ??= import("@google/model-viewer").then(({ ModelViewerElement }) => {
    // Decodificador Draco servido desde el propio sitio.
    ModelViewerElement.dracoDecoderLocation = "/draco/";
  });
  return libreria;
}

/** Aplica los colores del producto a las partes del modelo, según el nombre de cada material. */
function pintar(visor: ElementoVisor, p: Pintura) {
  const lista = visor.model?.materials ?? [];
  const hayNombrados = lista.some((m) => m.name in p.materiales);
  for (const m of lista) {
    // Un modelo con otros nombres de material se pinta entero con el color único.
    const hex = p.materiales[m.name] ?? (hayNombrados ? undefined : p.materiales["filamento"]);
    if (hex) m.pbrMetallicRoughness.setBaseColorFactor(hex);
    if (p.emision && m.name === "luz") m.setEmissiveFactor(p.emision);
  }
}

interface Props {
  modelo: string;
  /** Imagen liviana que se ve mientras carga el 3D. */
  poster: string;
  alt: string;
  /** Colores de cada parte y brillo; salen de `pinturaDe()`. */
  pintura: Pintura;
  /** "tarjeta": sin controles, gira cuando `girando`. "producto": girar, zoom y AR. */
  modo: "tarjeta" | "producto";
  girando?: boolean;
  /** Contenido extra dentro del visor (por ejemplo, el botón de AR). */
  children?: ReactNode;
}

export function Visor3D({ modelo, poster, alt, pintura, modo, girando = false, children }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const visor = useRef<ElementoVisor>(null);
  const [lista, setLista] = useState(false);
  const [cargado, setCargado] = useState(false);
  const sinMovimiento = useSinMovimiento();
  const clave = JSON.stringify(pintura);

  // Monta el visor solo cuando se acerca a la pantalla.
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    let vivo = true;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) return;
        observador.disconnect();
        cargarLibreria()
          .then(() => vivo && setLista(true))
          .catch(() => {}); // Si falla, queda la imagen.
      },
      { rootMargin: "320px" },
    );
    observador.observe(el);
    return () => {
      vivo = false;
      observador.disconnect();
    };
  }, []);

  // Pinta el modelo al cargar y cada vez que cambia algo (color, luz).
  useEffect(() => {
    const el = visor.current;
    if (!lista || !el) return;
    const alCargar = () => {
      pintar(el, JSON.parse(clave) as Pintura);
      setCargado(true);
    };
    if (el.loaded) alCargar();
    el.addEventListener("load", alCargar);
    return () => el.removeEventListener("load", alCargar);
  }, [lista, clave]);

  const comunes = {
    ref: visor,
    src: modelo,
    alt,
    poster,
    loading: "eager",
    reveal: "auto",
    "environment-image": "neutral",
    exposure: "1.05",
    "shadow-intensity": "1",
    "shadow-softness": "0.9",
    "interaction-prompt": "none",
    "rotation-per-second": "26deg",
    "auto-rotate-delay": "0",
  };

  return (
    <div ref={caja} className="relative size-full">
      {/* eslint-disable-next-line @next/next/no-img-element -- portada liviana, ya optimizada en WebP */}
      <img
        src={poster}
        alt={lista ? "" : alt}
        aria-hidden={lista}
        loading="lazy"
        decoding="async"
        className={`pointer-events-none absolute inset-0 size-full object-contain transition-opacity duration-500 ease-out ${
          cargado ? "opacity-0" : "opacity-100"
        }`}
      />
      {lista &&
        (modo === "tarjeta" ? (
          <model-viewer
            {...comunes}
            camera-orbit="-32deg 70deg auto"
            auto-rotate={girando && !sinMovimiento ? "" : undefined}
            class="pointer-events-none"
          />
        ) : (
          <model-viewer
            {...comunes}
            camera-controls=""
            touch-action="pan-y"
            camera-orbit="-32deg 70deg auto"
            min-camera-orbit="auto 15deg auto"
            max-camera-orbit="auto 105deg auto"
            auto-rotate={sinMovimiento ? undefined : ""}
            auto-rotate-delay="2500"
            interpolation-decay="90"
            ar=""
            ar-modes="webxr scene-viewer quick-look"
            ar-scale="fixed"
            ar-placement="floor"
          >
            {children}
          </model-viewer>
        ))}
    </div>
  );
}
