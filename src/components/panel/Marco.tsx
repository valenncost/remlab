"use client";

// El marco del panel: menú a la izquierda en compu, barra de abajo en celular.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/sitio/Logo";
import { registrarServiceWorker } from "@/lib/panel/app";
import { base } from "@/lib/panel/base";
import { BotonInstalar } from "./App";
import { Acceso, ErrorDeSesion, NuevaClave, PrimerAcceso, SinConexion, SinPermiso } from "./Acceso";
import {
  IconoAjustes,
  IconoArchivos,
  IconoClientes,
  IconoExterno,
  IconoInicio,
  IconoPedidos,
  IconoProductos,
  IconoSalir,
} from "./Iconos";
import { ProveedorSesion, useSesion } from "./Sesion";
import { ProveedorInterfaz } from "./ui";

const SECCIONES: { href: string; texto: string; corto?: string; Icono: typeof IconoInicio }[] = [
  { href: "/panel", texto: "Inicio", Icono: IconoInicio },
  { href: "/panel/pedidos", texto: "Pedidos", Icono: IconoPedidos },
  { href: "/panel/productos", texto: "Productos", Icono: IconoProductos },
  { href: "/panel/archivos", texto: "Archivos STL", corto: "STL", Icono: IconoArchivos },
  { href: "/panel/clientes", texto: "Clientes", Icono: IconoClientes },
  { href: "/panel/ajustes", texto: "Ajustes", Icono: IconoAjustes },
];

const estaEn = (ruta: string, href: string) =>
  href === "/panel" ? ruta === "/panel" : ruta === href || ruta.startsWith(`${href}/`);

/** Cuántos pedidos nuevos hay sin atender. Se vuelve a contar cada minuto y al cambiar de pantalla. */
function usePedidosNuevos(ruta: string): number {
  const [cantidad, setCantidad] = useState(0);
  useEffect(() => {
    let vigente = true;
    const contar = () =>
      base()
        .from("pedidos")
        .select("id", { count: "exact", head: true })
        .eq("estado", "nuevo")
        .then(({ count }) => {
          if (vigente && typeof count === "number") setCantidad(count);
        });
    contar();
    const reloj = window.setInterval(contar, 60_000);
    const alVolver = () => document.visibilityState === "visible" && contar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vigente = false;
      window.clearInterval(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [ruta]);
  return cantidad;
}

function Globo({ cantidad }: { cantidad: number }) {
  if (!cantidad) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rojo px-1.5 text-[0.6875rem] font-bold text-white">
      {cantidad > 99 ? "99+" : cantidad}
    </span>
  );
}

function Estructura({ email, children }: { email: string; children: React.ReactNode }) {
  const ruta = usePathname();
  const { salir } = useSesion();
  const nuevos = usePedidosNuevos(ruta);

  // El service worker hace falta para instalar el panel como app y para los avisos.
  useEffect(() => {
    registrarServiceWorker();
  }, []);

  return (
    <div className="min-h-svh flex-1 lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      {/* Menú de compu */}
      <aside className="sticky top-0 hidden h-svh flex-col border-r border-linea bg-panel px-3 py-5 lg:flex">
        <Link prefetch={false} href="/panel" aria-label="REMLAB, inicio del panel" className="mx-2 w-fit rounded-md">
          <Logo className="h-6" />
        </Link>
        <nav aria-label="Panel" className="mt-8 flex flex-col gap-1">
          {SECCIONES.map(({ href, texto, Icono }) => {
            const activa = estaEn(ruta, href);
            return (
              <Link prefetch={false}
                key={href}
                href={href}
                aria-current={activa ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors duration-150 ${
                  activa ? "bg-white/8 text-tinta" : "text-tinta-2 hover:bg-white/4 hover:text-tinta"
                }`}
              >
                <Icono className="size-5 shrink-0" />
                <span className="flex-1">{texto}</span>
                {href === "/panel/pedidos" && <Globo cantidad={nuevos} />}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-1 border-t border-linea pt-4">
          <BotonInstalar variante="menu" />
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium text-tinta-2 transition-colors duration-150 hover:bg-white/4 hover:text-tinta"
          >
            <IconoExterno className="size-5 shrink-0" />
            Ver la tienda
          </a>
          <button
            type="button"
            onClick={salir}
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-left font-medium text-tinta-2 transition-colors duration-150 hover:bg-white/4 hover:text-tinta"
          >
            <IconoSalir className="size-5 shrink-0" />
            Salir
          </button>
          <p className="mt-1 truncate px-3 text-[0.8125rem] text-tinta-2" title={email}>
            {email}
          </p>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Barra de arriba, en celular */}
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-linea bg-fondo/95 px-4 lg:hidden">
          <Link prefetch={false} href="/panel" aria-label="REMLAB, inicio del panel" className="rounded-md">
            <Logo className="h-6" />
          </Link>
          <div className="flex items-center gap-4 whitespace-nowrap">
            <BotonInstalar variante="barra" texto="Instalar" />
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Ver la tienda"
              className="inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium text-tinta-2"
            >
              Tienda <IconoExterno className="size-4.5" />
            </a>
          </div>
        </header>

        <main
          id="contenido"
          className="mx-auto w-full max-w-[74rem] px-4 pt-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-10 lg:pt-9 lg:pb-16"
        >
          {children}
        </main>
      </div>

      {/* Barra de abajo, en celular */}
      <nav
        aria-label="Panel"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-linea bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {SECCIONES.map(({ href, texto, corto, Icono }) => {
          const activa = estaEn(ruta, href);
          return (
            <Link prefetch={false}
              key={href}
              href={href}
              aria-current={activa ? "page" : undefined}
              className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors duration-150 ${
                activa ? "text-tinta" : "text-tinta-2"
              }`}
            >
              <span className="relative">
                <Icono className="size-6" />
                {href === "/panel/pedidos" && nuevos > 0 && (
                  <span className="absolute -top-1.5 -right-2.5">
                    <Globo cantidad={nuevos} />
                  </span>
                )}
              </span>
              {corto ?? texto}
              {activa && <span aria-hidden className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-rojo" />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function Puerta({ children }: { children: React.ReactNode }) {
  const { estado } = useSesion();
  switch (estado.fase) {
    case "cargando":
      return (
        <div aria-busy="true" aria-label="Abriendo el panel" className="grid min-h-svh flex-1 place-items-center">
          <span className="size-8 animate-spin rounded-full border-2 border-linea border-t-tinta" />
        </div>
      );
    case "sin-conexion":
      return <SinConexion />;
    case "afuera":
      return <Acceso />;
    case "invitacion":
      return <PrimerAcceso />;
    case "nueva-clave":
      return <NuevaClave />;
    case "sin-permiso":
      return <SinPermiso email={estado.email} />;
    case "error":
      return <ErrorDeSesion mensaje={estado.mensaje} />;
    case "adentro":
      return (
        <ProveedorInterfaz>
          <Estructura email={estado.email}>{children}</Estructura>
        </ProveedorInterfaz>
      );
  }
}

/** Envuelve todas las páginas de /panel: sin sesión muestra el ingreso; con sesión, el panel. */
export function MarcoPanel({ children }: { children: React.ReactNode }) {
  return (
    <ProveedorSesion>
      <Puerta>{children}</Puerta>
    </ProveedorSesion>
  );
}
