// Arma una VISTA PREVIA de la tienda en una sola página, para mostrársela al
// cliente y que revise lo que falta. Sale de los mismos datos y fotos que la
// tienda (src/data/tienda.ts, public/fotos), así que siempre coincide.
//
// Escribe todo en vista-previa/ :
//   index.html   la página (sin <html> ni <body>: los agrega quien la publica)
//   escena.js    la impresora del inicio, empaquetada
//   fotos/ marca/  las imágenes
//
// No incluye el carrito ni el visor 3D de cada producto, y nunca incluye la
// dirección privada de retiro.
//
// Uso: npm run vista-previa

import { execSync } from "node:child_process";
import { cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SALIDA = path.join(RAIZ, "vista-previa");
const { negocio, categorias, filamentos, productos } = await import(
  pathToFileURL(path.join(RAIZ, "src", "data", "tienda.ts")).href
);

const e = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pesos = (n) => `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
const dias = (n) => `${n} ${n === 1 ? "día" : "días"}`;
const categoria = (id) => categorias.find((c) => c.id === id)?.nombre ?? id;
const wa = (texto) => `https://wa.me/${negocio.whatsapp}?text=${encodeURIComponent(texto)}`;
const ESTADO = {
  "stock-y-pedido": "En stock y a pedido",
  "a-pedido": "A pedido",
  "a-consultar": "Disponibilidad a confirmar",
};
const CONFIRMAR = '<span class="confirmar dato">A confirmar</span>';

/** Qué le falta a cada producto. */
const faltantes = (p) => [
  p.precio === null && "precio",
  p.colores.length === 0 && "colores",
  !p.medidas && "medidas",
  p.disponibilidad === "a-consultar" && "disponibilidad",
  !p.demoraDias && "demora",
].filter(Boolean);

// Datos que usa el JavaScript de la página (sin nada privado).
const datos = productos.map((p) => ({
  slug: p.slug,
  nombre: p.nombre,
  categoria: categoria(p.categoria),
  precio: p.precio === null ? null : pesos(p.precio),
  estado: ESTADO[p.disponibilidad],
  enStock: p.disponibilidad === "stock-y-pedido",
  demora: p.demoraDias ? dias(p.demoraDias) : null,
  medidas: p.medidas ? `${p.medidas.join(" × ")} cm` : null,
  colores: p.colores.map((id) => filamentos[id]).filter(Boolean),
  elegirColor: p.colorModo === "elegir" && p.colores.length > 1,
  opcion: p.opcion ? { nombre: p.opcion.nombre, valores: p.opcion.valores.map((v) => v.nombre) } : null,
  descripcion: p.descripcion,
  fotos: p.fotos,
  tiene3d: Boolean(p.modelo),
  consulta: wa(`Hola ${negocio.nombre}, quería consultar por: ${p.nombre}.`),
}));

const tarjeta = (p, i) => `
        <li data-cat="${e(p.categoria)}">
          <a class="tarjeta" href="#p-${p.slug}">
            <span class="marco">
              <img src="fotos/${p.slug}-1-m.webp" alt="${e(p.nombre)}"${i > 3 ? ' loading="lazy"' : ""} decoding="async">
              <span class="pill dato">${e(categoria(p.categoria))}</span>
            </span>
            <span class="fila">
              <strong>${e(p.nombre)}</strong>
              ${p.precio === null ? CONFIRMAR : `<span class="precio">${pesos(p.precio)}</span>`}
            </span>
            <span class="estado"><i class="marca${p.disponibilidad === "stock-y-pedido" ? " llena" : ""}"></i>${ESTADO[p.disponibilidad]}</span>
          </a>
        </li>`;

const incompletos = productos.filter((p) => faltantes(p).length);
const { personalizados: per } = negocio;

const pagina = `<title>Tienda REMLAB</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Martian+Mono:wght@400&display=swap">
<style>
  /* Taller de noche: fondo negro, texto blanco cálido, rojo solo para la acción principal. */
  :root {
    color-scheme: dark;
    --fondo: #090a0c; --panel: #101216; --panel-alto: #171a1f; --linea: #272b32;
    --tinta: #f2f0ea; --tinta-2: #a9adb5; --rojo: #e5262b; --rojo-vivo: #f4393e;
    --sans: "Archivo", "Helvetica Neue", Arial, sans-serif;
    --mono: "Martian Mono", ui-monospace, "SF Mono", Menlo, monospace;
    --salida: cubic-bezier(0.23, 1, 0.32, 1);
    --header: 3.75rem;
  }
  *, *::before, *::after { box-sizing: border-box; }
  html { scroll-padding-top: calc(var(--header) + 1rem); scrollbar-color: var(--linea) var(--fondo); }
  body { margin: 0; background: var(--fondo); color: var(--tinta); font: 16px/1.55 var(--sans); font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased; }
  body::before { content: ""; position: fixed; inset: 0 0 auto; height: env(safe-area-inset-top, 0px); z-index: 60; background: var(--fondo); }
  h1, h2, h3, p, ul, ol, dl, dd, figure { margin: 0; }
  ul, ol { padding: 0; list-style: none; }
  a { color: inherit; text-decoration: none; }
  img { display: block; }
  ::selection { background: var(--rojo); color: #fff; }
  :focus-visible { outline: 2px solid var(--tinta); outline-offset: 3px; border-radius: 4px; }

  .ancho { width: 100%; max-width: 85rem; margin-inline: auto; padding-left: max(20px, env(safe-area-inset-left, 0px)); padding-right: max(20px, env(safe-area-inset-right, 0px)); }
  @media (min-width: 48rem) { .ancho { padding-left: max(40px, env(safe-area-inset-left, 0px)); padding-right: max(40px, env(safe-area-inset-right, 0px)); } }
  .titular { font-stretch: 122%; font-weight: 800; letter-spacing: -0.025em; line-height: 0.98; text-wrap: balance; overflow-wrap: break-word; }
  .xl { font-size: clamp(2.05rem, 0.35rem + 9.4vw, 6rem); }
  .l { font-size: clamp(2rem, 1.2rem + 3.4vw, 3.75rem); }
  .m { font-size: clamp(1.5rem, 1.15rem + 1.5vw, 2.25rem); line-height: 1.05; }
  .dato { font-family: var(--mono); font-size: 0.75rem; letter-spacing: 0.02em; }
  .suave { color: var(--tinta-2); }
  .bajada { font-size: clamp(1.0625rem, 1rem + 0.3vw, 1.125rem); color: var(--tinta-2); max-width: 44ch; }
  .seccion { border-top: 1px solid var(--linea); }
  .seccion > .ancho { padding-block: clamp(4rem, 9vw, 7rem); }
  .dos { display: grid; gap: 3rem; }
  @media (min-width: 64rem) { .dos { grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 5rem; } }

  .boton { display: inline-flex; align-items: center; justify-content: center; min-height: 3.25rem; padding: 0 1.5rem; border-radius: 0.5rem; font: 650 1rem/1.1 var(--sans); cursor: pointer; border: 0; transition: transform 160ms var(--salida), background-color 180ms ease, box-shadow 180ms ease; }
  .boton:active { transform: scale(0.97); }
  .rojo { background: var(--rojo); color: #fff; }
  .linea { color: var(--tinta); background: rgb(255 255 255 / 0.02); box-shadow: inset 0 0 0 1.5px var(--linea); }
  @media (hover: hover) and (pointer: fine) {
    .rojo:hover { background: var(--rojo-vivo); }
    .linea:hover { box-shadow: inset 0 0 0 1.5px var(--tinta); }
    .enlace:hover { background-size: 100% 1.5px; }
  }
  .botones { display: flex; flex-wrap: wrap; gap: 0.75rem; }
  .enlace { background: linear-gradient(currentColor, currentColor) 0 100% / 0 1.5px no-repeat; padding-bottom: 2px; transition: background-size 260ms var(--salida); }
  .confirmar { display: inline-block; padding: 0.25rem 0.5rem; border: 1px dashed rgb(169 173 181 / 0.6); border-radius: 0.375rem; color: var(--tinta-2); white-space: nowrap; }

  /* Aviso de vista previa */
  .aviso { background: var(--panel-alto); border-bottom: 1px solid var(--linea); font-size: 0.875rem; color: var(--tinta-2); }
  .aviso .ancho { padding-block: 0.6rem; display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; align-items: center; justify-content: space-between; }

  /* Encabezado */
  .cabeza { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 50; background: rgb(9 10 12 / 0.88); backdrop-filter: blur(12px); border-bottom: 1px solid var(--linea); }
  .cabeza .ancho { height: var(--header); display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; }
  .cabeza img { height: 1.75rem; width: auto; }
  .cabeza nav { display: flex; gap: clamp(1rem, 3vw, 2rem); font-size: 0.9375rem; font-weight: 500; color: var(--tinta-2); overflow-x: auto; scrollbar-width: none; }
  .cabeza nav a { min-height: 2.75rem; display: inline-flex; align-items: center; white-space: nowrap; }
  .cabeza nav a:hover { color: var(--tinta); }
  @media (max-width: 40rem) { .cabeza nav a.extra { display: none; } .cabeza nav { gap: 1rem; font-size: 0.875rem; } .cabeza img { height: 1.5rem; } }

  /* Inicio: la impresora */
  .hero { position: relative; height: 260svh; }
  .hero.quieto { height: 100svh; }
  .fijo { position: sticky; top: var(--header); height: calc(100svh - var(--header)); overflow: hidden; background: radial-gradient(60% 55% at 78% 30%, rgb(255 255 255 / 0.06), transparent 70%), radial-gradient(45% 50% at 38% 26%, rgb(229 38 43 / 0.1), transparent 70%); }
  .fijo canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: pan-y; opacity: 0; transition: opacity 700ms ease-out; }
  .velo { position: absolute; inset: auto 0 0 0; height: 62%; pointer-events: none; background: linear-gradient(to top, var(--fondo), rgb(9 10 12 / 0.75) 50%, transparent); }
  .tablero { position: absolute; top: 1rem; left: 20px; display: flex; flex-direction: column; gap: 0.375rem; color: var(--tinta-2); pointer-events: none; text-shadow: 0 0 10px rgb(0 0 0 / 0.9), 0 1px 2px rgb(0 0 0 / 0.9); }
  .tablero b { font-weight: 400; color: var(--tinta); }
  .tablero .barra { display: block; width: 9rem; height: 1px; background: var(--linea); }
  .tablero .barra i { display: block; height: 1px; background: var(--rojo-vivo); transform-origin: left; transform: scaleX(0); }
  .bloque { position: absolute; left: 0; right: 0; bottom: 2rem; will-change: transform; }
  .bloque.oculto { opacity: 0; }
  .bloque .bajada { margin-top: 1.1rem; }
  .bloque .botones { margin-top: 1.6rem; }
  .bloque h1 { max-width: 11ch; }
  .pista-scroll { margin-top: 1.5rem; color: var(--tinta-2); }
  @media (min-width: 48rem) {
    .velo { inset: 0 auto 0 0; width: 58%; height: 100%; background: linear-gradient(to right, rgb(9 10 12 / 0.9), rgb(9 10 12 / 0.4) 50%, transparent); }
    .tablero { top: auto; left: auto; right: 40px; bottom: 2.5rem; align-items: flex-end; }
    .bloque { bottom: 3.5rem; }
    .bloque .ancho > div { max-width: 36rem; }
  }

  /* Catálogo */
  .filtros { display: flex; gap: 0.5rem; margin-top: 2rem; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px; }
  .filtros button { min-height: 2.75rem; padding: 0 1.1rem; border-radius: 999px; border: 0; font: 500 0.9375rem var(--sans); white-space: nowrap; cursor: pointer; color: var(--tinta-2); background: none; box-shadow: inset 0 0 0 1.5px var(--linea); transition: background-color 200ms var(--salida), color 200ms var(--salida), transform 160ms var(--salida); }
  .filtros button:active { transform: scale(0.96); }
  .filtros button[aria-pressed="true"] { background: var(--tinta); color: var(--fondo); box-shadow: none; }
  .cuenta { margin-top: 1.5rem; font-size: 0.9375rem; color: var(--tinta-2); }
  .grilla { margin-top: 1.25rem; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2.5rem 1rem; }
  @media (min-width: 48rem) { .grilla { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2.5rem 1.5rem; } }
  @media (min-width: 80rem) { .grilla { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  .tarjeta { display: flex; flex-direction: column; gap: 0.3rem; border-radius: 1rem; }
  .marco { position: relative; display: block; aspect-ratio: 1; max-width: 100%; overflow: hidden; border-radius: 1rem; background: var(--panel); margin-bottom: 0.55rem; transition: transform 300ms var(--salida); }
  .marco img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform 500ms var(--salida); }
  .pill { position: absolute; top: 0.6rem; left: 0.6rem; max-width: calc(100% - 1.2rem); padding: 0.25rem 0.5rem; border-radius: 0.375rem; background: rgb(9 10 12 / 0.75); backdrop-filter: blur(4px); }
  @media (hover: hover) and (pointer: fine) { .tarjeta:hover .marco { transform: translateY(-2px); } .tarjeta:hover .marco img { transform: scale(1.03); } }
  .fila { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.25rem 0.75rem; font-size: 1.0625rem; line-height: 1.3; }
  .fila strong { font-weight: 600; }
  .precio { font-weight: 600; }
  .estado { display: inline-flex; align-items: center; gap: 0.5rem; font-size: 0.9375rem; color: var(--tinta-2); }
  .marca { width: 0.5rem; height: 0.5rem; flex: none; border-radius: 50%; border: 1.5px solid var(--tinta-2); }
  .marca.llena { background: var(--tinta); border-color: var(--tinta); }

  /* Listas de datos */
  .datos { border-top: 1px solid var(--linea); }
  .datos > div { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.25rem 1.5rem; align-items: baseline; padding-block: 1rem; border-bottom: 1px solid var(--linea); }
  .datos dt { font-weight: 600; font-size: 1.0625rem; }
  .datos dd { font-size: 1.0625rem; text-align: right; }
  .datos .nota { grid-column: 1 / -1; text-align: left; font-size: 0.9375rem; color: var(--tinta-2); }
  .chips { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem; }
  .chips li { padding: 0.5rem 1rem; border-radius: 999px; font-size: 0.9375rem; box-shadow: inset 0 0 0 1.5px var(--linea); }
  .pasos li { display: grid; grid-template-columns: 2.75rem 1fr; padding-block: 1rem; border-top: 1px solid var(--linea); }
  .nosotros { font-size: clamp(1.0625rem, 0.95rem + 0.55vw, 1.375rem); line-height: 1.625; font-weight: 500; max-width: 46ch; text-wrap: pretty; white-space: pre-line; margin-top: 1.5rem; }
  .contacto { display: flex; flex-direction: column; gap: 0.35rem; font-size: 1.0625rem; margin-top: 1rem; }
  .contacto a { min-height: 2.75rem; display: inline-flex; align-items: center; width: fit-content; }
  .copiable { user-select: all; overflow-wrap: anywhere; }

  /* Para revisar */
  .revisar > .ancho > div { border: 1px dashed rgb(169 173 181 / 0.5); border-radius: 1rem; padding: clamp(1.25rem, 4vw, 2.5rem); }
  .tabla { width: 100%; overflow-x: auto; margin-top: 1.75rem; }
  .tabla table { width: 100%; border-collapse: collapse; font-size: 0.9375rem; }
  .tabla th, .tabla td { text-align: left; padding: 0.7rem 1rem 0.7rem 0; border-bottom: 1px solid var(--linea); vertical-align: top; }
  .tabla th { color: var(--tinta-2); font-weight: 500; }
  .tabla td:first-child { font-weight: 600; min-width: 12rem; }
  .general { margin-top: 2rem; display: flex; flex-direction: column; gap: 0.6rem; max-width: 70ch; }
  .general li { padding-left: 1.4rem; position: relative; color: var(--tinta-2); }
  .general li::before { content: ""; position: absolute; left: 0; top: 0.6em; width: 0.5rem; height: 0.5rem; border-radius: 50%; border: 1.5px solid var(--tinta-2); }
  .general b { color: var(--tinta); font-weight: 600; }

  /* Ficha de producto */
  .ficha > .ancho { padding-block: 1.25rem 5rem; }
  .volver { display: inline-flex; align-items: center; min-height: 2.75rem; font-size: 0.9375rem; color: var(--tinta-2); }
  .ficha-cuerpo { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2rem; margin-top: 0.75rem; }
  @media (min-width: 64rem) { .ficha-cuerpo { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 3.5rem; align-items: start; } }
  .foto-grande { position: relative; aspect-ratio: 1; max-width: 100%; border-radius: 1rem; overflow: hidden; background: var(--panel); }
  .foto-grande img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  .minis { display: flex; gap: 0.5rem; margin-top: 0.75rem; overflow-x: auto; padding-bottom: 4px; }
  .minis button { flex: none; width: 4.25rem; height: 4.25rem; padding: 0; border: 0; border-radius: 0.5rem; overflow: hidden; background: var(--panel); cursor: pointer; opacity: 0.65; box-shadow: inset 0 0 0 1.5px var(--linea); transition: opacity 200ms ease, transform 160ms var(--salida); }
  .minis button:active { transform: scale(0.95); }
  .minis button[aria-pressed="true"] { opacity: 1; outline: 2px solid var(--tinta); outline-offset: -2px; }
  .minis img { width: 100%; height: 100%; object-fit: cover; }
  .ficha .precio-grande { margin-top: 1.5rem; font-size: 2rem; line-height: 1; font-weight: 700; font-stretch: 112%; display: flex; align-items: center; gap: 0.75rem; }
  .ficha .precio-grande.falta { font-size: 1.25rem; font-weight: 600; }
  .ficha .estado { margin-top: 0.75rem; }
  .ficha .descripcion { margin-top: 2rem; font-size: 1.0625rem; line-height: 1.65; color: var(--tinta-2); max-width: 62ch; }
  .ficha .tabla-datos { margin-top: 2rem; border-top: 1px solid var(--linea); font-size: 0.9375rem; }
  .ficha .tabla-datos > div { display: grid; grid-template-columns: 8rem minmax(0, 1fr); gap: 1rem; padding-block: 0.85rem; border-bottom: 1px solid var(--linea); }
  .ficha .tabla-datos dt { color: var(--tinta-2); }
  .colores { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; }
  .colores span { display: inline-flex; align-items: center; gap: 0.5rem; }
  .colores i { width: 0.875rem; height: 0.875rem; border-radius: 50%; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.25); }

  /* Pie */
  .pie { border-top: 1px solid var(--linea); background: var(--panel); }
  .pie .ancho { padding-block: 3rem; display: grid; gap: 2rem; }
  @media (min-width: 48rem) { .pie .ancho { grid-template-columns: 1.4fr 1fr 1fr; } }
  .pie img { height: 1.75rem; width: auto; }
  .pie h2 { font-size: 0.9375rem; font-weight: 600; margin-bottom: 0.75rem; }
  .pie ul { display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.9375rem; color: var(--tinta-2); }

  @keyframes subir { from { opacity: 0; transform: translateY(14px); } }
  @keyframes bajar { from { transform: translateY(-110%); } to { transform: translateY(240%); } }
  .entra { animation: subir 700ms var(--salida) both; animation-delay: calc(var(--orden, 0) * 70ms + 120ms); }
  .rayita { position: relative; display: inline-block; vertical-align: middle; width: 1px; height: 1.75rem; margin-right: 0.75rem; overflow: hidden; background: var(--linea); }
  .rayita i { position: absolute; inset: 0 0 auto; height: 0.75rem; background: var(--tinta); animation: bajar 1.8s cubic-bezier(0.77, 0, 0.175, 1) infinite; }
  @media (prefers-reduced-motion: reduce) { .entra { animation: none; } .rayita i { animation: none; } * { transition-duration: 0.01ms !important; } }
</style>

<div class="aviso"><div class="ancho"><span><strong>Vista previa para revisar.</strong> Lo que dice <span class="confirmar dato">A confirmar</span> es lo que falta definir.</span><a class="enlace" href="#revisar">Ver todo lo que falta</a></div></div>

<header class="cabeza"><div class="ancho">
  <a href="#inicio" aria-label="REMLAB, ir al inicio"><img src="marca/remlab-horizontal.webp" alt="REMLAB" width="854" height="144"></a>
  <nav aria-label="Principal">
    <a href="#catalogo">Catálogo</a>
    <a class="extra" href="#a-medida">Personalizados</a>
    <a class="extra" href="#nosotros">Nosotros</a>
    <a class="extra" href="#envios">Envíos</a>
    <a href="#revisar">Para revisar</a>
  </nav>
</div></header>

<main id="inicio">
  <section class="hero" id="hero" aria-label="Así se fabrica una pieza en REMLAB">
    <div class="fijo">
      <canvas aria-hidden="true"></canvas>
      <div class="velo" aria-hidden="true"></div>
      <div class="tablero dato" aria-hidden="true">
        <b id="t-fase">En pausa</b>
        <span>Capa <b id="t-capa">00 / 72</b></span>
        <span class="barra"><i id="t-barra"></i></span>
        <span id="t-pct">0 %</span>
      </div>
      <div class="bloque" data-bloque><div class="ancho"><div>
        <h1 class="titular xl entra">${e(negocio.frase)}</h1>
        <p class="bajada entra" style="--orden:1">Piezas impresas en 3D, en stock o hechas a tu medida, con envío o retiro en persona.</p>
        <div class="botones entra" style="--orden:2">
          <a class="boton rojo" href="#catalogo">Ver el catálogo</a>
          <a class="boton linea" href="#a-medida">Pedir una pieza a medida</a>
        </div>
        <p class="dato pista-scroll entra" style="--orden:3"><span class="rayita" aria-hidden="true"><i></i></span>Bajá y mirá cómo se imprime</p>
      </div></div></div>
      <div class="bloque oculto" data-bloque inert><div class="ancho"><div>
        <h2 class="titular l">Cada pieza nace capa por capa</h2>
        <p class="bajada">El pico deposita el plástico fundido, una capa sobre la otra, hasta que aparece la pieza. Lo que acá pasa con tu scroll, en el taller lleva horas.</p>
      </div></div></div>
      <div class="bloque oculto" data-bloque inert><div class="ancho"><div>
        <h2 class="titular l">Recién salido de la impresora</h2>
        <p class="bajada">Arrastralo para girarlo. Así fabricamos cada pieza: las nuestras y la que nos pidas.</p>
        <div class="botones"><a class="boton rojo" href="#catalogo">Ver las piezas</a></div>
      </div></div></div>
    </div>
  </section>

  <section class="seccion" id="catalogo"><div class="ancho">
    <h2 class="titular xl">Catálogo</h2>
    <p class="bajada" style="margin-top:1.25rem">Piezas en stock y piezas que imprimimos a pedido. Tocá cualquiera para ver sus fotos y sus datos.</p>
    <div class="filtros" role="group" aria-label="Categorías">
      <button type="button" aria-pressed="true" data-filtro="">Todo</button>
      ${categorias.map((c) => `<button type="button" aria-pressed="false" data-filtro="${e(c.id)}">${e(c.nombre)}</button>`).join("\n      ")}
    </div>
    <p class="cuenta" id="cuenta" aria-live="polite">${productos.length} piezas</p>
    <ul class="grilla" id="grilla">${productos.map(tarjeta).join("")}
    </ul>
  </div></section>

  <section class="seccion" id="nosotros"><div class="ancho dos">
    <div>
      <h2 class="titular l">Nosotros</h2>
      <p class="nosotros">${e(negocio.nosotros)}</p>
    </div>
    <div style="align-self:end">
      <p class="bajada">${e(negocio.atencion)}.</p>
      <div class="contacto">
        <a class="enlace" href="https://wa.me/${negocio.whatsapp}" target="_blank" rel="noopener noreferrer">WhatsApp ${e(negocio.whatsappVisible)}</a>
        <a class="enlace" href="https://www.instagram.com/${e(negocio.instagram)}/" target="_blank" rel="noopener noreferrer">Instagram @${e(negocio.instagram)}</a>
        <span class="copiable">${e(negocio.mail)}</span>
      </div>
    </div>
  </div></section>

  <section class="seccion" id="a-medida"><div class="ancho dos">
    <div>
      <h2 class="titular l" style="max-width:14ch">¿No está en el catálogo? La hacemos</h2>
      <p class="bajada" style="margin-top:1.25rem">Hacemos ${e(per.hacen.slice(0, -1).join(", ").toLowerCase())} y más.</p>
      <ol class="pasos" style="margin-top:2rem;max-width:32rem">
        <li><span class="dato suave" style="padding-top:.25rem">01</span><p><strong>Nos contás la idea.</strong> <span class="suave">Con una descripción o una foto de referencia.</span></p></li>
        <li><span class="dato suave" style="padding-top:.25rem">02</span><p><strong>Te cotizamos.</strong> <span class="suave">Según las horas de impresión, los gramos de material y las horas de diseño.</span></p></li>
        <li><span class="dato suave" style="padding-top:.25rem">03</span><p><strong>Te la entregamos.</strong> <span class="suave">En ${e(per.entrega)}.</span></p></li>
      </ol>
      <a class="boton rojo" style="margin-top:2rem" href="${wa(`Hola ${negocio.nombre}, quiero una pieza personalizada.`)}" target="_blank" rel="noopener noreferrer">Pedir una pieza a medida</a>
    </div>
    <dl class="datos" style="align-self:center">
      <div><dt class="suave" style="font-weight:400">Precio</dt><dd class="titular m">Desde ${pesos(per.desde)}</dd></div>
      <div><dt class="suave" style="font-weight:400">Entrega</dt><dd class="titular m">${e(per.entrega)}</dd></div>
      <div><dt class="suave" style="font-weight:400">Cotizamos según</dt><dd class="nota"><ul class="chips">${per.cotizanPor.map((c) => `<li>${e(c)}</li>`).join("")}</ul></dd></div>
    </dl>
  </div></section>

  <section class="seccion" id="envios"><div class="ancho dos">
    <div>
      <h2 class="titular l" style="max-width:12ch">Envíos, retiro y pagos</h2>
      <p class="bajada" style="margin-top:1.25rem">${e(negocio.envios.alcance)} Por ${e(negocio.envios.empresa)}. El costo depende de la distancia.</p>
    </div>
    <div>
      <dl class="datos">
        <div><dt>Envío por ${e(negocio.envios.empresa)}</dt><dd>${e(negocio.envios.costo)}</dd></div>
        <div><dt>${e(negocio.retiro.publico)}</dt><dd>${e(negocio.retiro.costo)}</dd></div>
        <div><dt>Cambios</dt><dd class="nota">${e(negocio.cambios)}</dd></div>
      </dl>
      <p class="suave" style="margin-top:2rem;font-size:.9375rem;font-weight:600">Medios de pago</p>
      <ul class="chips">${negocio.mediosDePago.map((m) => `<li>${e(m.nombre)}${m.nota ? ` <span class="suave">· ${e(m.nota)}</span>` : ""}</li>`).join("")}</ul>
    </div>
  </div></section>

  <section class="seccion revisar" id="revisar"><div class="ancho"><div>
    <h2 class="titular l">Para revisar</h2>
    <p class="bajada" style="margin-top:1.25rem;max-width:60ch">Esto es lo que falta para terminar la tienda. Lo que no nos pasen queda marcado como “A confirmar” y ese producto se consulta por WhatsApp en vez de comprarse desde el carrito.</p>
    <div class="tabla"><table>
      <thead><tr><th scope="col">Producto</th><th scope="col">Falta</th></tr></thead>
      <tbody>
        ${incompletos.map((p) => `<tr><td><a class="enlace" href="#p-${p.slug}">${e(p.nombre)}</a></td><td class="suave">${faltantes(p).join(", ")}</td></tr>`).join("\n        ")}
      </tbody>
    </table></div>
    <ul class="general">
      <li><b>Revisar los ${productos.length - incompletos.length} productos que ya tienen datos:</b> precio, colores, medidas y demora.</li>
      <li><b>Soporte de celular de ${pesos(productos.find((p) => p.slug === "soporte-de-celular")?.precio ?? 0)}:</b> hay cinco soportes distintos en las fotos; hoy usa las del ondulado. Confirmar cuál es.</li>
      <li><b>Nombres y descripciones</b> de los productos nuevos: están escritos a partir de las fotos.</li>
      <li><b>Fotos con marcas de otros diseñadores</b> (en algunas se lee el nombre del diseño original): confirmar que se pueden usar.</li>
      <li><b>Archivos 3D (STL)</b> de cada producto, para poder girarlos y verlos en realidad aumentada.</li>
      <li><b>Logo en vectores</b> (SVG), si lo tienen.</li>
    </ul>
  </div></div></section>
</main>

<section class="ficha" id="ficha" hidden><div class="ancho" id="ficha-contenido"></div></section>

<footer class="pie"><div class="ancho">
  <div>
    <img src="marca/remlab-horizontal.webp" alt="REMLAB" width="854" height="144" loading="lazy">
    <p style="margin-top:1rem;font-weight:600;font-stretch:112%;font-size:1.125rem">${e(negocio.frase)}.</p>
    <p class="suave" style="margin-top:.5rem;font-size:.9375rem;max-width:38ch">${e(negocio.descripcion)}</p>
  </div>
  <div>
    <h2>Contacto</h2>
    <ul>
      <li>${e(negocio.atencion)}</li>
      <li>WhatsApp ${e(negocio.whatsappVisible)}</li>
      <li>Instagram @${e(negocio.instagram)}</li>
      <li class="copiable">${e(negocio.mail)}</li>
    </ul>
  </div>
  <div>
    <h2>Medios de pago</h2>
    <ul>${negocio.mediosDePago.map((m) => `<li>${e(m.nombre)}${m.nota ? ` (${e(m.nota)})` : ""}</li>`).join("")}</ul>
  </div>
</div></footer>

<script src="escena.js"></script>
<script>
(() => {
  const PRODUCTOS = ${JSON.stringify(datos).replace(/</g, "\\u003c")};
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const CONFIRMAR = '<span class="confirmar dato">A confirmar</span>';
  const inicio = $("#inicio"), ficha = $("#ficha"), contenido = $("#ficha-contenido");

  // ----- Filtros del catálogo -----
  const botones = [...document.querySelectorAll("[data-filtro]")];
  const tarjetas = [...document.querySelectorAll("#grilla > li")];
  botones.forEach((boton) => boton.addEventListener("click", () => {
    const filtro = boton.dataset.filtro;
    botones.forEach((b) => b.setAttribute("aria-pressed", String(b === boton)));
    let visibles = 0;
    tarjetas.forEach((li) => { li.hidden = Boolean(filtro) && li.dataset.cat !== filtro; if (!li.hidden) visibles++; });
    $("#cuenta").textContent = visibles + (visibles === 1 ? " pieza" : " piezas");
  }));

  // ----- Ficha de producto -----
  function mostrarFicha(p) {
    const fila = (titulo, valor) => '<div><dt>' + titulo + '</dt><dd>' + valor + '</dd></div>';
    const colores = p.colores.length
      ? '<span class="colores">' + p.colores.map((c) => '<span><i style="background:' + esc(c.hex) + '"></i>' + esc(c.nombre) + '</span>').join("") + '</span>' +
        (p.elegirColor ? '<span class="suave" style="display:block;margin-top:.4rem">En la tienda se elige el color.</span>'
          : p.colores.length > 1 ? '<span class="suave" style="display:block;margin-top:.4rem">Combinación única.</span>' : "")
      : CONFIRMAR;
    const minis = p.fotos > 1
      ? '<div class="minis">' + Array.from({ length: p.fotos }, (_, i) =>
          '<button type="button" data-foto="' + (i + 1) + '" aria-pressed="' + (i === 0) + '" aria-label="Ver la foto ' + (i + 1) + '"><img src="fotos/' + p.slug + '-' + (i + 1) + '-m.webp" alt="" loading="lazy"></button>').join("") + '</div>'
      : "";
    contenido.innerHTML =
      '<a class="volver enlace" href="#catalogo">← Volver al catálogo</a>' +
      '<div class="ficha-cuerpo"><div>' +
        '<div class="foto-grande"><img id="foto-grande" src="fotos/' + p.slug + '-1.webp" alt="' + esc(p.nombre) + ', foto 1 de ' + p.fotos + '"><span class="pill dato">' + esc(p.categoria) + '</span></div>' + minis +
      '</div><div>' +
        '<h1 class="titular l">' + esc(p.nombre) + '</h1>' +
        (p.precio ? '<p class="precio-grande">' + p.precio + '</p>' : '<p class="precio-grande falta">Precio ' + CONFIRMAR + '</p>') +
        '<p class="estado"><i class="marca' + (p.enStock ? " llena" : "") + '"></i>' + esc(p.estado) + (p.demora ? " · Demora " + p.demora : "") + '</p>' +
        '<div class="botones" style="margin-top:2rem"><a class="boton rojo" href="' + esc(p.consulta) + '" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp</a></div>' +
        (p.precio ? '<p class="suave" style="margin-top:.75rem;font-size:.875rem">En la tienda publicada, este producto se suma al carrito.</p>' : "") +
        '<p class="descripcion">' + esc(p.descripcion) + '</p>' +
        '<dl class="tabla-datos">' +
          fila("Medidas", p.medidas || CONFIRMAR) +
          fila(p.colores.length === 1 ? "Color" : "Colores", colores) +
          (p.opcion ? fila(esc(p.opcion.nombre), esc(p.opcion.valores.join(" o ")) + ', a elección (mismo precio)') : "") +
          fila("Demora", p.demora || CONFIRMAR) +
          fila("Categoría", esc(p.categoria)) +
          (p.tiene3d ? fila("Vista 3D", "En la tienda publicada también se puede girar en 3D y ver en realidad aumentada.") : "") +
        '</dl>' +
      '</div></div>';
    const grande = $("#foto-grande");
    contenido.querySelectorAll("[data-foto]").forEach((boton) => boton.addEventListener("click", () => {
      const n = boton.dataset.foto;
      grande.src = "fotos/" + p.slug + "-" + n + ".webp";
      grande.alt = p.nombre + ", foto " + n + " de " + p.fotos;
      contenido.querySelectorAll("[data-foto]").forEach((b) => b.setAttribute("aria-pressed", String(b === boton)));
    }));
  }

  // ----- Navegación por #: #p-<producto> abre la ficha; el resto son secciones del inicio -----
  function ruta() {
    const nombre = location.hash.slice(1);
    const producto = nombre.startsWith("p-") && PRODUCTOS.find((p) => p.slug === nombre.slice(2));
    if (producto) {
      mostrarFicha(producto);
      inicio.hidden = true;
      ficha.hidden = false;
      window.scrollTo(0, 0);
      return;
    }
    const veniaDeFicha = !ficha.hidden;
    ficha.hidden = true;
    inicio.hidden = false;
    const destino = nombre && document.getElementById(nombre);
    if (destino) destino.scrollIntoView();
    else if (veniaDeFicha) window.scrollTo(0, 0);
    alScroll();
  }

  // ----- La impresora del inicio -----
  const hero = $("#hero"), lienzo = $("#hero canvas"), bloques = [...document.querySelectorAll("[data-bloque]")];
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const FASES = { espera: "En pausa", imprime: "Imprimiendo", lista: "Logo listo" };
  let escena = null, cuadro = 0;
  if (quieto) hero.classList.add("quieto");
  try {
    escena = window.RemlabEscena.crearEscena({
      lienzo, quieto,
      alCargar: () => { lienzo.style.opacity = "1"; },
      alCambiar: ({ capa, capas, fase }) => {
        $("#t-capa").textContent = String(capa).padStart(2, "0") + " / " + capas;
        $("#t-pct").textContent = Math.round((capa / capas) * 100) + " %";
        $("#t-fase").textContent = FASES[fase];
        $("#t-barra").style.transform = "scaleX(" + capa / capas + ")";
      },
    });
  } catch (error) { /* Sin 3D: queda el texto sobre el fondo. */ }

  function alScroll() {
    if (cuadro || inicio.hidden) return;
    cuadro = requestAnimationFrame(() => {
      cuadro = 0;
      const caja = hero.getBoundingClientRect();
      const recorrido = caja.height - window.innerHeight;
      const p = quieto ? 0.8 : recorrido > 0 ? Math.min(1, Math.max(0, -caja.top / recorrido)) : 0;
      if (escena) escena.progreso(p);
      const opacidades = quieto ? [1, 0, 0] : [1 - suave(0.04, 0.12, p), suave(0.18, 0.27, p) * (1 - suave(0.6, 0.69, p)), suave(0.86, 0.94, p)];
      bloques.forEach((bloque, i) => {
        const o = opacidades[i];
        bloque.style.opacity = String(o);
        bloque.style.transform = "translate3d(0," + (1 - o) * (i === 0 ? -18 : 18) + "px,0)";
        bloque.inert = o < 0.5;
      });
    });
  }
  window.addEventListener("scroll", alScroll, { passive: true });
  window.addEventListener("resize", alScroll);
  window.addEventListener("hashchange", ruta);
  ruta();
})();
</script>
`;

// La dirección privada de retiro no puede aparecer nunca en la vista previa.
const { retiroDireccionPrivada } = await import(pathToFileURL(path.join(RAIZ, "src", "data", "tienda.ts")).href);
if (pagina.includes(retiroDireccionPrivada) || pagina.includes("Cedros")) {
  throw new Error("La vista previa incluye la dirección privada de retiro. No se escribe.");
}

// Se vacía por partes (no la carpeta entera) para poder regenerar con la vista previa abierta.
await mkdir(SALIDA, { recursive: true });
await rm(path.join(SALIDA, "fotos"), { recursive: true, force: true });
await writeFile(path.join(SALIDA, "index.html"), pagina, "utf8");
await cp(path.join(RAIZ, "public", "fotos"), path.join(SALIDA, "fotos"), { recursive: true });
await mkdir(path.join(SALIDA, "marca"), { recursive: true });
await cp(path.join(RAIZ, "public", "marca", "remlab-horizontal.webp"), path.join(SALIDA, "marca", "remlab-horizontal.webp"));

// La impresora 3D, en un solo archivo.
execSync(
  "npx --yes esbuild@0.25.0 scripts/vista-previa-escena.ts --bundle --minify --format=iife --target=es2020 --outfile=vista-previa/escena.js --log-level=warning",
  { cwd: RAIZ, stdio: "inherit" },
);

const archivos = [
  "escena.js",
  "marca/remlab-horizontal.webp",
  ...(await readdir(path.join(SALIDA, "fotos"))).sort().map((f) => `fotos/${f}`),
];
await writeFile(path.join(SALIDA, "archivos.json"), JSON.stringify(archivos.map((p) => ({ path: p }))), "utf8");
console.log(`Vista previa lista en vista-previa/: index.html + ${archivos.length} archivos.`);
console.log(`Productos: ${productos.length} (${incompletos.length} con datos a confirmar).`);
