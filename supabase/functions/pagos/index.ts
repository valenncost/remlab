// Función "pagos" de Supabase: cobra en línea por Mercado Pago (Checkout Pro): tarjetas,
// cuotas, Rapipago, Pago Fácil y dinero en cuenta. Se configura en el panel
// (Ajustes → Cobrar en línea).
//
// · accion "crear": la tienda la llama con el código de seguimiento del pedido recién
//   guardado; se arma el cobro con el total que dice la base (nunca el que manda el
//   navegador) y se devuelve la dirección de pago.
// · accion "verificar": la página del pedido pregunta cómo quedó el pago al volver.
// · ?webhook=1: la pasarela avisa que cambió un pago. Nunca se le cree al aviso: se le
//   pregunta a la pasarela con nuestras credenciales y recién ahí se marca cobrado.
//
// Las credenciales las carga el panel en pasarela_config, que solo lee el servidor.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const base = createClient(URL_BASE, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const URL_FUNCION = `${URL_BASE}/functions/v1/pagos`;
const MERCADOPAGO = "https://api.mercadopago.com";

/** A dónde se vuelve después de pagar. Las pasarelas no aceptan direcciones locales (localhost). */
const SITIOS = [/^https:\/\/(www\.)?remlab3d\.com$/];
const SITIO = "https://remlab3d.com";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (datos: unknown, estado = 200) =>
  new Response(JSON.stringify(datos), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });

interface Config {
  mp_access_token: string;
  prueba: boolean;
  activa: boolean;
}

async function leerConfig(): Promise<Config> {
  const { data, error } = await base
    .from("pasarela_config")
    .select("mp_access_token,prueba,activa")
    .eq("id", 1)
    .single();
  if (error) throw error;
  return data as Config;
}

/** Cabeceras para hablar con Mercado Pago, o null si falta el access token. */
function credenciales(c: Config): Record<string, string> | null {
  return c.mp_access_token ? { Authorization: `Bearer ${c.mp_access_token}` } : null;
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

/* ------------------------------------------------------------------ */
/* Cómo está el pago en Mercado Pago                                   */
/* ------------------------------------------------------------------ */

interface Consulta {
  /** Alguna operación de este pedido, por su total, está pagada. */
  pagada?: { operacion: string };
  /** Texto del último estado, para mostrar. */
  estado: string;
}

const MP_TEXTO: Record<string, string> = {
  approved: "Aprobado",
  authorized: "Autorizado",
  pending: "Pendiente",
  in_process: "En revisión",
  in_mediation: "En disputa",
  rejected: "Rechazado",
  cancelled: "Cancelado",
  refunded: "Devuelto",
  charged_back: "Contracargo",
};

async function consultarMercadoPago(pedido: Pedido, claves: Record<string, string>): Promise<Consulta | null> {
  const url = new URL(`${MERCADOPAGO}/v1/payments/search`);
  url.searchParams.set("external_reference", pedido.id);
  url.searchParams.set("sort", "date_created");
  url.searchParams.set("criteria", "desc");
  const respuesta = await fetch(url, { headers: claves });
  const cuerpo = await respuesta.json().catch(() => null);
  if (!respuesta.ok || !Array.isArray(cuerpo?.results)) {
    console.error("Mercado Pago no respondió la consulta", respuesta.status, JSON.stringify(cuerpo)?.slice(0, 300));
    return null;
  }
  const pagos: Record<string, unknown>[] = cuerpo.results.filter(
    (p: Record<string, unknown>) =>
      String(p.external_reference ?? "") === pedido.id &&
      Math.abs(Number(p.transaction_amount ?? 0) - pedido.total) < 1,
  );
  const pagado = pagos.find((p) => p.status === "approved");
  if (pagado) return { pagada: { operacion: String(pagado.id ?? "") }, estado: "Aprobado" };
  const estado = pagos[0] ? (MP_TEXTO[String(pagos[0].status)] ?? String(pagos[0].status)) : "";
  return { estado };
}

/** Le pregunta a la pasarela cómo está el pago de un pedido y lo anota. */
async function verificar(pedido: Pedido): Promise<{ pago: string; estado: string }> {
  if (pedido.pago === "pagado") return { pago: "pagado", estado: "Aprobado" };
  const config = await leerConfig();
  const claves = credenciales(config);
  if (!claves) return { pago: pedido.pago, estado: "" };

  const consulta = await consultarMercadoPago(pedido, claves);
  if (!consulta) return { pago: pedido.pago, estado: "" };

  if (consulta.pagada) {
    const prueba = config.prueba ? " (prueba)" : "";
    const { data: marcado } = await base
      .from("pedidos")
      .update({
        pago: "pagado",
        // Los pagos en modo prueba quedan marcados: no entró plata.
        medio_pago: `Tarjeta${prueba}`,
        pasarela_estado: `Aprobado${prueba}`,
        pasarela_operacion: `Mercado Pago ${consulta.pagada.operacion}`,
      })
      .eq("id", pedido.id)
      .eq("pago", "pendiente")
      .select("id");
    if (marcado?.length) await avisarPago(pedido.id);
    return { pago: "pagado", estado: "Aprobado" };
  }

  if (consulta.estado) await base.from("pedidos").update({ pasarela_estado: consulta.estado }).eq("id", pedido.id);
  return { pago: pedido.pago, estado: consulta.estado };
}

/* ------------------------------------------------------------------ */
/* Armar el cobro                                                      */
/* ------------------------------------------------------------------ */

async function pedidoPorSeguimiento(codigo: unknown): Promise<Pedido | null> {
  if (typeof codigo !== "string" || !/^[0-9a-f-]{36}$/i.test(codigo)) return null;
  const { data } = await base.from("pedidos").select(COLUMNAS).eq("seguimiento", codigo).maybeSingle();
  return (data as Pedido) ?? null;
}

async function cobroMercadoPago(pedido: Pedido, claves: Record<string, string>, datos: Datos) {
  const respuesta = await fetch(`${MERCADOPAGO}/checkout/preferences`, {
    method: "POST",
    headers: { ...claves, "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [
        {
          id: String(pedido.numero),
          title: `Pedido #${pedido.numero} · REMLAB`,
          quantity: 1,
          unit_price: pedido.total,
          currency_id: "ARS",
        },
      ],
      payer: { email: datos.email, name: pedido.nombre },
      external_reference: pedido.id,
      back_urls: { success: datos.vuelta, pending: datos.vuelta, failure: datos.vuelta },
      auto_return: "approved",
      notification_url: `${URL_FUNCION}?webhook=1`,
      statement_descriptor: "REMLAB",
    }),
  });
  const cuerpo = await respuesta.json().catch(() => null);
  if (!respuesta.ok || !cuerpo?.init_point) {
    console.error("Mercado Pago no creó el pago", respuesta.status, JSON.stringify(cuerpo)?.slice(0, 400));
    return null;
  }
  return String(cuerpo.init_point);
}

