"use client";

// Pantalla de pago con tarjeta DE MUESTRA. No cobra, no guarda nada y no habla con ningún banco:
// sirve para ver cómo va a quedar el pago antes de elegir la pasarela real (ver src/lib/pago-muestra.ts).
import Link from "next/link";
import { useId, useRef, useState } from "react";
import {
  IconoAlerta,
  IconoCandado,
  IconoTarjeta,
  IconoTilde,
} from "@/components/sitio/Iconos";
import { vaciar } from "@/lib/carrito";
import { precio } from "@/lib/formato";
import {
  formatearNumero,
  formatearVencimiento,
  largoCodigo,
  largoNumero,
  marcaDe,
  NOMBRE_MARCA,
  numeroValido,
  olvidarPedidoAPagar,
  seRechaza,
  TARJETAS_DE_PRUEBA,
  usePagoDeMuestra,
  usePedidoAPagar,
  vencimientoValido,
  type Marca,
  type PedidoAPagar,
} from "@/lib/pago-muestra";

const campo =
  "mt-1.5 block min-h-12 w-full appearance-none rounded-lg bg-fondo px-3.5 py-3 text-base text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-shadow duration-200 placeholder:text-tinta-2/60 hover:shadow-[inset_0_0_0_1.5px_var(--color-tinta-2)] focus:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] focus:outline-none aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-rojo-vivo)] disabled:opacity-60";
const etiqueta = "block text-[0.9375rem] font-medium";

interface Tarjeta {
  numero: string;
  nombre: string;
  vencimiento: string;
  codigo: string;
  dni: string;
  cuotas: string;
}

type Errores = Partial<Record<keyof Tarjeta, string>>;

interface Resultado {
  pedido: PedidoAPagar;
  marca: Marca;
  ultimos: string;
  cuotas: number;
}

const VACIA: Tarjeta = {
  numero: "",
  nombre: "",
  vencimiento: "",
  codigo: "",
  dni: "",
  cuotas: "1",
};
const CUOTAS = [1, 3, 6];

const soloDigitos = (texto: string, largo: number) =>
  texto.replace(/\D/g, "").slice(0, largo);

