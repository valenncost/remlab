"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconoAR, IconoCerrar, IconoFlecha, IconoGirar, IconoTilde } from "@/components/sitio/Iconos";
import { useTienda } from "@/components/sitio/ProveedorTienda";
import { SelectorColor } from "@/components/visor/SelectorColor";
import { SelectorOpcion } from "@/components/visor/SelectorOpcion";
import { Visor3D } from "@/components/visor/Visor3D";
import { agregar } from "@/lib/carrito";
import {
  coloresDe,
  fotosDe,
  nombreCategoria,
  pinturaDe,
  rutaPoster,
  tieneSelectorDeColor,
  vueltaDe,
} from "@/lib/catalogo";
import { medidas, precio } from "@/lib/formato";
import type { Producto } from "@/lib/tipos";
import { linkWhatsApp, mensajeConsulta, mensajeConsultaPrecio } from "@/lib/whatsapp";
import { Cantidad } from "./Cantidad";
import { EstadoStock } from "./EstadoStock";
import { Vuelta } from "./Vuelta";

/** Marca de un dato que el negocio todavía no pasó. */
function AConfirmar() {
  return (
    <span className="dato inline-block rounded-md border border-dashed border-tinta-2/60 px-2 py-1 text-tinta-2">
      A confirmar
    </span>
  );
}

/** Qué se ve en el cuadro grande: la vuelta de 360°, una foto (por su número) o el modelo 3D. */
type Vista = number | "3d" | "vuelta";

