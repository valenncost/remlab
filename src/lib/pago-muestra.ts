"use client";

// PAGO DE MUESTRA: una pasarela de pago de mentira, para ver cómo queda pagar con tarjeta
// en la tienda antes de elegir y conectar la real. No cobra nada ni habla con ningún banco.
//
// Está apagado para todos los visitantes. Se prende solo en el navegador de quien abre
// cualquier página con ?demo (por ejemplo remlab3d.com/carrito?demo) y queda prendido
// hasta cerrar la pestaña. Con ?demo=0 se apaga.
import { useEffect, useSyncExternalStore } from "react";
import type { Entrega } from "./whatsapp";

const CLAVE_MODO = "remlab-pago-muestra";
const CLAVE_PEDIDO = "remlab-pago-pendiente";
const EVENTO = "remlab-pago-muestra";

function leerSesion(clave: string): string | null {
  try {
    return sessionStorage.getItem(clave);
  } catch {
    return null;
  }
}

function escribirSesion(clave: string, valor: string | null) {
  try {
    if (valor === null) sessionStorage.removeItem(clave);
    else sessionStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento (ventana privada estricta): el modo de muestra no se recuerda.
  }
  window.dispatchEvent(new Event(EVENTO));
}

function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  window.addEventListener("storage", avisar);
  return () => {
    window.removeEventListener(EVENTO, avisar);
    window.removeEventListener("storage", avisar);
  };
}

/** `true` si en esta pestaña está prendido el pago de muestra. */
export function usePagoDeMuestra(): boolean {
  useEffect(() => {
    const pedido = new URLSearchParams(window.location.search).get("demo");
    if (pedido === null) return;
    escribirSesion(CLAVE_MODO, pedido === "0" ? null : "1");
  }, []);
  return useSyncExternalStore(
    suscribir,
    () => leerSesion(CLAVE_MODO) === "1",
    () => false,
  );
}

/** Lo que el carrito le pasa a la pantalla de pago. */
export interface PedidoAPagar {
  nombre: string;
  telefono: string;
  entrega: Entrega;
  direccion: string;
  nota: string;
  total: number;
  items: { clave: string; nombre: string; variante: string; precio: number; cantidad: number; foto: string }[];
}

export function guardarPedidoAPagar(pedido: PedidoAPagar) {
  escribirSesion(CLAVE_PEDIDO, JSON.stringify(pedido));
}

export function olvidarPedidoAPagar() {
  escribirSesion(CLAVE_PEDIDO, null);
}

/** El pedido que espera el pago; `undefined` mientras se lee, `null` si no hay ninguno. */
export function usePedidoAPagar(): PedidoAPagar | null | undefined {
  const crudo = useSyncExternalStore(
    suscribir,
    () => leerSesion(CLAVE_PEDIDO) ?? "",
    () => undefined,
  );
  if (crudo === undefined) return undefined;
  if (!crudo) return null;
  try {
    return JSON.parse(crudo) as PedidoAPagar;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------
// Tarjetas
// ---------------------------------------------------------------------

export type Marca = "visa" | "mastercard" | "amex" | "naranja" | "cabal" | "";

export const NOMBRE_MARCA: Record<Exclude<Marca, "">, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "American Express",
  naranja: "Naranja",
  cabal: "Cabal",
};

export function marcaDe(digitos: string): Marca {
  if (/^589562/.test(digitos)) return "naranja";
  if (/^(6042|6043|6035|6271)/.test(digitos)) return "cabal";
  if (/^3[47]/.test(digitos)) return "amex";
  if (/^(5[1-5]|2[2-7])/.test(digitos)) return "mastercard";
  if (/^4/.test(digitos)) return "visa";
  return "";
}

export const largoNumero = (marca: Marca) => (marca === "amex" ? 15 : 16);
export const largoCodigo = (marca: Marca) => (marca === "amex" ? 4 : 3);

/** 4242 4242 4242 4242, o 3782 822463 10005 en American Express. */
export function formatearNumero(digitos: string): string {
  if (marcaDe(digitos) === "amex") {
    return [digitos.slice(0, 4), digitos.slice(4, 10), digitos.slice(10, 15)].filter(Boolean).join(" ");
  }
  return digitos.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/** Control de Luhn: el mismo que hacen las pasarelas antes de mandar la tarjeta. */
export function numeroValido(digitos: string): boolean {
  if (digitos.length < 13) return false;
  let suma = 0;
  for (let i = 0; i < digitos.length; i++) {
    let d = Number(digitos[digitos.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    suma += d;
  }
  return suma % 10 === 0;
}

/** MMAA → "MM/AA". */
export const formatearVencimiento = (digitos: string) =>
  digitos.length > 2 ? `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}` : digitos;

export function vencimientoValido(digitos: string, hoy = new Date()): boolean {
  if (digitos.length !== 4) return false;
  const mes = Number(digitos.slice(0, 2));
  const anio = 2000 + Number(digitos.slice(2, 4));
  if (mes < 1 || mes > 12) return false;
  return anio > hoy.getFullYear() || (anio === hoy.getFullYear() && mes >= hoy.getMonth() + 1);
}

/** Tarjetas para probar la muestra. Cualquier otra tarjeta válida también se aprueba. */
export const TARJETAS_DE_PRUEBA = {
  aprobada: { numero: "4242424242424242", nombre: "ANA GOMEZ", vencimiento: "1230", codigo: "123", dni: "30123456" },
  rechazada: { numero: "4000000000000002", nombre: "ANA GOMEZ", vencimiento: "1230", codigo: "123", dni: "30123456" },
};

/** En la muestra, solo se rechaza la tarjeta de prueba "rechazada". */
export const seRechaza = (digitos: string) => digitos === TARJETAS_DE_PRUEBA.rechazada.numero;
