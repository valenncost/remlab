"use client";

// Conexión del panel con la base de datos. Solo se usa dentro de /panel.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { conexion, hayConexion } from "@/data/conexion";

let cliente: SupabaseClient | null = null;

/** El cliente de Supabase del panel (uno solo por pestaña). Tira error si no hay base conectada. */
export function base(): SupabaseClient {
  if (!hayConexion) throw new Error("Falta conectar la base de datos (src/data/conexion.ts).");
  cliente ??= createClient(conexion.url, conexion.clave, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "remlab-panel" },
  });
  return cliente;
}

/** Devuelve los datos de una consulta o tira su error, con un mensaje que se puede mostrar. */
export async function sacar<T>(
  consulta: PromiseLike<{ data: T | null; error: { message: string; code?: string } | null }>,
): Promise<T> {
  const { data, error } = await consulta;
  if (error) throw new Error(mensajeDeError(error));
  return data as T;
}

/** Traduce los errores más comunes de la base a algo que se entienda. */
export function mensajeDeError(error: { message: string; code?: string }): string {
  if (error.code === "23505") return "Ya existe otro con ese mismo nombre o dirección.";
  if (error.code === "23503") return "No se puede borrar porque hay productos o pedidos que lo usan.";
  if (error.code === "42501" || /row-level security/i.test(error.message)) {
    return "Tu usuario no tiene permiso para hacer este cambio.";
  }
  if (/Failed to fetch|NetworkError|timeout/i.test(error.message)) {
    return "No hay conexión con la base de datos. Revisá internet y probá de nuevo.";
  }
  return error.message;
}

/**
 * Le avisa a la tienda pública que hubo cambios, para que los muestre enseguida
 * en vez de esperar al minuto de la próxima lectura. Si falla, no pasa nada.
 */
export async function avisarALaTienda(): Promise<void> {
  try {
    const { data } = await base().auth.getSession();
    const llave = data.session?.access_token;
    if (!llave) return;
    await fetch("/api/actualizar", {
      method: "POST",
      headers: { Authorization: `Bearer ${llave}` },
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    // La tienda se pone al día sola en un minuto.
  }
}
