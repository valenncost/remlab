"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { precio } from "@/lib/formato";
import { base, sacar } from "@/lib/panel/base";
import { cuando, enlaceWhatsApp, fechaCompleta, leerPesos } from "@/lib/panel/formato";
import {
  COLUMNAS_PEDIDO,
  ESTADOS,
  nombreEstado,
  SIGUIENTE,
  type EstadoPedido,
  type Pedido,
  type PedidoEvento,
  type PedidoItem,
} from "@/lib/panel/tipos";
import { completarNegocio } from "@/lib/tienda-base";
import type { Negocio } from "@/lib/tipos";
import { IconoCopiar, IconoIzquierda, IconoMensaje } from "./Iconos";
import { ArchivosDelPedido, useArchivosDe } from "./ArchivosDePiezas";
import { InsigniaEstado, InsigniaPago, Miniatura } from "./pedidos-ui";
import {
  Campo,
  Cargando,
  ErrorDeCarga,
  Tarjeta,
  TituloPagina,
  campo,
  desplegable,
  useConsulta,
  useInterfaz,
  Vacio,
} from "./ui";

interface Detalle {
  pedido: Pedido | null;
  items: PedidoItem[];
  eventos: PedidoEvento[];
  negocio: Negocio;
  direccionRetiro: string;
}

async function cargarDetalle(numero: number): Promise<Detalle> {
  const b = base();
  const [pedido, ajustes, privados] = await Promise.all([
    sacar<Pedido | null>(b.from("pedidos").select(COLUMNAS_PEDIDO).eq("numero", numero).maybeSingle()),
    sacar<{ valor: Partial<Negocio> }[]>(b.from("ajustes").select("valor").eq("id", "negocio")),
    sacar<{ valor: { direccion?: string } }[]>(b.from("ajustes_privados").select("valor").eq("id", "retiro")),
  ]);
  const negocio = completarNegocio(ajustes[0]?.valor);
  const direccionRetiro = privados[0]?.valor?.direccion?.trim() ?? "";
  if (!pedido) return { pedido: null, items: [], eventos: [], negocio, direccionRetiro };

  const [items, eventos] = await Promise.all([
    sacar<PedidoItem[]>(b.from("pedido_items").select("*").eq("pedido_id", pedido.id).order("orden")),
    sacar<PedidoEvento[]>(
      b.from("pedido_eventos").select("id,creado,tipo,de,a,autor").eq("pedido_id", pedido.id).order("creado"),
    ),
  ]);
  return { pedido, items, eventos, negocio, direccionRetiro };
}

function textoEvento(e: PedidoEvento): string {
  if (e.tipo === "creado") return e.a === "manual" ? "Pedido cargado a mano" : "Pedido recibido desde la tienda";
  if (e.tipo === "pago") return e.a === "pagado" ? "Marcado como cobrado" : "Marcado como sin cobrar";
  return `Pasó de ${nombreEstado(e.de).toLowerCase()} a ${nombreEstado(e.a).toLowerCase()}`;
}

export function PedidoDetalle() {
  const numero = Number(useSearchParams().get("n"));
  if (!Number.isInteger(numero) || numero <= 0) return <NoExiste />;
  return <Contenido key={numero} numero={numero} />;
}

function NoExiste() {
  return (
    <>
      <Volver />
      <div className="mt-6">
        <Vacio
          titulo="Ese pedido no existe"
          accion={
            <Link prefetch={false} href="/panel/pedidos" className="boton boton-linea boton-chico">
              Ver todos los pedidos
            </Link>
          }
        >
          Puede que lo hayan eliminado o que el número esté mal escrito.
        </Vacio>
      </div>
    </>
  );
}

function Volver() {
  return (
    <Link prefetch={false}
      href="/panel/pedidos"
      className="enlace inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium text-tinta-2 hover:text-tinta"
    >
      <IconoIzquierda className="size-4.5" /> Pedidos
    </Link>
  );
}

