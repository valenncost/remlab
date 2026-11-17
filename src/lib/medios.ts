"use client";

import { useSyncExternalStore } from "react";

const CONSULTA = "(prefers-reduced-motion: reduce)";

function suscribir(avisar: () => void) {
  const medio = window.matchMedia(CONSULTA);
  medio.addEventListener("change", avisar);
  return () => medio.removeEventListener("change", avisar);
}

/** `true` si la persona pidió reducir el movimiento en su sistema. */
export function useSinMovimiento(): boolean {
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(CONSULTA).matches,
    () => false,
  );
}

const sinGpu = () => document.documentElement.dataset.gpu === "no";

/**
 * `true` si el navegador dibuja por software (sin placa de video). Lo decide un script
 * del layout antes de pintar (ver DETECTAR_GPU en src/app/layout.tsx).
 */
export function useSinGpu(): boolean {
  return useSyncExternalStore(
    () => () => {},
    sinGpu,
    () => false,
  );
}
