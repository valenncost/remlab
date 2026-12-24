"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTienda } from "@/components/sitio/ProveedorTienda";
import { Visor3D } from "@/components/visor/Visor3D";
import { nombreCategoria, pinturaDe, rutaPoster, vueltaDe } from "@/lib/catalogo";
import { precioOConsulta } from "@/lib/formato";
import type { Producto } from "@/lib/tipos";
import { EstadoStock } from "./EstadoStock";
import { Vuelta } from "./Vuelta";

/**
 * Tarjeta del catálogo: muestra la pieza girando 360°; si no tiene vuelta, su foto, y si
 * tampoco tiene foto, su modelo 3D.
 * `prioridad` es para las primeras tarjetas de la página: su foto se pide enseguida
 * en vez de esperar a que la tarjeta se acerque a la pantalla.
 * `conCategoria` muestra la etiqueta de la categoría sobre la imagen.
 */
export function TarjetaProducto({
  producto,
  prioridad = false,
  conCategoria = true,
}: {
  producto: Producto;
  prioridad?: boolean;
  conCategoria?: boolean;
}) {
  const enlace = useRef<HTMLAnchorElement>(null);
  const [girando, setGirando] = useState(false);
  const tienda = useTienda();
  const vuelta = vueltaDe(producto);
  const foto = producto.fotos[0]?.mini ?? null;
  const pintura = useMemo(() => pinturaDe(tienda, producto), [tienda, producto]);

  // Solo para tarjetas con modelo 3D. En pantallas táctiles no hay hover:
  // la pieza gira mientras la tarjeta está bien a la vista.
  useEffect(() => {
    const el = enlace.current;
    if (vuelta || foto || !el || window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observador = new IntersectionObserver(([entrada]) => setGirando(entrada.isIntersecting), {
      threshold: 0.8,
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, [foto, vuelta]);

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
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-panel transition-[transform,background-color,box-shadow] duration-300 ease-salida group-focus-visible:shadow-[0_0_0_1.5px_var(--color-rojo)] [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-1 [@media(hover:hover)_and_(pointer:fine)]:group-hover:bg-panel-alto [@media(hover:hover)_and_(pointer:fine)]:group-hover:shadow-[0_0_0_1.5px_var(--color-rojo),0_22px_44px_-22px_rgb(229_38_43/0.65)]">
        {vuelta ? (
          <Vuelta ruta={vuelta} alt={producto.nombre} prioridad={prioridad} />
        ) : foto ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatura ya optimizada en WebP
          <img
            src={foto}
            alt={producto.nombre}
            loading={prioridad ? "eager" : "lazy"}
            fetchPriority={prioridad ? "high" : "auto"}
            decoding="async"
            className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-salida [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.03]"
          />
        ) : (
          producto.modelo && (
            <>
              <div
                aria-hidden
                className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_42%,rgb(255_255_255/0.07),transparent_72%)]"
              />
              {/* La pieza queda debajo de la etiqueta de categoría, sin pisarla. */}
              <div className="absolute inset-x-1.5 top-12 bottom-1.5 sm:top-9">
                <Visor3D
                  modelo={producto.modelo}
                  poster={rutaPoster(producto)}
                  alt={producto.nombre}
                  pintura={pintura}
                  modo="tarjeta"
                  girando={girando}
                />
              </div>
            </>
          )
        )}
        {conCategoria && (
          <span
            className={`dato absolute top-2.5 left-2.5 rounded-md px-2 py-1 text-tinta ${
              foto || vuelta ? "bg-fondo/75 backdrop-blur-sm" : "text-tinta-2"
            }`}
          >
            {nombreCategoria(tienda, producto.categoria)}
          </span>
        )}
      </div>
      <div className="mt-3.5 flex flex-col gap-1 px-0.5">
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
          <h3 className="text-[1.0625rem] leading-snug font-semibold">
            <span className="enlace group-hover:bg-size-[100%_1.5px] group-focus-visible:bg-size-[100%_1.5px]">
              {producto.nombre}
            </span>
          </h3>
          <span
            className={`shrink-0 ${
              producto.precio === null ? "text-[0.9375rem] text-tinta-2" : "text-[1.0625rem] font-semibold"
            }`}
          >
            {precioOConsulta(producto.precio)}
          </span>
        </div>
        <EstadoStock producto={producto} />
      </div>
    </Link>
  );
}
