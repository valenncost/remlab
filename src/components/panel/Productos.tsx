"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { precio } from "@/lib/formato";
import { avisarALaTienda, base, sacar } from "@/lib/panel/base";
import { cargarCatalogo, nombreDisponibilidad } from "@/lib/panel/catalogo";
import { leerPesos } from "@/lib/panel/formato";
import { COLUMNAS_PRODUCTO, type FilaProducto } from "@/lib/tienda-base";
import { IconoBuscar, IconoEstrella } from "./Iconos";
import { Miniatura } from "./pedidos-ui";
import {
  Cargando,
  ErrorDeCarga,
  Filtro,
  Interruptor,
  TituloPagina,
  campo,
  desplegable,
  useConsulta,
  useInterfaz,
  Vacio,
} from "./ui";

const VISTAS: { id: string; nombre: string; pasa: (p: FilaProducto) => boolean }[] = [
  { id: "todos", nombre: "Todos", pasa: () => true },
  { id: "publicados", nombre: "Publicados", pasa: (p) => p.visible },
  { id: "ocultos", nombre: "Ocultos", pasa: (p) => !p.visible },
  { id: "sin-precio", nombre: "Sin precio", pasa: (p) => p.precio === null },
  { id: "estrella", nombre: "Estrella", pasa: (p) => p.estrella },
];

