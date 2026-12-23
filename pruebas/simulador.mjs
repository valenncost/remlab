// Simulador local de Supabase para probar el panel sin tocar la base real:
// un Postgres de verdad (PGlite) con supabase/esquema.sql, y lo mínimo de las APIs
// de datos, sesión y fotos que usan la tienda y el panel. Los permisos (RLS) son los reales.
//
// Uso: node pruebas/simulador.mjs [puerto]
// Crea dos usuarios de prueba y guarda sus contraseñas en pruebas/.tmp/credenciales.json.
import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { PGlite } from "@electric-sql/pglite";

const PUERTO = Number(process.argv[2] ?? 54321);
const esquema = readFileSync(new URL("../supabase/esquema.sql", import.meta.url), "utf8");
const db = new PGlite();

// Lo que Supabase ya trae y el esquema da por hecho.
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role supabase_auth_admin nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  grant usage on schema auth to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema public, storage to anon, authenticated;
  grant all on storage.objects to authenticated;
  -- pg_net no existe en PGlite: se anotan los llamados para ver que el aviso de pedido salga.
  create schema net;
  create table net.llamados (id serial primary key, url text, body jsonb, headers jsonb, creado timestamptz default now());
  create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int)
    returns bigint language sql as $$ insert into net.llamados (url, body, headers) values (url, body, headers) returning id $$;
`);
await db.exec(esquema.replace(/^create extension .*$/gm, ""));

// Usuarios de prueba. Las contraseñas se generan acá y quedan en un archivo local sin subir.
const usuarios = new Map();
async function crearUsuario(email, enPanel, nombre) {
  const usuario = { id: randomUUID(), email, clave: randomBytes(9).toString("base64url") };
  usuarios.set(email, usuario);
  await db.exec(`
    -- El registro está cerrado: el mail tiene que estar habilitado antes de crear la cuenta.
    insert into public.panel_usuarios (email, nombre, duenio) values ('${email}', '${nombre}', true);
    insert into auth.users values ('${usuario.id}', '${email}', now());
    ${enPanel ? "" : `delete from public.panel_usuarios where email = '${email}';`}
  `);
}
await crearUsuario("panel@remlab.test", true, "Vale Prueba");
await crearUsuario("ajeno@remlab.test", false, "");
mkdirSync(new URL("./.tmp/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("./.tmp/credenciales.json", import.meta.url),
  JSON.stringify(Object.fromEntries([...usuarios].map(([email, u]) => [email, u.clave])), null, 2),
);

const fotos = new Map(); // ruta → { tipo, datos }
const sesiones = new Map(); // llave → usuario
const CLAVES = { ajustes: "id", ajustes_privados: "id", categorias: "id", filamentos: "id", panel_usuarios: "email", productos: "id", clientes: "id", pedidos: "id", pedido_items: "id", panel_avisos: "endpoint" };
const nombreSeguro = (texto) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(texto)) throw Object.assign(new Error(`nombre inválido: ${texto}`), { estado: 400 });
  return `"${texto}"`;
};
const b64 = (objeto) => Buffer.from(JSON.stringify(objeto)).toString("base64url");

const datosDeUsuario = (u) => ({
  id: u.id, aud: "authenticated", role: "authenticated", email: u.email,
  email_confirmed_at: new Date().toISOString(), app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
});
function abrirSesion(usuario) {
  const vence = Math.floor(Date.now() / 1000) + 3600;
  const llave = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: usuario.id, email: usuario.email, role: "authenticated", aud: "authenticated", exp: vence })}.${randomBytes(16).toString("base64url")}`;
  sesiones.set(llave, usuario);
  return { access_token: llave, token_type: "bearer", expires_in: 3600, expires_at: vence, refresh_token: llave, user: datosDeUsuario(usuario) };
}

// Un pedido por vez: PGlite es una sola conexión.
let cola = Promise.resolve();
function conRol(usuario, tarea) {
  const paso = cola.then(async () => {
    const claims = usuario ? { sub: usuario.id, email: usuario.email, role: "authenticated" } : { role: "anon" };
    await db.exec(`set role ${usuario ? "authenticated" : "anon"}; select set_config('request.jwt.claims', '${JSON.stringify(claims)}', false);`);
    try {
      return await tarea();
    } finally {
      await db.exec("reset role");
    }
  });
  cola = paso.catch(() => {});
  return paso;
}

