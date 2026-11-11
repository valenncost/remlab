"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Visor3D } from "@/components/visor/Visor3D";
import { coloresDe, rutaPoster } from "@/lib/catalogo";
import { precio } from "@/lib/formato";
import type { Producto } from "@/lib/tipos";
import { EstadoStock } from "./EstadoStock";

export function TarjetaProducto({ producto }: { producto: Producto }) {
  const enlace = useRef<HTMLAnchorElement>(null);
  const [girando, setGirando] = useState(false);
  const color = coloresDe(producto)[0];

  // En pantallas táctiles no hay hover: la pieza gira mientras la tarjeta está bien a la vista.
  useEffect(() => {
    const el = enlace.current;
    if (!el || window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observador = new IntersectionObserver(([entrada]) => setGirando(entrada.isIntersecting), {
      threshold: 0.8,
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  return (
    <Link
      ref={enlace}
      href={`/producto/${producto.slug}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && setGirando(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setGirando(false)}
      onFocus={() => setGirando(true)}
      onBlur={() => setGirando(false)}
      className="group block rounded-2xl"
    >
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-panel transition-[transform,background-color] duration-300 ease-salida [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:bg-panel-alto">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_42%,rgb(134_171_255/0.1),transparent_72%)]"
        />
        <Visor3D
          modelo={producto.modelo}
          poster={rutaPoster(producto)}
          alt={`${producto.nombre} en color ${color.nombre.toLowerCase()}`}
          color={color.hex}
          modo="tarjeta"
          girando={girando}
        />
        <span className="dato absolute top-3 left-3.5 text-tinta-2">{producto.codigo}</span>
      </div>
      <div className="mt-3.5 flex flex-col gap-1 px-0.5">
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
          <h3 className="text-[1.0625rem] leading-snug font-semibold">
            <span className="enlace group-hover:bg-size-[100%_1.5px] group-focus-visible:bg-size-[100%_1.5px]">
              {producto.nombre}
            </span>
          </h3>
          <span className="shrink-0 text-[1.0625rem] font-semibold">{precio(producto.precio)}</span>
        </div>
        <EstadoStock producto={producto} />
      </div>
    </Link>
  );
}
