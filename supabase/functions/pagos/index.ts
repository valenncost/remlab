// Función "pagos" de Supabase: cobra con tarjeta por Mobbex (https://mobbex.dev).
//
// · accion "crear": la tienda la llama con el código de seguimiento del pedido recién
//   guardado; se arma el cobro en Mobbex con el total que dice la base (nunca el que
//   manda el navegador) y se devuelve la dirección del pago.
// · accion "verificar": la página del pedido pregunta cómo quedó el pago al volver de Mobbex.
// · ?webhook=1: Mobbex avisa que cambió un pago. Como ese aviso no viene firmado, nunca
//   se le cree: se consulta a Mobbex con nuestras credenciales y recién ahí se marca cobrado.
//
// La clave y el token de Mobbex los carga el panel (Ajustes → Pagos) en pasarela_config,
// que solo lee el servidor. En modo prueba y sin credenciales propias se usan las de
// prueba que Mobbex publica para desarrolladores.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const base = createClient(URL_BASE, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const URL_FUNCION = `${URL_BASE}/functions/v1/pagos`;
const MOBBEX = "https://api.mobbex.com";

/** Credenciales públicas de prueba de Mobbex (https://mobbex.dev/en-first-steps). No cobran de verdad. */
const PRUEBA_MOBBEX = {
  apiKey: "zJ8LFTBX6Ba8D611e9io13fDZAwj0QmKO1Hn1yIj",
  token: "d31f0721-2f85-44e7-bcc6-15e19d1a53cc",
};

/** A dónde se vuelve después de pagar. Mobbex no acepta direcciones locales (localhost). */
const SITIOS = [/^https:\/\/(www\.)?remlab3d\.com$/];
const SITIO = "https://remlab3d.com";

/** Códigos de Mobbex que significan "pagado" (https://mobbex.dev/codigos-de-estado). */
const PAGADO = new Set(["200", "300", "301", "302"]);
const TEXTO_ESTADO: Record<string, string> = {
  "0": "Sin pagar",
  "1": "Pendiente",
  "2": "En espera",
  "3": "Autorizado",
  "100": "En revisión",
  "200": "Aprobado",
  "300": "Acreditado",
  "301": "Liquidado",
  "302": "Conciliado",
  "400": "Rechazado",
  "401": "Vencido",
  "402": "Abandonado",
  "403": "Falló",
  "601": "Cancelado",
  "602": "Devuelto",
};
const textoDe = (codigo: string) =>
  TEXTO_ESTADO[codigo] ?? (codigo.startsWith("41") ? "Rechazado" : `Estado ${codigo}`);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (datos: unknown, estado = 200) =>
  new Response(JSON.stringify(datos), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });

interface Config {
  api_key: string;
  access_token: string;
  prueba: boolean;
  activa: boolean;
}

async function leerConfig(): Promise<Config> {
  const { data, error } = await base
    .from("pasarela_config")
    .select("api_key,access_token,prueba,activa")
    .eq("id", 1)
    .single();
  if (error) throw error;
  return data as Config;
}

function credenciales(c: Config): Record<string, string> | null {
  if (c.api_key && c.access_token) return { "x-api-key": c.api_key, "x-access-token": c.access_token };
  if (c.prueba) return { "x-api-key": PRUEBA_MOBBEX.apiKey, "x-access-token": PRUEBA_MOBBEX.token };
  return null;
}

interface Pedido {
  id: string;
  numero: number;
  nombre: string;
  telefono: string;
  total: number;
  pago: string;
  estado: string;
}

const COLUMNAS = "id,numero,nombre,telefono,total,pago,estado";

/** Le avisa al panel (notificación) que entró un pago. Si falla, no pasa nada. */
async function avisarPago(pedidoId: string) {
  try {
    const { data } = await base.from("panel_avisos_config").select("secreto").eq("id", 1).single();
    if (!data) return;
    await fetch(`${URL_BASE}/functions/v1/avisos`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-secreto": data.secreto },
      body: JSON.stringify({ accion: "pago", pedido_id: pedidoId }),
    });
  } catch (e) {
    console.error("No se pudo avisar el pago", (e as Error).message);
  }
}

