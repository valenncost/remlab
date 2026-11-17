"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Cantidad } from "@/components/producto/Cantidad";
import { IconoBasura, IconoTilde } from "@/components/sitio/Iconos";
import { useTienda } from "@/components/sitio/ProveedorTienda";
import {
  cambiarCantidad,
  lineasVigentes,
  quitar,
  total,
  unidades,
  useCarrito,
  useCarritoListo,
  vaciar,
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
import { guardarPedidoAPagar, usePagoDeMuestra } from "@/lib/pago-muestra";
import { abrirPago, guardaPedidos, guardarPedido, leerPasarela, type EstadoPasarela } from "@/lib/pedidos";
import { linkWhatsApp, mensajePedido, type Entrega } from "@/lib/whatsapp";
import { DatosParaTransferir } from "./DatosParaTransferir";

const campo =
  "mt-1.5 block min-h-12 w-full appearance-none rounded-lg bg-fondo px-3.5 py-3 text-base text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-shadow duration-200 placeholder:text-tinta-2/70 hover:shadow-[inset_0_0_0_1.5px_var(--color-tinta-2)] focus:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] focus:outline-none aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-rojo-vivo)]";
const etiqueta = "block text-[0.9375rem] font-medium";

/** Lo que se muestra después de hacer el pedido. */
interface Hecho {
  /** Número del pedido guardado; sin número, el pedido no se pudo guardar y va solo por WhatsApp. */
  numero?: number;
  mensaje: string;
  entrega: Entrega;
  /** Código de la página pública del pedido (/pedido?c=...). */
  seguimiento?: string;
  /** Si eligió transferencia: el total a transferir (con el descuento que puso la base). */
  transferir?: number;
}

type FormaDePago = "tarjeta" | "transferencia" | "efectivo" | "otro";

const MEDIO: Record<FormaDePago, string> = {
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
  efectivo: "Efectivo",
  otro: "",
};

export function Carrito() {
  const id = useId();
  const router = useRouter();
  const tienda = useTienda();
  const { negocio } = tienda;
  const lineas = lineasVigentes(tienda, useCarrito());
  const listo = useCarritoListo();
  const muestra = usePagoDeMuestra();
  const [entrega, setEntrega] = useState<Entrega>("envio");
  const [eleccionPago, setEleccionPago] = useState<FormaDePago | null>(null);
  // Pasarela de pagos real (Mobbex). En modo prueba solo se ofrece entrando con ?demo,
  // para que nadie de afuera "pague" con una tarjeta de prueba.
  const [pasarela, setPasarela] = useState<EstadoPasarela | null>(null);
  useEffect(() => {
    let vigente = true;
    leerPasarela().then((p) => vigente && setPasarela(p));
    return () => {
      vigente = false;
    };
  }, []);
  const tarjetaReal = guardaPedidos && !!pasarela?.activa && (!pasarela.prueba || muestra);
  const hayTarjeta = tarjetaReal || (muestra && guardaPedidos);
  // Transferencia con datos cargados en el panel: se ofrece aunque no haya tarjeta.
  const datosTransferencia = negocio.transferencia;
  const hayTransferencia = guardaPedidos && !!(datosTransferencia.alias || datosTransferencia.cbu);
  const preguntaPago = hayTarjeta || hayTransferencia;
  // Lo elegido, si sigue disponible; si no, la primera opción (tarjeta si hay).
  const disponibles: FormaDePago[] = [
    ...(hayTarjeta ? (["tarjeta"] as const) : []),
    "transferencia",
    ...(entrega === "retiro" ? (["efectivo"] as const) : []),
    // Sin cobro con tarjeta en la tienda, el resto (Mercado Pago, etc.) se coordina por WhatsApp.
    ...(tarjetaReal ? [] : (["otro"] as const)),
  ];
  const formaDePago: FormaDePago =
    eleccionPago && disponibles.includes(eleccionPago) ? eleccionPago : disponibles[0];
  const pagaConTarjeta = preguntaPago && formaDePago === "tarjeta";
  const descuentoTransferencia =
    preguntaPago && formaDePago === "transferencia" && datosTransferencia.descuento > 0
      ? Math.round((total(tienda, lineas) * datosTransferencia.descuento) / 100)
      : 0;
  const aPagar = total(tienda, lineas) - descuentoTransferencia;
  const conPasarela = pagaConTarjeta && tarjetaReal;
  const esMercadoPago = pasarela?.proveedor === "mercadopago";
  // Mobbex pide el DNI desde la tienda; Mercado Pago lo pide en su propia página.
  const pideDni = conPasarela && !esMercadoPago;
  const [errores, setErrores] = useState<{
    nombre?: string;
    telefono?: string;
    email?: string;
    dni?: string;
  }>({});
  /** El pedido se guardó pero no se pudo abrir el pago. */
  const [faltaPagar, setFaltaPagar] = useState<{ mensaje: string; seguimiento?: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState<Hecho | null>(null);

  const ENTREGAS: { id: Entrega; titulo: string; detalle: string }[] = [
    {
      id: "envio",
      titulo: `Envío por ${negocio.envios.empresa}`,
      detalle: negocio.envios.costo,
    },
    {
      id: "retiro",
      titulo: negocio.retiro.publico,
      detalle: negocio.retiro.costo,
    },
  ];

  const FORMAS_DE_PAGO: { id: FormaDePago; titulo: string; detalle: string }[] =
    [
      ...(hayTarjeta
        ? [
            tarjetaReal && esMercadoPago
              ? {
                  id: "tarjeta" as const,
                  titulo: "Mercado Pago",
                  detalle: "Tarjeta, Rapipago, Pago Fácil o dinero en cuenta",
                }
              : {
                  id: "tarjeta" as const,
                  titulo: "Tarjeta de crédito o débito",
                  detalle: "Pagás ahora",
                },
          ]
        : []),
      {
        id: "transferencia",
        titulo: "Transferencia",
        detalle:
          negocio.transferencia.descuento > 0
            ? `${negocio.transferencia.descuento}% de descuento`
            : "Te pasamos los datos",
      },
      ...(entrega === "retiro"
        ? [
            {
              id: "efectivo" as const,
              titulo: "Efectivo",
              detalle: "Al retirar",
            },
          ]
        : []),
      ...(tarjetaReal
        ? []
        : [
            {
              id: "otro" as const,
              titulo: "Otro medio de pago",
              detalle: "Lo coordinamos por WhatsApp",
            },
          ]),
    ];

  if (!listo) {
    // Mientras se lee el carrito guardado, deja el lugar reservado para que nada salte.
    return (
      <div
        aria-busy="true"
        className="mt-10 h-72 animate-pulse rounded-2xl bg-panel"
      />
    );
  }

  if (hecho?.numero && hecho.transferir !== undefined) {
    return (
      <div className="mt-10 max-w-xl" role="status">
        <p className="flex items-center gap-3 text-xl font-semibold">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-rojo text-white">
            <IconoTilde className="size-5" />
          </span>
          Recibimos tu pedido #{hecho.numero}
        </p>
        <p className="mt-3 text-lg text-tinta-2">
          Transferí {precio(hecho.transferir)} y mandanos el comprobante por WhatsApp. Con eso lo confirmamos.
        </p>
        <DatosParaTransferir datos={negocio.transferencia} total={hecho.transferir} className="mt-6" />
        <div className="mt-7 flex flex-col gap-3 xs:flex-row">
          <a
            href={linkWhatsApp(
              negocio,
              `Hola ${negocio.nombre}, hice el pedido #${hecho.numero} en la web y pagué por transferencia ${precio(hecho.transferir)}. Te mando el comprobante.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="boton boton-rojo"
          >
            Mandar el comprobante
          </a>
          {hecho.seguimiento && (
            <Link href={`/pedido?c=${hecho.seguimiento}`} className="boton boton-linea">
              Ver el estado del pedido
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (hecho?.numero) {
    return (
      <div className="mt-10 max-w-xl" role="status">
        <p className="flex items-center gap-3 text-xl font-semibold">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-rojo text-white">
            <IconoTilde className="size-5" />
          </span>
          Recibimos tu pedido #{hecho.numero}
        </p>
        <p className="mt-3 text-lg text-tinta-2">
          Falta un paso: mandanos el mensaje por WhatsApp para confirmarlo y
          coordinar{" "}
          {hecho.entrega === "envio"
            ? "el envío y el pago"
            : "el retiro y el pago"}
          . Ya está escrito con el detalle.
        </p>
        <div className="mt-7 flex flex-col gap-3 xs:flex-row">
          <a
            href={linkWhatsApp(negocio, hecho.mensaje)}
            target="_blank"
            rel="noopener noreferrer"
            className="boton boton-rojo"
          >
            Enviar el pedido por WhatsApp
          </a>
          {hecho.seguimiento ? (
            <Link href={`/pedido?c=${hecho.seguimiento}`} className="boton boton-linea">
              Ver el estado del pedido
            </Link>
          ) : (
            <Link href="/catalogo" className="boton boton-linea">
              Seguir mirando
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (!lineas.length) {
    return (
      <div className="mt-10 max-w-lg">
        <p className="text-xl font-semibold">
          Todavía no agregaste ninguna pieza.
        </p>
        <p className="mt-2 text-tinta-2">
          Elegí una del catálogo, girala, probá colores y sumala desde su
          página.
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

  const alPedir = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const leer = (nombre: string) => String(datos.get(nombre) ?? "").trim();
    const nombre = leer("nombre");
    const telefono = leer("telefono");
    const direccion = entrega === "envio" ? leer("direccion") : "";
    const nota = leer("nota");

    const faltan: typeof errores = {};
    if (nombre.length < 2)
      faltan.nombre =
        "Escribí tu nombre para saber a nombre de quién va el pedido.";
    if (telefono.replace(/\D/g, "").length < 6) {
      faltan.telefono =
        "Escribí tu número de WhatsApp con el código de área, por ejemplo 291 471 2174.";
    }
    const email = leer("email").toLowerCase();
    const dni = leer("dni").replace(/\D/g, "");
    if (conPasarela) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        faltan.email = "Escribí tu mail: ahí te llega el comprobante del pago.";
      if (pideDni && (dni.length < 7 || dni.length > 9))
        faltan.dni = "Escribí tu DNI, sin puntos. Lo pide el banco para pagar con tarjeta.";
    }
    setErrores(faltan);
    const primero = (["nombre", "telefono", "email", "dni"] as const).find((c) => faltan[c]);
    if (primero) {
      document.getElementById(`${id}-${primero}`)?.focus();
      return;
    }

    if (conPasarela) {
      // Pago con tarjeta: se guarda el pedido (los precios los pone la base) y se abre Mobbex.
      setEnviando(true);
      setFaltaPagar(null);
      let seguimiento: string | undefined;
      try {
        ({ seguimiento } = await guardarPedido({
          nombre,
          telefono,
          entrega,
          direccion,
          nota,
          lineas,
          medioPago: MEDIO.tarjeta,
          email,
        }));
        if (!seguimiento) throw new Error("No se pudo abrir el pago. Probá de nuevo en un rato.");
        const pago = await abrirPago({ seguimiento, email, dni });
        vaciar();
        if (pago.url) window.location.assign(pago.url);
        else router.push(`/pedido?c=${seguimiento}`);
      } catch (error) {
        setEnviando(false);
        setFaltaPagar({
          mensaje: error instanceof Error ? error.message : "No se pudo abrir el pago. Probá de nuevo en un rato.",
          seguimiento,
        });
      }
      return;
    }

    if (pagaConTarjeta) {
      // Pago de muestra: no se guarda nada en la base; el pedido pasa a la pantalla de pago.
      guardarPedidoAPagar({
        nombre,
        telefono,
        entrega,
        direccion,
        nota,
        total: total(tienda, lineas),
        items: lineas.flatMap((linea) => {
          const producto = buscarProducto(tienda, linea.slug);
          if (!producto) return [];
          const color = linea.color
            ? colorPorId(tienda, linea.color)?.nombre
            : undefined;
          const luz = linea.opcion
            ? nombreDeOpcion(producto, linea.opcion)
            : undefined;
          return [
            {
              clave: clave(linea),
              nombre: producto.nombre,
              variante: [
                color,
                luz && producto.opcion
                  ? `${producto.opcion.nombre} ${luz.toLowerCase()}`
                  : "",
              ]
                .filter(Boolean)
                .join(" · "),
              precio: producto.precio ?? 0,
              cantidad: linea.cantidad,
              foto: miniatura(producto, linea.color),
            },
          ];
        }),
      });
      setEnviando(true);
      router.push("/pagar");
      return;
    }

    setEnviando(true);
    let numero: number | undefined;
    let seguimiento: string | undefined;
    let transferir: number | undefined;
    try {
      ({ numero, seguimiento, total: transferir } = await guardarPedido({
        nombre,
        telefono,
        entrega,
        direccion,
        nota,
        lineas,
        medioPago: preguntaPago ? MEDIO[formaDePago] : undefined,
      }));
    } catch (error) {
      // Si no se pudo guardar, el pedido igual sale por WhatsApp con todo el detalle.
      console.error(error);
    }
    const mensaje = mensajePedido(tienda, lineas, {
      entrega,
      numero,
      nombre,
      direccion,
      nota,
    });
    setHecho({
      numero,
      mensaje,
      entrega,
      seguimiento,
      transferir: preguntaPago && formaDePago === "transferencia" && hayTransferencia ? transferir : undefined,
    });
    setEnviando(false);
    if (numero) {
      vaciar();
      window.scrollTo({ top: 0 });
    }
  };

  return (
    <div className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-16">
      <ul className="border-t border-linea">
        {lineas.map((linea) => {
          const producto = buscarProducto(tienda, linea.slug);
          if (!producto) return null;
          const color = linea.color
            ? colorPorId(tienda, linea.color)
            : undefined;
          const fijos = tieneSelectorDeColor(producto)
            ? []
            : coloresDe(tienda, producto);
          const luz = linea.opcion
            ? nombreDeOpcion(producto, linea.opcion)
            : undefined;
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
                      <span className="ml-0.5">
                        {fijos.map((c) => c.nombre).join(", ")}
                      </span>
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
                  alCambiar={(valor) =>
                    cambiarCantidad(
                      linea.slug,
                      linea.color,
                      linea.opcion,
                      valor,
                    )
                  }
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
              {precio(total(tienda, lineas))}
            </dd>
          </div>
          {descuentoTransferencia > 0 && (
            <>
              <div className="mt-2 flex justify-between gap-4">
                <dt className="text-tinta-2">
                  Descuento por transferencia ({negocio.transferencia.descuento}%)
                </dt>
                <dd className="text-ok">−{precio(descuentoTransferencia)}</dd>
              </div>
              <div className="mt-2 flex justify-between gap-4 border-t border-linea pt-2">
                <dt className="font-semibold">Total</dt>
                <dd aria-live="polite" className="font-semibold">
                  {precio(aPagar)}
                </dd>
              </div>
            </>
          )}
        </dl>

        <form onSubmit={alPedir} noValidate>
          <fieldset className="mt-6 border-t border-linea pt-5">
            <legend className="text-[0.9375rem] font-semibold">
              ¿Cómo la recibís?
            </legend>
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
                  <span className="text-right text-[0.875rem] text-tinta-2">
                    {e.detalle}
                  </span>
                </label>
              ))}
            </div>
            {entrega === "retiro" && (
              <p className="mt-3 text-[0.875rem] text-tinta-2">
                Al confirmar el pedido te pasamos la dirección exacta del
                retiro.
              </p>
            )}
          </fieldset>

          {preguntaPago && (
            <fieldset className="mt-6 border-t border-linea pt-5">
              <legend className="text-[0.9375rem] font-semibold">
                ¿Cómo pagás?
              </legend>
              <div className="mt-3 flex flex-col gap-2">
                {FORMAS_DE_PAGO.map((f) => (
                  <label
                    key={f.id}
                    className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-lg px-4 py-2.5 shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-[box-shadow,transform] duration-200 ease-salida active:scale-[0.985] has-checked:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta"
                  >
                    <input
                      type="radio"
                      name="pago"
                      value={f.id}
                      checked={formaDePago === f.id}
                      onChange={() => setEleccionPago(f.id)}
                      className="sr-only"
                    />
                    <span className="shrink-0 font-semibold">{f.titulo}</span>
                    <span className="text-right text-[0.875rem] text-tinta-2">
                      {f.detalle}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {guardaPedidos && (
            <div className="mt-6 flex flex-col gap-4 border-t border-linea pt-5">
              <div>
                <label htmlFor={`${id}-nombre`} className={etiqueta}>
                  Tu nombre
                </label>
                <input
                  id={`${id}-nombre`}
                  name="nombre"
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  aria-invalid={errores.nombre ? true : undefined}
                  aria-describedby={
                    errores.nombre ? `${id}-nombre-error` : undefined
                  }
                  onChange={() =>
                    errores.nombre &&
                    setErrores((e) => ({ ...e, nombre: undefined }))
                  }
                  className={campo}
                />
                {errores.nombre && (
                  <p
                    id={`${id}-nombre-error`}
                    role="alert"
                    className="mt-1.5 text-[0.875rem] text-rojo-vivo"
                  >
                    {errores.nombre}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor={`${id}-telefono`} className={etiqueta}>
                  Tu WhatsApp
                </label>
                <input
                  id={`${id}-telefono`}
                  name="telefono"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={40}
                  placeholder="291 471 2174"
                  aria-invalid={errores.telefono ? true : undefined}
                  aria-describedby={
                    errores.telefono ? `${id}-telefono-error` : undefined
                  }
                  onChange={() =>
                    errores.telefono &&
                    setErrores((e) => ({ ...e, telefono: undefined }))
                  }
                  className={campo}
                />
                {errores.telefono && (
                  <p
                    id={`${id}-telefono-error`}
                    role="alert"
                    className="mt-1.5 text-[0.875rem] text-rojo-vivo"
                  >
                    {errores.telefono}
                  </p>
                )}
              </div>
              {conPasarela && (
                <>
                  <div>
                    <label htmlFor={`${id}-email`} className={etiqueta}>
                      Tu mail
                    </label>
                    <input
                      id={`${id}-email`}
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      maxLength={120}
                      aria-invalid={errores.email ? true : undefined}
                      aria-describedby={`${id}-email-${errores.email ? "error" : "ayuda"}`}
                      onChange={() => errores.email && setErrores((e) => ({ ...e, email: undefined }))}
                      className={campo}
                    />
                    {errores.email ? (
                      <p id={`${id}-email-error`} role="alert" className="mt-1.5 text-[0.875rem] text-rojo-vivo">
                        {errores.email}
                      </p>
                    ) : (
                      <p id={`${id}-email-ayuda`} className="mt-1.5 text-[0.875rem] text-tinta-2">
                        Ahí te llega el comprobante del pago.
                      </p>
                    )}
                  </div>
                  {pideDni && (
                  <div>
                    <label htmlFor={`${id}-dni`} className={etiqueta}>
                      Tu DNI
                    </label>
                    <input
                      id={`${id}-dni`}
                      name="dni"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={12}
                      placeholder="30123456"
                      aria-invalid={errores.dni ? true : undefined}
                      aria-describedby={errores.dni ? `${id}-dni-error` : undefined}
                      onChange={() => errores.dni && setErrores((e) => ({ ...e, dni: undefined }))}
                      className={campo}
                    />
                    {errores.dni && (
                      <p id={`${id}-dni-error`} role="alert" className="mt-1.5 text-[0.875rem] text-rojo-vivo">
                        {errores.dni}
                      </p>
                    )}
                  </div>
                  )}
                </>
              )}
              {entrega === "envio" && (
                <div>
                  <label htmlFor={`${id}-direccion`} className={etiqueta}>
                    Ciudad y dirección{" "}
                    <span className="font-normal text-tinta-2">(opcional)</span>
                  </label>
                  <input
                    id={`${id}-direccion`}
                    name="direccion"
                    type="text"
                    autoComplete="street-address"
                    maxLength={300}
                    className={campo}
                  />
                  <p className="mt-1.5 text-[0.875rem] text-tinta-2">
                    Sirve para pasarte el costo del envío.
                  </p>
                </div>
              )}
              <div>
                <label htmlFor={`${id}-nota`} className={etiqueta}>
                  Aclaraciones{" "}
                  <span className="font-normal text-tinta-2">(opcional)</span>
                </label>
                <textarea
                  id={`${id}-nota`}
                  name="nota"
                  rows={2}
                  maxLength={600}
                  className={`${campo} resize-y`}
                />
              </div>
            </div>
          )}

          {guardaPedidos ? (
            <button
              type="submit"
              disabled={enviando}
              className="boton boton-rojo mt-7 w-full"
            >
              {pagaConTarjeta
                ? enviando
                  ? "Abriendo el pago…"
                  : `Ir a pagar ${precio(total(tienda, lineas))}`
                : enviando
                  ? "Guardando el pedido…"
                  : descuentoTransferencia > 0
                    ? `Hacer el pedido · ${precio(aPagar)}`
                    : "Hacer el pedido"}
            </button>
          ) : (
            <a
              href={linkWhatsApp(
                negocio,
                mensajePedido(tienda, lineas, { entrega }),
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="boton boton-rojo mt-7 w-full"
            >
              Pedir por WhatsApp
            </a>
          )}
        </form>

        {faltaPagar && (
          <div role="alert" className="mt-4 rounded-lg p-4 text-[0.9375rem] shadow-[inset_0_0_0_1.5px_var(--color-linea)]">
            <p className="font-semibold">No se pudo abrir el pago.</p>
            <p className="mt-1 text-tinta-2">
              {faltaPagar.mensaje}
              {faltaPagar.seguimiento
                ? " Tu pedido quedó guardado: podés pagarlo desde su página o elegir otra forma de pago."
                : ""}
            </p>
            {faltaPagar.seguimiento && (
              <Link href={`/pedido?c=${faltaPagar.seguimiento}`} className="boton boton-linea boton-chico mt-3">
                Ver el pedido
              </Link>
            )}
          </div>
        )}

        {hecho && !hecho.numero && (
          <div
            role="alert"
            className="mt-4 rounded-lg p-4 text-[0.9375rem] shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
          >
            <p className="font-semibold">
              No pudimos guardar el pedido desde la web.
            </p>
            <p className="mt-1 text-tinta-2">
              Mandalo por WhatsApp, que ya está escrito con todo el detalle.
            </p>
            <a
              href={linkWhatsApp(negocio, hecho.mensaje)}
              target="_blank"
              rel="noopener noreferrer"
              className="boton boton-linea boton-chico mt-3"
            >
              Enviar el pedido por WhatsApp
            </a>
          </div>
        )}

        <p className="mt-4 text-[0.875rem] text-tinta-2">
          {preguntaPago ? (
            conPasarela ? (
              <>
                {esMercadoPago
                  ? "Pagás en Mercado Pago y volvés acá con el pedido confirmado."
                  : "Pagás en Mobbex, la plataforma de pagos, y volvés acá con el pedido confirmado."}
                {pasarela?.prueba &&
                  ` Modo prueba: usá una tarjeta de prueba de ${esMercadoPago ? "Mercado Pago" : "Mobbex"}.`}
              </>
            ) : pagaConTarjeta ? (
              "En el paso siguiente cargás la tarjeta."
            ) : formaDePago === "transferencia" && hayTransferencia ? (
              "Al hacer el pedido te mostramos los datos para transferir."
            ) : (
              "Guardamos tu pedido y te pasamos los datos para pagar por WhatsApp."
            )
          ) : (
            <>
              {guardaPedidos
                ? "Guardamos tu pedido y lo confirmamos por WhatsApp."
                : "Se abre WhatsApp con el detalle del pedido ya escrito."}{" "}
              Medios de pago:{" "}
              {negocio.mediosDePago
                .map((m) => (m.nota ? `${m.nombre} (${m.nota})` : m.nombre))
                .join(", ")}
              .
            </>
          )}
        </p>
      </aside>
    </div>
  );
}
