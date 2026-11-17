// Mide la carga de una página como PageSpeed en celular, aproximado: pantalla de
// celular, CPU 4 veces más lenta, red 4G lenta y sin placa de video (PageSpeed
// dibuja el 3D por software). Suma las tareas largas de los primeros segundos
// igual que el Total Blocking Time (lo que pasa de 50 ms en cada una).
//
// Uso (con la tienda corriendo, por ejemplo `npm run build && npm start`):
//   node pruebas/medir-carga.mjs [url] [segundos]
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(RAIZ, "package.json"));
const { chromium } = require("playwright-core");

const url = process.argv[2] ?? "http://localhost:3000/";
const segundos = Number(process.argv[3] ?? 15);
const navegador = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find((r) => require("node:fs").existsSync(r));

const browser = await chromium.launch({
  executablePath: navegador,
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const contexto = await browser.newContext({
  viewport: { width: 412, height: 823 },
  deviceScaleFactor: 1.75,
  isMobile: true,
  hasTouch: true,
});
const pagina = await contexto.newPage();
const cdp = await contexto.newCDPSession(pagina);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await cdp.send("Network.emulateNetworkConditions", {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
});
await pagina.addInitScript(() => {
  window.__tareas = [];
  new PerformanceObserver((lista) => {
    for (const t of lista.getEntries()) window.__tareas.push([t.startTime, t.duration]);
  }).observe({ type: "longtask", buffered: true });
});

// --css="..." suma estilos a la página, para probar qué pasa sin algo (por ejemplo sin el fondo).
const css = process.argv.find((a) => a.startsWith("--css="))?.slice(6);
if (css) {
  await pagina.addInitScript((estilos) => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = estilos;
      document.head.append(s);
    });
  }, css);
}
const perfilar = process.argv.includes("--perfil");
if (perfilar) {
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
  await cdp.send("Profiler.start");
}
const inicio = Date.now();
await pagina.goto(url, { waitUntil: "load" });
const cargo = Date.now() - inicio;
await pagina.waitForTimeout(segundos * 1000);
const datos = await pagina.evaluate(() => {
  const pintura = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
  return { tareas: window.__tareas, fcp: pintura, gpu: document.documentElement.dataset.gpu ?? "si" };
});
const despues = datos.tareas.filter(([inicio]) => inicio >= datos.fcp);
const tbt = despues.reduce((s, [, d]) => s + Math.max(0, d - 50), 0);
const masLargas = [...datos.tareas].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([i, d]) => `${Math.round(d)} ms @ ${(i / 1000).toFixed(1)} s`);
console.log(`${url}`);
console.log(`  carga: ${(cargo / 1000).toFixed(1)} s · FCP ${(datos.fcp / 1000).toFixed(1)} s · placa de video: ${datos.gpu}`);
console.log(`  tareas largas: ${datos.tareas.length} · bloqueo total (≈TBT): ${Math.round(tbt)} ms`);
console.log(`  las más largas: ${masLargas.join(", ") || "ninguna"}`);
if (perfilar) {
  // Dónde se fue el tiempo: por función y archivo (tiempo propio, sin contar lo que llama).
  const { profile } = await cdp.send("Profiler.stop");
  const porNodo = new Map(profile.nodes.map((n) => [n.id, n]));
  const propio = new Map();
  profile.samples.forEach((id, i) => {
    const n = porNodo.get(id);
    const { functionName, url: archivo, lineNumber } = n.callFrame;
    const clave = `${functionName || "(anónima)"} ${archivo.split("/").pop()}:${lineNumber}`;
    propio.set(clave, (propio.get(clave) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
  });
  console.log("  dónde se va el tiempo:");
  for (const [clave, ms] of [...propio].sort((a, b) => b[1] - a[1]).slice(0, 18)) {
    console.log(`    ${Math.round(ms).toString().padStart(6)} ms  ${clave}`);
  }
}
await browser.close();
