"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconoAR, IconoFlecha, IconoGirar, IconoTilde } from "@/components/sitio/Iconos";
import { SelectorColor } from "@/components/visor/SelectorColor";
import { Visor3D } from "@/components/visor/Visor3D";
import { agregar } from "@/lib/carrito";
import { coloresDe, nombreCategoria, rutaPoster } from "@/lib/catalogo";
import { medidas, precio } from "@/lib/formato";
import type { Producto } from "@/lib/tipos";
import { linkWhatsApp, mensajeConsulta } from "@/lib/whatsapp";
import { Cantidad } from "./Cantidad";
import { EstadoStock } from "./EstadoStock";

export function FichaProducto({ producto }: { producto: Producto }) {
  const colores = coloresDe(producto);
  const [color, setColor] = useState(colores[0]);
  const [cantidad, setCantidad] = useState(1);
  const [recienAgregada, setRecienAgregada] = useState(false);
  const [algoEnCarrito, setAlgoEnCarrito] = useState(false);
  const [barraVisible, setBarraVisible] = useState(false);
  const botonPrincipal = useRef<HTMLButtonElement>(null);
  const maximo = producto.disponibilidad === "en-stock" ? (producto.stock ?? 99) : 99;

  // Si se llega con ?color=azul (por ejemplo desde el inicio), arranca con ese color.
  useEffect(() => {
    const pedido = new URLSearchParams(window.location.search).get("color");
    const encontrado = coloresDe(producto).find((c) => c.id === pedido);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la URL solo se puede leer en el navegador
    if (encontrado) setColor(encontrado);
  }, [producto]);

  // En el celular, la barra fija de compra aparece cuando el botón principal sale de la pantalla.
  useEffect(() => {
    const el = botonPrincipal.current;
    if (!el) return;
    const observador = new IntersectionObserver(([entrada]) => setBarraVisible(!entrada.isIntersecting));
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (!recienAgregada) return;
    const reloj = window.setTimeout(() => setRecienAgregada(false), 1800);
    return () => window.clearTimeout(reloj);
  }, [recienAgregada]);

  const agregarAlCarrito = () => {
    agregar(producto.slug, color.id, cantidad);
    setRecienAgregada(true);
    setAlgoEnCarrito(true);
  };

  const textoBoton = (
    <span className="relative grid place-items-center">
      <span
        className={`col-start-1 row-start-1 transition-[opacity,filter,transform] duration-200 ease-out ${
          recienAgregada ? "scale-95 opacity-0 blur-[2px]" : "opacity-100"
        }`}
      >
        Agregar al carrito
      </span>
      <span
        aria-hidden={!recienAgregada}
        className={`col-start-1 row-start-1 inline-flex items-center gap-2 transition-[opacity,filter,transform] duration-200 ease-out ${
          recienAgregada ? "opacity-100" : "scale-95 opacity-0 blur-[2px]"
        }`}
      >
        <IconoTilde className="size-5" />
        Agregada
      </span>
    </span>
  );

  return (
    <>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-14">
        {/* Visor */}
        <div className="lg:sticky lg:top-[calc(var(--alto-header)+1.5rem)] lg:self-start">
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-panel lg:aspect-auto lg:h-[min(calc(100svh-var(--alto-header)-3rem),46rem)]">
            <div
              aria-hidden
              className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,rgb(134_171_255/0.13),transparent_72%)]"
            />
            <Visor3D
              modelo={producto.modelo}
              poster={rutaPoster(producto, color.id)}
              alt={`${producto.nombre} en 3D, color ${color.nombre.toLowerCase()}`}
              color={color.hex}
              modo="producto"
            >
              <button
                slot="ar-button"
                type="button"
                className="boton boton-chico absolute right-3 bottom-3 bg-tinta text-fondo"
              >
                <IconoAR className="size-5" />
                Ver en tu espacio
              </button>
            </Visor3D>
            <span className="dato pointer-events-none absolute top-4 left-4 text-tinta-2">
              {producto.codigo}
            </span>
            <span className="pointer-events-none absolute top-3.5 right-4 inline-flex items-center gap-2 text-[0.8125rem] text-tinta-2">
              <IconoGirar className="size-5" />
              Arrastrá para girar
            </span>
          </div>
        </div>

        {/* Datos y compra */}
        <div className="lg:py-4">
          <h1 className="titular titular-l">{producto.nombre}</h1>
          <p className="mt-4 text-lg text-tinta-2">{producto.resumen}</p>

          <p className="mt-6 text-[2rem] leading-none font-bold [font-stretch:112%]">
            {precio(producto.precio)}
          </p>
          <div className="mt-3">
            <EstadoStock producto={producto} detalle />
          </div>

          <div className="mt-8">
            <SelectorColor
              nombre={`color-${producto.slug}`}
              colores={colores}
              elegido={color.id}
              alElegir={setColor}
            />
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Cantidad
              valor={cantidad}
              maximo={maximo}
              etiqueta={`Cantidad de ${producto.nombre}`}
              alCambiar={setCantidad}
            />
            <button
              ref={botonPrincipal}
              type="button"
              onClick={agregarAlCarrito}
              className="boton boton-rojo flex-1 basis-44"
            >
              {textoBoton}
            </button>
          </div>
          <p aria-live="polite" className="sr-only">
            {recienAgregada ? `${producto.nombre} agregada al carrito` : ""}
          </p>

          <div className="mt-4 flex min-h-11 flex-wrap items-center gap-x-6 gap-y-1 text-[0.9375rem]">
            {algoEnCarrito && (
              <Link href="/carrito" className="enlace inline-flex items-center gap-1.5 font-semibold">
                Ver el carrito <IconoFlecha className="size-4" />
              </Link>
            )}
            <a
              href={linkWhatsApp(mensajeConsulta(`${producto.nombre} (${producto.codigo})`))}
              target="_blank"
              rel="noopener noreferrer"
              className="enlace text-tinta-2 hover:text-tinta"
            >
              Consultar por WhatsApp
            </a>
          </div>

          <p className="mt-9 max-w-[62ch] text-[1.0625rem] leading-relaxed text-tinta-2">
            {producto.descripcion}
          </p>

          <dl className="mt-9 border-t border-linea text-[0.9375rem]">
            {[
              ["Medidas", medidas(producto.medidas)],
              ["Colores", colores.map((c) => c.nombre).join(", ")],
              ["Categoría", producto.categorias.map(nombreCategoria).join(", ")],
              ["Realidad aumentada", "Abrila desde el celular para verla en tu espacio, a tamaño real."],
            ].map(([termino, dato]) => (
              <div key={termino} className="grid grid-cols-[9rem_1fr] gap-4 border-b border-linea py-3.5">
                <dt className="text-tinta-2">{termino}</dt>
                <dd>{dato}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Barra de compra fija, solo en celular */}
      <div
        inert={!barraVisible}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-fondo/92 backdrop-blur-md transition-transform duration-300 ease-panel lg:hidden ${
          barraVisible ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="ancho flex items-center gap-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8125rem] text-tinta-2">
              {producto.nombre} · {color.nombre}
            </p>
            <p className="text-lg leading-tight font-bold">{precio(producto.precio * cantidad)}</p>
          </div>
          <button type="button" onClick={agregarAlCarrito} className="boton boton-rojo shrink-0">
            {textoBoton}
          </button>
        </div>
      </div>
    </>
  );
}
