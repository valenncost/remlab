/**
 * Fondo de la tienda: un campo de puntitos blancos y rojos que flotan despacio detrás
 * del contenido. Con mouse, los puntos cercanos se corren del cursor, se encienden y
 * se unen con líneas rojas; el campo entero acompaña apenas al cursor.
 *
 * Está pensado para no restarle fluidez a la página:
 * - Es un lienzo 2D (no WebGL) con pocas formas por cuadro y a baja resolución.
 * - No dibuja mientras la impresora del inicio tapa la pantalla ni mientras se hace scroll.
 * - Sin cursor moviéndose dibuja la mitad de los cuadros.
 * - Se vigila a sí mismo: si los cuadros vienen lentos baja a "liviano" (menos puntos,
 *   sin luces en movimiento) y, si sigue lento, queda "quieto".
 *
 * Con `?medir` en la dirección muestra los cuadros por segundo y el nivel del fondo.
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

/** 0 = completo, 1 = liviano, 2 = quieto. */
type Nivel = 0 | 1 | 2;

const BLANCO = "242 240 234";
const ROJO = "244 57 62";
const RADIO_CURSOR = 170;
const LARGO_LINEA = 120;
const MARGEN = 24;
const CLAVE_NIVEL = "remlab-fondo-2";
const NOMBRE_NIVEL = ["completo", "liviano", "quieto"];
/** Por encima de esto (ms entre cuadros, mediana) la página no llega a 45 cuadros por segundo. */
const CUADRO_LENTO = 22;

/** Lo que se decidió antes en esta misma visita, si ya se decidió algo ("1", "2" o "0t"). */
function decisionGuardada(): { nivel: Nivel; tope: boolean } | null {
  try {
    const texto = sessionStorage.getItem(CLAVE_NIVEL);
    if (!texto) return null;
    const n = Number(texto[0]);
    return { nivel: n === 1 || n === 2 ? n : 0, tope: texto.endsWith("t") };
  } catch {
    return null;
  }
}

