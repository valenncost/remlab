"use client";

// Botón para instalar el panel como app y la tarjeta de avisos de pedidos nuevos.
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { IconoCerrar } from "@/components/sitio/Iconos";
import { useAvisos, useInstalacion, type Instalacion } from "@/lib/panel/app";
import { IconoCampana, IconoCompartir, IconoInstalar } from "./Iconos";
import { Interruptor, Tarjeta, useInterfaz } from "./ui";

/* ------------------------------------------------------------------ */
/* Instalar                                                            */
/* ------------------------------------------------------------------ */

function Pasos({ estado }: { estado: Instalacion }) {
  if (estado === "iphone") {
    return (
      <>
        <ol className="mt-4 flex list-decimal flex-col gap-3 pl-5 text-tinta-2 marker:font-semibold marker:text-tinta">
          <li>Abrí el panel en <strong className="font-semibold text-tinta">Safari</strong>.</li>
          <li>
            Tocá el botón <strong className="font-semibold text-tinta">Compartir</strong>{" "}
            <IconoCompartir className="inline size-5 -translate-y-0.5 text-tinta" />, abajo en el centro.
          </li>
          <li>
            Elegí <strong className="font-semibold text-tinta">Agregar a inicio</strong> y tocá{" "}
            <strong className="font-semibold text-tinta">Agregar</strong>.
          </li>
        </ol>
        <p className="mt-4 text-[0.9375rem] text-tinta-2">
          Abrí el panel desde el ícono nuevo de tu pantalla de inicio. Ahí vas a poder activar los avisos de pedidos
          (hace falta iOS 16.4 o más nuevo).
        </p>
      </>
    );
  }
  return (
    <>
      <ul className="mt-4 flex list-disc flex-col gap-3 pl-5 text-tinta-2 marker:text-tinta-2">
        <li>
          <strong className="font-semibold text-tinta">En la compu (Chrome o Edge):</strong> tocá el ícono de instalar
          a la derecha de la barra de direcciones, o el menú ⋮ → <strong className="font-semibold text-tinta">Instalar REMLAB</strong>.
        </li>
        <li>
          <strong className="font-semibold text-tinta">En Android (Chrome):</strong> menú ⋮ →{" "}
          <strong className="font-semibold text-tinta">Agregar a la pantalla principal</strong> →{" "}
          <strong className="font-semibold text-tinta">Instalar</strong>.
        </li>
        <li>
          <strong className="font-semibold text-tinta">En iPhone:</strong> desde Safari, Compartir{" "}
          <IconoCompartir className="inline size-5 -translate-y-0.5 text-tinta" /> →{" "}
          <strong className="font-semibold text-tinta">Agregar a inicio</strong>.
        </li>
      </ul>
      <p className="mt-4 text-[0.9375rem] text-tinta-2">Firefox en compu no instala apps: usá Chrome o Edge.</p>
    </>
  );
}

const ESTILOS = {
  /** Fila del menú de la compu. */
  menu: "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left font-medium text-tinta-2 transition-colors duration-150 hover:bg-white/4 hover:text-tinta",
  /** Barra de arriba del celular. */
  barra: "inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium text-tinta-2",
  boton: "boton boton-linea boton-chico",
};

