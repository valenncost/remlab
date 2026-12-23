"use client";

import Link from "next/link";
import { useState } from "react";
import { IconoFlecha } from "@/components/sitio/Iconos";
import { precio } from "@/lib/formato";
import { baseCargada, cargarCatalogoInicial } from "@/lib/panel/arranque";
import { base, sacar } from "@/lib/panel/base";
import { claveDeDia, cuando, diaCorto } from "@/lib/panel/formato";
import { COLUMNAS_PEDIDO, esVenta, type Pedido } from "@/lib/panel/tipos";
import { tiendaDeRespaldo } from "@/lib/tienda-base";
import { InvitacionAvisos } from "./App";
import { InsigniaEstado } from "./pedidos-ui";
import { useUsuario } from "./Sesion";
import { Cargando, ErrorDeCarga, Filtro, Tarjeta, TituloPagina, useConsulta, useInterfaz, Vacio } from "./ui";

const DIA = 86_400_000;

interface Resumen {
  /** El momento en que se pidieron los datos: de ahí salen "hoy" y los últimos días. */
  ahora: number;
  cargada: boolean;
  pedidos: Pedido[];
  productos: { precio: number | null; visible: boolean }[];
  arrepentimientos: Arrepentimiento[];
}

interface Arrepentimiento {
  id: string;
  codigo: string;
  nombre: string;
  email: string;
  telefono: string;
  pedido: string;
  motivo: string;
  creado: string;
}

async function cargarResumen(): Promise<Resumen> {
  const ahora = Date.now();
  const desde = new Date(ahora - 90 * DIA).toISOString();
  const [cargada, pedidos, productos, arrepentimientos] = await Promise.all([
    baseCargada(),
    sacar<Pedido[]>(
      base().from("pedidos").select(COLUMNAS_PEDIDO).gte("creado", desde).order("creado", { ascending: false }).limit(1000),
    ),
    sacar<Resumen["productos"]>(base().from("productos").select("precio,visible")),
    sacar<Arrepentimiento[]>(
      base()
        .from("arrepentimientos")
        .select("id,codigo,nombre,email,telefono,pedido,motivo,creado")
        .eq("resuelto", false)
        .order("creado"),
    ),
  ]);
  return { ahora, cargada, pedidos, productos, arrepentimientos };
}

