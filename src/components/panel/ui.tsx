"use client";

// Piezas de interfaz que comparten todas las pantallas del panel.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import { IconoCerrar, IconoTilde } from "@/components/sitio/Iconos";
import { IconoAlerta } from "./Iconos";

/* ------------------------------------------------------------------ */
/* Campos                                                              */
/* ------------------------------------------------------------------ */

export const campo =
  "block min-h-11 w-full appearance-none rounded-lg bg-fondo px-3 py-2.5 text-base text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-shadow duration-150 placeholder:text-tinta-2/60 hover:shadow-[inset_0_0_0_1.5px_var(--color-tinta-2)] focus:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] focus:outline-none disabled:opacity-50 aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-rojo-vivo)]";

export const desplegable = `${campo} desplegable cursor-pointer pr-10`;

/** Etiqueta + campo + ayuda o error. El campo va como hijo y queda asociado a la etiqueta. */
export function Campo({
  etiqueta,
  opcional,
  ayuda,
  error,
  className,
  children,
}: {
  etiqueta: string;
  opcional?: boolean;
  ayuda?: React.ReactNode;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    // La ayuda y el error van fuera de la etiqueta para que no se lean como parte del nombre del campo.
    <div className={className}>
      <label className="block">
        <span className="mb-1.5 block text-[0.9375rem] font-medium">
          {etiqueta}
          {opcional && <span className="font-normal text-tinta-2"> (opcional)</span>}
        </span>
        {children}
      </label>
      {error ? (
        <p role="alert" className="mt-1.5 text-[0.875rem] text-rojo-vivo">
          {error}
        </p>
      ) : (
        ayuda && <p className="mt-1.5 text-[0.875rem] text-tinta-2">{ayuda}</p>
      )}
    </div>
  );
}

