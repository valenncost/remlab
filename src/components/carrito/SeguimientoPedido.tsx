"use client";

// Página pública del pedido (/pedido?c=<código>): el cliente ve cómo va su pedido,
// el pago y el envío. Al volver de pagar con tarjeta, confirma el pago con la pasarela.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useState } from "react";
import { IconoAlerta, IconoTarjeta, IconoTilde } from "@/components/sitio/Iconos";
import { useTienda } from "@/components/sitio/ProveedorTienda";
import { precio } from "@/lib/formato";
import { abrirPago, leerPasarela, verificarPago, verPedido, type PedidoPublico } from "@/lib/pedidos";
import { linkWhatsApp } from "@/lib/whatsapp";
import { DatosParaTransferir } from "./DatosParaTransferir";

const campo =
  "mt-1.5 block min-h-12 w-full appearance-none rounded-lg bg-fondo px-3.5 py-3 text-base text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-shadow duration-200 placeholder:text-tinta-2/70 hover:shadow-[inset_0_0_0_1.5px_var(--color-tinta-2)] focus:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] focus:outline-none aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-rojo-vivo)]";

type Carga = { fase: "cargando" } | { fase: "no-existe" } | { fase: "error" } | { fase: "listo"; pedido: PedidoPublico };

const fecha = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" }).format(
    new Date(iso),
  );

export function SeguimientoPedido() {
  const parametros = useSearchParams();
  const codigo = parametros.get("c") ?? "";
  // Al volver de pagar, la pasarela agrega ?status=: Mobbex 200 (aprobado), 1-2 (pendiente,
  // por ejemplo efectivo) o un código de rechazo; Mercado Pago approved, pending, in_process,
  // rejected o null (si volvió sin pagar).
  const volvioDePagar = parametros.has("status");
  const estadoAlVolver = parametros.get("status") ?? "";
  const volvioAprobado = estadoAlVolver === "200" || estadoAlVolver === "approved";
  const volvioPendiente = ["1", "2", "pending", "in_process"].includes(estadoAlVolver);
  const [carga, setCarga] = useState<Carga>({ fase: "cargando" });
  const [confirmando, setConfirmando] = useState(false);
  const [estadoPasarela, setEstadoPasarela] = useState("");

  const cargar = useCallback(async () => {
    if (!/^[0-9a-f-]{36}$/i.test(codigo)) return setCarga({ fase: "no-existe" });
    try {
      const pedido = await verPedido(codigo);
      setCarga(pedido ? { fase: "listo", pedido } : { fase: "no-existe" });
      return pedido;
    } catch {
      setCarga({ fase: "error" });
    }
  }, [codigo]);

  useEffect(() => {
    let vigente = true;
    let reloj = 0;
    let vueltas = 0;
    const revisar = async () => {
      const pedido = await cargar();
      if (!vigente || !pedido || pedido.pago === "pagado" || !pedido.medio_pago.startsWith("Tarjeta")) {
        setConfirmando(false);
        return;
      }
      // Pagó con tarjeta y todavía no figura cobrado: se le pregunta a la pasarela.
      const r = await verificarPago(codigo).catch(() => null);
      if (!vigente) return;
      if (r?.estado) setEstadoPasarela(r.estado);
      if (r?.pago === "pagado") {
        await cargar();
        setConfirmando(false);
        return;
      }
      // Volvió aprobado pero el aviso de Mobbex puede tardar unos segundos: se reintenta un rato.
      if (volvioDePagar && volvioAprobado && vueltas++ < 12) {
        setConfirmando(true);
        reloj = window.setTimeout(revisar, 3500);
      } else setConfirmando(false);
    };
    revisar();
    return () => {
      vigente = false;
      window.clearTimeout(reloj);
    };
  }, [cargar, codigo, volvioDePagar, volvioAprobado]);

  if (carga.fase === "cargando") {
    return (
      <>
        <h1 className="titular titular-l">Tu pedido</h1>
        <div aria-busy="true" className="mt-8 h-72 animate-pulse rounded-2xl bg-panel" />
      </>
    );
  }
  if (carga.fase !== "listo") {
    return (
      <div className="max-w-xl">
        <h1 className="titular titular-l">
          {carga.fase === "error" ? "No pudimos cargar el pedido" : "No encontramos este pedido"}
        </h1>
        <p className="mt-4 text-lg text-tinta-2">
          {carga.fase === "error"
            ? "Revisá tu conexión y volvé a intentar en un rato."
            : "Revisá que el link esté completo. Si lo copiaste de un mensaje, abrilo de nuevo desde ahí."}
        </p>
        <Link href="/catalogo" className="boton boton-linea mt-7">
          Ver el catálogo
        </Link>
      </div>
    );
  }

  return (
    <Pedido
      pedido={carga.pedido}
      codigo={codigo}
      confirmando={confirmando}
      rechazado={volvioDePagar && !volvioAprobado && !volvioPendiente && carga.pedido.pago !== "pagado"}
      pendiente={volvioPendiente || ["Pendiente", "En revisión"].includes(estadoPasarela)}
      estadoPasarela={estadoPasarela}
    />
  );
}