export function PagoMuestra() {
  const muestra = usePagoDeMuestra();
  const pedido = usePedidoAPagar();
  const [aprobado, setAprobado] = useState<Resultado | null>(null);

  if (aprobado) return <PagoAprobado resultado={aprobado} />;

  const titulo = <h1 className="titular titular-xl">Pagá tu pedido</h1>;

  if (pedido === undefined) {
    return (
      <>
        {titulo}
        <div
          aria-busy="true"
          className="mt-10 h-96 animate-pulse rounded-2xl bg-panel"
        />
      </>
    );
  }

  if (!muestra || !pedido) {
    return (
      <>
        {titulo}
        <div className="mt-10 max-w-lg">
          <p className="text-xl font-semibold">No hay ningún pago pendiente.</p>
          <p className="mt-2 text-tinta-2">
            Armá tu pedido en el carrito y elegí cómo querés pagarlo.
          </p>
          <Link href="/carrito" className="boton boton-rojo mt-7">
            Ir al carrito
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      {titulo}
      <FormularioDePago pedido={pedido} alAprobar={setAprobado} />
    </>
  );
}

function FormularioDePago({
  pedido,
  alAprobar,
}: {
  pedido: PedidoAPagar;
  alAprobar: (r: Resultado) => void;
}) {
  const id = useId();
  const [tarjeta, setTarjeta] = useState<Tarjeta>(VACIA);
  const [errores, setErrores] = useState<Errores>({});
  const [dorso, setDorso] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [rechazo, setRechazo] = useState(false);
  const avisoRechazo = useRef<HTMLDivElement>(null);

  const marca = marcaDe(tarjeta.numero);
  const cuotas = Number(tarjeta.cuotas);

  const cambiar = (clave: keyof Tarjeta, valor: string) => {
    setTarjeta((t) => ({ ...t, [clave]: valor }));
    if (errores[clave]) setErrores((e) => ({ ...e, [clave]: undefined }));
  };

  const usarDePrueba = (cual: keyof typeof TARJETAS_DE_PRUEBA) => {
    setTarjeta({ ...TARJETAS_DE_PRUEBA[cual], cuotas: tarjeta.cuotas });
    setErrores({});
    setRechazo(false);
  };

  const alPagar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const faltan: Errores = {};
    if (
      tarjeta.numero.length !== largoNumero(marca) ||
      !numeroValido(tarjeta.numero)
    ) {
      faltan.numero =
        "Revisá el número: tiene que ser el de la tarjeta, sin espacios de más.";
    }
    if (tarjeta.nombre.trim().length < 3)
      faltan.nombre = "Escribí el nombre tal como figura en la tarjeta.";
    if (!vencimientoValido(tarjeta.vencimiento)) {
      faltan.vencimiento =
        tarjeta.vencimiento.length === 4
          ? "La tarjeta está vencida."
          : "Usá el formato MM/AA.";
    }
    if (tarjeta.codigo.length !== largoCodigo(marca)) {
      faltan.codigo = `Son los ${largoCodigo(marca)} números ${marca === "amex" ? "del frente" : "del dorso"}.`;
    }
    if (tarjeta.dni.length < 7)
      faltan.dni = "Escribí el DNI del titular, sin puntos.";
    setErrores(faltan);
    const primero = (Object.keys(faltan) as (keyof Tarjeta)[])[0];
    if (primero) {
      document.getElementById(`${id}-${primero}`)?.focus();
      return;
    }

    setRechazo(false);
    setDorso(false);
    setProcesando(true);
    // Lo que tarda una pasarela de verdad en contestar.
    await new Promise((listo) => setTimeout(listo, 1800));
    setProcesando(false);

    if (seRechaza(tarjeta.numero)) {
      setRechazo(true);
      setTarjeta((t) => ({ ...t, codigo: "" }));
      requestAnimationFrame(() => avisoRechazo.current?.focus());
      return;
    }

    const resultado = {
      pedido,
      marca,
      ultimos: tarjeta.numero.slice(-4),
      cuotas,
    };
    alAprobar(resultado);
    vaciar();
    olvidarPedidoAPagar();
    window.scrollTo({ top: 0 });
  };

  const error = (clave: keyof Tarjeta) =>
    errores[clave] && (
      <p
        id={`${id}-${clave}-error`}
        role="alert"
        className="mt-1.5 text-[0.875rem] text-rojo-vivo"
      >
        {errores[clave]}
      </p>
    );
  const atributosDeError = (clave: keyof Tarjeta) => ({
    "aria-invalid": errores[clave] ? true : undefined,
    "aria-describedby": errores[clave] ? `${id}-${clave}-error` : undefined,
  });

  return (
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
      <div className="min-w-0">
        <AvisoDeMuestra />

        {rechazo && (
          <div
            ref={avisoRechazo}
            tabIndex={-1}
            role="alert"
            className="mt-6 rounded-xl bg-rojo/10 p-5 shadow-[inset_0_0_0_1.5px_var(--color-rojo)] focus:outline-none"
          >
            <p className="flex items-center gap-2.5 font-semibold">
              <IconoAlerta className="size-5 shrink-0 text-rojo-vivo" />
              El pago fue rechazado
            </p>
            <p className="mt-1.5 text-tinta-2">
              El banco dice que la tarjeta no tiene fondos suficientes. No se te
              cobró nada: podés probar con otra tarjeta o pagar por
              transferencia.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setTarjeta((t) => ({ ...VACIA, cuotas: t.cuotas }));
                  setRechazo(false);
                  document.getElementById(`${id}-numero`)?.focus();
                }}
                className="boton boton-linea boton-chico"
              >
                Probar con otra tarjeta
              </button>
              <Link href="/carrito" className="boton boton-linea boton-chico">
                Pagar por transferencia
              </Link>
            </div>
          </div>
        )}

        <VistaTarjeta tarjeta={tarjeta} marca={marca} dorso={dorso} />

        <form
          onSubmit={alPagar}
          noValidate
          className="mt-8 flex flex-col gap-5"
          aria-busy={procesando}
        >
          <fieldset disabled={procesando} className="flex flex-col gap-5">
            <legend className="sr-only">Datos de la tarjeta</legend>
            <div>
              <label htmlFor={`${id}-numero`} className={etiqueta}>
                Número de la tarjeta
              </label>
              <div className="relative">
                <input
                  id={`${id}-numero`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  placeholder="1234 5678 9012 3456"
                  value={formatearNumero(tarjeta.numero)}
                  onChange={(e) =>
                    cambiar(
                      "numero",
                      soloDigitos(
                        e.target.value,
                        largoNumero(marcaDe(soloDigitos(e.target.value, 16))),
                      ),
                    )
                  }
                  className={`${campo} pr-36 tabular-nums tracking-wide`}
                  {...atributosDeError("numero")}
                />
                <span
                  aria-live="polite"
                  className="pointer-events-none absolute top-1/2 right-3.5 mt-[0.375rem] -translate-y-1/2 text-[0.875rem] font-semibold text-tinta-2"
                >
                  {marca ? NOMBRE_MARCA[marca] : ""}
                </span>
              </div>
              {error("numero")}
            </div>

            <div>
              <label htmlFor={`${id}-nombre`} className={etiqueta}>
                Nombre como figura en la tarjeta
              </label>
              <input
                id={`${id}-nombre`}
                type="text"
                autoComplete="cc-name"
                autoCapitalize="characters"
                maxLength={40}
                value={tarjeta.nombre}
                onChange={(e) =>
                  cambiar("nombre", e.target.value.toUpperCase())
                }
                className={`${campo} uppercase`}
                {...atributosDeError("nombre")}
              />
              {error("nombre")}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor={`${id}-vencimiento`} className={etiqueta}>
                  Vencimiento
                </label>
                <input
                  id={`${id}-vencimiento`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  placeholder="MM/AA"
                  value={formatearVencimiento(tarjeta.vencimiento)}
                  onChange={(e) =>
                    cambiar("vencimiento", soloDigitos(e.target.value, 4))
                  }
                  className={`${campo} tabular-nums`}
                  {...atributosDeError("vencimiento")}
                />
                {error("vencimiento")}
              </div>
              <div>
                <label htmlFor={`${id}-codigo`} className={etiqueta}>
                  Código de seguridad
                </label>
                <input
                  id={`${id}-codigo`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  placeholder={marca === "amex" ? "4 números" : "3 números"}
                  value={tarjeta.codigo}
                  onFocus={() => setDorso(marca !== "amex")}
                  onBlur={() => setDorso(false)}
                  onChange={(e) =>
                    cambiar(
                      "codigo",
                      soloDigitos(e.target.value, largoCodigo(marca)),
                    )
                  }
                  className={`${campo} tabular-nums`}
                  {...atributosDeError("codigo")}
                />
                {error("codigo")}
              </div>
            </div>

            <div>
              <label htmlFor={`${id}-dni`} className={etiqueta}>
                DNI del titular
              </label>
              <input
                id={`${id}-dni`}
                type="text"
                inputMode="numeric"
                placeholder="Sin puntos"
                value={tarjeta.dni}
                onChange={(e) => cambiar("dni", soloDigitos(e.target.value, 8))}
                className={`${campo} tabular-nums`}
                {...atributosDeError("dni")}
              />
              {error("dni")}
            </div>

            <div>
              <label htmlFor={`${id}-cuotas`} className={etiqueta}>
                Cuotas
              </label>
              <select
                id={`${id}-cuotas`}
                value={tarjeta.cuotas}
                onChange={(e) => cambiar("cuotas", e.target.value)}
                className={`${campo} desplegable pr-11 tabular-nums`}
              >
                {CUOTAS.map((n) => (
                  <option key={n} value={n}>
                    {n === 1
                      ? `1 pago de ${precio(pedido.total)}`
                      : `${n} cuotas de ${precio(pedido.total / n)}`}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[0.875rem] text-tinta-2">
                Las cuotas y su interés los define la pasarela que se elija.
              </p>
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={procesando}
            className="boton boton-rojo w-full"
          >
            {procesando ? (
              <>
                <span
                  aria-hidden
                  className="size-4 animate-spin rounded-full border-2 border-white/35 border-t-white motion-reduce:animate-none"
                />
                Procesando el pago…
              </>
            ) : (
              <>
                <IconoCandado className="size-5" />
                Pagar {precio(pedido.total)}
              </>
            )}
          </button>
          <p aria-live="polite" className="sr-only">
            {procesando ? "Procesando el pago, no cierres esta página." : ""}
          </p>

          <div className="rounded-xl p-4 text-[0.9375rem] shadow-[inset_0_0_0_1.5px_var(--color-linea)]">
            <p className="font-semibold">Tarjetas para probar</p>
            <p className="mt-1 text-tinta-2">
              Cualquier tarjeta con un número válido se aprueba. Para ver un
              rechazo, usá la de prueba.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={procesando}
                onClick={() => usarDePrueba("aprobada")}
                className="boton boton-linea boton-chico"
              >
                Completar con una que se aprueba
              </button>
              <button
                type="button"
                disabled={procesando}
                onClick={() => usarDePrueba("rechazada")}
                className="boton boton-linea boton-chico"
              >
                Completar con una que se rechaza
              </button>
            </div>
          </div>
        </form>
      </div>

      <ResumenDelPedido pedido={pedido} />
    </div>
  );
}

function AvisoDeMuestra() {
  return (
    <p className="flex gap-3 rounded-xl bg-aviso/10 p-4 text-[0.9375rem] shadow-[inset_0_0_0_1.5px_rgb(232_180_76/0.45)]">
      <IconoAlerta className="mt-0.5 size-5 shrink-0 text-aviso" />
      <span>
        <strong className="font-semibold">Pago de muestra.</strong>{" "}
        <span className="text-tinta-2">
          No se cobra nada ni se conecta con ningún banco: es para ver cómo va a
          quedar pagar en la tienda.
        </span>
      </span>
    </p>
  );
}

/** La tarjeta dibujada, que se da vuelta al escribir el código de seguridad. */
function VistaTarjeta({
  tarjeta,
  marca,
  dorso,
}: {
  tarjeta: Tarjeta;
  marca: Marca;
  dorso: boolean;
}) {
  const numero = formatearNumero(
    tarjeta.numero.padEnd(largoNumero(marca), "•"),
  );
  return (
    <div
      className="tarjeta mt-8 w-full max-w-[22rem]"
      data-dorso={dorso}
      aria-hidden
    >
      <div className="tarjeta-giro aspect-[1.586] w-full">
        <div className="tarjeta-cara tarjeta-frente flex flex-col justify-between overflow-hidden rounded-2xl bg-[radial-gradient(120%_90%_at_100%_0%,rgb(229_38_43/0.55),transparent_60%),linear-gradient(135deg,#1d2026,#0c0d10)] p-5 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.9),inset_0_0_0_1px_rgb(255_255_255/0.08)]">
          <div className="flex items-start justify-between">
            <span className="h-7 w-10 rounded-md bg-[linear-gradient(135deg,#d9d4c7,#8f8a7e)] opacity-90" />
            <span className="text-[0.9375rem] font-bold tracking-wide text-tinta">
              {marca ? (
                NOMBRE_MARCA[marca]
              ) : (
                <IconoTarjeta className="size-6 text-tinta-2" />
              )}
            </span>
          </div>
          <p className="font-mono text-[clamp(1rem,0.7rem+1.4vw,1.2rem)] tracking-[0.08em] text-tinta tabular-nums">
            {numero}
          </p>
          <div className="flex items-end justify-between gap-4 text-[0.6875rem] tracking-wider text-tinta-2 uppercase">
            <span className="min-w-0">
              Titular
              <span className="mt-0.5 block truncate text-[0.875rem] font-semibold tracking-wide text-tinta">
                {tarjeta.nombre || "Nombre y apellido"}
              </span>
            </span>
            <span className="shrink-0 text-right">
              Vence
              <span className="mt-0.5 block text-[0.875rem] font-semibold text-tinta tabular-nums">
                {tarjeta.vencimiento
                  ? formatearVencimiento(tarjeta.vencimiento)
                  : "MM/AA"}
              </span>
            </span>
          </div>
        </div>
        <div className="tarjeta-cara tarjeta-dorso overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#1d2026,#0c0d10)] shadow-[0_18px_40px_-18px_rgb(0_0_0/0.9),inset_0_0_0_1px_rgb(255_255_255/0.08)]">
          <div className="mt-6 h-11 bg-black/80" />
          <div className="mx-5 mt-5 flex items-center justify-end rounded-md bg-[repeating-linear-gradient(135deg,#e9e5dc_0_6px,#dcd7cb_6px_12px)] px-3 py-2">
            <span className="font-mono text-[0.9375rem] font-semibold text-black tabular-nums">
              {tarjeta.codigo.padEnd(largoCodigo(marca), "•")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ResumenDelPedido({ pedido }: { pedido: PedidoAPagar }) {
  const piezas = pedido.items.reduce((n, i) => n + i.cantidad, 0);
  return (
    <aside className="order-first h-fit rounded-2xl bg-panel p-6 lg:sticky lg:top-[calc(var(--alto-header)+1.5rem)] lg:order-none lg:p-8">
      <h2 className="titular titular-m">Tu pedido</h2>
      <ul className="mt-5 flex flex-col gap-4">
        {pedido.items.map((item) => (
          <li
            key={item.clave}
            className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3.5"
          >
            <span className="relative block size-14 rounded-lg bg-fondo">
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura ya optimizada */}
              <img
                src={item.foto}
                alt=""
                className="size-full rounded-lg object-cover"
              />
              {item.cantidad > 1 && (
                <span className="absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full bg-tinta px-1 text-[0.75rem] font-bold text-fondo tabular-nums">
                  {item.cantidad}
                </span>
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">
                {item.nombre}
              </span>
              {item.variante && (
                <span className="block truncate text-[0.875rem] text-tinta-2">
                  {item.variante}
                </span>
              )}
            </span>
            <span className="font-semibold tabular-nums">
              {precio(item.precio * item.cantidad)}
            </span>
          </li>
        ))}
      </ul>
      <dl className="mt-6 flex flex-col gap-2.5 border-t border-linea pt-5 text-[0.9375rem]">
        <div className="flex justify-between gap-4">
          <dt className="text-tinta-2">
            {piezas} {piezas === 1 ? "pieza" : "piezas"}
          </dt>
          <dd className="tabular-nums">{precio(pedido.total)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-tinta-2">
            {pedido.entrega === "envio" ? "Envío" : "Retiro"}
          </dt>
          <dd className="text-right text-tinta-2">
            {pedido.entrega === "envio" ? "A coordinar" : "Gratis"}
          </dd>
        </div>
        <div className="mt-1 flex justify-between gap-4 text-[1.125rem] font-semibold">
          <dt>Total</dt>
          <dd className="tabular-nums">{precio(pedido.total)}</dd>
        </div>
      </dl>
      <p className="mt-5 flex items-center gap-2 text-[0.875rem] text-tinta-2">
        <IconoCandado className="size-4 shrink-0" />A nombre de {pedido.nombre}
      </p>
    </aside>
  );
}

function PagoAprobado({ resultado }: { resultado: Resultado }) {
  const { pedido, marca, ultimos, cuotas } = resultado;
  return (
    <div className="max-w-xl" role="status">
      <span className="pago-ok grid size-16 place-items-center rounded-full bg-ok text-fondo">
        <IconoTilde className="size-9" />
      </span>
      <h1
        className="entra titular titular-xl mt-6"
        style={{ "--orden": 1 } as React.CSSProperties}
      >
        ¡Pago aprobado!
      </h1>
      <p
        className="entra mt-3 text-lg text-tinta-2"
        style={{ "--orden": 2 } as React.CSSProperties}
      >
        Gracias, {pedido.nombre.split(" ")[0]}. Ya empezamos con tu pedido y te
        escribimos por WhatsApp para coordinar{" "}
        {pedido.entrega === "envio" ? "el envío" : "el retiro"}.
      </p>
      <dl
        className="entra mt-8 flex flex-col gap-3 rounded-2xl bg-panel p-6 text-[0.9375rem]"
        style={{ "--orden": 3 } as React.CSSProperties}
      >
        <div className="flex justify-between gap-4">
          <dt className="text-tinta-2">Pagaste</dt>
          <dd className="font-semibold tabular-nums">{precio(pedido.total)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-tinta-2">Con</dt>
          <dd className="text-right">
            {marca ? NOMBRE_MARCA[marca] : "Tarjeta"} terminada en {ultimos}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-tinta-2">En</dt>
          <dd className="tabular-nums">
            {cuotas === 1
              ? "1 pago"
              : `${cuotas} cuotas de ${precio(pedido.total / cuotas)}`}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-tinta-2">Entrega</dt>
          <dd className="text-right">
            {pedido.entrega === "envio"
              ? "Envío a coordinar"
              : "Retiro en persona"}
          </dd>
        </div>
      </dl>
      <p
        className="entra mt-5 text-[0.875rem] text-tinta-2"
        style={{ "--orden": 4 } as React.CSSProperties}
      >
        Esto fue un pago de muestra: no se cobró nada y el pedido no quedó
        guardado.
      </p>
      <div
        className="entra mt-7 flex flex-col gap-3 xs:flex-row"
        style={{ "--orden": 5 } as React.CSSProperties}
      >
        <Link href="/catalogo" className="boton boton-rojo">
          Seguir mirando
        </Link>
        <Link href="/" className="boton boton-linea">
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