function Contenido({ numero }: { numero: number }) {
  const router = useRouter();
  const { avisar, avisarError, confirmar } = useInterfaz();
  const { datos, error, recargar, poner } = useConsulta(`pedido-${numero}`, () => cargarDetalle(numero));
  const [guardando, setGuardando] = useState(false);

  if (error && !datos) {
    return (
      <>
        <Volver />
        <div className="mt-4">
          <ErrorDeCarga mensaje={error} reintentar={recargar} />
        </div>
      </>
    );
  }
  if (!datos) {
    return (
      <>
        <Volver />
        <div className="mt-4">
          <Cargando />
        </div>
      </>
    );
  }
  if (!datos.pedido) return <NoExiste />;

  const { pedido, items, eventos, negocio, direccionRetiro } = datos;

  /** Guarda cambios del pedido y deja en pantalla lo que devolvió la base. */
  const guardar = async (cambios: Partial<Pedido>, aviso?: string) => {
    setGuardando(true);
    try {
      const nuevo = await sacar<Pedido>(
        base().from("pedidos").update(cambios).eq("id", pedido.id).select(COLUMNAS_PEDIDO).single(),
      );
      poner((d) => ({ ...d, pedido: nuevo }));
      if (aviso) avisar(aviso);
      // El historial lo escribe la base: se vuelve a pedir si cambió el estado o el cobro.
      if ("estado" in cambios || "pago" in cambios) recargar();
      return true;
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
      return false;
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (estado: EstadoPedido) => {
    if (estado === pedido.estado) return;
    if (estado === "cancelado") {
      const seguro = await confirmar({
        titulo: `¿Cancelar el pedido #${pedido.numero}?`,
        texto: "Deja de contar como venta. Lo podés volver a activar cambiándole el estado.",
        accion: "Cancelar el pedido",
        peligro: true,
      });
      if (!seguro) return;
    }
    await guardar(
      estado === "enviado" && !pedido.despachado ? { estado, despachado: new Date().toISOString() } : { estado },
      `Pedido #${pedido.numero}: ${nombreEstado(estado).toLowerCase()}.`,
    );
  };

  const eliminar = async () => {
    const seguro = await confirmar({
      titulo: `¿Eliminar el pedido #${pedido.numero}?`,
      texto: "Se borra para siempre, con sus piezas y su historial. Si solo no se va a hacer, conviene cancelarlo.",
      accion: "Eliminar para siempre",
      peligro: true,
    });
    if (!seguro) return;
    try {
      await sacar(base().from("pedidos").delete().eq("id", pedido.id));
      avisar(`Pedido #${pedido.numero} eliminado.`);
      router.replace("/panel/pedidos");
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    }
  };

  const enlaceSeguimiento = `https://${negocio.dominio}/pedido?c=${pedido.seguimiento}`;

  // ---- Mensajes de WhatsApp para el cliente ----
  const renglones = items.map(
    (i) => `• ${i.cantidad} × ${i.nombre}${i.variante ? `, ${i.variante.toLowerCase()}` : ""}: ${precio(i.precio * i.cantidad)}`,
  );
  const medios = negocio.mediosDePago.map((m) => (m.nota ? `${m.nombre} (${m.nota})` : m.nombre)).join(", ");
  const mensajes: { titulo: string; texto: string }[] = [
    {
      titulo: "Confirmar el pedido",
      texto: [
        `Hola ${pedido.nombre}, te confirmamos el pedido #${pedido.numero} de ${negocio.nombre}:`,
        "",
        ...renglones,
        "",
        ...(pedido.costo_envio > 0
          ? [`Envío: ${precio(pedido.costo_envio)}`]
          : pedido.entrega === "envio"
            ? ["Envío: a coordinar"]
            : []),
        ...(pedido.descuento > 0 ? [`Descuento: -${precio(pedido.descuento)}`] : []),
        `Total: ${precio(pedido.total)}`,
        "",
        `Medios de pago: ${medios}.`,
      ].join("\n"),
    },
    pedido.entrega === "retiro"
      ? {
          titulo: "Avisar que está listo",
          texto: [
            `Hola ${pedido.nombre}, tu pedido #${pedido.numero} ya está listo para retirar.`,
            ...(direccionRetiro ? [`Dirección: ${direccionRetiro}`] : []),
          ].join("\n"),
        }
      : {
          titulo: "Avisar que está listo",
          texto: `Hola ${pedido.nombre}, tu pedido #${pedido.numero} ya está listo para despachar por ${negocio.envios.empresa}.`,
        },
    ...(pedido.entrega === "envio"
      ? [
          {
            titulo: "Avisar que se despachó",
            texto: [
              `Hola ${pedido.nombre}, ya despachamos tu pedido #${pedido.numero} por ${pedido.envio_empresa || negocio.envios.empresa}.`,
              ...(pedido.envio_codigo ? [`Código de seguimiento: ${pedido.envio_codigo}`] : []),
              ...(pedido.envio_link ? [`Seguí el envío acá: ${pedido.envio_link}`] : []),
              "",
              `Cómo va tu pedido: ${enlaceSeguimiento}`,
            ].join("\n"),
          },
        ]
      : []),
  ];

  // Con envío, "listo" pasa a "enviado" (no directo a entregado).
  const siguiente =
    pedido.entrega === "envio" && pedido.estado === "listo"
      ? { a: "enviado" as const, accion: "Marcar como enviado" }
      : SIGUIENTE[pedido.estado];
  const chat = enlaceWhatsApp(pedido.telefono);

  return (
    <>
      <Volver />
      <div className="mt-2">
        <TituloPagina
          titulo={`Pedido #${pedido.numero}`}
          detalle={`${fechaCompleta(pedido.creado)} · ${pedido.origen === "web" ? "Desde la tienda" : "Cargado a mano"}`}
        >
          <InsigniaPago pago={pedido.pago} />
          <InsigniaEstado estado={pedido.estado} />
        </TituloPagina>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
        {/* Columna de acciones: en celular va primero */}
        <div className="flex flex-col gap-5 lg:order-2">
          <Tarjeta titulo="Estado">
            {siguiente ? (
              <button
                type="button"
                disabled={guardando}
                onClick={() => cambiarEstado(siguiente.a)}
                className="boton boton-rojo w-full"
              >
                {siguiente.accion}
              </button>
            ) : (
              <p className="text-tinta-2">
                {pedido.estado === "entregado" ? "Este pedido ya se entregó." : "Este pedido está cancelado."}
              </p>
            )}
            <Campo etiqueta="Cambiar a otro estado" className="mt-4">
              <select
                value={pedido.estado}
                disabled={guardando}
                onChange={(e) => cambiarEstado(e.target.value as EstadoPedido)}
                className={desplegable}
              >
                {ESTADOS.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
                  </option>
                ))}
              </select>
            </Campo>
          </Tarjeta>

          <Tarjeta titulo="Cobro">
            {pedido.pasarela_estado && (
              <p className="mb-4 rounded-lg bg-white/4 px-3.5 py-3 text-[0.9375rem]">
                <span className="font-semibold">Pago en línea:</span> {pedido.pasarela_estado.toLowerCase()}
                {pedido.pasarela_operacion && (
                  <span className="block text-tinta-2">Operación {pedido.pasarela_operacion}</span>
                )}
                {pedido.email && <span className="block text-tinta-2">{pedido.email}</span>}
              </p>
            )}
            <div role="group" aria-label="Estado del cobro" className="grid grid-cols-2 gap-2">
              {(["pendiente", "pagado"] as const).map((pago) => (
                <button
                  key={pago}
                  type="button"
                  aria-pressed={pedido.pago === pago}
                  disabled={guardando}
                  onClick={() =>
                    pedido.pago !== pago &&
                    guardar({ pago }, pago === "pagado" ? "Marcado como cobrado." : "Marcado como sin cobrar.")
                  }
                  className={`boton boton-chico ${
                    pedido.pago === pago
                      ? pago === "pagado"
                        ? "bg-ok text-fondo"
                        : "bg-aviso text-fondo"
                      : "boton-linea"
                  }`}
                >
                  {pago === "pagado" ? "Cobrado" : "Sin cobrar"}
                </button>
              ))}
            </div>
            <Campo etiqueta="Medio de pago" className="mt-4">
              <select
                value={pedido.medio_pago}
                disabled={guardando}
                onChange={(e) => guardar({ medio_pago: e.target.value }, "Medio de pago guardado.")}
                className={desplegable}
              >
                <option value="">Sin definir</option>
                {negocio.mediosDePago.map((m) => (
                  <option key={m.nombre}>{m.nombre}</option>
                ))}
                {pedido.medio_pago && !negocio.mediosDePago.some((m) => m.nombre === pedido.medio_pago) && (
                  <option>{pedido.medio_pago}</option>
                )}
              </select>
            </Campo>
          </Tarjeta>

          <Tarjeta titulo="Cliente">
            <p className="text-lg font-semibold">{pedido.nombre}</p>
            {pedido.telefono ? (
              <div className="mt-1 flex flex-wrap items-center gap-x-1">
                <span className="text-tinta-2">{pedido.telefono}</span>
                <button
                  type="button"
                  aria-label="Copiar el teléfono"
                  onClick={() =>
                    navigator.clipboard.writeText(pedido.telefono).then(
                      () => avisar("Teléfono copiado."),
                      () => avisarError("No se pudo copiar."),
                    )
                  }
                  className="grid size-11 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 hover:text-tinta active:scale-[0.92]"
                >
                  <IconoCopiar className="size-5" />
                </button>
              </div>
            ) : (
              <p className="mt-1 text-tinta-2">Sin teléfono cargado.</p>
            )}
            {(pedido.email || pedido.dni) && (
              <p className="mt-1 text-[0.9375rem] text-tinta-2">
                {pedido.email && <span className="block break-all">{pedido.email}</span>}
                {pedido.dni && <span className="block">DNI {pedido.dni}</span>}
              </p>
            )}
            {chat && (
              <a href={chat} target="_blank" rel="noopener noreferrer" className="boton boton-linea boton-chico mt-2 w-full">
                <IconoMensaje className="size-5" /> Abrir el chat de WhatsApp
              </a>
            )}

            <dl className="mt-5 border-t border-linea text-[0.9375rem]">
              <div className="flex justify-between gap-4 border-b border-linea py-3">
                <dt className="text-tinta-2">Entrega</dt>
                <dd className="text-right">
                  {pedido.entrega === "envio" ? `Envío por ${negocio.envios.empresa}` : negocio.retiro.publico}
                </dd>
              </div>
              {pedido.nota_cliente && (
                <div className="border-b border-linea py-3">
                  <dt className="text-tinta-2">Aclaración del cliente</dt>
                  <dd className="mt-1 whitespace-pre-wrap">{pedido.nota_cliente}</dd>
                </div>
              )}
            </dl>
            {pedido.entrega === "envio" && (
              <TextoEditable
                key={`direccion-${pedido.actualizado}`}
                etiqueta="Dirección de envío"
                valor={pedido.direccion}
                vacio="El cliente no la cargó."
                alGuardar={(direccion) => guardar({ direccion }, "Dirección guardada.")}
              />
            )}
          </Tarjeta>

          {pedido.entrega === "envio" && (
            <EnvioDelPedido
              key={`envio-${pedido.actualizado}`}
              pedido={pedido}
              empresaPorDefecto={negocio.envios.empresa}
              guardando={guardando}
              alGuardar={(cambios) => guardar(cambios, "Datos del envío guardados.")}
            />
          )}

          <Tarjeta titulo="Página del pedido">
            <p className="text-[0.9375rem] text-tinta-2">
              El cliente ve ahí cómo va su pedido, el pago y el seguimiento del envío.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  navigator.clipboard.writeText(enlaceSeguimiento).then(
                    () => avisar("Link copiado."),
                    () => avisarError("No se pudo copiar."),
                  )
                }
                className="boton boton-linea boton-chico"
              >
                <IconoCopiar className="size-5" /> Copiar link
              </button>
              <a href={`/pedido?c=${pedido.seguimiento}`} target="_blank" rel="noopener noreferrer" className="boton boton-linea boton-chico">
                Abrir
              </a>
            </div>
          </Tarjeta>

          <Tarjeta titulo="Mensajes para el cliente">
            {chat ? (
              <ul className="flex flex-col gap-2">
                {mensajes.map((m) => (
                  <li key={m.titulo}>
                    <a
                      href={enlaceWhatsApp(pedido.telefono, m.texto)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="boton boton-linea boton-chico w-full"
                    >
                      <IconoMensaje className="size-5 shrink-0" /> {m.titulo}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-tinta-2">Sin un teléfono válido no se puede abrir WhatsApp.</p>
            )}
            <p className="mt-3 text-[0.875rem] text-tinta-2">
              Se abre WhatsApp con el mensaje ya escrito; lo revisás y lo mandás vos.
              {pedido.entrega === "retiro" && !direccionRetiro && (
                <>
                  {" "}
                  Para que el aviso de retiro incluya la dirección, cargala en{" "}
                  <Link prefetch={false} href="/panel/ajustes#envios" className="enlace text-tinta">
                    Ajustes
                  </Link>
                  .
                </>
              )}
            </p>
          </Tarjeta>
        </div>

        {/* Columna principal */}
        <div className="flex flex-col gap-5 lg:order-1">
          <Tarjeta titulo="Piezas">
            <ul className="flex flex-col">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3.5 border-b border-linea py-3 first:pt-0">
                  <Miniatura src={item.foto} className="size-14" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{item.nombre}</p>
                    <p className="text-[0.9375rem] text-tinta-2">
                      {item.variante ? `${item.variante} · ` : ""}
                      {item.cantidad} × {precio(item.precio)}
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold">{precio(item.precio * item.cantidad)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-1 flex flex-col text-[0.9375rem]">
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-tinta-2">Subtotal</dt>
                <dd>{precio(pedido.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-1">
                <dt className="text-tinta-2">
                  <label htmlFor="costo-envio">Envío</label>
                </dt>
                <dd>
                  <CampoPesos
                    key={`envio-${pedido.costo_envio}`}
                    id="costo-envio"
                    valor={pedido.costo_envio}
                    alGuardar={(costo_envio) => guardar({ costo_envio }, "Costo de envío guardado.")}
                  />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-1">
                <dt className="text-tinta-2">
                  <label htmlFor="descuento">Descuento</label>
                </dt>
                <dd>
                  <CampoPesos
                    key={`descuento-${pedido.descuento}`}
                    id="descuento"
                    valor={pedido.descuento}
                    alGuardar={(descuento) => guardar({ descuento }, "Descuento guardado.")}
                  />
                </dd>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-linea pt-4">
                <dt className="text-base font-semibold">Total</dt>
                <dd className="text-2xl font-bold">{precio(pedido.total)}</dd>
              </div>
            </dl>
          </Tarjeta>

          {items.some((i) => i.producto_id) && <TarjetaArchivos items={items} />}

          <Tarjeta titulo="Nota interna">
            <TextoEditable
              key={`nota-${pedido.actualizado}`}
              etiqueta="Solo la ve el panel"
              valor={pedido.nota_interna}
              vacio="Sin notas."
              largo
              alGuardar={(nota_interna) => guardar({ nota_interna }, "Nota guardada.")}
            />
          </Tarjeta>

          <Tarjeta titulo="Historial">
            <ol className="flex flex-col gap-4">
              {eventos.map((e) => (
                <li key={e.id} className="grid grid-cols-[0.75rem_1fr] gap-x-3">
                  <span aria-hidden className="mt-1.5 size-2.5 rounded-full bg-tinta-2" />
                  <div>
                    <p>{textoEvento(e)}</p>
                    <p className="text-[0.875rem] text-tinta-2">
                      {cuando(e.creado)}
                      {e.autor ? ` · ${e.autor}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Tarjeta>

          <div className="flex flex-wrap gap-2">
            {pedido.estado !== "cancelado" && (
              <button
                type="button"
                disabled={guardando}
                onClick={() => cambiarEstado("cancelado")}
                className="boton boton-linea boton-chico"
              >
                Cancelar el pedido
              </button>
            )}
            <button
              type="button"
              onClick={eliminar}
              className="boton boton-chico text-rojo-vivo shadow-[inset_0_0_0_1.5px_var(--color-linea)] hover:shadow-[inset_0_0_0_1.5px_var(--color-rojo-vivo)]"
            >
              Eliminar el pedido
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Empresa, código y link de seguimiento del envío. Al guardarlos con el pedido listo, pasa a "enviado". */
function EnvioDelPedido({
  pedido,
  empresaPorDefecto,
  guardando,
  alGuardar,
}: {
  pedido: Pedido;
  empresaPorDefecto: string;
  guardando: boolean;
  alGuardar: (cambios: Partial<Pedido>) => Promise<boolean>;
}) {
  const [empresa, setEmpresa] = useState(pedido.envio_empresa || empresaPorDefecto);
  const [codigo, setCodigo] = useState(pedido.envio_codigo);
  const [link, setLink] = useState(pedido.envio_link);
  const [errorLink, setErrorLink] = useState("");
  const cambio =
    empresa.trim() !== (pedido.envio_empresa || empresaPorDefecto) ||
    codigo.trim() !== pedido.envio_codigo ||
    link.trim() !== pedido.envio_link;
  const despachar = ["confirmado", "en-produccion", "listo"].includes(pedido.estado) && codigo.trim() !== "";

  const guardarEnvio = async (e: React.FormEvent) => {
    e.preventDefault();
    const enlace = link.trim();
    if (enlace && !/^https?:\/\/\S+$/i.test(enlace)) {
      setErrorLink("Pegá el link completo, que empiece con https://");
      return;
    }
    setErrorLink("");
    await alGuardar({
      envio_empresa: empresa.trim(),
      envio_codigo: codigo.trim(),
      envio_link: enlace,
      ...(despachar ? { estado: "enviado" as const, despachado: pedido.despachado ?? new Date().toISOString() } : {}),
    });
  };

  return (
    <Tarjeta titulo="Envío">
      <form onSubmit={guardarEnvio} className="flex flex-col gap-4">
        <Campo etiqueta="Empresa">
          <input
            value={empresa}
            onChange={(e) => setEmpresa(e.target.value)}
            list="empresas-de-envio"
            maxLength={60}
            className={campo}
          />
          <datalist id="empresas-de-envio">
            {[empresaPorDefecto, "Vía Cargo", "Correo Argentino", "Andreani", "OCA", "Andesmar", "Cruz del Sur"]
              .filter((v, i, todos) => v && todos.indexOf(v) === i)
              .map((e) => (
                <option key={e} value={e} />
              ))}
          </datalist>
        </Campo>
        <Campo etiqueta="Código de seguimiento" opcional>
          <input value={codigo} onChange={(e) => setCodigo(e.target.value)} maxLength={80} className={campo} />
        </Campo>
        <Campo
          etiqueta="Link de seguimiento"
          opcional
          error={errorLink}
          ayuda="El de la página de la empresa, si da uno. El cliente lo ve en la página del pedido."
        >
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            type="url"
            inputMode="url"
            placeholder="https://"
            maxLength={500}
            aria-invalid={errorLink ? true : undefined}
            className={campo}
          />
        </Campo>
        <button type="submit" disabled={guardando || (!cambio && !despachar)} className="boton boton-linea boton-chico">
          {despachar ? "Guardar y marcar como enviado" : "Guardar el envío"}
        </button>
        {pedido.despachado && (
          <p className="text-[0.875rem] text-tinta-2">Salió el {fechaCompleta(pedido.despachado)}.</p>
        )}
      </form>
    </Tarjeta>
  );
}

/** Monto en pesos que se guarda al salir del campo o al apretar Enter. */
function CampoPesos({
  id,
  valor,
  alGuardar,
}: {
  id: string;
  valor: number;
  alGuardar: (valor: number) => Promise<boolean>;
}) {
  const [texto, setTexto] = useState(valor ? String(valor) : "");
  const guardar = () => {
    const nuevo = leerPesos(texto) ?? 0;
    if (nuevo !== valor) void alGuardar(nuevo);
  };
  return (
    <span className="relative inline-block">
      <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tinta-2">
        $
      </span>
      <input
        id={id}
        value={texto}
        onChange={(e) => setTexto(e.target.value.replace(/[^\d.]/g, ""))}
        onBlur={guardar}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        inputMode="numeric"
        placeholder="0"
        className={`${campo} w-32 pl-7 text-right`}
      />
    </span>
  );
}

/** Texto que se muestra y, al tocar "Editar", se cambia en el lugar. */
function TextoEditable({
  etiqueta,
  valor,
  vacio,
  largo,
  alGuardar,
}: {
  etiqueta: string;
  valor: string;
  vacio: string;
  largo?: boolean;
  alGuardar: (valor: string) => Promise<boolean>;
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(valor);

  if (!editando) {
    return (
      <div className="mt-3 first:mt-0">
        <p className="text-[0.9375rem] text-tinta-2">{etiqueta}</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <p className={`min-w-0 flex-1 whitespace-pre-wrap ${valor ? "" : "text-tinta-2"}`}>{valor || vacio}</p>
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="enlace -mt-2 min-h-11 shrink-0 text-[0.9375rem] font-medium"
          >
            {valor ? "Editar" : "Agregar"}
          </button>
        </div>
      </div>
    );
  }

  const guardar = async () => {
    if (texto.trim() === valor || (await alGuardar(texto.trim()))) setEditando(false);
  };

  return (
    <div className="mt-3 first:mt-0">
      <Campo etiqueta={etiqueta}>
        {largo ? (
          <textarea
            autoFocus
            rows={4}
            maxLength={2000}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className={`${campo} resize-y`}
          />
        ) : (
          <input
            autoFocus
            maxLength={300}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void guardar()}
            className={campo}
          />
        )}
      </Campo>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={guardar} className="boton boton-chico bg-tinta text-fondo">
          Guardar
        </button>
        <button
          type="button"
          onClick={() => {
            setTexto(valor);
            setEditando(false);
          }}
          className="boton boton-linea boton-chico"
        >
          Descartar
        </button>
      </div>
    </div>
  );
}

/** Los STL de las piezas del pedido, para bajarlos e imprimir. Solo aparece si alguna pieza tiene. */
function TarjetaArchivos({ items }: { items: PedidoItem[] }) {
  const { datos } = useArchivosDe(items.map((i) => i.producto_id));
  if (!datos?.length) return null;
  return (
    <Tarjeta titulo="Archivos para imprimir">
      <ArchivosDelPedido items={items} datos={datos} />
    </Tarjeta>
  );
}
