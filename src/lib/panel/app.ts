"use client";

// El panel como app: instalarlo en el celular o la compu, y los avisos de pedidos nuevos.
//
// · Instalar: Chrome, Edge y Android ofrecen el botón propio (beforeinstallprompt).
//   En iPhone no existe: se explica cómo hacerlo con Compartir → Agregar a inicio.
// · Avisos: Web Push. El navegador se suscribe con la clave pública que da la función
//   "avisos" de Supabase y la suscripción se guarda en panel_avisos. Cuando entra un
//   pedido de la tienda, la base le pide a esa función que mande el aviso
//   (supabase/functions/avisos y supabase/esquema.sql). En iPhone solo funciona con
//   el panel instalado (iOS 16.4 o más nuevo).
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { base } from "./base";

const SW = "/panel-sw.js";
const ALCANCE = "/panel";
const EVENTO = "remlab-panel-app";

/* ------------------------------------------------------------------ */
/* Instalar                                                            */
/* ------------------------------------------------------------------ */

interface EventoInstalar extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let eventoInstalar: EventoInstalar | null = null;
let recienInstalada = false;
const avisarCambio = () => window.dispatchEvent(new Event(EVENTO));

// Se escucha apenas carga el panel: el navegador ofrece instalar una sola vez por visita.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    eventoInstalar = e as EventoInstalar;
    avisarCambio();
  });
  window.addEventListener("appinstalled", () => {
    eventoInstalar = null;
    recienInstalada = true;
    avisarCambio();
  });
}

const esIPhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** true si el panel está abierto como app instalada (no en una pestaña del navegador). */
export const abiertaComoApp = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * - `instalada`: ya se usa como app (o se acaba de instalar).
 * - `lista`: el navegador ofrece instalar con un toque.
 * - `iphone`: hay que hacerlo a mano desde Compartir.
 * - `manual`: el navegador no ofreció instalar; se explica cómo hacerlo desde su menú.
 */
export type Instalacion = "instalada" | "lista" | "iphone" | "manual";

function leerInstalacion(): Instalacion {
  if (recienInstalada || abiertaComoApp()) return "instalada";
  if (eventoInstalar) return "lista";
  return esIPhone() ? "iphone" : "manual";
}

function suscribirse(alCambiar: () => void) {
  const modo = window.matchMedia("(display-mode: standalone)");
  window.addEventListener(EVENTO, alCambiar);
  modo.addEventListener("change", alCambiar);
  return () => {
    window.removeEventListener(EVENTO, alCambiar);
    modo.removeEventListener("change", alCambiar);
  };
}

export function useInstalacion() {
  const estado = useSyncExternalStore(suscribirse, leerInstalacion, () => "instalada" as Instalacion);
  const instalar = useCallback(async (): Promise<boolean> => {
    const evento = eventoInstalar;
    if (!evento) return false;
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    eventoInstalar = null;
    if (outcome === "accepted") recienInstalada = true;
    avisarCambio();
    return outcome === "accepted";
  }, []);
  return { estado, instalar };
}

/** Registra el service worker del panel. Hace falta para instalarlo y para los avisos. */
export function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(undefined);
  return navigator.serviceWorker.register(SW, { scope: ALCANCE }).catch(() => undefined);
}

/* ------------------------------------------------------------------ */
/* Avisos                                                              */
/* ------------------------------------------------------------------ */

/**
 * - `sin-soporte`: este navegador no recibe avisos.
 * - `instala-primero`: iPhone en Safari; los avisos llegan solo con la app instalada.
 * - `bloqueados`: se rechazaron los permisos; se habilitan desde el navegador.
 */
export type EstadoAvisos = "cargando" | "sin-soporte" | "instala-primero" | "bloqueados" | "apagados" | "prendidos";

const soportaAvisos = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function suscripcionActual(): Promise<PushSubscription | null> {
  const registro = await navigator.serviceWorker.getRegistration(ALCANCE);
  return (await registro?.pushManager.getSubscription()) ?? null;
}