/** "Instalar app": con un toque donde el navegador lo permite; si no, explica cómo. No se muestra si ya es app. */
export function BotonInstalar({ variante = "boton", texto = "Instalar app" }: { variante?: keyof typeof ESTILOS; texto?: string }) {
  const { estado, instalar } = useInstalacion();
  const { avisar } = useInterfaz();
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  if (estado === "instalada") return null;

  const tocar = async () => {
    if (estado === "lista") {
      if (await instalar()) avisar("Listo: el panel quedó instalado como app.");
      return;
    }
    dialogo.current?.showModal();
  };

  return (
    <>
      <button type="button" onClick={tocar} className={ESTILOS[variante]}>
        <IconoInstalar className={variante === "menu" ? "size-5 shrink-0" : "size-4.5 shrink-0"} />
        {texto}
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby={idTitulo}
        onClick={(e) => e.target === e.currentTarget && dialogo.current?.close()}
        className="dialogo m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-panel-alto p-0 text-left text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id={idTitulo} className="text-xl font-semibold text-balance">
              {estado === "iphone" ? "Instalá el panel en tu iPhone" : "Instalá el panel como app"}
            </h2>
            <button
              type="button"
              onClick={() => dialogo.current?.close()}
              aria-label="Cerrar"
              className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-tinta-2 hover:text-tinta"
            >
              <IconoCerrar className="size-5" />
            </button>
          </div>
          <p className="mt-2 text-tinta-2">
            Queda con su ícono en el celular o la compu, se abre en su propia ventana y te puede avisar de los pedidos
            nuevos.
          </p>
          <Pasos estado={estado} />
          <div className="mt-6 flex justify-end">
            <button type="button" autoFocus onClick={() => dialogo.current?.close()} className="boton boton-chico bg-tinta text-fondo">
              Entendido
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Avisos                                                              */
/* ------------------------------------------------------------------ */

const DESCRIPCION: Record<string, string> = {
  "sin-soporte":
    "Este navegador no puede recibir avisos. Usá Chrome o Edge, o en iPhone, el panel instalado como app.",
  "instala-primero": "En iPhone los avisos llegan con el panel instalado como app. Instalalo y activalos desde ahí.",
  bloqueados:
    "Los avisos están bloqueados en este navegador. Habilitalos desde el candado de la barra de direcciones (o en los ajustes de notificaciones del celular) y volvé a esta pantalla.",
  apagados: "Te llega una notificación en este aparato cada vez que entra un pedido de la tienda.",
  prendidos: "Activados en este aparato. Te llega una notificación cada vez que entra un pedido de la tienda.",
};

/** Tarjeta de Ajustes: instalar la app y prender o apagar los avisos en este aparato. */
export function AppYAvisos() {
  const { estado, ocupado, activar, desactivar, probar } = useAvisos();
  const { estado: instalacion } = useInstalacion();
  const { avisar, avisarError } = useInterfaz();

  const cambiar = async (prender: boolean) => {
    try {
      if (prender) {
        if (await activar()) avisar("Avisos activados en este aparato.");
      } else {
        await desactivar();
        avisar("Avisos desactivados en este aparato.");
      }
    } catch (e) {
      avisarError(e instanceof Error ? e.message : "No se pudo cambiar los avisos.");
    }
  };

  const mandarPrueba = async () => {
    try {
      const enviados = await probar();
      avisar(enviados ? "Aviso de prueba enviado. Llega en unos segundos." : "No hay aparatos con avisos activados.");
    } catch (e) {
      avisarError(e instanceof Error ? e.message : "No se pudo mandar el aviso de prueba.");
    }
  };

  return (
    <Tarjeta titulo="App y avisos">
      <div className="flex flex-col divide-y divide-linea">
        <div className="flex items-start gap-4 pb-5">
          <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-white/6">
            <IconoCampana className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold">Avisos de pedidos nuevos</h3>
            <p className="mt-1 text-[0.9375rem] text-tinta-2">
              {estado === "cargando" ? "Revisando este aparato…" : DESCRIPCION[estado]}
            </p>
            {estado === "prendidos" && (
              <button type="button" onClick={mandarPrueba} disabled={ocupado} className="boton boton-linea boton-chico mt-3">
                Mandar un aviso de prueba
              </button>
            )}
            {estado === "instala-primero" && (
              <div className="mt-3">
                <BotonInstalar />
              </div>
            )}
          </div>
          {(estado === "apagados" || estado === "prendidos") && (
            <Interruptor
              activo={estado === "prendidos"}
              alCambiar={cambiar}
              etiqueta="Avisos de pedidos nuevos en este aparato"
              deshabilitado={ocupado}
            />
          )}
        </div>

        <div className="flex items-start gap-4 pt-5">
          <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-white/6">
            <IconoInstalar className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold">El panel como app</h3>
            <p className="mt-1 text-[0.9375rem] text-tinta-2">
              {instalacion === "instalada"
                ? "Estás usando el panel como app."
                : "Instalalo en el celular o la compu: queda con su ícono y se abre en su propia ventana, sin buscar la página."}
            </p>
            {instalacion !== "instalada" && estado !== "instala-primero" && (
              <div className="mt-3">
                <BotonInstalar />
              </div>
            )}
          </div>
        </div>
      </div>
      <p className="mt-5 text-[0.875rem] text-tinta-2">
        Los avisos se activan en cada celular o compu por separado. Llegan aunque el panel esté cerrado.
      </p>
    </Tarjeta>
  );
}

/* ------------------------------------------------------------------ */
/* Invitación en Inicio                                                */
/* ------------------------------------------------------------------ */

const OCULTA = "remlab-panel-invitacion-avisos";

function leerOculta() {
  try {
    return localStorage.getItem(OCULTA) === "1";
  } catch {
    return false;
  }
}

/** Banda en Inicio que invita a activar los avisos. Se cierra y no vuelve en este aparato. */
export function InvitacionAvisos() {
  const { estado, ocupado, activar } = useAvisos();
  const { avisar, avisarError } = useInterfaz();
  const ocultaAlCargar = useSyncExternalStore(
    () => () => {},
    leerOculta,
    () => true,
  );
  const [cerrada, setCerrada] = useState(false);

  if (ocultaAlCargar || cerrada || (estado !== "apagados" && estado !== "instala-primero")) return null;

  const cerrar = () => {
    setCerrada(true);
    try {
      localStorage.setItem(OCULTA, "1");
    } catch {
      // Si no se puede guardar, vuelve a aparecer la próxima vez. No pasa nada.
    }
  };

  const prender = async () => {
    try {
      if (await activar()) {
        avisar("Avisos activados en este aparato.");
        setCerrada(true);
      }
    } catch (e) {
      avisarError(e instanceof Error ? e.message : "No se pudo activar los avisos.");
    }
  };

  return (
    <section
      aria-label="Avisos de pedidos"
      className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl bg-panel p-5 shadow-[inset_0_0_0_1.5px_var(--color-linea)] sm:flex-nowrap"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-rojo/15 text-rojo-vivo">
        <IconoCampana className="size-5.5" />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="font-semibold">Enterate al toque de cada pedido</h2>
        <p className="mt-0.5 text-[0.9375rem] text-tinta-2">
          {estado === "instala-primero"
            ? "Instalá el panel como app y te llega una notificación cuando alguien compra."
            : "Activá los avisos y te llega una notificación en este aparato cuando alguien compra."}
        </p>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        {estado === "instala-primero" ? (
          <BotonInstalar texto="Instalar la app" />
        ) : (
          <button type="button" onClick={prender} disabled={ocupado} className="boton boton-rojo boton-chico flex-1 sm:flex-none">
            Activar avisos
          </button>
        )}
        <button
          type="button"
          onClick={cerrar}
          aria-label="Ahora no"
          title="Ahora no"
          className="grid size-11 shrink-0 place-items-center rounded-lg text-tinta-2 transition-colors duration-150 hover:bg-white/4 hover:text-tinta"
        >
          <IconoCerrar className="size-5" />
        </button>
      </div>
    </section>
  );
}
