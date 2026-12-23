"use client";

// Botón de arrepentimiento: guarda el pedido en la base y muestra al momento el código del trámite.
import { useState } from "react";
import { useTienda } from "@/components/sitio/ProveedorTienda";
import { pedirArrepentimiento } from "@/lib/pedidos";
import { linkWhatsApp } from "@/lib/whatsapp";

const campo =
  "mt-2 w-full rounded-lg bg-panel px-4 py-3 text-base text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)] outline-none transition-shadow duration-200 focus:shadow-[inset_0_0_0_1.5px_var(--color-tinta)]";

export function FormularioArrepentimiento() {
  const { negocio } = useTienda();
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [codigo, setCodigo] = useState("");

  const alEnviar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const leer = (nombre: string) => String(datos.get(nombre) ?? "").trim();
    if (leer("nombre").length < 2) return setError("Escribí tu nombre y apellido.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leer("email"))) return setError("Escribí tu mail completo.");
    setError("");
    setEnviando(true);
    try {
      setCodigo(
        await pedirArrepentimiento({
          nombre: leer("nombre"),
          email: leer("email"),
          telefono: leer("telefono"),
          pedido: leer("pedido"),
          motivo: leer("motivo"),
        }),
      );
    } catch {
      setError("No se pudo enviar. Probá de nuevo en un rato o escribinos por WhatsApp.");
    } finally {
      setEnviando(false);
    }
  };

  if (codigo) {
    return (
      <div role="status" className="rounded-2xl bg-panel p-6 sm:p-8">
        <p className="text-lg font-semibold">Recibimos tu pedido de devolución</p>
        <p className="mt-4 text-[0.9375rem] text-tinta-2">Tu código es</p>
        <p className="mt-1 text-3xl font-bold tracking-wide [font-stretch:112%]">{codigo}</p>
        <p className="mt-4 max-w-[52ch] text-tinta-2">
          Guardalo: es tu comprobante. Te vamos a escribir para coordinar la devolución de la pieza y de la plata.
        </p>
        <a
          href={linkWhatsApp(negocio, `Hola ${negocio.nombre}, pedí la devolución de una compra. Mi código es ${codigo}.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="boton boton-linea mt-6"
        >
          Seguir por WhatsApp
        </a>
      </div>
    );
  }

  const etiqueta = "block text-[0.9375rem] font-semibold";
  return (
    <form onSubmit={alEnviar} noValidate className="grid gap-5 rounded-2xl bg-panel/60 p-5 sm:grid-cols-2 sm:p-8">
      <label className={etiqueta}>
        Nombre y apellido
        <input name="nombre" autoComplete="name" maxLength={80} required className={campo} />
      </label>
      <label className={etiqueta}>
        Mail
        <input name="email" type="email" inputMode="email" autoComplete="email" maxLength={120} required className={campo} />
      </label>
      <label className={etiqueta}>
        Número de pedido <span className="font-normal text-tinta-2">(si lo tenés)</span>
        <input name="pedido" maxLength={40} className={campo} />
      </label>
      <label className={etiqueta}>
        Teléfono <span className="font-normal text-tinta-2">(opcional)</span>
        <input name="telefono" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} className={campo} />
      </label>
      <label className={`${etiqueta} sm:col-span-2`}>
        ¿Querés contarnos algo? <span className="font-normal text-tinta-2">(opcional)</span>
        <textarea name="motivo" rows={3} maxLength={600} className={`${campo} resize-y`} />
      </label>
      <div className="sm:col-span-2">
        {error && (
          <p role="alert" className="mb-4 text-[0.9375rem] text-rojo-vivo">
            {error}
          </p>
        )}
        <button type="submit" disabled={enviando} className="boton boton-rojo">
          {enviando ? "Enviando…" : "Pedir la devolución"}
        </button>
      </div>
    </form>
  );
}
