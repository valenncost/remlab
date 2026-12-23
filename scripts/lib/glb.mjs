// Convierte "sopas de triángulos" en un GLB comprimido listo para la web.
// Lo usan tanto los modelos de referencia como la conversión de STL reales.

import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import { KHRDracoMeshCompression } from "@gltf-transform/extensions";
import { draco, simplify, weld } from "@gltf-transform/functions";
import draco3d from "draco3dgltf";
import { MeshoptSimplifier } from "meshoptimizer";

/** Nombre del material que el selector de color de la web busca y pinta. */
export const MATERIAL = "filamento";

/** Por encima de esto se simplifica la malla para que cargue rápido en celulares. */
const MAX_TRIANGULOS = 150_000;

/** Aristas más cerradas que este ángulo quedan marcadas; el resto se suaviza. */
const ANGULO_ARISTA = 40;

/** #rrggbb a los valores lineales que usa glTF. */
const aLineal = (hex) => [
  ...[1, 3, 5].map((i) => {
    const x = parseInt(hex.slice(i, i + 2), 16) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  }),
  1,
];

let io;
async function crearIO() {
  io ??= new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    "draco3d.encoder": await draco3d.createEncoderModule(),
    "draco3d.decoder": await draco3d.createDecoderModule(),
  });
  return io;
}

/**
 * Normales por vértice con ángulo de arista: las caras casi coplanares se
 * suavizan entre sí y las aristas vivas quedan marcadas.
 * @param {Float32Array} pos 9 números por triángulo
 */
export function normales(pos) {
  const triangulos = pos.length / 9;
  const caras = new Float32Array(triangulos * 3); // normal unitaria de cada cara
  const areas = new Float32Array(triangulos);
  const porVertice = new Map(); // posición → triángulos que la tocan
  const clave = (i) =>
    `${Math.round(pos[i] * 1e5)},${Math.round(pos[i + 1] * 1e5)},${Math.round(pos[i + 2] * 1e5)}`;

  for (let t = 0; t < triangulos; t++) {
    const i = t * 9;
    const ux = pos[i + 3] - pos[i], uy = pos[i + 4] - pos[i + 1], uz = pos[i + 5] - pos[i + 2];
    const vx = pos[i + 6] - pos[i], vy = pos[i + 7] - pos[i + 1], vz = pos[i + 8] - pos[i + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const largo = Math.hypot(nx, ny, nz) || 1;
    caras[t * 3] = nx / largo;
    caras[t * 3 + 1] = ny / largo;
    caras[t * 3 + 2] = nz / largo;
    areas[t] = largo;
    for (let v = 0; v < 3; v++) {
      const k = clave(i + v * 3);
      const lista = porVertice.get(k);
      if (lista) lista.push(t);
      else porVertice.set(k, [t]);
    }
  }

  const limite = Math.cos((ANGULO_ARISTA * Math.PI) / 180);
  const salida = new Float32Array(pos.length);
  for (let t = 0; t < triangulos; t++) {
    const ax = caras[t * 3], ay = caras[t * 3 + 1], az = caras[t * 3 + 2];
    for (let v = 0; v < 3; v++) {
      const i = t * 9 + v * 3;
      let nx = 0, ny = 0, nz = 0;
      for (const o of porVertice.get(clave(i))) {
        const bx = caras[o * 3], by = caras[o * 3 + 1], bz = caras[o * 3 + 2];
        if (ax * bx + ay * by + az * bz >= limite) {
          nx += bx * areas[o];
          ny += by * areas[o];
          nz += bz * areas[o];
        }
      }
      const largo = Math.hypot(nx, ny, nz) || 1;
      salida[i] = nx / largo;
      salida[i + 1] = ny / largo;
      salida[i + 2] = nz / largo;
    }
  }
  return salida;
}

/**
 * Centra el conjunto de partes en X y Z y lo apoya sobre el piso (Y = 0).
 * Modifica los arreglos. Devuelve el tamaño total.
 * @param {Float32Array[]} listas
 */
export function apoyarEnElPiso(listas) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const pos of listas) {
    for (let i = 0; i < pos.length; i += 3) {
      for (let e = 0; e < 3; e++) {
        if (pos[i + e] < min[e]) min[e] = pos[i + e];
        if (pos[i + e] > max[e]) max[e] = pos[i + e];
      }
    }
  }
  const dx = (min[0] + max[0]) / 2, dz = (min[2] + max[2]) / 2;
  for (const pos of listas) {
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] -= dx;
      pos[i + 1] -= min[1];
      pos[i + 2] -= dz;
    }
  }
  return { ancho: max[0] - min[0], alto: max[1] - min[1], profundidad: max[2] - min[2] };
}

/**
 * Escribe un GLB con materiales por nombre, soldado y comprimido con Draco.
 * @param {Float32Array | {material: string, pos: Float32Array}[]} partes
 *   Triángulos en METROS, con Y hacia arriba. Un solo arreglo = una sola pieza
 *   con el material "filamento".
 * @param {string} destino Ruta del .glb
 * @param {{maximo?: number, fijos?: Record<string, string>}} opciones `maximo` de triángulos y
 *   color propio (#rrggbb) de los materiales que la tienda no pinta
 */
export async function escribirGLB(partes, destino, nombre = "pieza", { maximo = MAX_TRIANGULOS, fijos = {} } = {}) {
  const lista = ArrayBuffer.isView(partes) ? [{ material: MATERIAL, pos: partes }] : partes;
  const tamano = apoyarEnElPiso(lista.map((p) => p.pos));

  const doc = new Document();
  const buffer = doc.createBuffer();
  const materiales = new Map();
  const material = (nombreMaterial) => {
    if (!materiales.has(nombreMaterial)) {
      materiales.set(
        nombreMaterial,
        doc
          .createMaterial(nombreMaterial)
          .setBaseColorFactor(fijos[nombreMaterial] ? aLineal(fijos[nombreMaterial]) : [0.86, 0.85, 0.82, 1])
          .setMetallicFactor(0)
          .setRoughnessFactor(0.62)
          .setDoubleSided(true),
      );
    }
    return materiales.get(nombreMaterial);
  };

  const malla = doc.createMesh(nombre);
  let triangulos = 0;
  for (const { material: nombreMaterial, pos } of lista) {
    triangulos += pos.length / 9;
    malla.addPrimitive(
      doc
        .createPrimitive()
        .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(pos).setBuffer(buffer))
        .setAttribute(
          "NORMAL",
          doc.createAccessor().setType("VEC3").setArray(normales(pos)).setBuffer(buffer),
        )
        .setMaterial(material(nombreMaterial)),
    );
  }
  doc.createScene(nombre).addChild(doc.createNode(nombre).setMesh(malla));

  const pasos = [weld()];
  if (triangulos > maximo) {
    await MeshoptSimplifier.ready;
    pasos.push(
      simplify({ simplifier: MeshoptSimplifier, ratio: maximo / triangulos, error: 0.001 }),
    );
  }
  pasos.push(draco({ method: "edgebreaker" }));
  await doc.transform(...pasos);

  await mkdir(path.dirname(destino), { recursive: true });
  await (await crearIO()).write(destino, doc);

  const { size } = await stat(destino);
  const mm = (m) => Math.round(m * 1000);
  console.log(
    `  ${path.basename(destino).padEnd(34)} ${String(triangulos).padStart(7)} triángulos  ` +
      `${(size / 1024).toFixed(1).padStart(7)} KB  ` +
      `${mm(tamano.ancho)} × ${mm(tamano.profundidad)} × ${mm(tamano.alto)} mm`,
  );
}