export function FichaProducto({ producto }: { producto: Producto }) {
  const tienda = useTienda();
  const { negocio, modelosProvisorios } = tienda;
  const colores = useMemo(() => coloresDe(tienda, producto), [tienda, producto]);
  const fotos = fotosDe(producto);
  const vuelta = vueltaDe(producto);
  const conSelector = tieneSelectorDeColor(producto);
  const conPrecio = producto.precio !== null;

  const [vista, setVista] = useState<Vista>(vuelta ? "vuelta" : fotos.length ? 0 : "3d");
  const [colorId, setColorId] = useState(colores[0]?.id ?? "");
  const [opcionId, setOpcionId] = useState(producto.opcion?.valores[0].id ?? "");
  const [cantidad, setCantidad] = useState(1);
  const [recienAgregada, setRecienAgregada] = useState(false);
  // Aviso de "agregada al carrito", arriba a la derecha. `aviso` guarda lo último agregado
  // (se sigue viendo mientras el aviso se va) y `turno` reinicia el reloj si se agrega de nuevo.
  const [aviso, setAviso] = useState<{ cantidad: number; variante: string; turno: number } | null>(null);
  const [avisoVisible, setAvisoVisible] = useState(false);
  const [barraVisible, setBarraVisible] = useState(false);
  const accionPrincipal = useRef<HTMLDivElement>(null);
  const colorActual = colores.find((c) => c.id === colorId) ?? colores[0];
  const pintura = useMemo(
    () => pinturaDe(tienda, producto, conSelector ? colorId : null, opcionId),
    [tienda, producto, conSelector, colorId, opcionId],
  );

  // Si se llega con ?color=azul, arranca con ese color.
  useEffect(() => {
    if (!conSelector) return;
    const pedido = new URLSearchParams(window.location.search).get("color");
    const encontrado = colores.find((c) => c.id === pedido);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la URL solo se puede leer en el navegador
    if (encontrado) setColorId(encontrado.id);
  }, [colores, conSelector]);

  // En el celular, la barra fija aparece cuando la acción principal sale de la pantalla.
  useEffect(() => {
    const el = accionPrincipal.current;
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

  const turnoAviso = aviso?.turno;
  useEffect(() => {
    if (!avisoVisible) return;
    const reloj = window.setTimeout(() => setAvisoVisible(false), 4500);
    return () => window.clearTimeout(reloj);
  }, [avisoVisible, turnoAviso]);

  // El color y la luz solo se pueden mostrar en el modelo 3D: al elegir, se pasa a esa vista.
  const elegirColor = (id: string) => {
    setColorId(id);
    if (producto.modelo) setVista("3d");
  };
  const elegirOpcion = (id: string) => {
    setOpcionId(id);
    if (producto.modelo) setVista("3d");
  };

  const variante = [
    conSelector && colorActual ? colorActual.nombre : "",
    producto.opcion
      ? `${producto.opcion.nombre.toLowerCase()} ${(producto.opcion.valores.find((v) => v.id === opcionId) ?? producto.opcion.valores[0]).nombre.toLowerCase()}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const agregarAlCarrito = () => {
    agregar(producto.slug, conSelector ? colorId : "", opcionId, cantidad);
    setRecienAgregada(true);
    setAviso((previo) => ({ cantidad, variante, turno: (previo?.turno ?? 0) + 1 }));
    setAvisoVisible(true);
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

  const enlaceConsulta = linkWhatsApp(negocio, mensajeConsultaPrecio(negocio, producto.nombre));
  const nombreColores = colores.map((c) => c.nombre.toLowerCase());
  const coloresEnTexto =
    nombreColores.length > 1
      ? `${nombreColores.slice(0, -1).join(", ")} y ${nombreColores.at(-1)}`
      : nombreColores[0];
  const vistas: Vista[] = [...(vuelta ? (["vuelta"] as const) : []), ...fotos.map((_, i) => i), ...(producto.modelo ? (["3d"] as const) : [])];

  return (
    <>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-14">
        {/* Fotos y modelo 3D */}
        <div className="lg:sticky lg:top-[calc(var(--alto-header)+1.5rem)] lg:self-start">
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-panel lg:aspect-auto lg:h-[min(calc(100svh-var(--alto-header)-12rem),42rem)]">
            {vista === "vuelta" && vuelta ? (
              <>
                <Vuelta ruta={vuelta} alt={`${producto.nombre} girando`} prioridad arrastrable />
                <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-md bg-fondo/75 px-2.5 py-1.5 text-[0.8125rem] text-tinta">
                  <IconoGirar className="size-5" />
                  Arrastrá para girar
                </span>
              </>
            ) : vista === "3d" && producto.modelo ? (
              <>
                <div
                  aria-hidden
                  className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,rgb(255_255_255/0.08),transparent_72%)]"
                />
                <Visor3D
                  modelo={producto.modelo}
                  poster={rutaPoster(producto, colorId)}
                  alt={`${producto.nombre} en 3D${conSelector && colorActual ? `, color ${colorActual.nombre.toLowerCase()}` : ""}`}
                  pintura={pintura}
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
                <span className="pointer-events-none absolute bottom-3.5 left-4 inline-flex items-center gap-2 text-[0.8125rem] text-tinta-2">
                  <IconoGirar className="size-5" />
                  Arrastrá para girar
                </span>
              </>
            ) : (
              typeof vista === "number" &&
              fotos[vista] && (
                <div key={fotos[vista].grande} className="absolute inset-0 animate-[aparecer_260ms_ease-out]">
                  {/* La foto entra entera; lo que sobra del cuadrado se llena con la misma foto desenfocada. */}
                  {/* eslint-disable-next-line @next/next/no-img-element -- miniatura ya optimizada */}
                  <img
                    src={fotos[vista].mini}
                    alt=""
                    aria-hidden
                    decoding="async"
                    className="absolute inset-0 size-full scale-125 object-cover blur-2xl"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element -- foto ya optimizada en WebP */}
                  <img
                    src={fotos[vista].grande}
                    alt={`${producto.nombre}, foto ${vista + 1} de ${fotos.length}`}
                    decoding="async"
                    fetchPriority={vista === 0 ? "high" : "auto"}
                    className="absolute inset-0 size-full object-contain"
                  />
                </div>
              )
            )}
            <span className="dato pointer-events-none absolute top-3 left-3 rounded-md bg-fondo/75 px-2 py-1 text-tinta backdrop-blur-sm">
              {nombreCategoria(tienda, producto.categoria)}
            </span>
          </div>

          {vistas.length > 1 && (
            <ul className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
              {vistas.map((v) => {
                const activa = v === vista;
                return (
                  <li key={v} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setVista(v)}
                      aria-label={v === "vuelta" ? "Ver la pieza girando" : v === "3d" ? "Ver el modelo 3D" : `Ver la foto ${v + 1}`}
                      aria-pressed={activa}
                      className={`relative block size-16 overflow-hidden rounded-lg bg-panel transition-[box-shadow,transform,opacity] duration-200 ease-salida active:scale-[0.95] sm:size-[4.5rem] ${
                        activa
                          ? "shadow-[inset_0_0_0_2px_var(--color-tinta)]"
                          : "opacity-70 shadow-[inset_0_0_0_1.5px_var(--color-linea)] hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura ya optimizada */}
                      <img
                        src={v === "vuelta" ? `${vuelta}.webp` : v === "3d" ? rutaPoster(producto, colorId) : fotos[v].mini}
                        alt=""
                        loading="lazy"
                        className={`size-full ${v === "3d" ? "object-contain p-1.5" : "object-cover"} ${activa ? "p-[2px]" : ""} rounded-lg`}
                      />
                      {typeof v !== "number" && (
                        <span className="dato absolute inset-x-0 bottom-0 bg-fondo/80 py-0.5 text-center text-[0.625rem] text-tinta">
                          {v === "3d" ? "3D" : "360°"}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {vista === "3d" && modelosProvisorios && (
            <p className="mt-2 text-[0.8125rem] text-tinta-2">
              Modelo 3D de referencia: la forma de la pieza real es la de las fotos.
            </p>
          )}
        </div>

        {/* Datos y compra */}
        <div className="lg:py-4">
          <h1 className="titular titular-l">{producto.nombre}</h1>

          {conPrecio ? (
            <p className="mt-6 text-[2rem] leading-none font-bold [font-stretch:112%]">
              {precio(producto.precio!)}
            </p>
          ) : (
            <p className="mt-6 flex items-center gap-3 text-xl font-semibold">Precio <AConfirmar /></p>
          )}
          <div className="mt-3">
            <EstadoStock producto={producto} detalle />
          </div>

          {conSelector && colorActual && (
            <div className="mt-8">
              <SelectorColor
                nombre={`color-${producto.slug}`}
                colores={colores}
                elegido={colorId}
                alElegir={(c) => elegirColor(c.id)}
              />
            </div>
          )}

          {producto.opcion && (
            <div className="mt-8">
              <SelectorOpcion
                nombre={`opcion-${producto.slug}`}
                opcion={producto.opcion}
                elegido={opcionId}
                alElegir={elegirOpcion}
              />
              <p className="mt-2 text-[0.875rem] text-tinta-2">El precio es el mismo con cualquiera.</p>
            </div>
          )}

          <div ref={accionPrincipal} className="mt-8 flex flex-wrap gap-3">
            {conPrecio ? (
              <>
                <Cantidad
                  valor={cantidad}
                  etiqueta={`Cantidad de ${producto.nombre}`}
                  alCambiar={setCantidad}
                />
                <button type="button" onClick={agregarAlCarrito} className="boton boton-rojo flex-1 basis-44">
                  {textoBoton}
                </button>
              </>
            ) : (
              <a
                href={enlaceConsulta}
                target="_blank"
                rel="noopener noreferrer"
                className="boton boton-rojo w-full sm:w-auto"
              >
                Consultar precio por WhatsApp
              </a>
            )}
          </div>
          <p aria-live="polite" className="sr-only">
            {recienAgregada ? `${producto.nombre} agregada al carrito` : ""}
          </p>

          {conPrecio && (
            <div className="mt-4 flex min-h-11 flex-wrap items-center gap-x-6 gap-y-1 text-[0.9375rem]">
              <a
                href={linkWhatsApp(negocio, mensajeConsulta(negocio, producto.nombre))}
                target="_blank"
                rel="noopener noreferrer"
                className="enlace text-tinta-2 hover:text-tinta"
              >
                Consultar por WhatsApp
              </a>
            </div>
          )}

          <p className="mt-9 max-w-[62ch] text-[1.0625rem] leading-relaxed text-tinta-2">
            {producto.descripcion}
          </p>

          <dl className="mt-9 border-t border-linea text-[0.9375rem]">
            <div className="grid grid-cols-[9rem_1fr] gap-4 border-b border-linea py-3.5">
              <dt className="text-tinta-2">Medidas</dt>
              <dd>{producto.medidas ? medidas(producto.medidas) : <AConfirmar />}</dd>
            </div>
            {!conSelector && colores.length > 0 && (
              <div className="grid grid-cols-[9rem_1fr] gap-4 border-b border-linea py-3.5">
                <dt className="text-tinta-2">{colores.length > 1 ? "Colores" : "Color"}</dt>
                <dd>
                  <span className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {colores.map((c) => (
                      <span key={c.id} className="inline-flex items-center gap-2">
                        <span
                          aria-hidden
                          className="size-3.5 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25)]"
                          style={{ backgroundColor: c.hex }}
                        />
                        {c.nombre}
                      </span>
                    ))}
                  </span>
                  {colores.length > 1 && (
                    <span className="mt-1.5 block text-tinta-2">
                      Combinación única: {coloresEnTexto}.
                    </span>
                  )}
                </dd>
              </div>
            )}
            {colores.length === 0 && (
              <div className="grid grid-cols-[9rem_1fr] gap-4 border-b border-linea py-3.5">
                <dt className="text-tinta-2">Colores</dt>
                <dd>
                  <AConfirmar />
                </dd>
              </div>
            )}
            {!producto.demoraDias && (
              <div className="grid grid-cols-[9rem_1fr] gap-4 border-b border-linea py-3.5">
                <dt className="text-tinta-2">Demora</dt>
                <dd>
                  <AConfirmar />
                </dd>
              </div>
            )}
            <div className="grid grid-cols-[9rem_1fr] gap-4 border-b border-linea py-3.5">
              <dt className="text-tinta-2">Categoría</dt>
              <dd>{nombreCategoria(tienda, producto.categoria)}</dd>
            </div>
            {producto.modelo && (
              <div className="grid grid-cols-[9rem_1fr] gap-4 border-b border-linea py-3.5">
                <dt className="text-tinta-2">Realidad aumentada</dt>
                <dd>Desde el celular, abrí la vista 3D para verla en tu espacio, a tamaño real.</dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Aviso al agregar: arriba a la derecha, debajo del ícono del carrito */}
      <div
        inert={!avisoVisible}
        className={`fixed top-[calc(var(--alto-header)+0.75rem)] right-4 left-4 z-[55] origin-top-right rounded-xl bg-panel-alto p-3.5 shadow-[inset_0_0_0_1.5px_var(--color-linea),0_18px_40px_-12px_rgb(0_0_0/0.8)] transition-[opacity,transform] ease-salida sm:left-auto sm:w-[23rem] md:right-10 ${
          avisoVisible
            ? "translate-y-0 scale-100 opacity-100 duration-300"
            : "pointer-events-none -translate-y-2 scale-[0.97] opacity-0 duration-200"
        }`}
      >
        {aviso && (
          <div className="flex items-start gap-3">
            <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-panel">
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura ya optimizada */}
              <img
                src={fotos[0]?.mini ?? rutaPoster(producto, colorId)}
                alt=""
                className={`size-full ${fotos.length ? "object-cover" : "object-contain p-1"}`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-semibold">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-rojo text-white">
                  <IconoTilde className="size-3.5" />
                </span>
                Agregada al carrito
              </p>
              <p className="mt-1 truncate text-[0.9375rem] text-tinta-2">
                {aviso.cantidad} × {producto.nombre}
                {aviso.variante ? ` · ${aviso.variante}` : ""}
              </p>
              <Link
                href="/carrito"
                className="enlace mt-1 inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold"
              >
                Ver el carrito <IconoFlecha className="size-4" />
              </Link>
            </div>
            <button
              type="button"
              onClick={() => setAvisoVisible(false)}
              aria-label="Cerrar el aviso"
              className="-mt-1.5 -mr-1.5 grid size-11 shrink-0 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 ease-salida hover:text-tinta active:scale-[0.94]"
            >
              <IconoCerrar className="size-5" />
            </button>
          </div>
        )}
      </div>

      {/* Barra fija, solo en celular */}
      <div
        inert={!barraVisible}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-fondo/92 backdrop-blur-md transition-transform duration-300 ease-panel lg:hidden ${
          barraVisible ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="ancho flex items-center gap-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8125rem] text-tinta-2">
              {producto.nombre}
              {variante ? ` · ${variante}` : ""}
            </p>
            <p className="text-lg leading-tight font-bold">
              {conPrecio ? precio(producto.precio! * cantidad) : "Precio a confirmar"}
            </p>
          </div>
          {conPrecio ? (
            <button type="button" onClick={agregarAlCarrito} className="boton boton-rojo shrink-0">
              {textoBoton}
            </button>
          ) : (
            <a
              href={enlaceConsulta}
              target="_blank"
              rel="noopener noreferrer"
              className="boton boton-rojo shrink-0"
            >
              Consultar
            </a>
          )}
        </div>
      </div>
    </>
  );
}
