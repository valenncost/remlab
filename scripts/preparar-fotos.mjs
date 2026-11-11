// Prepara las fotos de los productos para la web.
//
// Lee las originales de material/fotos/ (no se suben a GitHub) y escribe en
// public/fotos/ dos versiones livianas de cada una:
//   <slug>-<n>.webp     para la galería del producto (los GIF quedan animados)
//   <slug>-<n>-m.webp   miniatura para tarjetas, carrito y tiras de fotos
//
// Qué foto va con qué producto, y en qué orden, está en scripts/fotos-mapa.json.
// En src/data/tienda.ts, cada producto dice cuántas fotos tiene (`fotos: 3`).
//
// Uso: npm run fotos

import { mkdir, readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEN = path.join(RAIZ, "material", "fotos");
const DESTINO = path.join(RAIZ, "public", "fotos");

const LADO_GALERIA = 1500;
const LADO_MINIATURA = 640;
const ANCHO_ANIMACION = 480;
/** Los GIF muy largos se cortan para que no pesen demasiado. */
const MAX_CUADROS = 70;

const mapa = JSON.parse(await readFile(path.join(RAIZ, "scripts", "fotos-mapa.json"), "utf8"));
await rm(DESTINO, { recursive: true, force: true });
await mkdir(DESTINO, { recursive: true });

let total = 0;
let cantidad = 0;
const usadas = new Set();

console.log("Fotos → public/fotos/");
for (const [slug, archivos] of Object.entries(mapa)) {
  let pesoProducto = 0;
  for (const [i, nombre] of archivos.entries()) {
    const origen = path.join(ORIGEN, nombre);
    const base = path.join(DESTINO, `${slug}-${i + 1}`);
    usadas.add(nombre);

    const info = await sharp(origen, { animated: true }).metadata();
    const animada = (info.pages ?? 1) > 1;

    if (animada) {
      await sharp(origen, { animated: true, pages: Math.min(info.pages, MAX_CUADROS) })
        .resize({ width: ANCHO_ANIMACION, withoutEnlargement: true })
        .webp({ quality: 62, effort: 4 })
        .toFile(`${base}.webp`);
    } else {
      await sharp(origen)
        .rotate() // respeta la orientación de la cámara
        .resize({ width: LADO_GALERIA, height: LADO_GALERIA, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(`${base}.webp`);
    }
    // La miniatura siempre es una imagen quieta (el primer cuadro si era un GIF).
    await sharp(origen, { pages: 1 })
      .rotate()
      .resize({ width: LADO_MINIATURA, height: LADO_MINIATURA, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 74 })
      .toFile(`${base}-m.webp`);

    const peso = (await stat(`${base}.webp`)).size + (await stat(`${base}-m.webp`)).size;
    pesoProducto += peso;
    cantidad++;
  }
  total += pesoProducto;
  console.log(`  ${slug.padEnd(36)} ${String(archivos.length).padStart(2)} fotos  ${(pesoProducto / 1024).toFixed(0).padStart(5)} KB`);
}
console.log(`Listo: ${cantidad} fotos, ${(total / 1024 / 1024).toFixed(1)} MB en total.`);