export function Inicio() {
  const usuario = useUsuario();
  const { datos, error, recargar } = useConsulta("inicio", cargarResumen);
  const [dias, setDias] = useState<7 | 30>(7);

  if (error && !datos) {
    return (
      <>
        <TituloPagina titulo="Inicio" />
        <div className="mt-6">
          <ErrorDeCarga mensaje={error} reintentar={recargar} />
        </div>
      </>
    );
  }
  if (!datos) {
    return (
      <>
        <TituloPagina titulo="Inicio" />
        <div className="mt-6">
          <Cargando />
        </div>
      </>
    );
  }
  if (!datos.cargada) return <PrimeraVez alTerminar={recargar} />;

  const { ahora, pedidos, productos } = datos;
  const abiertos = pedidos.filter((p) => p.estado !== "cancelado");
  const contar = (condicion: (p: Pedido) => boolean) => abiertos.filter(condicion).length;
  const pendientes = [
    { ver: "nuevo", texto: "Nuevos, sin confirmar", cantidad: contar((p) => p.estado === "nuevo"), urgente: true },
    {
      ver: "preparacion",
      texto: "En preparación",
      cantidad: contar((p) => p.estado === "confirmado" || p.estado === "en-produccion"),
    },
    { ver: "listo", texto: "Listos para entregar", cantidad: contar((p) => p.estado === "listo") },
    { ver: "sin-cobrar", texto: "Sin cobrar", cantidad: contar((p) => p.pago === "pendiente") },
  ];

  // Ventas por día (hora argentina) de los últimos `dias` días, hoy incluido.
  const claves = Array.from({ length: dias }, (_, i) => claveDeDia(new Date(ahora - (dias - 1 - i) * DIA)));
  const porDia = new Map(claves.map((c) => [c, { total: 0, cantidad: 0 }]));
  for (const p of pedidos) {
    const dia = porDia.get(claveDeDia(p.creado));
    if (dia && esVenta(p)) {
      dia.total += p.total;
      dia.cantidad += 1;
    }
  }
  const serie = claves.map((clave) => ({ clave, ...porDia.get(clave)! }));
  const vendido = serie.reduce((s, d) => s + d.total, 0);
  const cantidad = serie.reduce((s, d) => s + d.cantidad, 0);
  const maximo = Math.max(...serie.map((d) => d.total), 1);

  const sinPrecio = productos.filter((p) => p.precio === null).length;
  const ocultos = productos.filter((p) => !p.visible).length;
  const nombre = usuario.nombre.split(" ")[0];

  return (
    <>
      <TituloPagina titulo={nombre ? `Hola, ${nombre}` : "Inicio"} detalle="Lo que hay para hacer y cómo viene la venta.">
        <Link prefetch={false} href="/panel/pedidos/nuevo" className="boton boton-linea boton-chico">
          Cargar un pedido
        </Link>
      </TituloPagina>

      <InvitacionAvisos />
      <Arrepentimientos lista={datos.arrepentimientos} alResolver={recargar} />

      <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <Tarjeta titulo="Para atender">
          <ul className="-mx-2 flex flex-col">
            {pendientes.map((p) => (
              <li key={p.ver}>
                <Link prefetch={false}
                  href={`/panel/pedidos?ver=${p.ver}`}
                  className="group flex min-h-13 items-center gap-3 rounded-lg px-2 transition-colors duration-150 hover:bg-white/4"
                >
                  <span
                    className={`grid h-8 min-w-8 place-items-center rounded-lg px-2 text-[1.0625rem] font-bold ${
                      p.cantidad === 0
                        ? "bg-white/6 text-tinta-2"
                        : p.urgente
                          ? "bg-rojo text-white"
                          : "bg-tinta text-fondo"
                    }`}
                  >
                    {p.cantidad}
                  </span>
                  <span className={`flex-1 ${p.cantidad ? "" : "text-tinta-2"}`}>{p.texto}</span>
                  <IconoFlecha className="size-4.5 text-tinta-2 transition-transform duration-150 ease-salida group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </Tarjeta>

        <Tarjeta
          titulo="Ventas"
          accion={
            <div className="flex gap-2">
              <Filtro activo={dias === 7} alElegir={() => setDias(7)}>
                7 días
              </Filtro>
              <Filtro activo={dias === 30} alElegir={() => setDias(30)}>
                30 días
              </Filtro>
            </div>
          }
        >
          <dl className="grid grid-cols-3 gap-4">
            <div>
              <dt className="text-[0.875rem] text-tinta-2">Vendido</dt>
              <dd className="mt-0.5 text-[1.375rem] leading-tight font-bold sm:text-2xl">{precio(vendido)}</dd>
            </div>
            <div>
              <dt className="text-[0.875rem] text-tinta-2">Pedidos</dt>
              <dd className="mt-0.5 text-[1.375rem] leading-tight font-bold sm:text-2xl">{cantidad}</dd>
            </div>
            <div>
              <dt className="text-[0.875rem] text-tinta-2">Promedio</dt>
              <dd className="mt-0.5 text-[1.375rem] leading-tight font-bold sm:text-2xl">
                {cantidad ? precio(vendido / cantidad) : "—"}
              </dd>
            </div>
          </dl>

          <div
            role="img"
            aria-label={`Ventas por día de los últimos ${dias} días. Total ${precio(vendido)} en ${cantidad} pedidos.`}
            className="mt-6 flex h-32 items-end gap-[3px]"
          >
            {serie.map((d) => (
              <div
                key={d.clave}
                title={`${diaCorto(`${d.clave}T12:00:00-03:00`)}: ${precio(d.total)} · ${d.cantidad} ${d.cantidad === 1 ? "pedido" : "pedidos"}`}
                className="group flex h-full min-w-0 flex-1 items-end"
              >
                <div
                  className={`w-full rounded-t-[3px] transition-colors duration-150 ${
                    d.total ? "bg-rojo group-hover:bg-rojo-vivo" : "bg-white/8"
                  }`}
                  style={{ height: d.total ? `${Math.max(4, (d.total / maximo) * 100)}%` : "2px" }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[0.8125rem] text-tinta-2">
            <span>{diaCorto(`${claves[0]}T12:00:00-03:00`)}</span>
            <span>Hoy</span>
          </div>
        </Tarjeta>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Tarjeta
          titulo="Últimos pedidos"
          accion={
            <Link prefetch={false} href="/panel/pedidos" className="enlace text-[0.9375rem] font-medium text-tinta-2 hover:text-tinta">
              Ver todos
            </Link>
          }
        >
          {pedidos.length ? (
            <ul className="-mx-2 flex flex-col">
              {pedidos.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <Link prefetch={false}
                    href={`/panel/pedidos/detalle?n=${p.numero}`}
                    className="flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 transition-colors duration-150 hover:bg-white/4"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        #{p.numero} · {p.nombre}
                      </span>
                      <span className="block text-[0.875rem] text-tinta-2">{cuando(p.creado)}</span>
                    </span>
                    <InsigniaEstado estado={p.estado} />
                    <span className="w-24 shrink-0 text-right font-semibold">{precio(p.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-tinta-2">
              Todavía no entró ningún pedido. Cuando alguien compre en la tienda, aparece acá.
            </p>
          )}
        </Tarjeta>

        <Tarjeta
          titulo="Catálogo"
          accion={
            <Link prefetch={false} href="/panel/productos" className="enlace text-[0.9375rem] font-medium text-tinta-2 hover:text-tinta">
              Ver productos
            </Link>
          }
        >
          <dl className="flex flex-col">
            <div className="flex items-baseline justify-between gap-4 border-b border-linea py-3">
              <dt className="text-tinta-2">Publicados en la tienda</dt>
              <dd className="font-semibold">{productos.length - ocultos}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-b border-linea py-3">
              <dt className="text-tinta-2">Sin precio (se consultan por WhatsApp)</dt>
              <dd className="font-semibold">{sinPrecio}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-3">
              <dt className="text-tinta-2">Ocultos</dt>
              <dd className="font-semibold">{ocultos}</dd>
            </div>
          </dl>
          {sinPrecio > 0 && (
            <Link prefetch={false} href="/panel/productos?ver=sin-precio" className="boton boton-linea boton-chico mt-3 w-full">
              Completar precios
            </Link>
          )}
        </Tarjeta>
      </div>
    </>
  );
}

/** Los que usaron el botón de arrepentimiento y todavía hay que atender. Sin ninguno, no ocupa lugar. */
function Arrepentimientos({ lista, alResolver }: { lista: Arrepentimiento[]; alResolver: () => void }) {
  const { avisar, avisarError, confirmar } = useInterfaz();
  if (!lista.length) return null;

  const resolver = async (a: Arrepentimiento) => {
    const seguro = await confirmar({
      titulo: `¿Ya resolviste la devolución de ${a.nombre}?`,
      texto: `Código ${a.codigo}. Sale de esta lista y queda guardada.`,
      accion: "Marcar resuelta",
    });
    if (!seguro) return;
    try {
      await sacar(base().from("arrepentimientos").update({ resuelto: true }).eq("id", a.id));
      avisar("Devolución resuelta.");
      alResolver();
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    }
  };

  return (
    <Tarjeta titulo="Botón de arrepentimiento" className="mt-7">
      <p className="-mt-2 mb-2 text-[0.9375rem] text-tinta-2">Pidieron devolver una compra. Escribiles para coordinar.</p>
      <ul className="flex flex-col">
        {lista.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-linea py-3">
            <div className="min-w-0 flex-1 basis-64">
              <p className="font-medium">
                {a.nombre}
                {a.pedido && ` · pedido ${a.pedido}`}
              </p>
              <p className="text-[0.875rem] break-words text-tinta-2">
                {a.codigo} · {cuando(a.creado)} · {[a.email, a.telefono].filter(Boolean).join(" · ")}
              </p>
              {a.motivo && <p className="mt-1 text-[0.9375rem] break-words">{a.motivo}</p>}
            </div>
            <button type="button" onClick={() => void resolver(a)} className="boton boton-linea boton-chico">
              Marcar resuelta
            </button>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}

/** La base está vacía: ofrece pasar el catálogo que ya muestra la tienda. */
function PrimeraVez({ alTerminar }: { alTerminar: () => void }) {
  const { avisar, avisarError } = useInterfaz();
  const [cargando, setCargando] = useState(false);
  const cantidad = tiendaDeRespaldo().productos.length;

  const cargar = async () => {
    setCargando(true);
    try {
      const cargados = await cargarCatalogoInicial();
      avisar(`Listo: ${cargados} piezas cargadas.`);
      alTerminar();
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      <TituloPagina titulo="Bienvenido al panel" detalle="Falta un solo paso para empezar a usarlo." />
      <div className="mt-7">
        <Vacio
          titulo="Cargá el catálogo de la tienda"
          accion={
            <button type="button" onClick={cargar} disabled={cargando} className="boton boton-rojo">
              {cargando ? "Cargando el catálogo…" : `Cargar las ${cantidad} piezas`}
            </button>
          }
        >
          Pasa al panel las {cantidad} piezas, las categorías, los colores y los datos del negocio que hoy
          muestra la tienda. Después los editás desde acá.
        </Vacio>
      </div>
    </>
  );
}