/** Le pregunta a Mobbex cómo está el pago de un pedido y lo anota. Devuelve el estado. */
async function verificar(pedido: Pedido): Promise<{ pago: string; estado: string }> {
  if (pedido.pago === "pagado") return { pago: "pagado", estado: "Aprobado" };
  const config = await leerConfig();
  const claves = credenciales(config);
  if (!claves) return { pago: pedido.pago, estado: "" };

  const url = new URL(`${MOBBEX}/p/entity/operations`);
  url.searchParams.set("page", "0");
  url.searchParams.set("limit", "20");
  url.searchParams.set("reference", pedido.id);
  if (config.prueba) url.searchParams.set("test", "true");
  const respuesta = await fetch(url, { headers: claves });
  const cuerpo = await respuesta.json().catch(() => null);
  const operaciones: Record<string, unknown>[] = cuerpo?.data?.docs ?? [];
  if (!respuesta.ok || !cuerpo?.result) {
    console.error("Mobbex no respondió la consulta", respuesta.status, JSON.stringify(cuerpo)?.slice(0, 300));
    return { pago: pedido.pago, estado: "" };
  }

  const codigoDe = (o: Record<string, unknown>) => {
    const s = o.status as unknown;
    if (s && typeof s === "object") return String((s as { code?: unknown }).code ?? "");
    return String(s ?? "");
  };
  // Solo operaciones de este pedido, por el total del pedido.
  const delPedido = operaciones.filter(
    (o) => String(o.reference ?? "") === pedido.id && Math.abs(Number(o.total ?? 0) - pedido.total) < 1,
  );
  const pagada = delPedido.find((o) => PAGADO.has(codigoDe(o)));

  if (pagada) {
    const { data: marcado } = await base
      .from("pedidos")
      .update({
        pago: "pagado",
        // Los pagos en modo prueba quedan marcados: no entró plata.
        medio_pago: config.prueba ? "Tarjeta (prueba)" : "Tarjeta",
        pasarela_estado: config.prueba ? "Aprobado (prueba)" : "Aprobado",
        pasarela_operacion: String(pagada.uid ?? pagada.id ?? ""),
      })
      .eq("id", pedido.id)
      .eq("pago", "pendiente")
      .select("id");
    if (marcado?.length) await avisarPago(pedido.id);
    return { pago: "pagado", estado: "Aprobado" };
  }

  const ultima = delPedido[0];
  const estado = ultima ? textoDe(codigoDe(ultima)) : "";
  if (estado) await base.from("pedidos").update({ pasarela_estado: estado }).eq("id", pedido.id);
  return { pago: pedido.pago, estado };
}

async function pedidoPorSeguimiento(codigo: unknown): Promise<Pedido | null> {
  if (typeof codigo !== "string" || !/^[0-9a-f-]{36}$/i.test(codigo)) return null;
  const { data } = await base.from("pedidos").select(COLUMNAS).eq("seguimiento", codigo).maybeSingle();
  return (data as Pedido) ?? null;
}

async function crear(req: Request, datos: Record<string, unknown>) {
  const config = await leerConfig();
  const claves = credenciales(config);
  if (!config.activa || !claves) return responder({ error: "El pago con tarjeta no está disponible." }, 409);

  const pedido = await pedidoPorSeguimiento(datos.seguimiento);
  if (!pedido) return responder({ error: "No encontramos el pedido." }, 404);
  if (pedido.pago === "pagado") return responder({ pagado: true });
  if (pedido.estado === "cancelado") return responder({ error: "El pedido está cancelado." }, 409);
  if (pedido.total <= 0) return responder({ error: "El pedido no tiene un total para cobrar." }, 409);

  const email = String(datos.email ?? "").trim().toLowerCase();
  const dni = String(datos.dni ?? "").replace(/\D/g, "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return responder({ error: "Revisá el mail." }, 400);
  if (dni.length < 7 || dni.length > 9) return responder({ error: "Revisá el DNI." }, 400);

  const origen = req.headers.get("origin") ?? "";
  const sitio = SITIOS.some((r) => r.test(origen)) ? origen : SITIO;

  const respuesta = await fetch(`${MOBBEX}/p/checkout`, {
    method: "POST",
    headers: { ...claves, "Content-Type": "application/json" },
    body: JSON.stringify({
      total: pedido.total,
      currency: "ARS",
      description: `Pedido #${pedido.numero} · REMLAB`,
      reference: pedido.id,
      test: config.prueba,
      return_url: `${sitio}/pedido?c=${datos.seguimiento}`,
      webhook: `${URL_FUNCION}?webhook=1`,
      timeout: 60,
      customer: { email, name: pedido.nombre, identification: dni, phone: pedido.telefono },
    }),
  });
  const cuerpo = await respuesta.json().catch(() => null);
  if (!respuesta.ok || !cuerpo?.result || !cuerpo?.data?.url) {
    console.error("Mobbex no creó el pago", respuesta.status, JSON.stringify(cuerpo)?.slice(0, 400));
    return responder({ error: "No se pudo abrir el pago. Probá de nuevo en un rato." }, 502);
  }

  await base
    .from("pedidos")
    .update({ email, medio_pago: "Tarjeta", pasarela_estado: "Esperando el pago" })
    .eq("id", pedido.id);
  return responder({ url: cuerpo.data.url, prueba: config.prueba });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);
  const url = new URL(req.url);

  try {
    // Aviso de Mobbex: se toma solo la referencia y se verifica con Mobbex.
    if (url.searchParams.has("webhook")) {
      const texto = await req.text();
      let aviso: Record<string, any> = {};
      try {
        aviso = JSON.parse(texto);
      } catch {
        aviso = Object.fromEntries(new URLSearchParams(texto));
      }
      const referencia = String(aviso?.data?.payment?.reference ?? aviso?.data?.checkout?.reference ?? "");
      if (/^[0-9a-f-]{36}$/i.test(referencia)) {
        const { data } = await base.from("pedidos").select(COLUMNAS).eq("id", referencia).maybeSingle();
        if (data) await verificar(data as Pedido);
      }
      return responder({ ok: true });
    }

    const datos = await req.json().catch(() => ({}));
    switch (datos.accion) {
      case "crear":
        return await crear(req, datos);
      case "verificar": {
        const pedido = await pedidoPorSeguimiento(datos.seguimiento);
        if (!pedido) return responder({ error: "No encontramos el pedido." }, 404);
        return responder(await verificar(pedido));
      }
      default:
        return responder({ error: "Acción desconocida" }, 400);
    }
  } catch (e) {
    console.error(e);
    return responder({ error: "Error interno" }, 500);
  }
});
