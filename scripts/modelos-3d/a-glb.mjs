// Pasa a GLB las piezas de `piezas.py` que tienen vista 3D en la tienda (public/models/).
// Uso: npm run modelos:fotos   (antes hay que instalar lo que dice base.py)
//
// Los nombres de material siguen la convención de src/lib/pintura.ts.

import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escribirGLB } from "../lib/glb.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DESTINO = path.join(AQUI, "..", "..", "public", "models");
const F = "filamento";

/** slug → pieza, material de cada color y escala para llegar a la medida del producto. */
const PIEZAS = {
  "lampara-de-luna": { pieza: "luna", materiales: ["luz", F] },
  mandarina: { pieza: "mandarina", materiales: [`${F}-1`, `${F}-2`, `${F}-3`] },
  "soporte-para-reloj": { pieza: "reloj", materiales: [F, "acento"], fijos: { acento: "#f28a1e" } },
  "exhibidor-de-perfumes": { pieza: "exhibidor", materiales: [`${F}-1`, `${F}-2`, `${F}-1`] },
  "cisne-para-cocina": { pieza: "cisne", materiales: [F] },
  "cactus-organizador": { pieza: "cactus", materiales: [`${F}-1`, `${F}-2`] },
  "choclo-articulado": { pieza: "choclo", materiales: [F], escala: 0.725 },
  "soporte-de-celular": { pieza: "celular", materiales: [F], escala: 0.9 },
};

const mallas = mkdtempSync(path.join(tmpdir(), "mallas-"));
execFileSync("python3", ["piezas.py", "--relieve", ...Object.values(PIEZAS).map((p) => p.pieza)], {
  cwd: AQUI,
  env: { ...process.env, MALLAS: `${mallas}/` },
  stdio: "inherit",
});

for (const [slug, { pieza, materiales, fijos, escala = 1 }] of Object.entries(PIEZAS)) {
  const leer = async (parte, Tipo) => {
    const b = await readFile(path.join(mallas, `${pieza}.${parte}`));
    return new Tipo(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  };
  const [v, t, c] = [await leer("v", Float32Array), await leer("t", Uint32Array), await leer("c", Uint8Array)];
  const partes = new Map();
  for (let i = 0; i < c.length; i++) {
    const material = materiales[c[i] - 1];
    if (!partes.has(material)) partes.set(material, []);
    const lista = partes.get(material);
    // De milímetros con Z arriba a metros con Y arriba.
    for (let k = 0; k < 3; k++) {
      const j = t[i * 3 + k] * 3;
      lista.push((v[j] * escala) / 1000, (v[j + 2] * escala) / 1000, (-v[j + 1] * escala) / 1000);
    }
  }
  await escribirGLB(
    [...partes].map(([material, pos]) => ({ material, pos: Float32Array.from(pos) })),
    path.join(DESTINO, `${slug}.glb`),
    slug,
    { maximo: 90_000, fijos },
  );
}
console.log("Listo. Para las portadas: npm run posters");