/** Interruptor de sí / no. */
export function Interruptor({
  activo,
  alCambiar,
  etiqueta,
  deshabilitado,
}: {
  activo: boolean;
  alCambiar: (valor: boolean) => void;
  /** Para lectores de pantalla. */
  etiqueta: string;
  deshabilitado?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={deshabilitado}
      onClick={() => alCambiar(!activo)}
      className="group relative grid h-11 w-12 shrink-0 place-items-center disabled:opacity-50"
    >
      <span
        className={`block h-6 w-11 rounded-full transition-colors duration-150 ${
          activo ? "bg-ok" : "bg-linea"
        }`}
      >
        <span
          className={`mt-0.5 ml-0.5 block size-5 rounded-full bg-tinta transition-transform duration-150 ease-salida group-active:scale-90 ${
            activo ? "translate-x-5" : ""
          }`}
        />
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Estructura                                                          */
/* ------------------------------------------------------------------ */

export function TituloPagina({
  titulo,
  detalle,
  children,
}: {
  titulo: React.ReactNode;
  detalle?: React.ReactNode;
  /** Acciones de la página (botones), a la derecha. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight font-bold [font-stretch:112%] text-balance">{titulo}</h1>
        {detalle && <p className="mt-1 text-tinta-2">{detalle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Tarjeta({
  titulo,
  accion,
  className,
  children,
}: {
  titulo?: React.ReactNode;
  accion?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`min-w-0 rounded-2xl bg-panel p-5 sm:p-6 ${className ?? ""}`}>
      {(titulo || accion) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {titulo && <h2 className="text-lg font-semibold">{titulo}</h2>}
          {accion}
        </div>
      )}
      {children}
    </section>
  );
}

export type Tono = "neutro" | "rojo" | "claro" | "ok" | "aviso" | "apagado";

const TONOS: Record<Tono, string> = {
  neutro: "text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)]",
  rojo: "bg-rojo text-white",
  claro: "bg-tinta text-fondo",
  ok: "bg-ok/15 text-ok",
  aviso: "bg-aviso/15 text-aviso",
  apagado: "bg-white/6 text-tinta-2",
};

export function Insignia({ tono = "neutro", children }: { tono?: Tono; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 items-center rounded-full px-2.5 text-[0.8125rem] font-semibold whitespace-nowrap ${TONOS[tono]}`}
    >
      {children}
    </span>
  );
}

/** Filtro en forma de pastilla. */
export function Filtro({
  activo,
  alElegir,
  cuenta,
  children,
}: {
  activo: boolean;
  alElegir: () => void;
  cuenta?: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={alElegir}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-150 ease-salida active:scale-[0.96] ${
        activo
          ? "bg-tinta text-fondo"
          : "text-tinta-2 shadow-[inset_0_0_0_1.5px_var(--color-linea)] hover:text-tinta hover:shadow-[inset_0_0_0_1.5px_var(--color-tinta-2)]"
      }`}
    >
      {children}
      {cuenta !== undefined && (
        <span className={`text-[0.8125rem] ${activo ? "text-fondo/70" : "text-tinta-2"}`}>{cuenta}</span>
      )}
    </button>
  );
}

export function Vacio({
  titulo,
  children,
  accion,
}: {
  titulo: string;
  children?: React.ReactNode;
  accion?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border-[1.5px] border-dashed border-linea px-6 py-12 text-center">
      <p className="text-lg font-semibold">{titulo}</p>
      {children && <p className="mx-auto mt-1.5 max-w-[46ch] text-tinta-2">{children}</p>}
      {accion && <div className="mt-5 flex justify-center">{accion}</div>}
    </div>
  );
}

export function Cargando({ filas = 4 }: { filas?: number }) {
  return (
    <div aria-busy="true" aria-label="Cargando" className="flex flex-col gap-2.5">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-xl bg-panel" />
      ))}
    </div>
  );
}

export function ErrorDeCarga({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-panel p-5">
      <IconoAlerta className="size-6 shrink-0 text-rojo-vivo" />
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-semibold">No se pudo cargar.</p>
        <p className="text-[0.9375rem] text-tinta-2">{mensaje}</p>
      </div>
      <button type="button" onClick={reintentar} className="boton boton-linea boton-chico">
        Probar de nuevo
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Datos                                                               */
/* ------------------------------------------------------------------ */

/**
 * Carga datos de la base y los vuelve a pedir cuando cambia `clave` o se llama a `recargar`.
 * Mientras recarga, deja a la vista lo que ya tenía.
 */
export function useConsulta<T>(clave: string, cargar: () => Promise<T>) {
  const [vuelta, setVuelta] = useState(0);
  const [estado, setEstado] = useState<{ sello: string; datos?: T; error?: string }>({ sello: "" });
  const sello = `${clave}#${vuelta}`;
  const alCargar = useEffectEvent(cargar);

  useEffect(() => {
    let vigente = true;
    alCargar().then(
      (datos) => {
        if (vigente) setEstado({ sello, datos });
      },
      (error: unknown) => {
        if (!vigente) return;
        const mensaje = error instanceof Error ? error.message : String(error);
        setEstado((previo) => ({ sello, datos: previo.datos, error: mensaje }));
      },
    );
    return () => {
      vigente = false;
    };
  }, [sello]);

  const recargar = useCallback(() => setVuelta((v) => v + 1), []);
  const poner = useCallback(
    (cambio: (datos: T) => T) =>
      setEstado((e) => (e.datos === undefined ? e : { ...e, datos: cambio(e.datos) })),
    [],
  );

  return {
    datos: estado.datos,
    error: estado.sello === sello ? estado.error : undefined,
    cargando: estado.sello !== sello,
    recargar,
    /** Cambia los datos en pantalla sin volver a pedirlos (para reflejar un guardado al instante). */
    poner,
  };
}

/* ------------------------------------------------------------------ */
/* Avisos (abajo a la derecha) y confirmaciones                        */
/* ------------------------------------------------------------------ */

interface Aviso {
  id: number;
  texto: string;
  error: boolean;
}

interface PedidoDeConfirmacion {
  titulo: string;
  texto?: string;
  /** Texto del botón que confirma. */
  accion: string;
  /** `true` si la acción borra o no se puede deshacer. */
  peligro?: boolean;
}

const ContextoInterfaz = createContext<{
  avisar: (texto: string) => void;
  avisarError: (texto: string) => void;
  confirmar: (pedido: PedidoDeConfirmacion) => Promise<boolean>;
} | null>(null);

export function useInterfaz() {
  const contexto = useContext(ContextoInterfaz);
  if (!contexto) throw new Error("useInterfaz se usó fuera del panel.");
  return contexto;
}

export function ProveedorInterfaz({ children }: { children: React.ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [pedido, setPedido] = useState<PedidoDeConfirmacion | null>(null);
  const resolver = useRef<((valor: boolean) => void) | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const siguiente = useRef(1);
  const idTitulo = useId();

  const sumar = useCallback((texto: string, error: boolean) => {
    const id = siguiente.current++;
    setAvisos((lista) => [...lista.slice(-2), { id, texto, error }]);
    window.setTimeout(() => setAvisos((lista) => lista.filter((a) => a.id !== id)), error ? 7000 : 3200);
  }, []);
  const avisar = useCallback((texto: string) => sumar(texto, false), [sumar]);
  const avisarError = useCallback((texto: string) => sumar(texto, true), [sumar]);

  const confirmar = useCallback((nuevo: PedidoDeConfirmacion) => {
    resolver.current?.(false);
    setPedido(nuevo);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  useEffect(() => {
    if (pedido && !dialogo.current?.open) dialogo.current?.showModal();
  }, [pedido]);

  const responder = (valor: boolean) => {
    resolver.current?.(valor);
    resolver.current = null;
    dialogo.current?.close();
    setPedido(null);
  };

  return (
    <ContextoInterfaz.Provider value={{ avisar, avisarError, confirmar }}>
      {children}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[70] flex flex-col items-end gap-2 lg:right-6 lg:bottom-6 lg:left-auto"
      >
        {avisos.map((aviso) => (
          <div
            key={aviso.id}
            role={aviso.error ? "alert" : "status"}
            className="pointer-events-auto flex w-full max-w-sm animate-[subir_220ms_var(--ease-salida)] items-start gap-3 rounded-xl bg-panel-alto p-3.5 shadow-[inset_0_0_0_1.5px_var(--color-linea),0_18px_40px_-12px_rgb(0_0_0/0.8)]"
          >
            <span
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${
                aviso.error ? "bg-rojo text-white" : "bg-ok text-fondo"
              }`}
            >
              {aviso.error ? <IconoCerrar className="size-3.5" /> : <IconoTilde className="size-3.5" />}
            </span>
            <p className="min-w-0 flex-1 text-[0.9375rem]">{aviso.texto}</p>
          </div>
        ))}
      </div>

      <dialog
        ref={dialogo}
        aria-labelledby={idTitulo}
        onCancel={(e) => {
          e.preventDefault();
          responder(false);
        }}
        onClick={(e) => e.target === e.currentTarget && responder(false)}
        className="dialogo m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-panel-alto p-0 text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
      >
        {pedido && (
          <div className="p-6">
            <h2 id={idTitulo} className="text-xl font-semibold text-balance">
              {pedido.titulo}
            </h2>
            {pedido.texto && <p className="mt-2 text-tinta-2">{pedido.texto}</p>}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => responder(false)} className="boton boton-linea boton-chico">
                Volver
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => responder(true)}
                className={`boton boton-chico ${pedido.peligro ? "boton-rojo" : "bg-tinta text-fondo"}`}
              >
                {pedido.accion}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ContextoInterfaz.Provider>
  );
}
