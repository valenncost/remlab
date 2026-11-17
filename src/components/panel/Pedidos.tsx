"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { precio } from "@/lib/formato";
import { base, sacar } from "@/lib/panel/base";
import { cuando } from "@/lib/panel/formato";
import { COLUMNAS_PEDIDO, NOMBRE_ENTREGA, type Pedido } from "@/lib/panel/tipos";
import { IconoBuscar } from "./Iconos";
import { InsigniaEstado, InsigniaPago } from "./pedidos-ui";
import { Cargando, ErrorDeCarga, Filtro, TituloPagina, campo, useConsulta, Vacio } from "./ui";

const VISTAS: { id: string; nombre: string; pasa: (p: Pedido) => boolean }[] = [
  { id: "todos", nombre: "Todos", pasa: () => true },
  { id: "nuevo", nombre: "Nuevos", pasa: (p) => p.estado === "nuevo" },
  {
    id: "preparacion",
    nombre: "En preparación",
    pasa: (p) => p.estado === "confirmado" || p.estado === "en-produccion",
  },
  { id: "listo", nombre: "Listos", pasa: (p) => p.estado === "listo" },
  { id: "enviado", nombre: "En camino", pasa: (p) => p.estado === "enviado" },
  { id: "sin-cobrar", nombre: "Sin cobrar", pasa: (p) => p.pago === "pendiente" && p.estado !== "cancelado" },
  { id: "entregado", nombre: "Entregados", pasa: (p) => p.estado === "entregado" },
  { id: "cancelado", nombre: "Cancelados", pasa: (p) => p.estado === "cancelado" },
];

const sinAcentos = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function Pedidos() {
  const router = useRouter();
  const parametros = useSearchParams();
  const vista = VISTAS.find((v) => v.id === parametros.get("ver")) ?? VISTAS[0];
  const [busqueda, setBusqueda] = useState(parametros.get("buscar") ?? "");

  const { datos, error, recargar } = useConsulta("pedidos", () =>
    sacar<Pedido[]>(
      base().from("pedidos").select(COLUMNAS_PEDIDO).order("creado", { ascending: false }).limit(500),
    ),
  );

  const elegirVista = (id: string) => {
    router.replace(id === "todos" ? "/panel/pedidos" : `/panel/pedidos?ver=${id}`, { scroll: false });
  };

  const buscado = sinAcentos(busqueda.trim());
  const digitos = buscado.replace(/\D/g, "");
  const coincide = (p: Pedido) =>
    !buscado ||
    sinAcentos(p.nombre).includes(buscado) ||
    String(p.numero).includes(buscado.replace("#", "")) ||
    (digitos.length >= 3 && p.telefono.replace(/\D/g, "").includes(digitos));

  const visibles = datos?.filter((p) => vista.pasa(p) && coincide(p));

  return (
    <>
      <TituloPagina titulo="Pedidos">
        <Link prefetch={false} href="/panel/pedidos/nuevo" className="boton boton-rojo boton-chico">
          Cargar un pedido
        </Link>
      </TituloPagina>

      <div className="mt-6 flex flex-col gap-4">
        <div className="relative max-w-md">
          <IconoBuscar className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-tinta-2" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, teléfono o número"
            aria-label="Buscar pedidos"
            className={`${campo} pl-10`}
          />
        </div>
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
            {VISTAS.map((v) => (
              <Filtro
                key={v.id}
                activo={v.id === vista.id}
                alElegir={() => elegirVista(v.id)}
                cuenta={datos && v.id !== "todos" ? datos.filter(v.pasa).length : undefined}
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
          datos?.length ? (
            <Vacio titulo="No hay pedidos que coincidan">Probá con otra vista o cambiá la búsqueda.</Vacio>
          ) : (
            <Vacio titulo="Todavía no entró ningún pedido">
              Los pedidos que hagan en la tienda aparecen acá solos. Los que te lleguen por WhatsApp o
              Instagram los podés cargar a mano.
            </Vacio>
          )
        ) : (
          <>
            <div
              aria-hidden
              className="hidden grid-cols-[4.5rem_7.5rem_minmax(0,1fr)_5rem_6.5rem_7.5rem_7rem] gap-4 px-4 pb-2 text-[0.8125rem] font-medium text-tinta-2 lg:grid"
            >
              <span>Pedido</span>
              <span>Fecha</span>
              <span>Cliente</span>
              <span>Entrega</span>
              <span>Pago</span>
              <span>Estado</span>
              <span className="text-right">Total</span>
            </div>
            <ul className="flex flex-col gap-2">
              {visibles.map((p) => (
                <li key={p.id}>
                  <Link prefetch={false}
                    href={`/panel/pedidos/detalle?n=${p.numero}`}
                    className="block rounded-xl bg-panel px-4 py-3.5 transition-colors duration-150 hover:bg-panel-alto"
                  >
                    {/* Celular: dos renglones */}
                    <span className="block lg:hidden">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 truncate font-semibold">
                          #{p.numero} <span className="font-normal">· {p.nombre}</span>
                        </span>
                        <span className="shrink-0 font-semibold">{precio(p.total)}</span>
                      </span>
                      <span className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                        <span className="text-[0.9375rem] text-tinta-2">
                          {cuando(p.creado)} · {NOMBRE_ENTREGA[p.entrega]}
                        </span>
                        <span className="flex gap-1.5">
                          <InsigniaPago pago={p.pago} />
                          <InsigniaEstado estado={p.estado} />
                        </span>
                      </span>
                    </span>
                    {/* Compu: una fila con columnas */}
                    <span className="hidden grid-cols-[4.5rem_7.5rem_minmax(0,1fr)_5rem_6.5rem_7.5rem_7rem] items-center gap-4 lg:grid">
                      <span className="font-semibold">#{p.numero}</span>
                      <span className="text-[0.9375rem] text-tinta-2">{cuando(p.creado)}</span>
                      <span className="min-w-0">
                        <span className="block truncate">{p.nombre}</span>
                        {p.telefono && (
                          <span className="block truncate text-[0.875rem] text-tinta-2">{p.telefono}</span>
                        )}
                      </span>
                      <span className="text-[0.9375rem]">{NOMBRE_ENTREGA[p.entrega]}</span>
                      <span>
                        <InsigniaPago pago={p.pago} />
                      </span>
                      <span>
                        <InsigniaEstado estado={p.estado} />
                      </span>
                      <span className="text-right font-semibold">{precio(p.total)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {datos?.length === 500 && (
              <p className="mt-4 text-[0.875rem] text-tinta-2">Se muestran los últimos 500 pedidos.</p>
            )}
          </>
        )}
      </div>
    </>
  );
}