function condiciones(parametros, valores) {
  const partes = [];
  const simbolos = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" };
  for (const [clave, valor] of parametros) {
    if (["select", "order", "limit", "offset", "on_conflict", "columns"].includes(clave)) continue;
    const [operador, ...resto] = valor.split(".");
    const dato = resto.join(".");
    const columna = nombreSeguro(clave);
    if (simbolos[operador]) {
      valores.push(dato);
      partes.push(`${columna} ${simbolos[operador]} $${valores.length}`);
    } else if (operador === "is" && dato === "null") partes.push(`${columna} is null`);
    else if (operador === "in" && /^\(.*\)$/.test(dato)) {
      valores.push(dato.slice(1, -1).split(",").map((v) => v.replace(/^"|"$/g, "")));
      partes.push(`${columna}::text = any($${valores.length}::text[])`);
    }
    else throw Object.assign(new Error(`filtro no soportado: ${clave}=${valor}`), { estado: 400 });
  }
  return partes.length ? `where ${partes.join(" and ")}` : "";
}
const columnas = (select) => (!select || select === "*" ? "*" : select.split(",").map(nombreSeguro).join(","));
function orden(parametros) {
  const pedido = parametros.get("order");
  if (!pedido) return "";
  return `order by ${pedido
    .split(",")
    .map((p) => {
      const [col, sentido] = p.split(".");
      return `${nombreSeguro(col)} ${sentido === "desc" ? "desc" : "asc"}`;
    })
    .join(", ")}`;
}

async function datos(pedido, respuesta, usuario, url) {
  const [, , , recurso, funcion] = url.pathname.split("/");
  const prefiero = pedido.headers.prefer ?? "";
  const unObjeto = (pedido.headers.accept ?? "").includes("vnd.pgrst.object");
  const cuerpo = ["POST", "PATCH"].includes(pedido.method) ? JSON.parse((await leer(pedido)).toString("utf8") || "null") : null;

  if (recurso === "rpc") {
    // Argumentos con nombre, como PostgREST: { datos: {...} } → funcion(datos => $1).
    const nombres = Object.keys(cuerpo ?? {});
    const argumentos = nombres.map((n, i) => `${nombreSeguro(n).slice(1, -1)} => $${i + 1}`).join(", ");
    const valores = nombres.map((n) => (typeof cuerpo[n] === "object" ? JSON.stringify(cuerpo[n]) : cuerpo[n]));
    const fila = await conRol(usuario, () => db.query(`select public.${nombreSeguro(funcion)}(${argumentos}) as r`, valores));
    return responder(respuesta, 200, fila.rows[0].r);
  }

  const tabla = `public.${nombreSeguro(recurso)}`;
  const p = url.searchParams;
  const valores = [];
  const devolver = columnas(p.get("select"));
  const juntar = (origen) => `select coalesce(json_agg(_t), '[]'::json) as j, count(*) as n from (select ${devolver} from ${origen}) _t`;
  let sql;

  if (pedido.method === "GET" || pedido.method === "HEAD") {
    const donde = condiciones(p, valores);
    const limite = p.get("limit") ? `limit ${Number(p.get("limit"))}` : "";
    sql = `select coalesce(json_agg(_t), '[]'::json) as j, (select count(*) from ${tabla} ${donde}) as n from (select ${devolver} from ${tabla} ${donde} ${orden(p)} ${limite}) _t`;
  } else if (pedido.method === "POST") {
    const filas = Array.isArray(cuerpo) ? cuerpo : [cuerpo];
    const cols = Object.keys(filas[0]).map(nombreSeguro);
    valores.push(JSON.stringify(filas));
    let conflicto = "";
    if (prefiero.includes("resolution=")) {
      const clave = (p.get("on_conflict") ?? CLAVES[recurso]).split(",").map(nombreSeguro).join(",");
      conflicto = prefiero.includes("ignore-duplicates")
        ? `on conflict (${clave}) do nothing`
        : `on conflict (${clave}) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(", ")}`;
    }
    sql = `with _i as (insert into ${tabla} (${cols.join(",")}) select ${cols.join(",")} from jsonb_populate_recordset(null::${tabla}, $1::jsonb) ${conflicto} returning *) ${juntar("_i")}`;
  } else if (pedido.method === "PATCH") {
    const cols = Object.keys(cuerpo).map(nombreSeguro);
    valores.push(JSON.stringify(cuerpo));
    const donde = condiciones(p, valores);
    const asignar = cols.map((c) => `${c} = _n.${c}`).join(", ");
    sql = `with _i as (update ${tabla} set ${asignar} from jsonb_populate_record(null::${tabla}, $1::jsonb) _n ${donde.replace(/"([a-z_0-9]+)" (=|<>|>=|<=|>|<|is)/g, `${tabla}."$1" $2`)} returning ${tabla}.*) ${juntar("_i")}`;
  } else if (pedido.method === "DELETE") {
    const donde = condiciones(p, valores);
    sql = `with _i as (delete from ${tabla} ${donde} returning *) ${juntar("_i")}`;
  } else return responder(respuesta, 405, { message: "método no soportado" });

  const fila = (await conRol(usuario, () => db.query(sql, valores))).rows[0];
  const filas = fila.j;
  const cabeceras = { "Content-Range": `${filas.length ? `0-${filas.length - 1}` : "*"}/${fila.n}` };
  if (pedido.method === "HEAD") return responder(respuesta, 200, null, cabeceras);
  if (unObjeto) {
    if (filas.length !== 1) {
      return responder(respuesta, 406, { code: "PGRST116", details: `The result contains ${filas.length} rows`, hint: null, message: "JSON object requested, multiple (or no) rows returned" });
    }
    return responder(respuesta, 200, filas[0], cabeceras);
  }
  if (pedido.method !== "GET" && !prefiero.includes("return=representation")) {
    return responder(respuesta, pedido.method === "POST" ? 201 : 204, null, cabeceras);
  }
  responder(respuesta, pedido.method === "POST" ? 201 : 200, filas, cabeceras);
}