export function crearFondo({
  contenedor,
  lienzo,
  brillo,
  quieto,
}: {
  contenedor: HTMLElement;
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
  let previo = 0;
  let vuelta = 0;
  let tapado = false;
  let ultimoScroll = -1e9;
  const guardada = quieto ? null : decisionGuardada();
  let nivel: Nivel = quieto ? 2 : (guardada?.nivel ?? 0);
  /** Ya se decidió el nivel para esta visita: no se vigila más. */
  let decidido = quieto || guardada !== null;
  /** Bajar el fondo no cambió los cuadros: el límite lo pone el navegador o la pantalla. */
  let tope = guardada?.tope ?? false;
  /** Mediana entre cuadros con el fondo completo, para saber si bajarlo sirvió. */
  let referencia = 0;
  // Los primeros cuadros no cuentan: mientras la página termina de cargar siempre hay tirones.
  let calentamiento = 150;
  const muestras: number[] = [];

  // Cursor: dónde está, dónde lo seguimos (suavizado) y cuánto "pesa" (0 si no hay mouse).
  const cursor = { x: 0, y: 0, sx: 0, sy: 0, bx: 0, by: 0, activo: false, peso: 0, ultimo: -1e9 };

  // Medidor opcional (?medir): cuadros por segundo reales y nivel del fondo.
  let medidor: HTMLElement | null = null;
  let cuadrosMedidos = 0;
  let desdeMedicion = 0;
  if (new URLSearchParams(window.location.search).has("medir")) {
    medidor = document.createElement("div");
    medidor.style.cssText =
      "position:fixed;left:12px;top:76px;z-index:60;max-width:calc(100vw - 24px);padding:7px 11px;border-radius:6px;" +
      "background:rgb(0 0 0/.88);color:#f2f0ea;font:14px/1.4 ui-monospace,monospace;pointer-events:none";
    medidor.textContent = "midiendo…";
    document.body.append(medidor);
  }

  const azar = (min: number, max: number) => min + Math.random() * (max - min);

  function sembrar() {
    const base = Math.min(140, Math.max(40, (ancho * alto) / 8000));
    const cantidad = Math.round(nivel === 1 ? base * 0.55 : base);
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
    // Son puntos sueltos: no necesitan la resolución completa de la pantalla.
    const densidad = Math.min(window.devicePixelRatio || 1, ancho < 900 ? 1.5 : 1);
    lienzo.width = Math.round(ancho * densidad);
    lienzo.height = Math.round(alto * densidad);
    ctx.setTransform(densidad, 0, 0, densidad, 0, 0);
    sembrar();
    if (nivel === 2) dibujar(0, 0);
  }

  function ponerNivel(nuevo: Nivel) {
    nivel = nuevo;
    contenedor.dataset.nivel = String(nuevo);
    calentamiento = 30;
    cursor.peso = 0;
    sembrar();
    if (nuevo === 2) dibujar(0, 0);
  }

  /** Deja de vigilar y recuerda la decisión mientras dure la visita. */
  function decidir() {
    decidido = true;
    try {
      sessionStorage.setItem(CLAVE_NIVEL, `${nivel}${tope ? "t" : ""}`);
    } catch {
      // Sin almacenamiento (modo privado estricto): se vuelve a medir en cada carga.
    }
  }

  /**
   * Si los cuadros vienen lentos de forma sostenida, el fondo baja de nivel. Pero bajar
   * solo sirve si el fondo es lo que frena: hay equipos donde el navegador o la pantalla
   * limitan a 30 cuadros por segundo (ahorro de energía, pantalla de 30 Hz). Por eso se
   * prueba: si ni siquiera con el fondo quieto mejoran los cuadros, vuelve al fondo completo.
   * Devuelve `true` cuando acaba de cambiar de nivel.
   */
  function vigilarFluidez(ms: number): boolean {
    if (decidido || ms > 250) return false;
    if (calentamiento > 0) {
      calentamiento--;
      return false;
    }
    muestras.push(ms);
    if (muestras.length < 40) return false;
    muestras.sort((a, b) => a - b);
    const mediana = muestras[20];
    muestras.length = 0;

    if (nivel === 0) {
      if (mediana <= CUADRO_LENTO) return false;
      referencia = mediana;
      ponerNivel(1);
      return true;
    }
    if (mediana <= CUADRO_LENTO) {
      decidir(); // bajar alcanzó: se queda en este nivel
      return false;
    }
    if (nivel === 1) {
      ponerNivel(2);
      return true;
    }
    // Quieto y sigue lento. Si no mejoró nada, el fondo no era el problema.
    const sirvio = mediana < referencia * 0.88;
    if (!sirvio) {
      tope = true;
      ponerNivel(0);
    }
    decidir();
    return true;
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

      let x = p.x + corridaX * p.z + p.dx;
      let y = p.y + corridaY * p.z + p.dy;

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
      const radio = p.radio * (1 + cerca * 0.9);
      ctx.globalAlpha = Math.min(1, p.alfa * titila + cerca * 0.7);
      ctx.fillStyle = `rgb(${p.rojo ? ROJO : BLANCO})`;
      if (p.cruz) {
        const brazo = radio * 3.2;
        const grosor = Math.max(1, radio * 0.8);
        ctx.fillRect(x - brazo, y - grosor / 2, brazo * 2, grosor);
        ctx.fillRect(x - grosor / 2, y - brazo, grosor, brazo * 2);
      } else if (radio < 1) {
        // Los más chicos van como cuadraditos: se ven igual y cuestan menos que un círculo.
        ctx.fillRect(x - radio, y - radio, radio * 2, radio * 2);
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

  function actualizarMedidor(ahora: number) {
    if (!medidor) return;
    cuadrosMedidos++;
    if (!desdeMedicion) desdeMedicion = ahora;
    const paso = ahora - desdeMedicion;
    if (paso < 500) return;
    const fps = Math.round((cuadrosMedidos * 1000) / paso);
    medidor.textContent =
      `${fps} cuadros/s · fondo ${NOMBRE_NIVEL[nivel]}` +
      (tapado ? " (tapado por la impresora)" : "") +
      (decidido ? "" : nivel > 0 ? " · probando si bajar el fondo ayuda" : " · midiendo") +
      (tope ? " · con el fondo quieto daba lo mismo: el tope lo pone el navegador o la pantalla, no la página" : "");
    cuadrosMedidos = 0;
    desdeMedicion = ahora;
  }

  function tic(ahora: number) {
    // En "quieto" el bucle solo sigue si hay que mostrar el medidor.
    if (nivel < 2 || medidor || !decidido) cuadro = requestAnimationFrame(tic);
    const entreCuadros = previo ? ahora - previo : 0;
    previo = ahora;
    vuelta++;
    actualizarMedidor(ahora);
    if (nivel === 2 && decidido) return;

    if (vuelta % 12 === 1) revisarTapa();
    // Tapado por la impresora o en pleno scroll: no se dibuja, para no competir con eso.
    if (tapado || ahora - ultimoScroll < 160) {
      anterior = 0;
      return;
    }
    if (entreCuadros && vigilarFluidez(entreCuadros)) return;
    if (nivel === 2) return; // quieto pero todavía midiendo si eso ayudó

    // Sin cursor moviéndose (o en "liviano") alcanza con la mitad de los cuadros.
    const enReposo = nivel === 1 || ahora - cursor.ultimo > 1800;
    if (enReposo && vuelta % 2) return;
    const dt = anterior ? Math.min(0.05, (ahora - anterior) / 1000) : 0;
    anterior = ahora;

    const pesoMeta = cursor.activo ? 1 : 0;
    cursor.peso += (pesoMeta - cursor.peso) * (1 - Math.exp(-dt * 6));
    const sigue = 1 - Math.exp(-dt * 12);
    cursor.sx += (cursor.x - cursor.sx) * sigue;
    cursor.sy += (cursor.y - cursor.sy) * sigue;
    if (nivel === 0) {
      // El resplandor rojo sigue al cursor con más demora.
      const sigueBrillo = 1 - Math.exp(-dt * 4.5);
      cursor.bx += (cursor.x - cursor.bx) * sigueBrillo;
      cursor.by += (cursor.y - cursor.by) * sigueBrillo;
      brillo.style.transform = `translate3d(${cursor.bx.toFixed(1)}px, ${cursor.by.toFixed(1)}px, 0) translate(-50%, -50%)`;
      brillo.style.opacity = cursor.peso.toFixed(3);
    }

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

  const alScroll = () => {
    ultimoScroll = performance.now();
  };

  contenedor.dataset.nivel = String(nivel);
  medir();
  const observador = new ResizeObserver(medir);
  observador.observe(lienzo);

  if (quieto) {
    if (medidor) medidor.textContent = "fondo quieto (el sistema pide reducir movimiento)";
    return () => {
      observador.disconnect();
      medidor?.remove();
    };
  }

  window.addEventListener("pointermove", alMover, { passive: true });
  window.addEventListener("scroll", alScroll, { passive: true });
  document.documentElement.addEventListener("pointerleave", alSalir);
  window.addEventListener("blur", alSalir);
  cuadro = requestAnimationFrame(tic);

  return () => {
    cancelAnimationFrame(cuadro);
    observador.disconnect();
    medidor?.remove();
    window.removeEventListener("pointermove", alMover);
    window.removeEventListener("scroll", alScroll);
    document.documentElement.removeEventListener("pointerleave", alSalir);
    window.removeEventListener("blur", alSalir);
  };
}
