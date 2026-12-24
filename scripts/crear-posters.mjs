// Genera las portadas (posters) de los productos en public/posters/:
//   <slug>-<color>.webp   productos con selector de color (una por color)
//   <slug>.webp           el resto
// Son las imágenes livianas que se ven mientras carga el modelo 3D, y las
// miniaturas del carrito.
//
// Abre el Chrome o Edge instalado en la compu, carga cada GLB con el mismo
// encuadre que usa la tienda, lo pinta igual que la tienda y guarda la imagen
// con fondo transparente.
//
// Uso: npm run posters

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SALIDA = path.join(RAIZ, "public", "posters");
const LADO = 720;

const aUrl = (...partes) => pathToFileURL(path.join(RAIZ, ...partes)).href;
const { productos, filamentos } = await import(aUrl("src", "data", "tienda.ts"));
const { pintura } = await import(aUrl("src", "lib", "pintura.ts"));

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
// CHROME=ruta usa ese navegador en vez del instalado.
const { CHROME } = process.env;
for (const cual of CHROME ? [{ executablePath: CHROME }] : [{ channel: "chrome" }, { channel: "msedge" }]) {
  try {
    navegador = await chromium.launch({ ...cual, args: ["--enable-unsafe-swiftshader"] });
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
    // En compus lentas baja la resolución y la portada sale recortada.
    customElements.get("model-viewer").minimumRenderScale = 1;
  });
  await rm(SALIDA, { recursive: true, force: true });
  await mkdir(SALIDA, { recursive: true });

  console.log("Portadas → public/posters/");
  let total = 0;
  for (const producto of productos.filter((p) => p.modelo)) {
    // Carga el modelo una sola vez.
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

    // Una portada por color si hay selector; una sola si no.
    const variantes =
      producto.colorModo === "elegir"
        ? producto.colores.map((id) => ({ id, archivo: `${producto.slug}-${id}.webp` }))
        : [{ id: null, archivo: `${producto.slug}.webp` }];

    for (const { id, archivo } of variantes) {
      const plan = pintura(producto, filamentos, id, null);
      const base64 = await pagina.evaluate(async ({ materiales, emision }) => {
        const visor = document.getElementById("v");
        const lista = visor.model.materials;
        const hayNombrados = lista.some((m) => m.name in materiales);
        for (const m of lista) {
          const hex = materiales[m.name] ?? (hayNombrados ? undefined : materiales["filamento"]);
          if (hex) m.pbrMetallicRoughness.setBaseColorFactor(hex);
          if (emision && m.name === "luz") m.setEmissiveFactor(emision);
        }
        await new Promise((r) => setTimeout(r, 180));
        const blob = await visor.toBlob({ mimeType: "image/webp", qualityArgument: 0.88, idealAspect: false });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binario = "";
        for (const b of bytes) binario += String.fromCharCode(b);
        return btoa(binario);
      }, plan);
      const datos = Buffer.from(base64, "base64");
      total += datos.length;
      await writeFile(path.join(SALIDA, archivo), datos);
    }
    console.log(`  ${producto.slug}: ${variantes.length} ${variantes.length === 1 ? "portada" : "portadas"}`);
  }
  console.log(`Listo: ${(total / 1024).toFixed(0)} KB en total.`);
} finally {
  await navegador.close();
  servidor.close();
}
