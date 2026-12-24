"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { navidad } from "@/data/navidad";
import { lineasVigentes, unidades, useCarrito } from "@/lib/carrito";
import { IconoBolsa, IconoCerrar, IconoMenu } from "./Iconos";
import { Logo } from "./Logo";
import { useTienda } from "./ProveedorTienda";

const ENLACES = [
  ...(navidad.activa ? [{ href: "/navidad", texto: "Navidad" }] : []),
  { href: "/catalogo", texto: "Catálogo" },
  { href: "/personalizados", texto: "Personalizados" },
  { href: "/#nosotros", texto: "Nosotros" },
  { href: "/#envios", texto: "Envíos" },
];

export function Header({ whatsapp }: { whatsapp: string }) {
  const ruta = usePathname();
  const cantidad = unidades(lineasVigentes(useTienda(), useCarrito()));
  const [conFondo, setConFondo] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const botonMenu = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const alScroll = () => setConFondo(window.scrollY > 12);
    alScroll();
    window.addEventListener("scroll", alScroll, { passive: true });
    return () => window.removeEventListener("scroll", alScroll);
  }, []);

  // Con el menú abierto: sin scroll de fondo y Escape lo cierra.
  useEffect(() => {
    if (!menuAbierto) return;
    document.documentElement.style.overflow = "hidden";
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuAbierto(false);
        botonMenu.current?.focus();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => {
      document.documentElement.style.overflow = "";
      window.removeEventListener("keydown", alTeclear);
    };
  }, [menuAbierto]);

  const cerrar = () => setMenuAbierto(false);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <a
        href="#contenido"
        className="boton boton-rojo boton-chico absolute top-2 left-2 -translate-y-20 focus-visible:translate-y-0"
      >
        Saltar al contenido
      </a>
      <div
        // Sin desenfoque de fondo: abajo suele haber una escena 3D que se redibuja en cada
        // cuadro, y desenfocarla en vivo le cuesta mucho a las placas de video integradas.
        className={`transition-[background-color,border-color] duration-300 ${
          conFondo || menuAbierto
            ? "border-b border-linea bg-fondo/95"
            : "border-b border-transparent"
        }`}
      >
        <div className="ancho flex h-(--alto-header) items-center justify-between gap-6">
          <Link href="/" onClick={cerrar} aria-label="REMLAB, ir al inicio" className="shrink-0 rounded-md">
            <Logo />
          </Link>

          <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
            {ENLACES.map((e) => (
              <Link
                key={e.href}
                href={e.href}
                aria-current={ruta === e.href ? "page" : undefined}
                className="enlace text-[0.9375rem] font-medium text-tinta-2 transition-colors duration-200 hover:text-tinta aria-[current=page]:text-tinta"
              >
                {e.texto}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1 md:gap-3">
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="enlace hidden text-[0.9375rem] font-medium text-tinta-2 transition-colors duration-200 hover:text-tinta lg:inline"
            >
              WhatsApp
            </a>
            <Link
              href="/carrito"
              onClick={cerrar}
              aria-label={cantidad ? `Carrito, ${cantidad} ${cantidad === 1 ? "pieza" : "piezas"}` : "Carrito, vacío"}
              className="relative grid size-11 place-items-center rounded-md transition-transform duration-150 ease-salida active:scale-[0.94]"
            >
              <IconoBolsa className="size-6" />
              {cantidad > 0 && (
                <span
                  key={cantidad}
                  className="absolute top-0.5 right-0 grid h-5 min-w-5 animate-[latir_320ms_var(--ease-salida)] place-items-center rounded-full bg-rojo px-1 text-[0.6875rem] font-bold text-white"
                >
                  {cantidad}
                </span>
              )}
            </Link>
            <button
              ref={botonMenu}
              type="button"
              aria-expanded={menuAbierto}
              aria-controls="menu-movil"
              aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú"}
              onClick={() => setMenuAbierto((v) => !v)}
              className="grid size-11 place-items-center rounded-md transition-transform duration-150 ease-salida active:scale-[0.94] md:hidden"
            >
              {menuAbierto ? <IconoCerrar className="size-6" /> : <IconoMenu className="size-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Menú del celular, a pantalla completa */}
      <div
        id="menu-movil"
        inert={!menuAbierto}
        className={`fixed inset-x-0 top-(--alto-header) bottom-0 bg-fondo transition-[opacity,visibility] duration-200 ease-out md:hidden ${
          menuAbierto ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <nav aria-label="Menú" className="ancho flex h-full flex-col justify-between pt-8 pb-10">
          <ul className="flex flex-col">
            {[...ENLACES, { href: "/carrito", texto: "Carrito" }].map((e, i) => (
              <li key={e.href} className="border-b border-linea">
                <Link
                  href={e.href}
                  onClick={cerrar}
                  className={`titular block py-5 text-[2rem] transition-[opacity,transform] duration-500 ease-salida ${
                    menuAbierto ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
                  }`}
                  style={{ transitionDelay: menuAbierto ? `${60 + i * 45}ms` : "0ms" }}
                >
                  {e.texto}
                </Link>
              </li>
            ))}
          </ul>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="boton boton-linea">
            Escribinos por WhatsApp
          </a>
        </nav>
      </div>
    </header>
  );
}
