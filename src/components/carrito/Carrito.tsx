"use client";

import Link from "next/link";
import { useState } from "react";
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
import {
  buscarProducto,
  coloresDe,
  colorPorId,
  miniatura,
  nombreDeOpcion,
  tieneSelectorDeColor,
} from "@/lib/catalogo";
import { precio } from "@/lib/formato";
import { linkWhatsApp, mensajePedido, type Entrega } from "@/lib/whatsapp";

const ENTREGAS: { id: Entrega; titulo: string; detalle: string }[] = [
  { id: "envio", titulo: `Envío por ${negocio.envios.empresa}`, detalle: negocio.envios.costo },
  { id: "retiro", titulo: negocio.retiro.publico, detalle: negocio.retiro.costo },
];

export function Carrito() {
  const lineas = useCarrito();
  const listo = useCarritoListo();
  const [entrega, setEntrega] = useState<Entrega>("envio");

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
  const clave = (l: { slug: string; color: string; opcion: string }) =>
    `${l.slug}|${l.color}|${l.opcion}`;

  return (
    <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-16">
      <ul className="border-t border-linea">
        {lineas.map((linea) => {
          const producto = buscarProducto(linea.slug);
          if (!producto) return null;
          const color = linea.color ? colorPorId(linea.color) : undefined;
          const fijos = tieneSelectorDeColor(producto) ? [] : coloresDe(producto);
          const luz = linea.opcion ? nombreDeOpcion(producto, linea.opcion) : undefined;
          const enlaceProducto = `/producto/${producto.slug}${linea.color ? `?color=${linea.color}` : ""}`;
          return (
            <li
              key={clave(linea)}
              className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] gap-x-4 gap-y-3 border-b border-linea py-5 sm:grid-cols-[7rem_minmax(0,1fr)_auto_6.5rem_auto] sm:items-center sm:gap-x-6"
            >
              <Link
                href={enlaceProducto}
                className="row-span-2 block aspect-square rounded-xl bg-panel sm:row-span-1"
                aria-label={producto.nombre}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- portada liviana, ya optimizada en WebP */}
                <img
                  src={miniatura(producto, linea.color)}
                  alt=""
                  loading="lazy"
                  className="size-full rounded-xl object-cover"
                />
              </Link>
              <div className="min-w-0 self-center">
                <h2 className="text-[1.0625rem] leading-snug font-semibold">
                  <Link href={enlaceProducto} className="enlace">
                    {producto.nombre}
                  </Link>
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem] text-tinta-2">
                  {color && (
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden
                        className="size-3.5 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25)]"
                        style={{ backgroundColor: color.hex }}
                      />
                      {color.nombre}
                    </span>
                  )}
                  {!color && fijos.length > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      {fijos.map((c) => (
                        <span
                          key={c.id}
                          aria-hidden
                          className="size-3.5 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25)]"
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                      <span className="ml-0.5">{fijos.map((c) => c.nombre).join(", ")}</span>
                    </span>
                  )}
                  {luz && producto.opcion && (
                    <span>
                      {producto.opcion.nombre} {luz.toLowerCase()}
                    </span>
                  )}
                  <span>{precio(producto.precio ?? 0)} c/u</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => quitar(linea.slug, linea.color, linea.opcion)}
                aria-label={`Quitar ${producto.nombre} del carrito`}
                className="-mt-2 -mr-2 grid size-11 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 ease-salida hover:text-tinta active:scale-[0.9] sm:order-last sm:mt-0"
              >
                <IconoBasura className="size-5" />
              </button>
              {/* En celular van en una segunda fila; en pantallas anchas, en la misma fila. */}
              <div className="col-span-2 col-start-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:contents">
                <Cantidad
                  valor={linea.cantidad}
                  etiqueta={`Cantidad de ${producto.nombre}`}
                  alCambiar={(valor) => cambiarCantidad(linea.slug, linea.color, linea.opcion, valor)}
                />
                <p className="text-right text-[1.0625rem] font-semibold">
                  {precio((producto.precio ?? 0) * linea.cantidad)}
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
        </dl>

        <fieldset className="mt-6 border-t border-linea pt-5">
          <legend className="text-[0.9375rem] font-semibold">¿Cómo la recibís?</legend>
          <div className="mt-3 flex flex-col gap-2">
            {ENTREGAS.map((e) => (
              <label
                key={e.id}
                className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-lg px-4 py-2.5 shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-[box-shadow,transform] duration-200 ease-salida active:scale-[0.985] has-checked:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta"
              >
                <input
                  type="radio"
                  name="entrega"
                  value={e.id}
                  checked={entrega === e.id}
                  onChange={() => setEntrega(e.id)}
                  className="sr-only"
                />
                <span className="font-semibold">{e.titulo}</span>
                <span className="text-right text-[0.875rem] text-tinta-2">{e.detalle}</span>
              </label>
            ))}
          </div>
          {entrega === "retiro" && (
            <p className="mt-3 text-[0.875rem] text-tinta-2">
              Al confirmar el pedido te pasamos la dirección exacta del retiro.
            </p>
          )}
        </fieldset>

        <a
          href={linkWhatsApp(mensajePedido(lineas, entrega))}
          target="_blank"
          rel="noopener noreferrer"
          className="boton boton-rojo mt-7 w-full"
        >
          Pedir por WhatsApp
        </a>
        <p className="mt-4 text-[0.875rem] text-tinta-2">
          Se abre WhatsApp con el detalle del pedido ya escrito. Medios de pago:{" "}
          {negocio.mediosDePago
            .map((m) => (m.nota ? `${m.nombre} (${m.nota})` : m.nombre))
            .join(", ")}
          .
        </p>
      </aside>
    </div>
  );
}
