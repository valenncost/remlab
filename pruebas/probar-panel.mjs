// Prueba el panel de punta a punta, en compu y en celular, contra el simulador local
// (pruebas/simulador.mjs). No toca la base real ni manda nada a internet.
//
// Uso:  npm run prueba:panel            compila la tienda contra el simulador y prueba
//       npm run prueba:panel -- rapido  usa la compilación que ya está en .next
//
// Deja capturas de cada pantalla en pruebas/.tmp/capturas/.
// Ojo: compila con la conexión del simulador. Antes de publicar, volvé a correr `npm run build`.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SALIDA = path.join(RAIZ, "pruebas", ".tmp", "capturas");
const PUERTO_BASE = 54321;
const PUERTO_TIENDA = 3111;
const origen = `http://localhost:${PUERTO_TIENDA}`;
const entorno = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${PUERTO_BASE}`,
  NEXT_PUBLIC_SUPABASE_KEY: "prueba",
};
const next = path.join(RAIZ, "node_modules", "next", "dist", "bin", "next");
mkdirSync(SALIDA, { recursive: true });

/** Vuelve a una página ya visitada. Chrome sin ventana deja sin cerrar las precargas que salen de su caché,
 *  así que "networkidle" no llega nunca: se espera la carga y un momento para que la página responda. */
async function volver(pagina, url) {
  const respuesta = await pagina.goto(url, { waitUntil: "load" });
  await pagina.waitForTimeout(1200);
  return respuesta;
}

const hijos = [];
function levantar(argumentos, listo) {
  return new Promise((resolver, rechazar) => {
    const hijo = spawn(process.execPath, argumentos, { cwd: RAIZ, env: entorno });
    hijos.push(hijo);
    let salida = "";
    const mirar = (dato) => {
      salida += dato;
      if (salida.includes(listo)) resolver(hijo);
    };
    hijo.stdout.on("data", mirar);
    hijo.stderr.on("data", (d) => {
      const texto = String(d);
      if (/error/i.test(texto)) console.error("   [servidor]", texto.trim().slice(0, 300));
      mirar(d);
    });
    hijo.on("exit", (codigo) => rechazar(new Error(`${argumentos[0]} terminó (${codigo}):\n${salida.slice(-600)}`)));
  });
}
const apagar = () => hijos.forEach((h) => h.kill());
process.on("exit", apagar);

await levantar([path.join("pruebas", "simulador.mjs"), String(PUERTO_BASE)], "Simulador de Supabase");
if (!process.argv.includes("rapido")) {
  console.log("Compilando la tienda contra el simulador…");
  const compilacion = spawnSync(process.execPath, [next, "build", "--webpack"], { cwd: RAIZ, env: entorno, encoding: "utf8" });
  if (compilacion.status !== 0) {
    console.error(compilacion.stdout.slice(-3000), compilacion.stderr.slice(-3000));
    process.exit(1);
  }
}
// Seguro: si la compilación que está en .next apunta a la base real, no se prueba nada.
const compilado = path.join(RAIZ, ".next", "static");
const apuntaAlSimulador =
  existsSync(compilado) &&
  readdirSync(compilado, { recursive: true, withFileTypes: true }).some(
    (f) =>
      f.isFile() &&
      f.name.endsWith(".js") &&
      readFileSync(path.join(f.parentPath, f.name), "utf8").includes(`localhost:${PUERTO_BASE}`),
  );
if (!apuntaAlSimulador) {
  console.error("La compilación de .next no apunta al simulador. Corré `npm run prueba:panel` sin \"rapido\".");
  process.exit(1);
}
await levantar([next, "start", "-p", String(PUERTO_TIENDA)], "Ready in");

const require = createRequire(path.join(RAIZ, "package.json"));
const { chromium } = require("playwright-core");
const navegador = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].find(existsSync);
const claves = JSON.parse(readFileSync(path.join(RAIZ, "pruebas", ".tmp", "credenciales.json"), "utf8"));
const browser = await chromium.launch({ executablePath: navegador, headless: true });

const errores = [];
let fallas = 0;
const ok = (nombre, valor, extra = "") => {
  if (!valor) fallas++;
  console.log(valor ? "  ok " : "  MAL", nombre, valor ? "" : extra);
};
const foto = (pagina, nombre, completa = false) =>
  pagina.screenshot({ path: path.join(SALIDA, `${nombre}.jpg`), type: "jpeg", quality: 82, fullPage: completa });
const desborde = (pagina) => pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

function escuchar(pagina, etiqueta) {
  pagina.on("console", (m) => {
    if (m.type() !== "error") return;
    const texto = m.text();
    // Respuestas esperadas: contraseña equivocada, borrado protegido, una dirección que no existe.
    if (/status of (400|404|409)/.test(texto)) return;
    errores.push(`${etiqueta}: ${texto}`);
  });
  pagina.on("pageerror", (e) => errores.push(`${etiqueta}: ${e}`));
}

/** Va a una página del panel y espera a que deje de pedir cosas. Si no para, dice qué quedó pendiente. */
const pendientes = new Map();
function seguirRed(pagina) {
  pagina.on("request", (r) => pendientes.set(r, `${r.method()} ${r.url()}`.slice(0, 140)));
  pagina.on("requestfinished", (r) => pendientes.delete(r));
  pagina.on("requestfailed", (r) => pendientes.delete(r));
}
async function ir(pagina, ruta) {
  await pagina.goto(origen + ruta, { waitUntil: "load" });
  for (let i = 0; i < 40; i++) {
    await pagina.waitForTimeout(250);
    if (pendientes.size === 0 && i >= 2) return;
  }
  errores.push(`${ruta}: pedidos de red que no terminan: ${[...pendientes.values()].join(" | ")}`);
}

/** Completa los datos del comprador en el carrito. Con `calle`, también la dirección de envío. */
async function completarDatos(pagina, d) {
  await pagina.getByLabel("Mail", { exact: true }).fill(d.email);
  await pagina.getByLabel("Nombre", { exact: true }).fill(d.nombre);
  await pagina.getByLabel("Apellido").fill(d.apellido);
  await pagina.getByLabel("Código de área").fill(d.area);
  await pagina.getByLabel("Número de teléfono").fill(d.numero);
  if (d.dni) await pagina.getByLabel("DNI", { exact: true }).fill(d.dni);
  if (d.calle) {
    await pagina.getByLabel("Calle").fill(d.calle);
    await pagina.getByLabel("Número", { exact: true }).fill(d.altura);
    await pagina.getByLabel("Ciudad o localidad").fill(d.ciudad);
    await pagina.getByLabel("Cód. postal").fill(d.cp);
    await pagina.getByLabel("Provincia").selectOption(d.provincia);
  }
}

async function entrar(pagina, email) {
  await pagina.getByLabel("Mail").fill(email);
  await pagina.getByLabel("Contraseña").fill(claves[email]);
  await pagina.getByRole("button", { name: "Entrar", exact: true }).click();
}

let paginaGuardada = "";
const paginaPedidoCelular = () => paginaGuardada;
try {
  const escritorio = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const panel = await escritorio.newPage();
  escuchar(panel, "panel");
  seguirRed(panel);
  const tienda = await escritorio.newPage();
  escuchar(tienda, "tienda");
  const piezas = panel.locator("main li:has(a.enlace)");

  console.log("Acceso");
  await ir(panel, "/panel");
  ok("pide iniciar sesión", await panel.getByRole("heading", { name: "Entrar al panel" }).isVisible());
  await foto(panel, "01-entrar");
  await panel.getByLabel("Mail").fill("panel@remlab.test");
  await panel.getByLabel("Contraseña").fill("contraseña-equivocada");
  await panel.getByRole("button", { name: "Entrar", exact: true }).click();
  await panel.getByText("El mail o la contraseña no coinciden.").waitFor({ timeout: 8000 });
  ok("contraseña equivocada: avisa", true);
  await entrar(panel, "ajeno@remlab.test");
  await panel.getByRole("heading", { name: "Este mail no tiene acceso" }).waitFor({ timeout: 8000 });
  ok("mail no habilitado: no entra", true);
  await panel.getByRole("button", { name: "Salir y entrar con otro mail" }).click();
  await panel.getByRole("heading", { name: "Entrar al panel" }).waitFor();
  await entrar(panel, "panel@remlab.test");

  console.log("Primera vez");
  await panel.getByRole("heading", { name: "Bienvenido al panel" }).waitFor({ timeout: 8000 });
  await foto(panel, "02-primera-vez");
  await panel.getByRole("button", { name: "Cargar las 27 piezas" }).click();
  await panel.getByRole("heading", { name: "Hola, Vale" }).waitFor({ timeout: 15000 });
  ok("carga el catálogo y abre el inicio", true);

  console.log("Productos");
  await panel.locator("aside nav a[href='/panel/productos']").click();
  await panel.getByRole("heading", { name: "Productos" }).waitFor();
  await piezas.first().waitFor();
  ok("lista 27 piezas", (await piezas.count()) === 27, String(await piezas.count()));
  await foto(panel, "04-productos");

  await panel.getByRole("button", { name: "Cambiar el precio de Cubo de queso articulado" }).click();
  await panel.getByLabel("Precio de Cubo de queso articulado").fill("9990");
  await panel.keyboard.press("Enter");
  await panel.getByText("Cubo de queso articulado: $9.990.").waitFor({ timeout: 8000 });
  ok("precio rápido guardado", true);
  await tienda.goto(origen + "/producto/cubo-de-queso", { waitUntil: "networkidle" });
  ok("la tienda muestra el precio nuevo", (await tienda.getByText("$9.990").count()) >= 1);

  await panel.getByRole("switch", { name: "Huevo frito: visible en la tienda" }).click();
  await panel.getByText("Huevo frito quedó oculta.").waitFor({ timeout: 8000 });
  await panel.waitForTimeout(500); // el aviso a la tienda sale justo después del cartel
  await tienda.goto(origen + "/catalogo", { waitUntil: "networkidle" });
  ok("la tienda ya no muestra la pieza oculta", (await tienda.getByText("26 piezas").count()) === 1);

  await panel.getByRole("button", { name: /^Sin precio/ }).click();
  await panel.waitForURL(/ver=sin-precio/);
  await panel.waitForTimeout(400);
  ok("filtro sin precio: 18", (await piezas.count()) === 18, String(await piezas.count()));
  await panel.getByRole("button", { name: /^Todos/ }).click();
  await panel.waitForURL((u) => !u.search);
  await panel.getByLabel("Buscar productos").fill("lampara");
  await panel.waitForTimeout(300);
  ok("búsqueda sin acentos", (await piezas.count()) === 1, String(await piezas.count()));
  await panel.getByLabel("Buscar productos").fill("");

  await panel.getByRole("link", { name: "Mandarina", exact: true }).click();
  await panel.getByRole("heading", { name: "Mandarina" }).waitFor();
  await foto(panel, "05-editor", true);
  await panel.locator("input[type=file]").setInputFiles(path.join(RAIZ, "public", "fotos", "choclo-articulado-1.webp"));
  await panel.locator("img[alt='Foto 4']").waitFor({ timeout: 20000 });
  ok("sube una foto", true);
  await panel.getByLabel("Demora en días").fill("3");
  await panel.getByRole("button", { name: "Mover la foto 4 hacia el principio" }).click();
  await panel.getByRole("button", { name: "Guardar cambios" }).click();
  await panel.getByText("Cambios guardados.").waitFor({ timeout: 8000 });
  ok("guarda la pieza", await panel.getByText("Todo guardado.").isVisible());
  await tienda.goto(origen + "/producto/mandarina", { waitUntil: "networkidle" });
  ok("la tienda muestra la demora nueva", (await tienda.getByText("Demora 3 días").count()) >= 1);
  ok("la tienda muestra la foto nueva", (await tienda.locator("button[aria-label^='Ver la foto']").count()) === 4);
  ok(
    "la foto subida carga",
    await tienda.locator("button[aria-label='Ver la foto 3'] img").evaluate((img) => img.complete && img.naturalWidth > 0),
  );

  await ir(panel, "/panel/productos/editar");
  await panel.getByRole("heading", { name: "Nueva pieza" }).waitFor();
  await panel.getByRole("button", { name: "Crear la pieza" }).click();
  ok("pieza sin nombre: marca el error", await panel.getByText("Escribí el nombre de la pieza.").isVisible());
  await panel.getByLabel("Nombre", { exact: true }).fill("Llavero de prueba");
  await panel.getByLabel("Descripción").fill("Llavero impreso en 3D para probar el panel.");
  await panel.getByLabel(/^Precio/).fill("2500");
  await panel.getByText("El cliente elige el color").click();
  await panel.getByRole("button", { name: "Rojo", exact: true }).click();
  await panel.getByRole("button", { name: "Negro", exact: true }).click();
  await panel.getByRole("button", { name: "Crear la pieza" }).click();
  await panel.getByRole("heading", { name: "Llavero de prueba" }).waitFor({ timeout: 10000 });
  ok("crea la pieza", /id=/.test(panel.url()));
  const nueva = await tienda.goto(origen + "/producto/llavero-de-prueba", { waitUntil: "networkidle" });
  ok("la pieza nueva tiene página en la tienda", nueva.status() === 200 && (await tienda.getByText("$2.500").count()) >= 1, String(nueva.status()));
  ok("con selector de color", (await tienda.getByText("Color del filamento").count()) === 1);

  console.log("App y avisos");
  const manifiesto = await (await tienda.request.get(origen + "/panel.webmanifest")).json();
  ok("manifiesto de la app", manifiesto.start_url === "/panel" && manifiesto.display === "standalone" && manifiesto.icons.length === 3);
  await escritorio.grantPermissions(["notifications"], { origin: origen });
  // Chrome automatizado no tiene servicio de avisos (es como incógnito): se simula la suscripción.
  // El envío de verdad se probó contra Supabase con la función "avisos".
  await escritorio.addInitScript(() => {
    const crear = (endpoint) => ({
      endpoint,
      toJSON: () => ({ endpoint, keys: { p256dh: "BPrueba", auth: "prueba" } }),
      unsubscribe: async () => (localStorage.removeItem("prueba-push"), true),
    });
    PushManager.prototype.subscribe = async () => {
      const endpoint = "https://push.prueba/" + Math.random().toString(36).slice(2);
      localStorage.setItem("prueba-push", endpoint);
      return crear(endpoint);
    };
    PushManager.prototype.getSubscription = async () => {
      const endpoint = localStorage.getItem("prueba-push");
      return endpoint ? crear(endpoint) : null;
    };
  });
  await ir(panel, "/panel");
  await panel.getByText("Últimos pedidos").waitFor();
  ok("service worker registrado", await panel.evaluate(async () => Boolean(await navigator.serviceWorker.getRegistration("/panel"))));
  ok("link al manifiesto", (await panel.locator("link[rel=manifest]").getAttribute("href")) === "/panel.webmanifest");
  await panel.getByRole("heading", { name: "Enterate al toque de cada pedido" }).waitFor({ timeout: 8000 });
  await foto(panel, "07b-invitacion-avisos");
  await panel.locator("aside").getByRole("button", { name: "Instalar app" }).click();
  await panel.getByRole("heading", { name: "Instalá el panel como app" }).waitFor();
  await foto(panel, "07c-instalar");
  await panel.getByRole("button", { name: "Entendido" }).click();
  await panel.getByRole("button", { name: "Activar avisos" }).click();
  const activados = await panel
    .getByText("Avisos activados en este aparato.")
    .waitFor({ timeout: 15000 })
    .then(() => true, () => false);
  ok("avisos activados", activados, await panel.locator("[role=alert]").allTextContents().then(String));
  ok("la invitación se va", (await panel.getByRole("heading", { name: "Enterate al toque de cada pedido" }).count()) === 0);
  await panel.locator("aside nav a[href='/panel/ajustes']").click();
  await panel.getByRole("heading", { name: "App y avisos" }).waitFor();
  ok("ajustes: avisos prendidos", (await panel.getByRole("switch", { name: "Avisos de pedidos nuevos en este aparato" }).getAttribute("aria-checked")) === "true");
  await panel.getByRole("button", { name: "Mandar un aviso de prueba" }).click();
  await panel.getByText("Aviso de prueba enviado. Llega en unos segundos.").waitFor({ timeout: 8000 });
  await panel.locator("#app").scrollIntoViewIfNeeded();
  await foto(panel, "07d-app-y-avisos");

  console.log("Pedido desde la tienda");
  await tienda.goto(origen + "/producto/soporte-para-reloj?color=azul", { waitUntil: "networkidle" });
  await tienda.getByRole("button", { name: "Sumar una unidad" }).click();
  await tienda.getByRole("button", { name: "Agregar al carrito" }).first().click();
  await tienda.goto(origen + "/producto/lampara-de-luna", { waitUntil: "networkidle" });
  await tienda.getByRole("button", { name: "Agregar al carrito" }).first().click();
  await tienda.goto(origen + "/carrito", { waitUntil: "networkidle" });
  await tienda.getByLabel("Nombre", { exact: true }).waitFor();
  await foto(tienda, "06-carrito", true);
  await tienda.getByRole("button", { name: "Hacer el pedido" }).click();
  ok(
    "carrito: pide los datos completos",
    (await tienda.getByText("Escribí tu nombre.").isVisible()) &&
      (await tienda.getByText("Escribí la calle.").isVisible()) &&
      (await tienda.getByText("Elegí la provincia.").isVisible()),
  );
  await completarDatos(tienda, {
    email: "camila@ejemplo.com",
    nombre: "Camila",
    apellido: "Suárez",
    area: "0291",
    numero: "15 555 0101",
    dni: "30.111.222",
    calle: "Rivadavia",
    altura: "100",
    ciudad: "Punta Alta",
    cp: "8109",
    provincia: "Buenos Aires",
  });
  await foto(tienda, "06b-carrito-datos", true);
  await tienda.getByRole("button", { name: "Hacer el pedido" }).click();
  await tienda.getByText(/Recibimos tu pedido #\d+/).waitFor({ timeout: 10000 });
  const numero = Number(/#(\d+)/.exec(await tienda.getByText(/Recibimos tu pedido #\d+/).textContent())[1]);
  ok(`pedido guardado (#${numero})`, numero >= 1001);
  const mensaje = decodeURIComponent(
    await tienda.getByRole("link", { name: "Enviar el pedido por WhatsApp" }).getAttribute("href"),
  );
  ok(
    "mensaje de WhatsApp con número, variantes y total",
    mensaje.includes(`#${numero}`) && mensaje.includes("color Azul") && mensaje.includes("luz cálida") && mensaje.includes("$75.970"),
    mensaje,
  );
  await foto(tienda, "07-pedido-recibido");
  const llamados = await (await tienda.request.get(`http://localhost:${PUERTO_BASE}/prueba/avisos`)).json();
  ok("la base pidió avisar del pedido", llamados.length === 1 && llamados[0].accion === "pedido" && Boolean(llamados[0].pedido_id), JSON.stringify(llamados));
  await tienda.goto(origen + "/carrito", { waitUntil: "networkidle" });
  ok("el carrito quedó vacío", await tienda.getByText("Todavía no agregaste ninguna pieza.").isVisible());

  console.log("Pedidos en el panel");
  await ir(panel, "/panel");
  await panel.getByText("Últimos pedidos").waitFor();
  ok("inicio: 1 pedido nuevo", (await panel.getByRole("link", { name: /^1\s*Nuevos, sin confirmar/ }).count()) === 1);
  ok("inicio: globo en el menú", (await panel.locator("aside nav a[href='/panel/pedidos']").textContent()).includes("1"));
  await foto(panel, "08-inicio");
  await panel.locator("aside nav a[href='/panel/pedidos']").click();
  await panel.getByRole("heading", { name: "Pedidos", exact: true }).waitFor();
  await panel.getByRole("link", { name: new RegExp(`#${numero}`) }).filter({ visible: true }).waitFor();
  await foto(panel, "09-pedidos");
  await panel.getByRole("link", { name: new RegExp(`#${numero}`) }).filter({ visible: true }).click();
  await panel.getByRole("heading", { name: `Pedido #${numero}` }).waitFor();
  ok(
    "detalle: piezas y variantes",
    (await panel.getByText("Azul · 2 × $12.990").count()) === 1 && (await panel.getByText("Luz cálida · 1 × $49.990").count()) === 1,
  );
  ok("detalle: dirección completa, mail y DNI", (await panel.getByText("Rivadavia 100, Punta Alta (CP 8109), Buenos Aires").count()) === 1 && (await panel.getByText("DNI 30111222").count()) === 1 && (await panel.getByText("+54 9 291 5550101").count()) >= 1);
  await panel.getByRole("button", { name: "Confirmar pedido" }).click();
  await panel.getByText(`Pedido #${numero}: confirmado.`).waitFor({ timeout: 8000 });
  await panel.getByLabel("Envío").fill("3500");
  await panel.getByLabel("Envío").blur();
  await panel.getByText("Costo de envío guardado.").waitFor({ timeout: 8000 });
  ok("total con envío", (await panel.getByText("$79.470").count()) >= 1);
  await panel.getByRole("button", { name: "Cobrado", exact: true }).click();
  await panel.getByRole("status").filter({ hasText: "Marcado como cobrado." }).waitFor({ timeout: 8000 });
  await panel.getByLabel("Medio de pago").selectOption("Transferencia");
  await panel.getByText("Medio de pago guardado.").waitFor({ timeout: 8000 });
  await panel.getByRole("button", { name: "Agregar", exact: true }).click();
  await panel.getByLabel("Solo la ve el panel").fill("Quiere que lo envolvamos para regalo.");
  await panel.getByRole("button", { name: "Guardar", exact: true }).click();
  await panel.getByText("Nota guardada.").waitFor({ timeout: 8000 });
  await panel.waitForTimeout(600);
  const historial = await panel.locator("ol > li").allTextContents();
  ok(
    "historial con entrada, confirmación y cobro",
    historial.length === 3 && /recibido desde la tienda/.test(historial[0]) && /nuevo a confirmado/.test(historial[1]) && /cobrado/.test(historial[2]),
    JSON.stringify(historial),
  );
  const confirmar = decodeURIComponent(await panel.getByRole("link", { name: "Confirmar el pedido" }).getAttribute("href"));
  ok(
    "mensaje de confirmación para el cliente",
    confirmar.startsWith("https://wa.me/5492915550101?text=") &&
      confirmar.includes("Envío: $3.500") &&
      confirmar.includes("Total: $79.470") &&
      confirmar.includes("Medios de pago: Mercado Pago"),
    confirmar,
  );
  await foto(panel, "10-pedido", true);
  await panel.getByRole("button", { name: "Pasar a impresión" }).click();
  await panel.getByText(`Pedido #${numero}: imprimiendo.`).waitFor({ timeout: 8000 });

  console.log("Pedido cargado a mano");
  await ir(panel, "/panel/pedidos/nuevo");
  await panel.getByLabel("Agregar una pieza").selectOption({ label: "Choclo articulado · $8.990" });
  await panel.getByLabel("Agregar otra pieza").selectOption({ label: "Set de pasta (sin precio)" });
  await panel.getByRole("button", { name: "Guardar el pedido" }).click();
  ok("pedido a mano: pide el nombre", await panel.getByText("Escribí el nombre del cliente.").isVisible());
  await panel.getByLabel("Nombre", { exact: true }).fill("Martín Ríos");
  await panel.getByRole("button", { name: "Guardar el pedido" }).click();
  await panel.getByText("Hay piezas sin precio").waitFor();
  ok("pedido a mano: pide el precio que falta", true);
  await panel.getByLabel("Precio c/u").nth(1).fill("6000");
  await panel.getByLabel("Descuento").fill("990");
  await foto(panel, "11-pedido-a-mano", true);
  await panel.getByRole("button", { name: "Guardar el pedido" }).click();
  await panel.getByRole("heading", { name: /^Pedido #\d+/ }).waitFor({ timeout: 10000 });
  ok(
    "pedido a mano guardado con descuento",
    (await panel.getByText("$14.000").count()) >= 1 && (await panel.getByText("Cargado a mano").count()) >= 1,
  );
  ok("pedido sin teléfono: no ofrece WhatsApp", await panel.getByText("Sin un teléfono válido no se puede abrir WhatsApp.").isVisible());

  console.log("Clientes");
  await panel.locator("aside nav a[href='/panel/clientes']").click();
  await panel.getByRole("button", { name: /Camila Suárez/ }).waitFor();
  ok("dos clientes", (await panel.getByText("2 clientes").count()) === 1);
  await panel.getByRole("button", { name: /Camila Suárez/ }).click();
  await panel.getByLabel("Notas sobre el cliente").fill("Compra para regalar.");
  await panel.getByRole("button", { name: "Guardar la nota" }).click();
  await panel.getByText("Nota guardada.").waitFor({ timeout: 8000 });
  await foto(panel, "12-clientes");

  console.log("Ajustes");
  await panel.locator("aside nav a[href='/panel/ajustes']").click();
  await panel.getByLabel("Frase").waitFor();
  await panel.getByLabel("Frase").fill("Tus ideas en otra dimensión, hoy");
  await panel.getByLabel("Dirección exacta del retiro (privada)").fill("Calle de Prueba 123");
  await panel.getByLabel("Descuento por transferencia (%)").fill("10");
  await panel.getByLabel("Alias").fill("remlab.prueba");
  await panel.getByLabel("CBU o CVU", { exact: true }).fill("0000003100000000000001");
  await panel.getByLabel("Titular de la cuenta").fill("REMLAB Prueba");
  await foto(panel, "13-ajustes", true);
  await panel.getByRole("button", { name: "Guardar cambios" }).click();
  await panel.getByText("Ajustes guardados.").waitFor({ timeout: 8000 });
  await tienda.goto(origen + "/", { waitUntil: "networkidle" });
  ok("la tienda muestra la frase nueva", (await tienda.locator("h1").textContent()).includes("hoy"));
  const paginas = await Promise.all(
    ["/", "/carrito", "/catalogo", "/personalizados"].map(async (r) => (await tienda.request.get(origen + r)).text()),
  );
  ok("la dirección privada no sale en la tienda", paginas.every((html) => !html.includes("Calle de Prueba")));
  await panel.getByLabel("Nombre de la nueva categoría").fill("Llaveros");
  await panel.getByLabel("Nombre de la nueva categoría").press("Enter");
  await panel.getByText("Categoría “Llaveros” creada.").waitFor({ timeout: 8000 });
  await panel.getByRole("button", { name: "Subir Llaveros" }).click();
  await panel.waitForTimeout(500);
  await panel.getByLabel("Nombre del nuevo color").fill("Turquesa");
  await panel.getByLabel("Nombre del nuevo color").press("Enter");
  await panel.getByText("Color “Turquesa” creado.").waitFor({ timeout: 8000 });
  await panel.getByLabel("Mail de la persona").fill("socia@remlab.test");
  await panel.getByRole("button", { name: "Dar acceso" }).click();
  await panel.getByText("socia@remlab.test ya tiene acceso. Pasale el link.").waitFor({ timeout: 8000 });
  const mensajeAcceso = new URL(await panel.getByRole("link", { name: "Mandarlo por WhatsApp" }).getAttribute("href"));
  const linkAcceso = mensajeAcceso.searchParams.get("text").match(/http\S+/)[0];
  await panel.locator("#usuarios").screenshot({ path: path.join(SALIDA, "13b-usuarios.jpg"), type: "jpeg", quality: 85 });
  const deSocia = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const socia = await deSocia.newPage();
  escuchar(socia, "socia");
  await socia.goto(linkAcceso, { waitUntil: "load" });
  await socia.getByRole("heading", { name: "Te dieron acceso al panel" }).waitFor({ timeout: 8000 });
  await foto(socia, "13c-primer-acceso");
  await socia.getByLabel("Contraseña").fill("clave-de-prueba-1");
  await socia.getByRole("button", { name: "Guardar y entrar" }).click();
  await socia.getByRole("heading", { name: /^Hola/ }).or(socia.getByRole("heading", { name: "Inicio" })).first().waitFor({ timeout: 10000 });
  ok("link de acceso: elige la contraseña y entra", !socia.url().includes("acceso="));
  await socia.goto(`${origen}/panel/ajustes`, { waitUntil: "load" });
  await socia.getByText("pedíselo a los dueños").waitFor({ timeout: 10000 });
  ok("quien no es dueño no puede sumar gente", (await socia.getByRole("button", { name: "Dar acceso" }).count()) === 0);
  await deSocia.close();
  const otra = await (await browser.newContext()).newPage();
  await otra.goto(linkAcceso, { waitUntil: "load" });
  await otra.getByLabel("Contraseña").fill("clave-de-prueba-2");
  await otra.getByRole("button", { name: "Guardar y entrar" }).click();
  await otra.getByText("Este link ya se usó o venció.").waitFor({ timeout: 8000 });
  ok("el link de acceso sirve una sola vez", true);
  await otra.context().close();

  // Botón de arrepentimiento: deja un código y aparece en el inicio del panel.
  await tienda.goto(origen + "/", { waitUntil: "networkidle" });
  await tienda.getByRole("link", { name: "Botón de arrepentimiento" }).click();
  await tienda.getByLabel("Nombre y apellido").fill("Ana Prueba");
  await tienda.getByLabel("Mail").fill("ana@prueba.test");
  await tienda.getByRole("button", { name: "Pedir la devolución" }).click();
  await tienda.getByText(/^AR-[0-9A-F]{8}$/).waitFor({ timeout: 8000 });
  await foto(tienda, "13d-arrepentimiento");
  const lector = await escritorio.newPage();
  await lector.goto(`${origen}/panel`, { waitUntil: "load" });
  await lector.getByText("Ana Prueba").waitFor({ timeout: 10000 });
  await foto(lector, "13e-inicio-arrepentimiento");
  await lector.getByRole("button", { name: "Marcar resuelta" }).click();
  await lector.getByRole("button", { name: "Marcar resuelta" }).last().click();
  await lector.getByText("Devolución resuelta.").waitFor({ timeout: 8000 });
  ok("arrepentimiento: código, aviso en el panel y resuelto", true);
  await lector.close();
  await panel.getByRole("button", { name: "Eliminar Lámparas" }).click();
  await panel.getByRole("button", { name: "Eliminar", exact: true }).click();
  await panel.getByText("No se puede borrar porque hay productos o pedidos que lo usan.").waitFor({ timeout: 8000 });
  ok("categorías, colores, usuarios y borrado protegido", true);
  await tienda.goto(origen + "/catalogo", { waitUntil: "networkidle" });
  ok("la tienda muestra la categoría nueva", (await tienda.getByRole("link", { name: "Llaveros", exact: true }).count()) === 1);

  // Pedido con retiro: el aviso de "listo" lleva la dirección privada.
  await ir(panel, "/panel/pedidos/nuevo");
  await panel.getByLabel("Agregar una pieza").selectOption({ label: "Mandarina · $14.990" });
  await panel.getByLabel("Nombre", { exact: true }).fill("Lucía Paz");
  await panel.getByLabel("WhatsApp").fill("2915550202");
  await panel.getByRole("button", { name: "Guardar el pedido" }).click();
  await panel.getByRole("heading", { name: /^Pedido #\d+/ }).waitFor({ timeout: 10000 });
  const listo = decodeURIComponent(await panel.getByRole("link", { name: "Avisar que está listo" }).getAttribute("href"));
  ok("aviso de retiro con la dirección privada", listo.includes("listo para retirar") && listo.includes("Calle de Prueba 123"), listo);

  console.log("Transferencia con descuento");
  await volver(tienda, origen + "/producto/mandarina");
  await tienda.getByRole("button", { name: "Agregar al carrito" }).first().click();
  await volver(tienda, origen + "/carrito");
  await tienda.getByText("¿Cómo pagás?").waitFor({ timeout: 8000 });
  ok("sin cobro en línea: solo transferencia, sin coordinar por WhatsApp", (await tienda.getByText("Lo coordinamos por WhatsApp").count()) === 0 && (await tienda.locator("label", { hasText: "Tarjeta de crédito" }).count()) === 0);
  await tienda.locator("label", { hasText: "10% OFF" }).click();
  ok("descuento en el resumen", (await tienda.getByText("−$1.499").count()) === 1 && (await tienda.getByText("$13.491").count()) >= 1);
  await completarDatos(tienda, {
    email: "pedro@ejemplo.com",
    nombre: "Pedro",
    apellido: "Gil",
    area: "291",
    numero: "5550404",
    dni: "28123123",
    calle: "Alsina",
    altura: "55",
    ciudad: "Bahía Blanca",
    cp: "8000",
    provincia: "Buenos Aires",
  });
  await foto(tienda, "15b-carrito-transferencia", true);
  await tienda.getByRole("button", { name: "Hacer el pedido · $13.491" }).click();
  await tienda.getByText(/Recibimos tu pedido #\d+/).waitFor({ timeout: 10000 });
  ok("datos para transferir con el total de la base", (await tienda.getByText("Transferí $13.491").count()) === 1 && (await tienda.getByText("remlab.prueba").count()) === 1);
  const comprobante = decodeURIComponent(await tienda.getByRole("link", { name: "Mandar el comprobante" }).getAttribute("href"));
  ok("mensaje del comprobante", comprobante.includes("$13.491") && comprobante.includes("transferencia"), comprobante);
  await foto(tienda, "15c-transferir", true);
  await tienda.getByRole("link", { name: "Ver el estado del pedido" }).click();
  await tienda.getByRole("heading", { name: "Recibimos tu pedido" }).waitFor({ timeout: 8000 });
  ok("la página del pedido muestra los datos para transferir", (await tienda.getByText("remlab.prueba").filter({ visible: true }).count()) === 1 && (await tienda.getByText("Descuento", { exact: true }).filter({ visible: true }).count()) === 1, `alias ${await tienda.getByText("remlab.prueba").count()} · descuento ${await tienda.getByText("Descuento").allTextContents()}`);
  await foto(tienda, "15d-pedido-transferencia", true);

  console.log("Pago con tarjeta y envío");
  await ir(panel, "/panel/ajustes");
  await panel.getByRole("heading", { name: "Cobrar en línea" }).waitFor({ timeout: 8000 });
  ok("sin Mobbex en Ajustes", (await panel.getByText("Mobbex").count()) === 0);
  await panel.getByRole("switch", { name: "Cobrar en línea en la tienda" }).click();
  await panel.getByRole("switch", { name: "Modo prueba" }).click();
  await panel.getByRole("button", { name: "Guardar", exact: true }).click();
  ok("pide el access token de Mercado Pago", await panel.getByText("Para cobrar con Mercado Pago hace falta").isVisible());
  await panel.getByLabel("Access token de Mercado Pago").fill("APP_USR-prueba-1234");
  await panel.getByRole("button", { name: "Guardar", exact: true }).click();
  await panel.getByText("Listo: la tienda ya cobra en línea.").waitFor({ timeout: 8000 });
  ok("la clave no vuelve al navegador", (await panel.getByText("clave terminada en 1234").count()) === 1 && (await panel.getByLabel("Cambiar el access token").inputValue()) === "");
  await panel.locator("#tarjeta").scrollIntoViewIfNeeded();
  await foto(panel, "15-ajustes-tarjeta");

  await volver(tienda, origen + "/producto/lampara-de-luna");
  await tienda.getByRole("button", { name: "Agregar al carrito" }).first().click();
  await volver(tienda, origen + "/carrito");
  await tienda.getByText("¿Cómo pagás?").waitFor({ timeout: 8000 });
  ok("ofrece Mercado Pago con Rapipago y Pago Fácil", (await tienda.locator("label", { hasText: "Rapipago, Pago Fácil" }).count()) === 1);
  await tienda.locator("label", { hasText: "Retiro en" }).click();
  ok("retiro: no pide DNI ni dirección", (await tienda.getByLabel("DNI", { exact: true }).count()) === 0 && (await tienda.getByLabel("Calle").count()) === 0);
  await tienda.getByRole("button", { name: /^Ir a pagar/ }).click();
  ok("pide un mail válido", await tienda.getByText("Escribí un mail válido").isVisible());
  await completarDatos(tienda, { email: "julia@ejemplo.com", nombre: "Julia", apellido: "Ortiz", area: "291", numero: "5550303" });
  await tienda.locator("label", { hasText: "Envío por" }).click();
  await completarDatos(tienda, {
    email: "julia@ejemplo.com",
    nombre: "Julia",
    apellido: "Ortiz",
    area: "291",
    numero: "5550303",
    dni: "33444555",
    calle: "Belgrano",
    altura: "1200",
    ciudad: "Córdoba",
    cp: "X5000",
    provincia: "Córdoba",
  });
  await foto(tienda, "16-carrito-tarjeta", true);
  await tienda.getByRole("button", { name: /^Ir a pagar/ }).click();
  await tienda.waitForURL(/\/pedido\?c=.*status=approved/, { timeout: 15000 });
  await tienda.getByRole("heading", { name: "¡Pago aprobado!" }).waitFor({ timeout: 10000 });
  const pagado = Number(/Pedido #(\d+)/.exec(await tienda.locator("main").innerText())[1]);
  ok(`vuelve de pagar con el pedido aprobado (#${pagado})`, (await tienda.getByText("Pagado · Tarjeta").count()) === 1);
  const paginaPedido = tienda.url().replace(/&status.*$/, "");
  paginaGuardada = paginaPedido;
  await foto(tienda, "17-pedido-pagado", true);

  await ir(panel, `/panel/pedidos/detalle?n=${pagado}`);
  await panel.getByRole("heading", { name: `Pedido #${pagado}` }).waitFor({ timeout: 8000 });
  ok("panel: cobrado con tarjeta", (await panel.getByText("Pago en línea:").count()) === 1 && (await panel.getByRole("button", { name: "Cobrado", exact: true }).getAttribute("aria-pressed")) === "true");
  for (const [boton, aviso] of [["Confirmar pedido", "confirmado"], ["Pasar a impresión", "imprimiendo"], ["Marcar como listo", "listo"]]) {
    await panel.getByRole("button", { name: boton }).click();
    await panel.getByText(`Pedido #${pagado}: ${aviso}.`).waitFor({ timeout: 8000 });
  }
  await panel.getByLabel("Código de seguimiento").fill("VC123456");
  await panel.getByLabel("Link de seguimiento").fill("https://ejemplo.com/seguimiento/VC123456");
  await panel.getByRole("button", { name: "Guardar y marcar como enviado" }).click();
  await panel.getByText("Datos del envío guardados.").waitFor({ timeout: 8000 });
  ok("pedido enviado", (await panel.getByText("Enviado", { exact: true }).count()) >= 1);
  const despacho = decodeURIComponent(await panel.getByRole("link", { name: "Avisar que se despachó" }).getAttribute("href"));
  ok("mensaje de despacho con código y página del pedido", despacho.includes("VC123456") && despacho.includes("/pedido?c="), despacho);
  await foto(panel, "18-pedido-enviado", true);

  await volver(tienda, paginaPedido);
  await tienda.getByRole("heading", { name: "Tu pedido va en camino" }).waitFor({ timeout: 8000 });
  ok("el cliente ve el seguimiento", (await tienda.getByText("VC123456").count()) === 1 && (await tienda.getByRole("link", { name: "Seguir el envío" }).getAttribute("href")) === "https://ejemplo.com/seguimiento/VC123456");
  await foto(tienda, "19-seguimiento", true);
  ok("pedido inexistente", (await (await tienda.request.get(origen + "/pedido?c=00000000-0000-0000-0000-000000000000")).status()) === 200);

  for (const ruta of ["/panel", "/panel/pedidos", "/panel/productos", "/panel/clientes", "/panel/ajustes"]) {
    await ir(panel, ruta);
    await panel.waitForTimeout(300);
    ok(`compu ${ruta}: sin scroll horizontal`, (await desborde(panel)) <= 0);
  }
  await ir(panel, "/panel");
  await panel.getByText("Últimos pedidos").waitFor();
  await foto(panel, "14-inicio-con-ventas", true);

  console.log("Celular");
  const celular = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const movil = await celular.newPage();
  escuchar(movil, "celular");
  await volver(movil, origen + "/panel");
  await foto(movil, "20-cel-entrar");
  await entrar(movil, "panel@remlab.test");
  await movil.getByText("Últimos pedidos").waitFor({ timeout: 10000 });
  await foto(movil, "21-cel-inicio", true);
  await volver(movil, paginaPedidoCelular());
  await movil.getByRole("heading", { name: "Tu pedido va en camino" }).waitFor({ timeout: 8000 });
  await foto(movil, "28-cel-seguimiento", true);
  ok("Seguimiento: sin scroll horizontal", (await desborde(movil)) <= 0, `${await desborde(movil)}px`);
  await volver(movil, origen + "/panel");
  await movil.getByText("Últimos pedidos").waitFor({ timeout: 10000 });
  ok("celular: botón Instalar arriba", await movil.locator("header").getByRole("button", { name: "Instalar" }).isVisible());
  ok("Inicio: sin scroll horizontal", (await desborde(movil)) <= 0);
  for (const [href, titulo, nombre] of [
    ["/panel/pedidos", "Pedidos", "22-cel-pedidos"],
    ["/panel/productos", "Productos", "24-cel-productos"],
    ["/panel/clientes", "Clientes", "26-cel-clientes"],
    ["/panel/ajustes", "Ajustes", "27-cel-ajustes"],
  ]) {
    await movil.locator(`nav.fixed a[href='${href}']`).click();
    await movil.getByRole("heading", { name: titulo, exact: true }).waitFor();
    await movil.waitForTimeout(800);
    await foto(movil, nombre, href === "/panel/ajustes");
    ok(`${titulo}: sin scroll horizontal`, (await desborde(movil)) <= 0, `${await desborde(movil)}px`);
    if (href === "/panel/pedidos") {
      await movil.getByRole("link", { name: new RegExp(`#${numero}`) }).filter({ visible: true }).click();
      await movil.getByRole("heading", { name: `Pedido #${numero}` }).waitFor();
      await foto(movil, "23-cel-pedido", true);
      ok("Pedido: sin scroll horizontal", (await desborde(movil)) <= 0, `${await desborde(movil)}px`);
    }
    if (href === "/panel/productos") {
      await movil.getByRole("link", { name: "Mandarina", exact: true }).click();
      await movil.getByRole("heading", { name: "Mandarina" }).waitFor();
      await foto(movil, "25-cel-editor", true);
      ok("Editor: sin scroll horizontal", (await desborde(movil)) <= 0, `${await desborde(movil)}px`);
    }
  }
} catch (error) {
  fallas++;
  console.error("\nLa prueba se cortó:", error.message.split("\n").slice(0, 6).join("\n"));
}

await browser.close();
apagar();
console.log("\nerrores de consola:", errores.length ? errores : "ninguno");
console.log(fallas ? `${fallas} pruebas fallaron` : "Todo bien");
console.log(`Capturas en ${SALIDA}`);
process.exit(fallas ? 1 : 0);
