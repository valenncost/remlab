// Convierte los STL reales en GLB comprimidos, listos para la tienda.
//
// 1. Dejá los .stl en la carpeta modelos-stl/
//    El nombre del archivo tiene que ser el slug del producto:
//    modelos-stl/lampara-luna.stl  →  public/models/lampara-luna.glb
// 2. Corré:  npm run modelos
//
// Qué hace con cada STL: lo pasa de milímetros a tamaño real, lo para con
// Z hacia arriba, lo centra y lo apoya en el piso, suaviza las caras, le pone
// el material "filamento" (el que cambia de color en la web), lo simplifica si
// es muy pesado y lo comprime con Draco.
//
// Opciones:
//   node scripts/stl-a-glb.mjs mi-pieza.stl      convierte solo ese archivo
//   --unidad=cm | m | in                          si el STL no está en milímetros
//   --arriba=y                                    si el STL ya tiene Y hacia arriba

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escribirGLB } from "./lib/glb.mjs";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENTRADA = path.join(RAIZ, "modelos-stl");
const SALIDA = path.join(RAIZ, "public", "models");

const opciones = Object.fromEntries(
  process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=")),
);
const archivos = process.argv.slice(2).filter((a) => !a.startsWith("--"));

const A_METROS = { mm: 0.001, cm: 0.01, m: 1, in: 0.0254 }[opciones.unidad ?? "mm"];
if (!A_METROS) throw new Error(`Unidad desconocida: ${opciones.unidad}. Usá mm, cm, m o in.`);
const Y_ARRIBA = opciones.arriba === "y";

/** Devuelve los triángulos del STL como 9 números por triángulo, en las unidades del archivo. */
function leerSTL(datos) {
  const cantidad = datos.length >= 84 ? datos.readUInt32LE(80) : 0;
  const esBinario = datos.length === 84 + cantidad * 50;

  if (esBinario) {
    const salida = new Float32Array(cantidad * 9);
    for (let t = 0; t < cantidad; t++) {
      const base = 84 + t * 50 + 12; // saltea la normal de la cara
      for (let i = 0; i < 9; i++) salida[t * 9 + i] = datos.readFloatLE(base + i * 4);
    }
    return salida;
  }

  // STL de texto
  const numeros = [];
  const patron = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g;
  const texto = datos.toString("utf8");
  for (let m; (m = patron.exec(texto)); ) numeros.push(+m[1], +m[2], +m[3]);
  return Float32Array.from(numeros);
}

/** Pasa a metros y deja Y hacia arriba (los STL de impresión vienen con Z hacia arriba). */
function acomodar(triangulos) {
  const salida = new Float32Array(triangulos.length);
  for (let i = 0; i < triangulos.length; i += 3) {
    const x = triangulos[i] * A_METROS;
    const y = triangulos[i + 1] * A_METROS;
    const z = triangulos[i + 2] * A_METROS;
    salida[i] = x;
    salida[i + 1] = Y_ARRIBA ? y : z;
    salida[i + 2] = Y_ARRIBA ? z : -y;
  }
  return salida;
}

let lista = archivos;
if (!lista.length) {
  try {
    lista = (await readdir(ENTRADA))
      .filter((f) => f.toLowerCase().endsWith(".stl"))
      .map((f) => path.join(ENTRADA, f));
  } catch {
    lista = [];
  }
}

if (!lista.length) {
  console.log("No hay archivos .stl en modelos-stl/. Dejá ahí tus STL y volvé a correr: npm run modelos");
  process.exit(0);
}

console.log("STL → GLB comprimido (public/models/)");
for (const archivo of lista) {
  const nombre = path.basename(archivo).replace(/\.stl$/i, "");
  const triangulos = leerSTL(await readFile(archivo));
  if (triangulos.length < 9 || triangulos.length % 9 !== 0) {
    console.warn(`  ${nombre}.stl: no se pudo leer, se saltea.`);
    continue;
  }
  await escribirGLB(acomodar(triangulos), path.join(SALIDA, `${nombre}.glb`), nombre);
}
console.log(
  '\nListo. En src/data/tienda.ts, el campo "modelo" de cada producto tiene que apuntar a su archivo:\n' +
    '  modelo: "/models/<nombre>.glb"',
);
