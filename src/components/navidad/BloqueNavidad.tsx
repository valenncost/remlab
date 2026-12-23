"use client";

import Link from "next/link";
import { useRef } from "react";
import { TarjetaProducto } from "@/components/producto/TarjetaProducto";
import { IconoFlecha } from "@/components/sitio/Iconos";
import { vueltaDe } from "@/lib/catalogo";
import type { Producto } from "@/lib/tipos";
import { ArbolNavidad } from "./ArbolNavidad";

/** Navidad en el inicio: el árbol se imprime a medida que la sección entra en pantalla. */
export function BloqueNavidad({ piezas }: { piezas: Producto[] }) {
  const vidriera = useRef<HTMLDivElement>(null);
  if (piezas.length === 0) return null;

  // Arranca cuando la sección asoma y termina un rato después de llegar arriba de todo.
  const avance = () => {
    const caja = vidriera.current?.getBoundingClientRect();
    if (!caja) return 0;
    return Math.min(1, Math.max(0, (window.innerHeight * 0.75 - caja.top) / (window.innerHeight * 0.8)));
  };

  return (
    <section id="navidad" className="divisor">
      <div ref={vidriera} className="relative h-[max(38rem,92svh)] overflow-hidden">
        <ArbolNavidad avance={avance} />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-fondo from-40% to-transparent md:h-32 md:from-0%"
        />
        <div className="ancho pointer-events-none relative flex h-full flex-col justify-end pb-10 md:justify-center md:pb-0">
          <div className="pointer-events-auto md:max-w-[32rem]">
            <h2 className="titular titular-xl">
              Navidad <span className="text-rojo-vivo">recién impresa</span>
            </h2>
            <p className="mt-5 max-w-[30rem] text-[1.0625rem] text-tinta-2 md:text-lg">
              Gnomos, arbolitos y adornos para colgar, hechos en 3D capa por capa.
            </p>
            <Link href="/navidad" className="boton boton-rojo mt-7">
              Ver lo de Navidad <IconoFlecha className="size-4.5" />
            </Link>
          </div>
        </div>
      </div>
      <ul className="ancho relative grid grid-cols-2 gap-x-4 gap-y-10 pb-20 lg:grid-cols-4 lg:gap-x-6 lg:pb-28">
        {piezas.map((producto) => (
          <li key={producto.slug}>
            <TarjetaProducto producto={producto} vuelta={vueltaDe(producto)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
