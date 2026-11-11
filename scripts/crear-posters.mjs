// Genera las portadas (posters) de cada producto, una por color:
//   public/posters/<slug>-<color>.webp
// Son las imágenes livianas que se ven mientras carga el modelo 3D, y las
// miniaturas del carrito.
//
// Abre el Chrome o Edge instalado en la compu, carga cada GLB con el mismo
// encuadre que usa la tienda, lo pinta con cada color del producto y guarda
// la imagen con fondo transparente.
//
// Uso: npm run posters

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SALIDA = path.join(RAIZ, "public", "posters");
const LADO = 720;

const { productos, filamentos } = await import(
  pathToFileURL(path.join(RAIZ, "src", "data", "tienda.ts")).href
);

const PAGINA = `<!doctype html><meta charset="utf-8">
<style>html,body{margin:0;background:transparent}model-viewer{width:${LADO}px;height:${LADO}px;background:transparent;--poster-color:transparent}</style>
<script type="module" src="/visor.js"></script>
<model-viewer id="v" camera-orbit="-32deg 70deg auto" environment-image="neutral" exposure="1.05"
  shadow-intensity="1" shadow-softness="0.9" interaction-prompt="none"></model-viewer>`;

const TIPOS = { ".glb": "model/gltf-binary", ".js": "text/javascript", ".wasm": "application/wasm" };

const servidor = createServer(async (pedido, respuesta) => {
  const ruta = decodeURIComponent(new URL(pedido.url, "http://x").pathname);
  try {
    if (ruta === "/") {
      respuesta.writeHead(200, { "content-type": "text/html" }).end(PAGINA);
      return;
    }
    const archivo =
      ruta === "/visor.js"
        ? path.join(RAIZ, "node_modules", "@google", "model-viewer", "dist", "model-viewer.min.js")
        : path.join(RAIZ, "public", path.normalize(ruta).replace(/^([/\\])+/, ""));
    if (!archivo.startsWith(RAIZ)) throw new Error("fuera del proyecto");
    const contenido = await readFile(archivo);
    respuesta
      .writeHead(200, { "content-type": TIPOS[path.extname(archivo)] ?? "application/octet-stream" })
      .end(contenido);
  } catch {
    if (!respuesta.headersSent) respuesta.writeHead(404);
    respuesta.end();
  }
});
await new Promise((listo) => servidor.listen(0, "127.0.0.1", listo));
const base = `http://127.0.0.1:${servidor.address().port}`;

let navegador;
for (const channel of ["chrome", "msedge"]) {
  try {
    navegador = await chromium.launch({ channel, args: ["--enable-unsafe-swiftshader"] });
    break;
  } catch {
    // probar el siguiente
  }
}
if (!navegador) {
  servidor.close();
  console.error("No encontré Chrome ni Edge instalados. Instalá uno de los dos y volvé a correr: npm run posters");
  process.exit(1);
}

try {
  const pagina = await navegador.newPage({ viewport: { width: LADO, height: LADO } });
  await pagina.goto(base);
  await pagina.waitForFunction(() => customElements.get("model-viewer"));
  await pagina.evaluate(() => {
    customElements.get("model-viewer").dracoDecoderLocation = "/draco/";
  });
  await mkdir(SALIDA, { recursive: true });

  console.log("Portadas → public/posters/");
  let total = 0;
  for (const producto of productos) {
    // Carga el modelo una sola vez y saca una portada por cada color.
    await pagina.evaluate(async (modelo) => {
      const visor = document.getElementById("v");
      await new Promise((listo, error) => {
        visor.addEventListener("load", listo, { once: true });
        visor.addEventListener("error", () => error(new Error("no cargó " + modelo)), { once: true });
        visor.src = modelo;
      });
      visor.jumpCameraToGoal();
      await new Promise((r) => setTimeout(r, 700)); // deja asentar la sombra
    }, producto.modelo);

    for (const id of producto.colores) {
      const hex = filamentos[id]?.hex;
      if (!hex) continue;
      const base64 = await pagina.evaluate(async (color) => {
        const visor = document.getElementById("v");
        const materiales = visor.model.materials;
        const filamento = materiales.filter((m) => m.name === "filamento");
        (filamento.length ? filamento : materiales).forEach((m) =>
          m.pbrMetallicRoughness.setBaseColorFactor(color),
        );
        await new Promise((r) => setTimeout(r, 180));
        const blob = await visor.toBlob({ mimeType: "image/webp", qualityArgument: 0.88, idealAspect: false });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binario = "";
        for (const b of bytes) binario += String.fromCharCode(b);
        return btoa(binario);
      }, hex);
      const datos = Buffer.from(base64, "base64");
      total += datos.length;
      await writeFile(path.join(SALIDA, `${producto.slug}-${id}.webp`), datos);
    }
    console.log(`  ${producto.slug}: ${producto.colores.length} colores`);
  }
  console.log(`Listo: ${(total / 1024).toFixed(0)} KB en total.`);
} finally {
  await navegador.close();
  servidor.close();
}
