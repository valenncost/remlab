// Función "avisos" de Supabase: manda los avisos del panel a los celulares y compus
// que los activaron. La llama la base cuando entra un pedido desde la tienda, y el
// panel para pedir la clave pública o mandar un aviso de prueba.
//
// Las claves de los avisos se crean solas la primera vez y quedan en
// panel_avisos_config, que solo lee el servidor. No hace falta cargar nada a mano.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import webpush from "npm:web-push@3.6.7";

const base = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const responder = (datos: unknown, estado = 200) =>
  new Response(JSON.stringify(datos), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });

interface Config {
  secreto: string;
  vapid_publica: string | null;
  vapid_privada: string | null;
}

async function leerConfig(): Promise<Config> {
  const { data, error } = await base
    .from("panel_avisos_config")
    .select("secreto,vapid_publica,vapid_privada")
    .eq("id", 1)
    .single();
  if (error) throw error;
  return data as Config;
}

/** Devuelve la configuración con las claves creadas (las crea la primera vez). */
async function config(): Promise<Required<{ [K in keyof Config]: string }>> {
  let actual = await leerConfig();
  if (!actual.vapid_publica || !actual.vapid_privada) {
    const claves = webpush.generateVAPIDKeys();
    // Solo se guardan si todavía no había: si dos pedidos llegan juntos, gana el primero.
    await base
      .from("panel_avisos_config")
      .update({ vapid_publica: claves.publicKey, vapid_privada: claves.privateKey })
      .eq("id", 1)
      .is("vapid_publica", null);
    actual = await leerConfig();
  }
  return actual as Required<{ [K in keyof Config]: string }>;
}

interface Aviso {
  titulo: string;
  texto: string;
  url: string;
  etiqueta: string;
}

/** Manda el aviso a cada suscripción. Borra las que el navegador ya dio de baja. */
async function mandar(aviso: Aviso, soloEmail?: string) {
  const { vapid_publica, vapid_privada } = await config();
  webpush.setVapidDetails("https://remlab3d.com/panel", vapid_publica, vapid_privada);

  let consulta = base.from("panel_avisos").select("endpoint,p256dh,auth");
  if (soloEmail) consulta = consulta.eq("email", soloEmail);
  const { data: suscripciones, error } = await consulta;
  if (error) throw error;

  const cuerpo = JSON.stringify(aviso);
  let enviados = 0;
  await Promise.all(
    (suscripciones ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          cuerpo,
          { TTL: 60 * 60 * 24, urgency: "high" },
        );
        enviados++;
      } catch (e) {
        const codigo = (e as { statusCode?: number }).statusCode;
        if (codigo === 404 || codigo === 410) {
          await base.from("panel_avisos").delete().eq("endpoint", s.endpoint);
        } else {
          console.error("No se pudo mandar un aviso", codigo, (e as Error).message);
        }
      }
    }),
  );
  return { enviados, total: suscripciones?.length ?? 0 };
}

const pesos = (n: number) => `$${new Intl.NumberFormat("es-AR").format(n)}`;

/** El mail de quien llama, si es un usuario del panel con el mail confirmado. */
async function usuarioDelPanel(req: Request): Promise<string | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await base.auth.getUser(token);
  const email = data.user?.email?.toLowerCase();
  if (!email || !data.user?.email_confirmed_at) return null;
  const { data: fila } = await base.from("panel_usuarios").select("email").eq("email", email).maybeSingle();
  return fila ? email : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);

  let datos: { accion?: string; pedido_id?: string; id?: string };
  try {
    datos = await req.json();
  } catch {
    return responder({ error: "Falta el cuerpo" }, 400);
  }

  try {
    switch (datos.accion) {
      // La clave pública que usa el navegador para suscribirse. No es secreta.
      case "clave": {
        const { vapid_publica } = await config();
        return responder({ clave: vapid_publica });
      }

      // La base avisa que entró un pedido desde la tienda.
      case "pedido": {
        const { secreto } = await leerConfig();
        if (req.headers.get("x-secreto") !== secreto) return responder({ error: "No autorizado" }, 401);
        const { data: pedido, error } = await base
          .from("pedidos")
          .select("numero,nombre,total,entrega,origen")
          .eq("id", datos.pedido_id ?? "")
          .single();
        if (error || !pedido) return responder({ error: "No existe el pedido" }, 404);
        const resultado = await mandar({
          titulo: `Pedido nuevo #${pedido.numero}`,
          texto: `${pedido.nombre} · ${pesos(pedido.total)} · ${pedido.entrega === "retiro" ? "Retira" : "Envío"}`,
          url: `/panel/pedidos/detalle?n=${pedido.numero}`,
          etiqueta: `pedido-${pedido.numero}`,
        });
        return responder(resultado);
      }

      // La función "pagos" avisa que entró un pago con tarjeta.
      case "pago": {
        const { secreto } = await leerConfig();
        if (req.headers.get("x-secreto") !== secreto) return responder({ error: "No autorizado" }, 401);
        const { data: pedido, error } = await base
          .from("pedidos")
          .select("numero,nombre,total")
          .eq("id", datos.pedido_id ?? "")
          .single();
        if (error || !pedido) return responder({ error: "No existe el pedido" }, 404);
        const resultado = await mandar({
          titulo: `Pago aprobado #${pedido.numero}`,
          texto: `${pedido.nombre} pagó ${pesos(pedido.total)} con tarjeta.`,
          url: `/panel/pedidos/detalle?n=${pedido.numero}`,
          etiqueta: `pago-${pedido.numero}`,
        });
        return responder(resultado);
      }

      // La base avisa que alguien usó el botón de arrepentimiento.
      case "arrepentimiento": {
        const { secreto } = await leerConfig();
        if (req.headers.get("x-secreto") !== secreto) return responder({ error: "No autorizado" }, 401);
        const { data: fila, error } = await base
          .from("arrepentimientos")
          .select("codigo,nombre,pedido")
          .eq("id", datos.id ?? "")
          .single();
        if (error || !fila) return responder({ error: "No existe" }, 404);
        const resultado = await mandar({
          titulo: "Botón de arrepentimiento",
          texto: `${fila.nombre} quiere devolver una compra${fila.pedido ? ` (pedido ${fila.pedido})` : ""}. Código ${fila.codigo}.`,
          url: "/panel",
          etiqueta: `arrepentimiento-${fila.codigo}`,
        });
        return responder(resultado);
      }

      // Aviso de prueba, desde Ajustes del panel: solo a los aparatos de quien lo pide.
      case "prueba": {
        const email = await usuarioDelPanel(req);
        if (!email) return responder({ error: "No autorizado" }, 401);
        const resultado = await mandar(
          {
            titulo: "Avisos de REMLAB",
            texto: "Así te va a llegar cada pedido nuevo de la tienda.",
            url: "/panel/pedidos",
            etiqueta: "prueba",
          },
          email,
        );
        return responder(resultado);
      }

      default:
        return responder({ error: "Acción desconocida" }, 400);
    }
  } catch (e) {
    console.error(e);
    return responder({ error: "Error interno" }, 500);
  }
});