async function sesion(pedido, respuesta, usuario, url) {
  const ruta = url.pathname.replace("/auth/v1/", "");
  const cuerpo = pedido.method === "POST" ? JSON.parse((await leer(pedido)).toString("utf8") || "{}") : {};
  if (ruta === "token" && url.searchParams.get("grant_type") === "password") {
    const u = usuarios.get(String(cuerpo.email).toLowerCase());
    if (!u || u.clave !== cuerpo.password) {
      return responder(respuesta, 400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
    }
    return responder(respuesta, 200, abrirSesion(u));
  }
  if (ruta === "token") {
    const u = sesiones.get(cuerpo.refresh_token);
    return u
      ? responder(respuesta, 200, abrirSesion(u))
      : responder(respuesta, 400, { error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
  }
  // Links de acceso: la llave sirve una sola vez.
  if (ruta === "verify") {
    const u = llavesDeAcceso.get(cuerpo.token_hash);
    if (!u) return responder(respuesta, 403, { error_code: "otp_expired", msg: "Email link is invalid or has expired" });
    llavesDeAcceso.delete(cuerpo.token_hash);
    return responder(respuesta, 200, abrirSesion(u));
  }
  if (ruta === "user" && pedido.method === "PUT" && usuario) {
    const { password } = JSON.parse((await leer(pedido)).toString("utf8") || "{}");
    if (password) usuario.clave = password;
    return responder(respuesta, 200, datosDeUsuario(usuario));
  }
  if (ruta === "user") return usuario ? responder(respuesta, 200, datosDeUsuario(usuario)) : responder(respuesta, 401, { msg: "invalid JWT" });
  if (ruta === "logout") return responder(respuesta, 204, null);
  if (ruta === "signup") return responder(respuesta, 200, { id: randomUUID(), email: cuerpo.email, confirmation_sent_at: new Date().toISOString() });
  if (ruta === "recover") return responder(respuesta, 200, {});
  responder(respuesta, 404, { msg: "no existe" });
}

async function archivos(pedido, respuesta, usuario, url) {
  const ruta = decodeURIComponent(url.pathname.replace("/storage/v1/object/", ""));
  if (pedido.method === "GET" && ruta.startsWith("public/")) {
    const foto = fotos.get(ruta.slice("public/".length));
    if (!foto) return responder(respuesta, 404, { message: "no existe" });
    respuesta.writeHead(200, { "Content-Type": foto.tipo, "Access-Control-Allow-Origin": "*", "Cache-Control": "max-age=3600" });
    return respuesta.end(foto.datos);
  }
  if (pedido.method === "GET" && usuario) {
    // Baldes privados (los STL): solo con sesión.
    const archivo = fotos.get(ruta);
    if (!archivo) return responder(respuesta, 404, { message: "no existe" });
    respuesta.writeHead(200, { "Content-Type": archivo.tipo, "Access-Control-Allow-Origin": "*" });
    return respuesta.end(archivo.datos);
  }
  if (pedido.method === "POST") {
    const [balde, ...resto] = ruta.split("/");
    const crudo = await leer(pedido);
    await conRol(usuario, () => db.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [balde, resto.join("/")]));
    // supabase-js manda el archivo dentro de un formulario: se guarda solo la parte del archivo.
    const tipoPedido = pedido.headers["content-type"] ?? "";
    let datosFoto = crudo;
    let tipo = tipoPedido;
    const limite = /boundary=(.+)$/.exec(tipoPedido)?.[1];
    if (limite) {
      const marca = crudo.lastIndexOf(Buffer.from("filename=", "latin1"));
      const inicio = crudo.indexOf(Buffer.from("\r\n\r\n", "latin1"), marca) + 4;
      const fin = crudo.lastIndexOf(Buffer.from(`\r\n--${limite}`, "latin1"));
      datosFoto = crudo.subarray(inicio, fin);
      tipo = /Content-Type: ([^\r\n]+)/i.exec(crudo.subarray(marca, inicio).toString("latin1"))?.[1] ?? "image/webp";
    }
    fotos.set(ruta, { tipo, datos: datosFoto });
    return responder(respuesta, 200, { Key: ruta, Id: randomUUID() });
  }
  if (pedido.method === "DELETE") {
    const { prefixes = [] } = JSON.parse((await leer(pedido)).toString("utf8") || "{}");
    for (const p of prefixes) fotos.delete(`${ruta}/${p}`);
    return responder(respuesta, 200, prefixes.map((name) => ({ name })));
  }
  responder(respuesta, 404, { message: "no existe" });
}

// La función "avisos" de Supabase: da una clave pública de verdad (para que el navegador
// pueda suscribirse) y, en la prueba, cuenta a cuántos aparatos le "llegaría" el aviso.
const clavePush = (() => {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return ecdh.getPublicKey("base64url");
})();
// La función "accesos" de Supabase, simulada: los dueños suman gente y reciben la llave del link.
const llavesDeAcceso = new Map();
async function funcionAccesos(pedido, respuesta, usuario) {
  const duenio = usuario && (await conRol(usuario, () => db.query("select privado.es_duenio() as si"))).rows[0].si;
  if (!duenio) return responder(respuesta, 403, { error: "Solo los dueños pueden dar acceso." });
  const { email, nombre } = JSON.parse((await leer(pedido)).toString("utf8") || "{}");
  await db.query("insert into public.panel_usuarios (email, nombre) values ($1, $2) on conflict do nothing", [email, nombre]);
  let cuenta = usuarios.get(email);
  const tipo = cuenta ? "recovery" : "invite";
  if (!cuenta) {
    cuenta = { id: randomUUID(), email, clave: randomBytes(9).toString("base64url") };
    usuarios.set(email, cuenta);
    await db.query("insert into auth.users values ($1, $2, now())", [cuenta.id, email]);
  }
  const llave = randomBytes(16).toString("hex");
  llavesDeAcceso.set(llave, cuenta);
  responder(respuesta, 200, { llave, tipo });
}

// La función "pagos" de Supabase, simulada: el pago con tarjeta sale aprobado al instante
// (como si el cliente hubiera pagado en Mercado Pago y Mercado Pago hubiera avisado) y se vuelve a la
// página del pedido con ?status=approved, igual que desde Mercado Pago.
async function funcionPagos(pedido, respuesta) {
  const datos = JSON.parse((await leer(pedido)).toString("utf8") || "{}");
  const { rows } = await db.query("select id, pago from public.pedidos where seguimiento::text = $1", [String(datos.seguimiento ?? "")]);
  if (!rows[0]) return responder(respuesta, 404, { error: "No encontramos el pedido." });
  if (datos.accion === "crear") {
    const config = (await db.query("select activa from public.pasarela_config where id = 1")).rows[0];
    if (!config?.activa) return responder(respuesta, 409, { error: "El pago con tarjeta no está disponible." });
    await db.query(
      "update public.pedidos set pago = 'pagado', medio_pago = 'Tarjeta', email = $2, pasarela_estado = 'Aprobado', pasarela_operacion = 'SIM-1' where id = $1",
      [rows[0].id, String(datos.email ?? "")],
    );
    const origen = pedido.headers.origin ?? "http://localhost:3111";
    return responder(respuesta, 200, { url: `${origen}/pedido?c=${datos.seguimiento}&status=approved&payment_id=SIM` });
  }
  if (datos.accion === "verificar") return responder(respuesta, 200, { pago: rows[0].pago, estado: rows[0].pago === "pagado" ? "Aprobado" : "" });
  responder(respuesta, 400, { error: "Acción desconocida" });
}

async function funcionAvisos(pedido, respuesta, usuario) {
  const { accion } = JSON.parse((await leer(pedido)).toString("utf8") || "{}");
  if (accion === "clave") return responder(respuesta, 200, { clave: clavePush });
  if (accion === "prueba") {
    if (!usuario) return responder(respuesta, 401, { error: "No autorizado" });
    const { rows } = await db.query("select count(*)::int as n from public.panel_avisos where email = $1", [usuario.email]);
    return responder(respuesta, 200, { enviados: rows[0].n, total: rows[0].n });
  }
  responder(respuesta, 400, { error: "Acción desconocida" });
}


function leer(pedido) {
  return new Promise((listo, falla) => {
    const partes = [];
    pedido.on("data", (p) => partes.push(p));
    pedido.on("end", () => listo(Buffer.concat(partes)));
    pedido.on("error", falla);
  });
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET,HEAD,POST,PATCH,PUT,DELETE,OPTIONS",
  "Access-Control-Expose-Headers": "Content-Range",
};
function responder(respuesta, estado, cuerpo, cabeceras = {}) {
  respuesta.writeHead(estado, { "Content-Type": "application/json", ...CORS, ...cabeceras });
  respuesta.end(cuerpo === null ? undefined : JSON.stringify(cuerpo));
}

const ESTADOS_PG = { 23505: 409, 23503: 409, 42501: 403, P0001: 400, 23514: 400 };

http
  .createServer(async (pedido, respuesta) => {
    if (pedido.method === "OPTIONS") return responder(respuesta, 204, null);
    const url = new URL(pedido.url, `http://localhost:${PUERTO}`);
    const llave = (pedido.headers.authorization ?? "").replace(/^Bearer /, "");
    const usuario = sesiones.get(llave) ?? null;
    try {
      if (url.pathname.startsWith("/rest/v1/")) await datos(pedido, respuesta, usuario, url);
      else if (url.pathname.startsWith("/auth/v1/")) await sesion(pedido, respuesta, usuario, url);
      else if (url.pathname.startsWith("/storage/v1/object/")) await archivos(pedido, respuesta, usuario, url);
      else if (url.pathname === "/functions/v1/avisos") await funcionAvisos(pedido, respuesta, usuario);
      else if (url.pathname === "/functions/v1/accesos") await funcionAccesos(pedido, respuesta, usuario);
      else if (url.pathname === "/functions/v1/pagos") await funcionPagos(pedido, respuesta);
      // Solo para las pruebas: los avisos de pedido que la base le pidió mandar a la función.
      else if (url.pathname === "/prueba/avisos")
        responder(respuesta, 200, (await db.query("select body from net.llamados order by id")).rows.map((r) => r.body));
      else responder(respuesta, 404, { message: "no existe" });
    } catch (error) {
      const estado = error.estado ?? ESTADOS_PG[error.code] ?? (/row-level security/.test(error.message) ? 403 : 500);
      if (estado === 500) console.error(pedido.method, pedido.url, error.message);
      if (!respuesta.headersSent) {
        responder(respuesta, estado, { code: error.code ?? "", message: error.message, details: error.detail ?? null, hint: null });
      }
    }
  })
  .listen(PUERTO, () => console.log(`Simulador de Supabase en http://localhost:${PUERTO}`));
