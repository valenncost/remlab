/**
 * Fondo de la tienda: un campo de puntitos blancos y rojos que flotan despacio detrás
 * del contenido. Con mouse, los puntos cercanos se corren del cursor, se encienden y
 * se unen con líneas rojas; el campo entero acompaña apenas al cursor y al scroll.
 *
 * Es un lienzo 2D (no WebGL) con pocas formas por cuadro, para que no le pese a las
 * placas de video integradas. No dibuja mientras la impresora del inicio tapa la pantalla.
 */

type Punto = {
  x: number;
  y: number;
  /** Profundidad, de 0,35 (lejos) a 1 (cerca): define tamaño, brillo y cuánto se mueve. */
  z: number;
  radio: number;
  alfa: number;
  fase: number;
  ritmo: number;
  rojo: boolean;
  cruz: boolean;
  vx: number;
  vy: number;
  /** Corrimiento que le da el cursor, y su velocidad. */
  dx: number;
  dy: number;
  ex: number;
  ey: number;
  /** Dónde quedó dibujado y cuán cerca del cursor está (0 a 1), para las líneas. */
  px: number;
  py: number;
  cerca: number;
};

const BLANCO = "242 240 234";
const ROJO = "244 57 62";
const RADIO_CURSOR = 170;
const LARGO_LINEA = 120;
const MARGEN = 24;

