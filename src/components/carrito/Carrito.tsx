"use client";

import Link from "next/link";
import { Cantidad } from "@/components/producto/Cantidad";
import { IconoBasura } from "@/components/sitio/Iconos";
import { negocio } from "@/data/tienda";
import {
  cambiarCantidad,
  quitar,
  total,
  unidades,
  useCarrito,
  useCarritoListo,
} from "@/lib/carrito";
import { buscarProducto, colorPorId, rutaPoster } from "@/lib/catalogo";
import { precio } from "@/lib/formato";
import { linkWhatsApp, mensajePedido } from "@/lib/whatsapp";

export function Carrito() {
  const lineas = useCarrito();
  const listo = useCarritoListo();

  if (!listo) {
    // Mientras se lee el carrito guardado, deja el lugar reservado para que nada salte.
    return <div aria-busy="true" className="mt-10 h-72 animate-pulse rounded-2xl bg-panel" />;
  }

  if (!lineas.length) {
    return (
      <div className="mt-10 max-w-lg">
        <p className="text-xl font-semibold">Todavía no agregaste ninguna pieza.</p>
        <p className="mt-2 text-tinta-2">
          Elegí una del catálogo, girala, probá colores y sumala desde su página.
        </p>
        <div className="mt-7 flex flex-col gap-3 xs:flex-row">
          <Link href="/catalogo" className="boton boton-rojo">
            Ver el catálogo
          </Link>
          <Link href="/personalizados" className="boton boton-linea">
            Pedir una pieza a medida
          </Link>
        </div>
      </div>
    );
  }

  const cantidadTotal = unidades(lineas);

  return (
    <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-16">
      <ul className="border-t border-linea">
        {lineas.map((linea) => {
          const producto = buscarProducto(linea.slug);
          if (!producto) return null;
          const color = colorPorId(linea.color);
          const maximo = producto.disponibilidad === "en-stock" ? (producto.stock ?? 99) : 99;
          return (
            <li
              key={`${linea.slug}-${linea.color}`}
              className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] gap-x-4 gap-y-3 border-b border-linea py-5 sm:grid-cols-[7rem_minmax(0,1fr)_auto_6.5rem_auto] sm:items-center sm:gap-x-6"
            >
              <Link
                href={`/producto/${producto.slug}?color=${linea.color}`}
                className="row-span-2 block aspect-square rounded-xl bg-panel sm:row-span-1"
                aria-label={producto.nombre}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- portada liviana, ya optimizada en WebP */}
                <img
                  src={rutaPoster(producto, linea.color)}
                  alt=""
                  loading="lazy"
                  className="size-full object-contain"
                />
              </Link>
              <div className="min-w-0 self-center">
                <h2 className="text-[1.0625rem] leading-snug font-semibold">
                  <Link href={`/producto/${producto.slug}?color=${linea.color}`} className="enlace">
                    {producto.nombre}
                  </Link>
                </h2>
                <p className="mt-1 flex items-center gap-2 text-[0.9375rem] text-tinta-2">
                  <span
                    aria-hidden
                    className="size-3.5 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25)]"
                    style={{ backgroundColor: color?.hex }}
                  />
                  {color?.nombre ?? linea.color} · {precio(producto.precio)} c/u
                </p>
              </div>
              <button
                type="button"
                onClick={() => quitar(linea.slug, linea.color)}
                aria-label={`Quitar ${producto.nombre} del carrito`}
                className="-mt-2 -mr-2 grid size-11 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 ease-salida hover:text-tinta active:scale-[0.9] sm:order-last sm:mt-0"
              >
                <IconoBasura className="size-5" />
              </button>
              {/* En celular van en una segunda fila; en pantallas anchas, en la misma fila. */}
              <div className="col-span-2 col-start-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:contents">
                <Cantidad
                  valor={linea.cantidad}
                  maximo={maximo}
                  etiqueta={`Cantidad de ${producto.nombre}`}
                  alCambiar={(valor) => cambiarCantidad(linea.slug, linea.color, valor)}
                />
                <p className="text-right text-[1.0625rem] font-semibold">
                  {precio(producto.precio * linea.cantidad)}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="h-fit rounded-2xl bg-panel p-6 lg:sticky lg:top-[calc(var(--alto-header)+1.5rem)] lg:p-8">
        <h2 className="titular titular-m">Resumen</h2>
        <dl className="mt-6 flex flex-col gap-3 text-[1.0625rem]">
          <div className="flex justify-between gap-4">
            <dt className="text-tinta-2">
              {cantidadTotal} {cantidadTotal === 1 ? "pieza" : "piezas"}
            </dt>
            <dd aria-live="polite" className="font-semibold">
              {precio(total(lineas))}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-tinta-2">Envío</dt>
            <dd className="text-right text-tinta-2">Lo coordinamos por WhatsApp</dd>
          </div>
        </dl>
        <ul className="mt-5 border-t border-linea pt-5 text-[0.9375rem] text-tinta-2">
          {negocio.envios.map((e) => (
            <li key={e.zona} className="flex flex-col py-1.5 sm:flex-row sm:justify-between sm:gap-4">
              <span className="text-tinta">{e.zona}</span>
              <span className="sm:text-right">
                {e.costo} · {e.demora}
              </span>
            </li>
          ))}
        </ul>
        <a
          href={linkWhatsApp(mensajePedido(lineas))}
          target="_blank"
          rel="noopener noreferrer"
          className="boton boton-rojo mt-7 w-full"
        >
          Pedir por WhatsApp
        </a>
        <p className="mt-4 text-[0.875rem] text-tinta-2">
          Se abre WhatsApp con el detalle del pedido ya escrito. El pago online con Mercado Pago
          está en camino.
        </p>
      </aside>
    </div>
  );
}
