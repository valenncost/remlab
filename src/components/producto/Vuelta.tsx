"use client";

import { useEffect, useRef, useState } from "react";
import { useSinMovimiento } from "@/lib/medios";

/**
 * La pieza girando 360°. `ruta` es la dirección sin extensión: se ve el primer cuadro (WebP)
 * y el video se descarga y gira recién cuando está a la vista.
 * Con `arrastrable`, se la puede girar con el dedo o el mouse; al soltarla sigue sola.
 */
export function Vuelta({
  ruta,
  alt,
  prioridad = false,
  arrastrable = false,
}: {
  ruta: string;
  alt: string;
  prioridad?: boolean;
  arrastrable?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [rodando, setRodando] = useState(false);
  const sinMovimiento = useSinMovimiento();
  const agarre = useRef<{ x: number; tiempo: number; ancho: number } | null>(null);

  useEffect(() => {
    const el = video.current;
    if (!el || sinMovimiento) return;
    const observador = new IntersectionObserver(
      (avisos) => {
        if (avisos.at(-1)!.isIntersecting) el.play().catch(() => {}); // Sin permiso para reproducir: queda la imagen.
        else el.pause();
      },
      { threshold: 0.35 },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, [ruta, sinMovimiento]);

  const soltar = () => {
    if (!agarre.current) return;
    agarre.current = null;
    if (!sinMovimiento) video.current?.play().catch(() => {});
  };

  const encaje = arrastrable
    ? "object-contain lg:[mask-image:linear-gradient(90deg,transparent_calc(50%-min(50cqw,50cqh)),#000_calc(50%-min(50cqw,50cqh)+3rem),#000_calc(50%+min(50cqw,50cqh)-3rem),transparent_calc(50%+min(50cqw,50cqh)))]"
    : "object-cover";
  return (
    <div
      className={`absolute inset-0 ${arrastrable ? "[container-type:size] cursor-grab touch-pan-y select-none active:cursor-grabbing" : ""}`}
      onPointerDown={
        arrastrable
          ? (e) => {
              const el = video.current;
              if (!el) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              el.pause();
              agarre.current = { x: e.clientX, tiempo: el.currentTime, ancho: e.currentTarget.clientWidth };
            }
          : undefined
      }
      onPointerMove={
        arrastrable
          ? (e) => {
              const el = video.current;
              const a = agarre.current;
              if (!el || !a || !el.duration || el.seeking) return;
              // De lado a lado del cuadro, una vuelta entera.
              const t = a.tiempo + ((e.clientX - a.x) / a.ancho) * el.duration;
              el.currentTime = ((t % el.duration) + el.duration) % el.duration;
              setRodando(true);
            }
          : undefined
      }
      onPointerUp={arrastrable ? soltar : undefined}
      onPointerCancel={arrastrable ? soltar : undefined}
    >
      {/* En la ficha el cuadro puede no ser cuadrado: entra entera y el fondo se completa desenfocado, con los bordes fundidos. */}
      {arrastrable && (
        // eslint-disable-next-line @next/next/no-img-element -- la misma imagen, ya descargada
        <img
          src={`${ruta}.webp`}
          alt=""
          aria-hidden
          draggable={false}
          className="absolute inset-0 size-full scale-110 object-fill blur-2xl grayscale"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- primer cuadro del video, ya en WebP */}
      <img
        src={`${ruta}.webp`}
        alt={alt}
        loading={prioridad ? "eager" : "lazy"}
        fetchPriority={prioridad ? "high" : "auto"}
        decoding="async"
        draggable={false}
        // En la ficha los bordes son transparentes: el cuadro fijo se saca para que no asome detrás del video.
        className={`absolute inset-0 size-full ${encaje} ${arrastrable && rodando ? "opacity-0" : ""}`}
      />
      <video
        ref={video}
        src={`${ruta}.mp4`}
        muted
        loop
        playsInline
        preload={arrastrable ? "auto" : "none"}
        aria-hidden
        tabIndex={-1}
        onPlaying={() => setRodando(true)}
        className={`pointer-events-none absolute inset-0 size-full ${encaje} ${rodando ? "" : "opacity-0"}`}
      />
    </div>
  );
}