export function crearFondo({
  lienzo,
  brillo,
  quieto,
}: {
  lienzo: HTMLCanvasElement;
  brillo: HTMLElement;
  quieto: boolean;
}): () => void {
  const lapiz = lienzo.getContext("2d");
  if (!lapiz) return () => {};
  const ctx = lapiz;

  let ancho = 0;
  let alto = 0;
  let puntos: Punto[] = [];
  let cuadro = 0;
  let anterior = 0;
  let vuelta = 0;
  let tapado = false;

  // Cursor: dónde está, dónde lo seguimos (suavizado) y cuánto "pesa" (0 si no hay mouse).
  const cursor = { x: 0, y: 0, sx: 0, sy: 0, bx: 0, by: 0, activo: false, peso: 0, ultimo: 0 };

  const azar = (min: number, max: number) => min + Math.random() * (max - min);

  function sembrar() {
    const cantidad = Math.round(Math.min(140, Math.max(40, (ancho * alto) / 8000)));
    puntos = Array.from({ length: cantidad }, () => {
      const z = azar(0.35, 1);
      return {
        x: azar(-MARGEN, ancho + MARGEN),
        y: azar(-MARGEN, alto + MARGEN),
        z,
        radio: azar(0.7, 1.9) * z,
        alfa: azar(0.4, 1) * z,
        fase: azar(0, Math.PI * 2),
        ritmo: azar(0.4, 1.5),
        rojo: Math.random() < 0.26,
        cruz: Math.random() < 0.12,
        vx: azar(-5, 5) * z,
        vy: azar(-7, -1.5) * z,
        dx: 0,
        dy: 0,
        ex: 0,
        ey: 0,
        px: 0,
        py: 0,
        cerca: 0,
      };
    });
  }

  function medir() {
    const caja = lienzo.getBoundingClientRect();
    const nuevoAncho = Math.round(caja.width);
    const nuevoAlto = Math.round(caja.height);
    if (!nuevoAncho || !nuevoAlto || (nuevoAncho === ancho && nuevoAlto === alto)) return;
    ancho = nuevoAncho;
    alto = nuevoAlto;
    const densidad = Math.min(window.devicePixelRatio || 1, 1.5);
    lienzo.width = Math.round(ancho * densidad);
    lienzo.height = Math.round(alto * densidad);
    ctx.setTransform(densidad, 0, 0, densidad, 0, 0);
    sembrar();
    if (quieto) dibujar(0, 0);
  }

  /** ¿La impresora del inicio ocupa toda la pantalla? Entonces el fondo no se ve. */
  function revisarTapa() {
    const tapa = document.querySelector("[data-tapa-fondo]");
    if (!tapa) {
      tapado = false;
      return;
    }
    const caja = tapa.getBoundingClientRect();
    tapado = caja.top <= 0 && caja.bottom >= window.innerHeight;
  }

  function dibujar(t: number, dt: number) {
    ctx.clearRect(0, 0, ancho, alto);
    const scroll = window.scrollY;
    const altoVuelta = alto + MARGEN * 2;
    const anchoVuelta = ancho + MARGEN * 2;
    const corridaX = (cursor.sx - ancho / 2) * -0.035 * cursor.peso;
    const corridaY = (cursor.sy - alto / 2) * -0.035 * cursor.peso;
    const freno = Math.exp(-dt * 5);
    const cercanos: Punto[] = [];

    for (const p of puntos) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < -MARGEN) p.x += anchoVuelta;
      else if (p.x > ancho + MARGEN) p.x -= anchoVuelta;
      if (p.y < -MARGEN) p.y += altoVuelta;

      // Al bajar con el scroll los puntos suben más lento que la página: da profundidad.
      const yBase = p.y - scroll * 0.07 * p.z;
      const y0 = ((((yBase + MARGEN) % altoVuelta) + altoVuelta) % altoVuelta) - MARGEN;
      let x = p.x + corridaX * p.z + p.dx;
      let y = y0 + corridaY * p.z + p.dy;

      let cerca = 0;
      if (cursor.peso > 0.01) {
        const sx = x - cursor.sx;
        const sy = y - cursor.sy;
        const d = Math.hypot(sx, sy);
        if (d < RADIO_CURSOR) {
          cerca = (1 - d / RADIO_CURSOR) * cursor.peso;
          const empuje = (cerca * 460 * dt) / Math.max(d, 1);
          p.ex += sx * empuje;
          p.ey += sy * empuje;
        }
      }
      // Resorte: el punto vuelve a su lugar cuando el cursor se aleja.
      p.ex = (p.ex - p.dx * 26 * dt) * freno;
      p.ey = (p.ey - p.dy * 26 * dt) * freno;
      p.dx += p.ex * dt;
      p.dy += p.ey * dt;
      x += p.ex * dt;
      y += p.ey * dt;

      const titila = 0.6 + 0.4 * Math.sin(t * p.ritmo + p.fase);
      const alfa = Math.min(1, p.alfa * titila + cerca * 0.7);
      const radio = p.radio * (1 + cerca * 0.9);
      ctx.globalAlpha = alfa;
      ctx.fillStyle = `rgb(${p.rojo ? ROJO : BLANCO})`;
      if (p.cruz) {
        const brazo = radio * 3.2;
        const grosor = Math.max(1, radio * 0.8);
        ctx.fillRect(x - brazo, y - grosor / 2, brazo * 2, grosor);
        ctx.fillRect(x - grosor / 2, y - brazo, grosor, brazo * 2);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, radio, 0, Math.PI * 2);
        ctx.fill();
      }

      p.px = x;
      p.py = y;
      p.cerca = cerca;
      if (cerca > 0.02) cercanos.push(p);
    }

    // Líneas entre los puntos que rodean al cursor.
    if (cercanos.length > 1) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgb(${ROJO})`;
      for (let i = 0; i < cercanos.length; i++) {
        const a = cercanos[i];
        for (let j = i + 1; j < cercanos.length; j++) {
          const b = cercanos[j];
          const d = Math.hypot(a.px - b.px, a.py - b.py);
          if (d > LARGO_LINEA) continue;
          ctx.globalAlpha = (1 - d / LARGO_LINEA) * Math.min(1, (a.cerca + b.cerca) * 1.1) * 0.75;
          ctx.beginPath();
          ctx.moveTo(a.px, a.py);
          ctx.lineTo(b.px, b.py);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function tic(ahora: number) {
    cuadro = requestAnimationFrame(tic);
    const dt = anterior ? Math.min(0.05, (ahora - anterior) / 1000) : 0;
    vuelta++;

    if (vuelta % 12 === 1) revisarTapa();
    if (tapado) {
      anterior = ahora;
      return;
    }
    // Sin cursor moviéndose alcanza con la mitad de los cuadros: el movimiento es lento.
    const enReposo = ahora - cursor.ultimo > 1800;
    if (enReposo && vuelta % 2) return;
    anterior = ahora;

    const pesoMeta = cursor.activo ? 1 : 0;
    cursor.peso += (pesoMeta - cursor.peso) * (1 - Math.exp(-dt * 6));
    const sigue = 1 - Math.exp(-dt * 12);
    cursor.sx += (cursor.x - cursor.sx) * sigue;
    cursor.sy += (cursor.y - cursor.sy) * sigue;
    // El resplandor rojo sigue al cursor con más demora.
    const sigueBrillo = 1 - Math.exp(-dt * 4.5);
    cursor.bx += (cursor.x - cursor.bx) * sigueBrillo;
    cursor.by += (cursor.y - cursor.by) * sigueBrillo;
    brillo.style.transform = `translate3d(${cursor.bx.toFixed(1)}px, ${cursor.by.toFixed(1)}px, 0) translate(-50%, -50%)`;
    brillo.style.opacity = cursor.peso.toFixed(3);

    dibujar(ahora / 1000, dt);
  }

  function alMover(e: PointerEvent) {
    if (e.pointerType === "touch") return;
    if (!cursor.activo && cursor.peso < 0.01) {
      // Primera vez (o al volver a la ventana): arranca en el lugar, sin cruzar la pantalla.
      cursor.sx = cursor.bx = e.clientX;
      cursor.sy = cursor.by = e.clientY;
    }
    cursor.x = e.clientX;
    cursor.y = e.clientY;
    cursor.activo = true;
    cursor.ultimo = performance.now();
  }

  const alSalir = () => {
    cursor.activo = false;
    cursor.ultimo = performance.now();
  };

  medir();
  const observador = new ResizeObserver(medir);
  observador.observe(lienzo);

  if (quieto) {
    dibujar(0, 0);
    return () => observador.disconnect();
  }

  window.addEventListener("pointermove", alMover, { passive: true });
  document.documentElement.addEventListener("pointerleave", alSalir);
  window.addEventListener("blur", alSalir);
  cuadro = requestAnimationFrame(tic);

  return () => {
    cancelAnimationFrame(cuadro);
    observador.disconnect();
    window.removeEventListener("pointermove", alMover);
    document.documentElement.removeEventListener("pointerleave", alSalir);
    window.removeEventListener("blur", alSalir);
  };
}
