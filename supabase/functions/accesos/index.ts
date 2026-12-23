// Función "accesos" de Supabase: los dueños del panel suman a alguien desde Ajustes → Usuarios.
// Habilita el mail y devuelve la llave de un solo uso con la que esa persona elige su contraseña.
// No manda mails: el link se pasa a mano (WhatsApp), así no depende de tener un correo configurado.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const base = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (datos: unknown, estado = 200) =>
  new Response(JSON.stringify(datos), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });

/** true si quien llama inició sesión con un mail confirmado que figura como dueño. */
async function esDuenio(req: Request): Promise<boolean> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const { data } = await base.auth.getUser(token);
  const email = data.user?.email?.toLowerCase();
  if (!email || !data.user?.email_confirmed_at) return false;
  const { data: fila } = await base.from("panel_usuarios").select("duenio").eq("email", email).maybeSingle();
  return fila?.duenio === true;
}

async function buscarCuenta(email: string) {
  for (let pagina = 1; pagina <= 20; pagina++) {
    const { data, error } = await base.auth.admin.listUsers({ page: pagina, perPage: 200 });
    if (error) throw error;
    const cuenta = data.users.find((u) => u.email?.toLowerCase() === email);
    if (cuenta || data.users.length < 200) return cuenta;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder({ error: "Método no permitido" }, 405);

  try {
    if (!(await esDuenio(req))) return responder({ error: "Solo los dueños pueden dar acceso." }, 403);

    const datos = (await req.json().catch(() => ({}))) as { email?: string; nombre?: string };
    const email = String(datos.email ?? "").trim().toLowerCase();
    const nombre = String(datos.nombre ?? "").trim().slice(0, 60);
    if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return responder({ error: "Escribí el mail completo de la persona." }, 400);
    }

    const { data: actual } = await base.from("panel_usuarios").select("duenio").eq("email", email).maybeSingle();
    // El link permite cambiar la contraseña: nunca se crea para la cuenta de un dueño.
    if (actual?.duenio) return responder({ error: "Ese mail es de un dueño: ya tiene acceso." }, 400);
    if (!actual) {
      const { error } = await base.from("panel_usuarios").insert({ email, nombre });
      if (error) throw error;
    }

    let cuenta = await buscarCuenta(email);
    if (cuenta && !cuenta.email_confirmed_at) {
      // Cuenta a medio crear: se borra para que nadie quede adentro con una contraseña puesta de antes.
      const { error } = await base.auth.admin.deleteUser(cuenta.id);
      if (error) throw error;
      cuenta = undefined;
    }
    const tipo = cuenta ? "recovery" : "invite";
    const { data, error } = await base.auth.admin.generateLink({ type: tipo, email });
    if (error || !data.properties?.hashed_token) throw error ?? new Error("sin llave");
    return responder({ llave: data.properties.hashed_token, tipo });
  } catch (e) {
    console.error("accesos", (e as Error).message);
    return responder({ error: "No se pudo crear el link. Probá de nuevo." }, 500);
  }
});
