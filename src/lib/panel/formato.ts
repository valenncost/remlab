// Formatos del panel: fechas, teléfonos y direcciones de página.

const ZONA = "America/Argentina/Buenos_Aires";

const fechaCorta = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: ZONA });
const fechaLarga = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: ZONA,
});
const hora = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: ZONA });
const diaClave = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: ZONA });

/** "2026-11-12": el día en hora argentina, para agrupar y comparar. */
export function claveDeDia(fecha: string | Date): string {
  return diaClave.format(typeof fecha === "string" ? new Date(fecha) : fecha);
}

/** "Hoy 14:05", "Ayer 09:30" o "12 nov 14:05". */
export function cuando(iso: string): string {
  const fecha = new Date(iso);
  const hoy = claveDeDia(new Date());
  const ayer = claveDeDia(new Date(Date.now() - 86_400_000));
  const dia = claveDeDia(fecha);
  const prefijo = dia === hoy ? "Hoy" : dia === ayer ? "Ayer" : fechaCorta.format(fecha).replace(".", "");
  return `${prefijo} ${hora.format(fecha)}`;
}

/** "12 de noviembre de 2026, 14:05" */
export function fechaCompleta(iso: string): string {
  const fecha = new Date(iso);
  return `${fechaLarga.format(fecha)}, ${hora.format(fecha)}`;
}

/** "12 nov" */
export function diaCorto(iso: string | Date): string {
  return fechaCorta.format(typeof iso === "string" ? new Date(iso) : iso).replace(".", "");
}

/**
 * Número para wa.me a partir de lo que escribió el cliente. Si no trae el código
 * de país, se asume Argentina (549). Devuelve "" si no hay un número usable.
 */
export function numeroWhatsApp(telefono: string): string {
  let digitos = telefono.replace(/\D/g, "");
  if (digitos.length < 8) return "";
  if (digitos.startsWith("00")) digitos = digitos.slice(2);
  // Con prefijo de otro país (+598, +56…) se usa tal cual.
  if (telefono.trim().startsWith("+") && !digitos.startsWith("54")) return digitos;
  if (digitos.startsWith("54")) {
    const resto = digitos.slice(2).replace(/^9/, "");
    return `549${resto}`;
  }
  return `549${digitos.replace(/^0/, "")}`;
}

export function enlaceWhatsApp(telefono: string, mensaje?: string): string {
  const numero = numeroWhatsApp(telefono);
  if (!numero) return "";
  return `https://wa.me/${numero}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ""}`;
}

/** "Lámpara de Luna (grande)" → "lampara-de-luna-grande" */
export function aSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Pesos escritos en un campo ("12.990", "$ 12990") → 12990. Vacío o inválido → null. */
export function leerPesos(texto: string): number | null {
  const limpio = texto.replace(/[^\d]/g, "");
  if (!limpio) return null;
  const valor = Number(limpio);
  return Number.isSafeInteger(valor) && valor <= 2_000_000_000 ? valor : null;
}
