"use client";

import { useEffect, useId, useRef, useState } from "react";
import { IconoCerrar, IconoImagen } from "@/components/sitio/Iconos";
import { useTienda } from "@/components/sitio/ProveedorTienda";
import { linkWhatsApp, mensajePersonalizado } from "@/lib/whatsapp";

const TAMANOS = [
  "Entra en una mano (hasta 8 cm)",
  "Mediana (8 a 15 cm)",
  "Grande (15 a 25 cm)",
  "No sé, necesito ayuda",
];

const campo =
  "mt-2 block min-h-14 w-full appearance-none rounded-lg bg-panel px-4 py-3.5 text-[1.0625rem] text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-shadow duration-200 placeholder:text-tinta-2/70 hover:shadow-[inset_0_0_0_1.5px_var(--color-tinta-2)] focus:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] focus:outline-none aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-rojo-vivo)]";
/** Flecha propia para los desplegables, en el mismo trazo que el resto de los íconos. */
const desplegable = `${campo} desplegable cursor-pointer pr-11`;
const etiqueta = "block text-[0.9375rem] font-medium";

export function FormularioPedido() {
  const id = useId();
  const { negocio, filamentos } = useTienda();
  const entradaFoto = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState<File | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [puedeCompartir, setPuedeCompartir] = useState(false);
  const [mensaje, setMensaje] = useState("");

  // Vista previa de la foto elegida.
  useEffect(() => {
    if (!foto) return;
    const url = URL.createObjectURL(foto);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la URL de vista previa solo existe en el navegador
    setVistaPrevia(url);
    return () => {
      URL.revokeObjectURL(url);
      setVistaPrevia(null);
    };
  }, [foto]);

  const quitarFoto = () => {
    setFoto(null);
    if (entradaFoto.current) entradaFoto.current.value = "";
  };

  const alEnviar = (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const leer = (nombre: string) => String(datos.get(nombre) ?? "");
    const idea = leer("idea").trim();

    if (idea.length < 10) {
      setError("Contanos un poco más: qué es, para qué la querés o cómo te la imaginás.");
      document.getElementById(`${id}-idea`)?.focus();
      return;
    }
    setError("");

    const texto = mensajePersonalizado(negocio, {
      nombre: leer("nombre"),
      idea,
      uso: leer("uso"),
      tamano: leer("tamano"),
      color: leer("color"),
      cantidad: leer("cantidad"),
      tieneFoto: Boolean(foto),
    });
    setMensaje(texto);
    // En celulares que lo permiten, "Compartir" manda el texto y la foto juntos.
    setPuedeCompartir(
      Boolean(foto && typeof navigator.canShare === "function" && navigator.canShare({ files: [foto] })),
    );
    window.open(linkWhatsApp(negocio, texto), "_blank", "noopener,noreferrer");
    setEnviado(true);
  };

  const compartirConFoto = async () => {
    if (!foto) return;
    try {
      await navigator.share({ text: mensaje, files: [foto] });
    } catch {
      // La persona cerró el menú de compartir: no hay nada que avisar.
    }
  };

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-6">
      <div>
        <label htmlFor={`${id}-idea`} className={etiqueta}>
          Tu idea
        </label>
        <textarea
          id={`${id}-idea`}
          name="idea"
          rows={4}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder="Ej: un soporte para el celular con forma de dinosaurio, para regalar"
          className={`${campo} resize-y`}
          onChange={() => error && setError("")}
        />
        {error && (
          <p id={`${id}-error`} role="alert" className="mt-2 text-[0.9375rem] text-rojo-vivo">
            {error}
          </p>
        )}
      </div>

      <div>
        <span className={etiqueta}>Foto de referencia (opcional)</span>
        <input
          ref={entradaFoto}
          id={`${id}-foto`}
          type="file"
          accept="image/*"
          className="peer sr-only"
          onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
        />
        {foto && vistaPrevia ? (
          <div className="mt-2 flex items-center gap-4 rounded-lg bg-panel p-3 shadow-[inset_0_0_0_1.5px_var(--color-linea)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local de un archivo del usuario */}
            <img src={vistaPrevia} alt="Vista previa de tu foto" className="size-18 rounded-md object-cover" />
            <p className="min-w-0 flex-1 truncate text-[0.9375rem]">{foto.name}</p>
            <button
              type="button"
              onClick={quitarFoto}
              aria-label="Quitar la foto"
              className="grid size-11 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 ease-salida hover:text-tinta active:scale-[0.9]"
            >
              <IconoCerrar className="size-5" />
            </button>
          </div>
        ) : (
          <label
            htmlFor={`${id}-foto`}
            className="mt-2 flex min-h-24 cursor-pointer items-center gap-4 rounded-lg border-[1.5px] border-dashed border-tinta-2/45 px-4 py-4 text-tinta-2 transition-colors duration-200 peer-focus-visible:border-tinta hover:border-tinta-2 hover:text-tinta"
          >
            <IconoImagen className="size-7 shrink-0" />
            <span className="text-[0.9375rem]">
              <span className="font-semibold text-tinta">Elegí una foto o un dibujo</span>
              <br />
              Una captura, un boceto en papel, lo que tengas.
            </span>
          </label>
        )}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-uso`} className={etiqueta}>
            ¿Para qué es? (opcional)
          </label>
          <input
            id={`${id}-uso`}
            name="uso"
            type="text"
            placeholder="Regalo, repuesto, souvenirs…"
            className={campo}
          />
        </div>
        <div>
          <label htmlFor={`${id}-tamano`} className={etiqueta}>
            Tamaño aproximado
          </label>
          <select id={`${id}-tamano`} name="tamano" defaultValue={TAMANOS[3]} className={desplegable}>
            {TAMANOS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-color`} className={etiqueta}>
            Color
          </label>
          <select id={`${id}-color`} name="color" defaultValue="A definir" className={desplegable}>
            <option>A definir</option>
            {Object.values(filamentos).map((f) => (
              <option key={f.nombre}>{f.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-cantidad`} className={etiqueta}>
            Cantidad
          </label>
          <input
            id={`${id}-cantidad`}
            name="cantidad"
            type="number"
            inputMode="numeric"
            min={1}
            defaultValue={1}
            className={campo}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-nombre`} className={etiqueta}>
          Tu nombre
        </label>
        <input
          id={`${id}-nombre`}
          name="nombre"
          type="text"
          autoComplete="given-name"
          placeholder="Para saber con quién hablamos"
          className={campo}
        />
      </div>

      <div>
        <button type="submit" className="boton boton-rojo w-full sm:w-auto">
          Armar mi mensaje de WhatsApp
        </button>
        <div aria-live="polite">
          {enviado && (
            <div className="mt-5 rounded-lg bg-panel p-5 text-[0.9375rem] shadow-[inset_0_0_0_1.5px_var(--color-linea)]">
              <p className="font-semibold">Se abrió WhatsApp con tu mensaje ya escrito.</p>
              <p className="mt-1.5 text-tinta-2">
                {foto
                  ? "Falta un paso: WhatsApp no deja adjuntar la foto desde un link, así que sumala vos en el chat antes de enviar."
                  : "Revisalo y tocá enviar. Te respondemos con precio y demora."}
              </p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                {puedeCompartir && (
                  <button type="button" onClick={compartirConFoto} className="boton boton-linea boton-chico">
                    Compartir texto y foto juntos
                  </button>
                )}
                <a
                  href={linkWhatsApp(negocio, mensaje)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="boton boton-linea boton-chico"
                >
                  Abrir WhatsApp de nuevo
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