function nombreDelAparato(): string {
  const ua = navigator.userAgent;
  const sistema = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua) || esIPhone()
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac/.test(ua)
            ? "Mac"
            : "Otro";
  const navegador = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : "";
  return [sistema, navegador, abiertaComoApp() ? "app" : ""].filter(Boolean).join(" · ");
}

/** Guarda (o actualiza) la suscripción de este aparato a nombre de quien está en el panel. */
async function guardar(suscripcion: PushSubscription) {
  const datos = suscripcion.toJSON();
  const { data } = await base().auth.getUser();
  const { error } = await base()
    .from("panel_avisos")
    .upsert({
      endpoint: suscripcion.endpoint,
      p256dh: datos.keys?.p256dh ?? "",
      auth: datos.keys?.auth ?? "",
      email: (data.user?.email ?? "").toLowerCase(),
      dispositivo: nombreDelAparato(),
    });
  if (error) throw new Error("No se pudo guardar este aparato para los avisos. Probá de nuevo.");
}

function claveEnBytes(clave: string): Uint8Array<ArrayBuffer> {
  const relleno = "=".repeat((4 - (clave.length % 4)) % 4);
  const texto = atob((clave + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(texto.length));
  for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i);
  return bytes;
}

async function leerAvisos(): Promise<EstadoAvisos> {
  if (!soportaAvisos()) return esIPhone() && !abiertaComoApp() ? "instala-primero" : "sin-soporte";
  if (Notification.permission === "denied") return "bloqueados";
  const suscripcion = await suscripcionActual();
  if (!suscripcion || Notification.permission !== "granted") return "apagados";
  // Por si la base la borró (el navegador la renovó) o entró otra persona en este aparato.
  guardar(suscripcion).catch(() => {});
  return "prendidos";
}

export function useAvisos() {
  const [estado, setEstado] = useState<EstadoAvisos>("cargando");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vigente = true;
    const releer = () =>
      leerAvisos()
        .then((e) => vigente && setEstado(e))
        .catch(() => vigente && setEstado("sin-soporte"));
    releer();
    window.addEventListener(EVENTO, releer);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO, releer);
    };
  }, []);

  /** Pide permiso y suscribe este aparato. Tira un error con un mensaje para mostrar. */
  const activar = useCallback(async () => {
    setOcupado(true);
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        avisarCambio();
        return false;
      }
      await registrarServiceWorker();
      const registro = await navigator.serviceWorker.ready;
      const { data, error } = await base().functions.invoke<{ clave?: string }>("avisos", {
        body: { accion: "clave" },
      });
      if (error || !data?.clave) throw new Error("No se pudo preparar los avisos. Revisá internet y probá de nuevo.");
      let suscripcion: PushSubscription;
      try {
        suscripcion =
          (await registro.pushManager.getSubscription()) ??
          (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveEnBytes(data.clave) }));
      } catch {
        // Pasa, por ejemplo, en una ventana de incógnito.
        throw new Error("Este navegador no deja recibir avisos acá. Probá en una ventana normal de Chrome o Edge, o con la app instalada.");
      }
      await guardar(suscripcion);
      avisarCambio();
      return true;
    } finally {
      setOcupado(false);
    }
  }, []);

  const desactivar = useCallback(async () => {
    setOcupado(true);
    try {
      const suscripcion = await suscripcionActual();
      if (suscripcion) {
        await base().from("panel_avisos").delete().eq("endpoint", suscripcion.endpoint);
        await suscripcion.unsubscribe();
      }
      avisarCambio();
    } finally {
      setOcupado(false);
    }
  }, []);

  /** Manda un aviso de prueba a los aparatos de quien está en el panel. Devuelve a cuántos llegó. */
  const probar = useCallback(async () => {
    setOcupado(true);
    try {
      const { data, error } = await base().functions.invoke<{ enviados: number }>("avisos", {
        body: { accion: "prueba" },
      });
      if (error || !data) throw new Error("No se pudo mandar el aviso de prueba. Probá de nuevo.");
      return data.enviados;
    } finally {
      setOcupado(false);
    }
  }, []);

  return { estado, ocupado, activar, desactivar, probar };
}