const sinAcentos = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function Productos() {
  const router = useRouter();
  const parametros = useSearchParams();
  const vista = VISTAS.find((v) => v.id === parametros.get("ver")) ?? VISTAS[0];
  const { avisar, avisarError } = useInterfaz();
  const { datos, error, recargar, poner } = useConsulta("productos", cargarCatalogo);
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("");

  const elegirVista = (id: string) =>
    router.replace(id === "todos" ? "/panel/productos" : `/panel/productos?ver=${id}`, { scroll: false });

  /** Guarda un cambio rápido (precio, visible, estrella) y lo refleja en la lista. */
  const cambiar = async (producto: FilaProducto, cambios: Partial<FilaProducto>, aviso: string) => {
    // Se muestra enseguida; si falla, se vuelve atrás.
    poner((d) => ({ ...d, productos: d.productos.map((p) => (p.id === producto.id ? { ...p, ...cambios } : p)) }));
    try {
      await sacar(base().from("productos").update(cambios).eq("id", producto.id).select(COLUMNAS_PRODUCTO).single());
      await avisarALaTienda();
      avisar(aviso);
    } catch (falla) {
      poner((d) => ({ ...d, productos: d.productos.map((p) => (p.id === producto.id ? producto : p)) }));
      avisarError(falla instanceof Error ? falla.message : String(falla));
    }
  };

  const buscado = sinAcentos(busqueda.trim());
  const visibles = datos?.productos.filter(
    (p) =>
      vista.pasa(p) &&
      (!categoria || p.categoria === categoria) &&
      (!buscado || sinAcentos(p.nombre).includes(buscado)),
  );
  const nombreCategoria = (id: string) => datos?.categorias.find((c) => c.id === id)?.nombre ?? id;

  return (
    <>
      <TituloPagina
        titulo="Productos"
        detalle={datos ? `${datos.productos.length} ${datos.productos.length === 1 ? "pieza" : "piezas"} en el catálogo` : undefined}
      >
        <Link prefetch={false} href="/panel/productos/editar" className="boton boton-rojo boton-chico">
          Nueva pieza
        </Link>
      </TituloPagina>

      <div className="mt-6 flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_15rem] lg:max-w-2xl">
          <div className="relative">
            <IconoBuscar className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-tinta-2" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar una pieza"
              aria-label="Buscar productos"
              className={`${campo} pl-10`}
            />
          </div>
          <select
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            aria-label="Categoría"
            className={desplegable}
          >
            <option value="">Todas las categorías</option>
            {datos?.categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
            {VISTAS.map((v) => (
              <Filtro
                key={v.id}
                activo={v.id === vista.id}
                alElegir={() => elegirVista(v.id)}
                cuenta={datos && v.id !== "todos" ? datos.productos.filter(v.pasa).length : undefined}
              >
                {v.nombre}
              </Filtro>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5">
        {error && !datos ? (
          <ErrorDeCarga mensaje={error} reintentar={recargar} />
        ) : !visibles ? (
          <Cargando filas={6} />
        ) : !visibles.length ? (
          datos?.productos.length ? (
            <Vacio titulo="Ninguna pieza coincide">Probá con otra vista, otra categoría o cambiá la búsqueda.</Vacio>
          ) : (
            <Vacio
              titulo="El catálogo está vacío"
              accion={
                <Link prefetch={false} href="/panel/productos/editar" className="boton boton-rojo boton-chico">
                  Cargar la primera pieza
                </Link>
              }
            >
              Cada pieza que cargues acá aparece en la tienda.
            </Vacio>
          )
        ) : (
          <ul className="flex flex-col gap-2">
            {visibles.map((p) => {
              const editar = `/panel/productos/editar?id=${p.id}`;
              return (
                <li
                  key={p.id}
                  className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1 rounded-xl bg-panel p-3 lg:grid-cols-[3.5rem_minmax(0,1fr)_9rem_auto] lg:gap-x-5"
                >
                  <Link prefetch={false} href={editar} tabIndex={-1} aria-hidden className={p.visible ? "" : "opacity-50"}>
                    <Miniatura src={p.fotos[0]?.mini} className="size-14" />
                  </Link>
                  <div className="min-w-0">
                    <Link prefetch={false} href={editar} className="enlace font-semibold">
                      {p.nombre}
                    </Link>
                    <p className="truncate text-[0.875rem] text-tinta-2">
                      {nombreCategoria(p.categoria)} · {nombreDisponibilidad(p.disponibilidad)}
                      {!p.visible && " · Oculto"}
                    </p>
                  </div>
                  <div className="col-start-2 flex items-center justify-between gap-2 lg:contents">
                    <PrecioRapido
                      key={`${p.id}-${p.precio}`}
                      producto={p}
                      alGuardar={(valor) =>
                        cambiar(p, { precio: valor }, valor === null ? `${p.nombre}: sin precio.` : `${p.nombre}: ${precio(valor)}.`)
                      }
                    />
                    <div className="flex items-center">
                      <button
                        type="button"
                        aria-pressed={p.estrella}
                        aria-label={p.estrella ? `Quitar ${p.nombre} de las piezas estrella` : `Destacar ${p.nombre} como pieza estrella`}
                        title={p.estrella ? "Pieza estrella: aparece en el inicio" : "Destacar en el inicio"}
                        onClick={() =>
                          cambiar(p, { estrella: !p.estrella }, p.estrella ? `${p.nombre} ya no es estrella.` : `${p.nombre} es pieza estrella.`)
                        }
                        className={`grid size-11 place-items-center rounded-md transition-[color,transform] duration-150 active:scale-[0.9] ${
                          p.estrella ? "text-aviso" : "text-tinta-2 hover:text-tinta"
                        }`}
                      >
                        <IconoEstrella className="size-5" llena={p.estrella} />
                      </button>
                      <Interruptor
                        activo={p.visible}
                        etiqueta={`${p.nombre}: visible en la tienda`}
                        alCambiar={(visible) =>
                          cambiar(p, { visible }, visible ? `${p.nombre} se ve en la tienda.` : `${p.nombre} quedó oculta.`)
                        }
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

/** El precio en la lista: se toca, se escribe y se guarda con Enter o al salir. */
function PrecioRapido({
  producto,
  alGuardar,
}: {
  producto: FilaProducto;
  alGuardar: (valor: number | null) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(producto.precio === null ? "" : String(producto.precio));

  if (!editando) {
    return (
      <button
        type="button"
        onClick={() => setEditando(true)}
        aria-label={`Cambiar el precio de ${producto.nombre}`}
        title="Tocá para cambiar el precio"
        className={`min-h-11 rounded-lg px-3 text-left transition-shadow duration-150 hover:shadow-[inset_0_0_0_1.5px_var(--color-linea)] lg:w-36 lg:text-right ${
          producto.precio === null ? "text-[0.9375rem] text-aviso" : "font-semibold"
        }`}
      >
        {producto.precio === null ? "Sin precio" : precio(producto.precio)}
      </button>
    );
  }

  const cerrar = (guardar: boolean) => {
    setEditando(false);
    const nuevo = leerPesos(texto);
    if (guardar && nuevo !== producto.precio) alGuardar(nuevo);
    else setTexto(producto.precio === null ? "" : String(producto.precio));
  };

  return (
    <span className="relative inline-block lg:w-36">
      <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tinta-2">
        $
      </span>
      <input
        autoFocus
        value={texto}
        onChange={(e) => setTexto(e.target.value.replace(/[^\d.]/g, ""))}
        onBlur={() => cerrar(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") cerrar(true);
          if (e.key === "Escape") cerrar(false);
        }}
        inputMode="numeric"
        placeholder="Sin precio"
        aria-label={`Precio de ${producto.nombre}`}
        className={`${campo} w-36 pl-7`}
      />
    </span>
  );
}