interface Datos {
  email: string;
  vuelta: string;
}

async function crear(req: Request, entrada: Record<string, unknown>) {
  const config = await leerConfig();
  const claves = credenciales(config);
  if (!config.activa || !claves) return responder({ error: "El pago con tarjeta no está disponible." }, 409);

  const pedido = await pedidoPorSeguimiento(entrada.seguimiento);
  if (!pedido) return responder({ error: "No encontramos el pedido." }, 404);
  if (pedido.pago === "pagado") return responder({ pagado: true });
  if (pedido.estado === "cancelado") return responder({ error: "El pedido está cancelado." }, 409);
  if (pedido.total <= 0) return responder({ error: "El pedido no tiene un total para cobrar." }, 409);

  const email = String(entrada.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return responder({ error: "Revisá el mail." }, 400);

  const origen = req.headers.get("origin") ?? "";
  const sitio = SITIOS.some((r) => r.test(origen)) ? origen : SITIO;
  const datos: Datos = { email, vuelta: `${sitio}/pedido?c=${entrada.seguimiento}` };

  const url = await cobroMercadoPago(pedido, claves, datos);
  if (!url) return responder({ error: "No se pudo abrir el pago. Probá de nuevo en un rato." }, 502);

  await base
    .from("pedidos")
    .update({ email, medio_pago: "Tarjeta", pasarela_estado: "Esperando el pago" })
    .eq("id", pedido.id);
  return responder({ url, prueba: config.prueba });
}

/* ------------------------------------------------------------------ */
/* Avisos de la pasarela                                               */
/* ------------------------------------------------------------------ */

/** Saca del aviso el pedido al que se refiere. Del aviso no se cree nada más. */
async function pedidoDelAviso(url: URL, texto: string): Promise<string | null> {
  let aviso: Record<string, any> = {};
  try {
    aviso = JSON.parse(texto);
  } catch {
    aviso = Object.fromEntries(new URLSearchParams(texto));
  }
  // Mercado Pago: trae el id del pago; se le pide el pago y de ahí sale el pedido.
  const tipo = String(aviso?.type ?? aviso?.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "");
  const idPago = String(aviso?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (tipo !== "payment" || !/^\d+$/.test(idPago)) return null;
  const config = await leerConfig();
  const claves = credenciales(config);
  if (!claves) return null;
  const respuesta = await fetch(`${MERCADOPAGO}/v1/payments/${idPago}`, { headers: claves });
  const pago = await respuesta.json().catch(() => null);
  const externa = String(pago?.external_reference ?? "");
  return /^[0-9a-f-]{36}$/i.test(externa) ? externa : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);
  const url = new URL(req.url);

  try {
    if (url.searchParams.has("webhook")) {
      const idPedido = await pedidoDelAviso(url, await req.text());
      if (idPedido) {
        const { data } = await base.from("pedidos").select(COLUMNAS).eq("id", idPedido).maybeSingle();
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
