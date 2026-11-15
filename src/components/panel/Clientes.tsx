"use client";

import Link from "next/link";
import { useState } from "react";
import { precio } from "@/lib/formato";
import { base, sacar } from "@/lib/panel/base";
import { cuando, enlaceWhatsApp } from "@/lib/panel/formato";
import { esVenta, type Cliente, type EstadoPedido } from "@/lib/panel/tipos";
import { IconoAbajo, IconoBuscar, IconoMensaje } from "./Iconos";
import { InsigniaEstado } from "./pedidos-ui";
import { Campo, Cargando, ErrorDeCarga, TituloPagina, campo, useConsulta, useInterfaz, Vacio } from "./ui";

interface PedidoDeCliente {
  cliente_id: string | null;
  numero: number;
  creado: string;
  estado: EstadoPedido;
  total: number;
}

interface FilaCliente extends Cliente {
  pedidos: PedidoDeCliente[];
  compras: number;
  gastado: number;
  ultimo?: string;
}

async function cargarClientes(): Promise<FilaCliente[]> {
  const [clientes, pedidos] = await Promise.all([
    sacar<Cliente[]>(base().from("clientes").select("id,nombre,telefono,telefono_clave,notas,creado").limit(2000)),
    sacar<PedidoDeCliente[]>(
      base().from("pedidos").select("cliente_id,numero,creado,estado,total").order("creado", { ascending: false }).limit(5000),
    ),
  ]);
  const porCliente = new Map<string, PedidoDeCliente[]>();
  for (const p of pedidos) {
    if (!p.cliente_id) continue;
    const lista = porCliente.get(p.cliente_id) ?? [];
    lista.push(p);
    porCliente.set(p.cliente_id, lista);
  }
  return clientes
    .map((c) => {
      const suyos = porCliente.get(c.id) ?? [];
      const ventas = suyos.filter(esVenta);
      return {
        ...c,
        pedidos: suyos,
        compras: ventas.length,
        gastado: ventas.reduce((s, p) => s + p.total, 0),
        ultimo: suyos[0]?.creado,
      };
    })
    .sort((a, b) => (b.ultimo ?? b.creado).localeCompare(a.ultimo ?? a.creado));
}

const sinAcentos = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function Clientes() {
  const { avisar, avisarError } = useInterfaz();
  const { datos, error, recargar, poner } = useConsulta("clientes", cargarClientes);
  const [busqueda, setBusqueda] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);

  const buscado = sinAcentos(busqueda.trim());
  const digitos = buscado.replace(/\D/g, "");
  const visibles = datos?.filter(
    (c) =>
      !buscado ||
      sinAcentos(c.nombre).includes(buscado) ||
      (digitos.length >= 3 && (c.telefono_clave ?? "").includes(digitos)),
  );

  const guardarNotas = async (cliente: FilaCliente, notas: string) => {
    try {
      await sacar(base().from("clientes").update({ notas }).eq("id", cliente.id));
      poner((lista) => lista.map((c) => (c.id === cliente.id ? { ...c, notas } : c)));
      avisar("Nota guardada.");
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    }
  };

  return (
    <>
      <TituloPagina
        titulo="Clientes"
        detalle={datos ? `${datos.length} ${datos.length === 1 ? "cliente" : "clientes"}` : undefined}
      />

      <div className="relative mt-6 max-w-md">
        <IconoBuscar className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-tinta-2" />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre o teléfono"
          aria-label="Buscar clientes"
          className={`${campo} pl-10`}
        />
      </div>

      <div className="mt-5">
        {error && !datos ? (
          <ErrorDeCarga mensaje={error} reintentar={recargar} />
        ) : !visibles ? (
          <Cargando filas={5} />
        ) : !visibles.length ? (
          datos?.length ? (
            <Vacio titulo="Ningún cliente coincide">Probá con otro nombre o con otra parte del teléfono.</Vacio>
          ) : (
            <Vacio titulo="Todavía no hay clientes">
              Cada persona que hace un pedido queda guardada acá, con su teléfono y todo lo que compró.
            </Vacio>
          )
        ) : (
          <ul className="flex flex-col gap-2">
            {visibles.map((c) => {
              const expandido = abierto === c.id;
              const chat = enlaceWhatsApp(c.telefono);
              return (
                <li key={c.id} className="rounded-xl bg-panel">
                  <button
                    type="button"
                    aria-expanded={expandido}
                    onClick={() => setAbierto(expandido ? null : c.id)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 rounded-xl px-4 py-3.5 text-left transition-colors duration-150 hover:bg-panel-alto"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{c.nombre}</span>
                      <span className="block truncate text-[0.875rem] text-tinta-2">
                        {c.telefono || "Sin teléfono"}
                        {c.ultimo ? ` · Último pedido: ${cuando(c.ultimo)}` : ""}
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="block font-semibold">{precio(c.gastado)}</span>
                      <span className="block text-[0.875rem] text-tinta-2">
                        {c.compras} {c.compras === 1 ? "compra" : "compras"}
                      </span>
                    </span>
                    <IconoAbajo
                      className={`size-5 text-tinta-2 transition-transform duration-200 ease-salida ${expandido ? "rotate-180" : ""}`}
                    />
                  </button>

                  {expandido && (
                    <div className="grid gap-5 border-t border-linea px-4 py-4 lg:grid-cols-2">
                      <div>
                        <p className="text-[0.9375rem] font-medium">Pedidos</p>
                        {c.pedidos.length ? (
                          <ul className="mt-1 flex flex-col">
                            {c.pedidos.slice(0, 8).map((p) => (
                              <li key={p.numero}>
                                <Link prefetch={false}
                                  href={`/panel/pedidos/detalle?n=${p.numero}`}
                                  className="-mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2 transition-colors duration-150 hover:bg-white/4"
                                >
                                  <span className="font-medium">#{p.numero}</span>
                                  <span className="flex-1 text-[0.875rem] text-tinta-2">{cuando(p.creado)}</span>
                                  <InsigniaEstado estado={p.estado} />
                                  <span className="w-20 text-right font-semibold">{precio(p.total)}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-tinta-2">Sin pedidos guardados.</p>
                        )}
                        {chat && (
                          <a
                            href={chat}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="boton boton-linea boton-chico mt-3"
                          >
                            <IconoMensaje className="size-5" /> Abrir el chat de WhatsApp
                          </a>
                        )}
                      </div>
                      <NotasDeCliente key={c.notas} notas={c.notas} alGuardar={(notas) => guardarNotas(c, notas)} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

function NotasDeCliente({ notas, alGuardar }: { notas: string; alGuardar: (notas: string) => void }) {
  const [texto, setTexto] = useState(notas);
  return (
    <div>
      <Campo etiqueta="Notas sobre el cliente" ayuda="Solo las ve el panel.">
        <textarea
          rows={3}
          maxLength={2000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className={`${campo} resize-y`}
        />
      </Campo>
      {texto.trim() !== notas && (
        <button type="button" onClick={() => alGuardar(texto.trim())} className="boton boton-chico mt-2 bg-tinta text-fondo">
          Guardar la nota
        </button>
      )}
    </div>
  );
}