/* ------------------------------------------------------------------ */

const PASOS_ENVIO = ["Recibido", "Pagado", "En preparación", "Enviado", "Entregado"];
const PASOS_RETIRO = ["Recibido", "Pagado", "En preparación", "Listo para retirar", "Entregado"];

function pasoActual(p: PedidoPublico): number {
  if (p.estado === "entregado") return 4;
  if (p.estado === "enviado" || p.estado === "listo") return 3;
  if (p.estado === "confirmado" || p.estado === "en-produccion") return 2;
  return p.pago === "pagado" ? 1 : 0;
}

function Pedido({
  pedido,
  codigo,
  confirmando,
  rechazado,
  pendiente,
  estadoPasarela,
}: {
  pedido: PedidoPublico;
  codigo: string;
  confirmando: boolean;
  rechazado: boolean;
  pendiente: boolean;
  estadoPasarela: string;
}) {
  const { negocio } = useTienda();
  const conTarjeta = pedido.medio_pago.startsWith("Tarjeta");
  const pasos = pedido.entrega === "envio" ? PASOS_ENVIO : PASOS_RETIRO;
  const actual = pasoActual(pedido);
  const cancelado = pedido.estado === "cancelado";
  const consulta = linkWhatsApp(negocio, `Hola ${negocio.nombre}, te escribo por mi pedido #${pedido.numero}.`);

  const titulo = cancelado
    ? "Este pedido se canceló"
    : pedido.estado === "entregado"
      ? "Pedido entregado"
      : pedido.estado === "enviado"
        ? "Tu pedido va en camino"
        : pedido.estado === "listo" && pedido.entrega === "retiro"
          ? "Tu pedido está listo para retirar"
          : pedido.pago === "pagado" && conTarjeta
            ? "¡Pago aprobado!"
            : "Recibimos tu pedido";

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-16">
      <div className="min-w-0">
        <p className="dato text-tinta-2">
          Pedido #{pedido.numero} · {fecha(pedido.creado)}
        </p>
        <h1 className="titular titular-l mt-3 text-balance">{titulo}</h1>

        {/* Pago */}
        {!cancelado && conTarjeta && pedido.pago !== "pagado" && (
          <div className="mt-7">
            {confirmando ? (
              <Aviso tono="espera" titulo="Estamos confirmando tu pago…">
                La plataforma de pagos nos avisa en unos segundos. No hace falta que hagas nada.
              </Aviso>
            ) : pendiente ? (
              <Aviso tono="espera" titulo="Tu pago está pendiente">
                Si elegiste pagar en efectivo (Rapipago o Pago Fácil), acercate con el cupón que te dieron. Cuando se
                acredite, el pedido se confirma solo y te avisamos.
              </Aviso>
            ) : (
              <>
                <Aviso tono="error" titulo={rechazado ? "El pago no se completó" : "Falta pagar el pedido"}>
                  {rechazado
                    ? `${estadoPasarela && estadoPasarela !== "Esperando el pago" ? `Estado del pago: ${estadoPasarela.toLowerCase()}. ` : ""}No se te cobró nada. Podés intentar de nuevo o escribirnos para pagar de otra forma.`
                    : "Tu pedido está guardado. Podés pagarlo ahora con tarjeta o escribirnos para pagar de otra forma."}
                </Aviso>
                <PagarDeNuevo codigo={codigo} total={pedido.total} />
              </>
            )}
          </div>
        )}
        {!cancelado && pedido.pago === "pagado" && conTarjeta && actual <= 1 && (
          <p className="mt-4 max-w-xl text-lg text-tinta-2">
            Ya lo estamos preparando. Te avisamos por WhatsApp cuando salga
            {pedido.entrega === "envio" ? ", con el código para seguir el envío." : " y esté listo para retirar."}
          </p>
        )}
        {!cancelado &&
          pedido.medio_pago === "Transferencia" &&
          pedido.pago !== "pagado" &&
          (negocio.transferencia.alias || negocio.transferencia.cbu) && (
            <div className="mt-7 max-w-xl">
              <p className="text-lg text-tinta-2">
                Transferí {precio(pedido.total)} y mandanos el comprobante por WhatsApp.
              </p>
              <DatosParaTransferir datos={negocio.transferencia} total={pedido.total} className="mt-5" />
              <a
                href={linkWhatsApp(
                  negocio,
                  `Hola ${negocio.nombre}, te mando el comprobante de la transferencia del pedido #${pedido.numero} (${precio(pedido.total)}).`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="boton boton-rojo mt-5"
              >
                Mandar el comprobante
              </a>
            </div>
          )}
        {!cancelado && !conTarjeta && pedido.medio_pago !== "Transferencia" && actual === 0 && (
          <p className="mt-4 max-w-xl text-lg text-tinta-2">
            Te escribimos por WhatsApp para confirmarlo y coordinar el pago
            {pedido.entrega === "envio" ? " y el envío." : " y el retiro."}
          </p>
        )}

        {/* Pasos */}
        {!cancelado && (
          <ol className="mt-9 flex flex-col">
            {pasos.map((paso, i) => {
              const hecho = i <= actual;
              return (
                <li key={paso} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < pasos.length - 1 && (
                    <span
                      aria-hidden
                      className={`absolute top-8 bottom-0 left-[0.9375rem] w-px ${i < actual ? "bg-rojo" : "bg-linea"}`}
                    />
                  )}
                  <span
                    className={`relative grid size-8 shrink-0 place-items-center rounded-full ${
                      hecho ? "bg-rojo text-white" : "bg-panel text-tinta-2 shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
                    }`}
                  >
                    {hecho ? <IconoTilde className="size-4.5" /> : <span className="text-[0.8125rem] font-semibold">{i + 1}</span>}
                  </span>
                  <div className="pt-1">
                    <p className={`font-semibold ${hecho ? "" : "text-tinta-2"}`}>
                      {paso}
                      {i === actual && <span className="sr-only"> (paso actual)</span>}
                    </p>
                    {paso === "Enviado" && hecho && (pedido.envio_empresa || pedido.envio_codigo) && (
                      <Envio pedido={pedido} />
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <a href={consulta} target="_blank" rel="noopener noreferrer" className="boton boton-linea mt-9">
          Consultar por WhatsApp
        </a>
      </div>

      {/* Resumen */}
      <aside className="h-fit rounded-2xl bg-panel p-5 sm:p-6 lg:sticky lg:top-[calc(var(--alto-header)+1.5rem)]">
        <h2 className="text-lg font-semibold">Tu pedido</h2>
        <ul className="mt-4 flex flex-col">
          {pedido.items.map((item, i) => (
            <li key={i} className="flex items-center gap-3.5 border-b border-linea py-3 first:pt-0">
              <span className="block size-14 shrink-0 overflow-hidden rounded-lg bg-white/6">
                {item.foto && (
                  // eslint-disable-next-line @next/next/no-img-element -- miniatura ya optimizada
                  <img src={item.foto} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{item.nombre}</p>
                <p className="text-[0.9375rem] text-tinta-2">
                  {item.variante ? `${item.variante} · ` : ""}
                  {item.cantidad} × {precio(item.precio)}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <dl className="mt-3 flex flex-col gap-2 text-[0.9375rem]">
          {(pedido.costo_envio > 0 || pedido.descuento > 0) && (
            <div className="flex justify-between gap-4">
              <dt className="text-tinta-2">Piezas</dt>
              <dd>{precio(pedido.subtotal)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-tinta-2">Envío</dt>
            <dd>
              {pedido.entrega === "retiro"
                ? "Retiro"
                : pedido.costo_envio > 0
                  ? precio(pedido.costo_envio)
                  : "A coordinar"}
            </dd>
          </div>
          {pedido.descuento > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-tinta-2">Descuento</dt>
              <dd>−{precio(pedido.descuento)}</dd>
            </div>
          )}
          <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-linea pt-4">
            <dt className="font-semibold">Total</dt>
            <dd className="text-2xl font-bold [font-variant-numeric:tabular-nums]">{precio(pedido.total)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-tinta-2">Pago</dt>
            <dd className={pedido.pago === "pagado" ? "font-semibold text-ok" : ""}>
              {pedido.pago === "pagado"
                ? `Pagado${pedido.medio_pago ? ` · ${pedido.medio_pago}` : ""}`
                : pedido.medio_pago || "A coordinar"}
            </dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}

function Envio({ pedido }: { pedido: PedidoPublico }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="mt-2 text-[0.9375rem] text-tinta-2">
      <p>
        {pedido.envio_empresa ? `Por ${pedido.envio_empresa}` : "Despachado"}
        {pedido.despachado ? `, el ${fecha(pedido.despachado)}` : ""}.
      </p>
      {pedido.envio_codigo && (
        <p className="mt-1 flex flex-wrap items-center gap-x-2">
          Código de seguimiento:{" "}
          <span className="dato text-tinta">{pedido.envio_codigo}</span>
          <button
            type="button"
            onClick={() =>
              navigator.clipboard.writeText(pedido.envio_codigo).then(() => {
                setCopiado(true);
                window.setTimeout(() => setCopiado(false), 2000);
              })
            }
            className="enlace min-h-11 text-tinta"
          >
            {copiado ? "Copiado" : "Copiar"}
          </button>
        </p>
      )}
      {pedido.envio_link && (
        <a href={pedido.envio_link} target="_blank" rel="noopener noreferrer" className="boton boton-rojo boton-chico mt-3">
          Seguir el envío
        </a>
      )}
    </div>
  );
}

function Aviso({ tono, titulo, children }: { tono: "error" | "espera"; titulo: string; children: React.ReactNode }) {
  return (
    <div
      role={tono === "error" ? "alert" : "status"}
      className="flex max-w-xl gap-3.5 rounded-xl bg-panel p-4 shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
    >
      <span
        className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${
          tono === "error" ? "bg-rojo/15 text-rojo-vivo" : "text-tinta"
        }`}
      >
        {tono === "error" ? (
          <IconoAlerta className="size-4.5" />
        ) : (
          <span className="size-5 animate-spin rounded-full border-2 border-linea border-t-tinta" />
        )}
      </span>
      <div>
        <p className="font-semibold">{titulo}</p>
        <p className="mt-1 text-tinta-2">{children}</p>
      </div>
    </div>
  );
}

/** Volver a abrir el pago: la pasarela pide mail y DNI de nuevo (no se guardan en el navegador). */
function PagarDeNuevo({ codigo, total }: { codigo: string; total: number }) {
  const id = useId();
  const [error, setError] = useState("");
  const [abriendo, setAbriendo] = useState(false);
  const [pideDni, setPideDni] = useState(true);
  useEffect(() => {
    leerPasarela().then((p) => p && setPideDni(p.proveedor === "mobbex"));
  }, []);

  const pagar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const email = String(datos.get("email") ?? "").trim().toLowerCase();
    const dni = String(datos.get("dni") ?? "").replace(/\D/g, "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Escribí tu mail.");
    if (pideDni && (dni.length < 7 || dni.length > 9)) return setError("Escribí tu DNI, sin puntos.");
    setError("");
    setAbriendo(true);
    try {
      const pago = await abrirPago({ seguimiento: codigo, email, dni });
      if (pago.url) window.location.assign(pago.url);
      else window.location.reload();
    } catch (falla) {
      setAbriendo(false);
      setError(falla instanceof Error ? falla.message : "No se pudo abrir el pago.");
    }
  };

  return (
    <form onSubmit={pagar} noValidate className="mt-5 grid max-w-xl gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor={`${id}-email`} className="block text-[0.9375rem] font-medium">
          Tu mail
        </label>
        <input id={`${id}-email`} name="email" type="email" inputMode="email" autoComplete="email" className={campo} />
      </div>
      {pideDni && (
        <div>
          <label htmlFor={`${id}-dni`} className="block text-[0.9375rem] font-medium">
            Tu DNI
          </label>
          <input id={`${id}-dni`} name="dni" type="text" inputMode="numeric" autoComplete="off" maxLength={12} className={campo} />
        </div>
      )}
      {error && (
        <p role="alert" className="text-[0.875rem] text-rojo-vivo sm:col-span-2">
          {error}
        </p>
      )}
      <button type="submit" disabled={abriendo} className="boton boton-rojo sm:col-span-2">
        <IconoTarjeta className="size-5" />
        {abriendo ? "Abriendo el pago…" : `Pagar ${precio(total)}`}
      </button>
    </form>
  );
}
