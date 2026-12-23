"use client";

// Un viaje corto entre estrellas al pasar de una sección a otra de la tienda. Va en tres tiempos,
// para que la sección nueva se vea recién cuando el viaje termina:
//   1. ida: el negro con estrellas tapa del todo la sección donde estabas;
//   2. cambio: con todo tapado se navega, y el viaje sigue hasta que la nueva está puesta;
//   3. llegada: el negro se va y aparece la nueva.
// No aparece con "reducir movimiento", sin placa de video ni con el fondo en "quieto", y nunca deja la pantalla tapada:
// si la página tarda, a los ESPERA_MAXIMA se abre igual.
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useSinGpu, useSinMovimiento } from "@/lib/medios";

const IDA = 190;
const LLEGADA = 260;
/** Lo mínimo que se viaja con la pantalla tapada, aunque la página nueva ya esté. */
const VIAJE_MINIMO = 90;
const ESPERA_MAXIMA = 2500;
/** Cuadros que se le dan a la sección nueva para pintarse antes de mostrarla. */
const CUADROS_PARA_PINTAR = 3;

interface Estrella {
  angulo: number;
  radio: number;
  /** Profundidad: 1 es lejos, 0 es encima tuyo. */
  z: number;
  ancho: number;
  roja: boolean;
}

const nuevaEstrella = (z = 1): Estrella => ({
  angulo: Math.random() * Math.PI * 2,
  radio: 0.05 + Math.random() * 0.5,
  z,
  ancho: 0.8 + Math.random() * 1.6,
  roja: Math.random() < 0.22,
});

export function ViajeEstelar() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const router = useRouter();
  const sinMovimiento = useSinMovimiento();
  const sinGpu = useSinGpu();
  const apagado = sinMovimiento || sinGpu;

  useEffect(() => {
    const c = lienzo.current;
    const g = c?.getContext("2d");
    if (apagado || !c || !g) return;
    let cuadro = 0;
    let viajando = false;

    const direccion = () => window.location.pathname + window.location.search;

    const viajar = (cambiar: () => void, cambiaDePagina: boolean) => {
      viajando = true;
      const ancho = window.innerWidth;
      const alto = window.innerHeight;
      // A resolución simple: son rayas en movimiento, no se nota y pesa mucho menos.
      c.width = ancho;
      c.height = alto;
      c.style.display = "block";
      const cx = ancho / 2;
      const cy = alto / 2;
      const alcance = Math.hypot(cx, cy);
      const estrellas = Array.from({ length: ancho < 768 ? 110 : 200 }, () => nuevaEstrella(0.25 + Math.random() * 0.75));
      const origen = direccion();
      let inicio = 0;
      let anterior = 0;
      let cambio = 0;
      let llegada = 0;
      let pintados = 0;

      const dibujar = (ahora: number) => {
        inicio ||= ahora;
        const paso = anterior ? Math.min(50, ahora - anterior) : 0;
        anterior = ahora;

        let velo = Math.min(1, (ahora - inicio) / IDA);
        velo = 1 - (1 - velo) ** 2;
        if (llegada) {
          const t = (ahora - llegada) / LLEGADA;
          if (t >= 1) {
            c.style.display = "none";
            viajando = false;
            return;
          }
          velo = 1 - t * t * (3 - 2 * t);
        }

        g.clearRect(0, 0, ancho, alto);
        g.fillStyle = `rgb(9 10 12 / ${velo})`;
        g.fillRect(0, 0, ancho, alto);
        g.lineCap = "round";
        // Arranca despacio y acelera: con la pantalla tapada va a fondo.
        const velocidad = 0.0006 + 0.0032 * velo;
        for (let i = 0; i < estrellas.length; i++) {
          const e = estrellas[i];
          e.z -= velocidad * paso * (0.35 + e.z);
          const lejos = (e.radio / Math.max(0.02, e.z)) * alcance * 0.42;
          if (e.z <= 0.02 || lejos > alcance * 1.5) {
            estrellas[i] = nuevaEstrella();
            continue;
          }
          const cerca = (e.radio / (e.z * (1 + 0.5 * velo) + 0.02)) * alcance * 0.42;
          const x = Math.cos(e.angulo);
          const y = Math.sin(e.angulo);
          // Las que recién nacen, al fondo, entran de a poco.
          const luz = velo * Math.min(1, (1.05 - e.z) * 4);
          g.strokeStyle = e.roja ? `rgb(244 57 62 / ${luz})` : `rgb(242 240 234 / ${0.9 * luz})`;
          g.lineWidth = Math.min(3.5, (e.ancho * 0.45) / e.z);
          g.beginPath();
          g.moveTo(cx + x * cerca, cy + y * cerca);
          g.lineTo(cx + x * lejos, cy + y * lejos);
          g.stroke();
        }

        if (!cambio && ahora - inicio >= IDA) {
          // Este cuadro ya sale tapado entero: recién en el que sigue se cambia de sección.
          cambio = ahora;
          requestAnimationFrame(cambiar);
        } else if (cambio && !llegada) {
          if (!cambiaDePagina || direccion() !== origen) pintados++;
          const lista = pintados >= CUADROS_PARA_PINTAR && ahora - cambio >= VIAJE_MINIMO;
          if (lista || ahora - cambio > ESPERA_MAXIMA) llegada = ahora;
        }
        cuadro = requestAnimationFrame(dibujar);
      };
      cuadro = requestAnimationFrame(dibujar);
    };

    const alTocar = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download")) return;
      if (link.target === "_blank" || link.hash === "#contenido" || link.origin !== window.location.origin) return;

      // Si el fondo ya bajó a "quieto", la compu no llega a dibujar esto fluido.
      if (document.querySelector('.fondo-vivo[data-nivel="2"]')) return;

      const mismaPagina = link.pathname === window.location.pathname;
      // Los filtros del catálogo cambian la lista ahí nomás: no es ir a otra sección.
      if (mismaPagina && link.search !== window.location.search) return;
      if (mismaPagina && !link.hash && window.scrollY < 40) return;

      // La navegación la hace el viaje cuando ya está todo tapado, no el link.
      e.preventDefault();
      if (viajando) return;
      const destino = link.pathname + link.search + link.hash;
      const ancla = decodeURIComponent(link.hash.slice(1));
      viajar(() => {
        if (!mismaPagina) return router.push(destino);
        const seccion = ancla ? document.getElementById(ancla) : null;
        if (seccion) seccion.scrollIntoView({ behavior: "instant", block: "start" });
        else window.scrollTo({ top: 0, behavior: "instant" });
        window.history.replaceState(null, "", destino);
      }, !mismaPagina);
    };
    document.addEventListener("click", alTocar, true);
    return () => {
      document.removeEventListener("click", alTocar, true);
      cancelAnimationFrame(cuadro);
      c.style.display = "none";
    };
  }, [apagado, router]);

  return <canvas ref={lienzo} aria-hidden className="fixed inset-0 z-[70] hidden h-full w-full" />;
}
