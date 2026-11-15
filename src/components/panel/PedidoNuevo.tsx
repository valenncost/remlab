"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconoCerrar } from "@/components/sitio/Iconos";
import { precio } from "@/lib/formato";
import { base, sacar } from "@/lib/panel/base";
import { cargarCatalogo, type CatalogoPanel } from "@/lib/panel/catalogo";
import { leerPesos } from "@/lib/panel/formato";
import type { FilaProducto } from "@/lib/tienda-base";
import { IconoIzquierda } from "./Iconos";
import { Miniatura } from "./pedidos-ui";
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
} from "./ui";

interface Linea {
  clave: number;
  producto: FilaProducto;
  color: string;
  opcion: string;
  cantidad: string;
  precio: string;
}

export function PedidoNuevo() {
  const { datos, error, recargar } = useConsulta("catalogo-pedido", cargarCatalogo);
  return (
    <>
      <Link prefetch={false}
        href="/panel/pedidos"
        className="enlace inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium text-tinta-2 hover:text-tinta"
      >
        <IconoIzquierda className="size-4.5" /> Pedidos
      </Link>
      <div className="mt-2">
        <TituloPagina
          titulo="Cargar un pedido"
          detalle="Para ventas que llegaron por WhatsApp, Instagram o en persona."
        />
      </div>
      <div className="mt-6">
        {error && !datos ? (
          <ErrorDeCarga mensaje={error} reintentar={recargar} />
        ) : !datos ? (
          <Cargando />
        ) : (
          <Formulario catalogo={datos} />
        )}
      </div>
    </>
  );
}

function Formulario({ catalogo }: { catalogo: CatalogoPanel }) {
  const router = useRouter();
  const { avisar, avisarError } = useInterfaz();
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [siguiente, setSiguiente] = useState(1);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [entrega, setEntrega] = useState<"envio" | "retiro">("retiro");
  const [direccion, setDireccion] = useState("");
  const [nota, setNota] = useState("");
  const [envio, setEnvio] = useState("");
  const [descuento, setDescuento] = useState("");
  const [errorNombre, setErrorNombre] = useState("");
  const [guardando, setGuardando] = useState(false);

  const nombreColor = (id: string) => catalogo.filamentos.find((f) => f.id === id)?.nombre ?? id;

  const sumar = (id: string) => {
    const producto = catalogo.productos.find((p) => p.id === id);
    if (!producto) return;
    setLineas((l) => [
      ...l,
      {
        clave: siguiente,
        producto,
        color: producto.color_modo === "elegir" && producto.colores.length > 1 ? producto.colores[0] : "",
        opcion: producto.opcion?.valores[0]?.id ?? "",
        cantidad: "1",
        precio: producto.precio === null ? "" : String(producto.precio),
      },
    ]);
    setSiguiente((n) => n + 1);
  };

  const cambiar = (clave: number, cambios: Partial<Linea>) =>
    setLineas((l) => l.map((linea) => (linea.clave === clave ? { ...linea, ...cambios } : linea)));

  const subtotal = lineas.reduce((s, l) => s + (leerPesos(l.precio) ?? 0) * (Number(l.cantidad) || 0), 0);
  const total = Math.max(0, subtotal + (leerPesos(envio) ?? 0) - (leerPesos(descuento) ?? 0));
  const sinPrecio = lineas.some((l) => leerPesos(l.precio) === null);
  const cantidadMala = lineas.some((l) => !(Number(l.cantidad) >= 1 && Number(l.cantidad) <= 99));

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    if (nombre.trim().length < 2) {
      setErrorNombre("Escribí el nombre del cliente.");
      document.getElementById("pedido-nombre")?.focus();
      return;
    }
    if (!lineas.length) return avisarError("Agregá al menos una pieza al pedido.");
    if (sinPrecio) return avisarError("Hay piezas sin precio: escribí cuánto se cobra cada una.");
    if (cantidadMala) return avisarError("Las cantidades tienen que estar entre 1 y 99.");

    setGuardando(true);
    try {
      const creado = await sacar<{ numero: number }>(
        base().rpc("crear_pedido", {
          datos: {
            nombre: nombre.trim(),
            telefono: telefono.trim(),
            entrega,
            direccion: entrega === "envio" ? direccion.trim() : "",
            nota: nota.trim(),
            costo_envio: leerPesos(envio) ?? 0,
            descuento: leerPesos(descuento) ?? 0,
            items: lineas.map((l) => ({
              slug: l.producto.slug,
              color: l.color,
              opcion: l.opcion,
              cantidad: Number(l.cantidad),
              precio: leerPesos(l.precio),
            })),
          },
        }),
      );
      avisar(`Pedido #${creado.numero} cargado.`);
      router.replace(`/panel/pedidos/detalle?n=${creado.numero}`);
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} noValidate className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
      <div className="flex flex-col gap-5">
        <Tarjeta titulo="Piezas">
          {lineas.length > 0 && (
            <ul className="mb-4 flex flex-col">
              {lineas.map((l) => {
                const conColor = l.producto.color_modo === "elegir" && l.producto.colores.length > 1;
                return (
                  <li key={l.clave} className="border-b border-linea py-4 first:pt-0">
                    <div className="flex items-center gap-3">
                      <Miniatura src={l.producto.fotos[0]?.mini} className="size-12" />
                      <p className="min-w-0 flex-1 font-medium">{l.producto.nombre}</p>
                      <button
                        type="button"
                        aria-label={`Quitar ${l.producto.nombre} del pedido`}
                        onClick={() => setLineas((lista) => lista.filter((x) => x.clave !== l.clave))}
                        className="-mr-2 grid size-11 shrink-0 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 hover:text-tinta active:scale-[0.9]"
                      >
                        <IconoCerrar className="size-5" />
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {conColor && (
                        <Campo etiqueta="Color">
                          <select
                            value={l.color}
                            onChange={(e) => cambiar(l.clave, { color: e.target.value })}
                            className={desplegable}
                          >
                            {l.producto.colores.map((c) => (
                              <option key={c} value={c}>
                                {nombreColor(c)}
                              </option>
                            ))}
                          </select>
                        </Campo>
                      )}
                      {l.producto.opcion && (
                        <Campo etiqueta={l.producto.opcion.nombre}>
                          <select
                            value={l.opcion}
                            onChange={(e) => cambiar(l.clave, { opcion: e.target.value })}
                            className={desplegable}
                          >
                            {l.producto.opcion.valores.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.nombre}
                              </option>
                            ))}
                          </select>
                        </Campo>
                      )}
                      <Campo etiqueta="Cantidad">
                        <input
                          value={l.cantidad}
                          inputMode="numeric"
                          maxLength={2}
                          onChange={(e) => cambiar(l.clave, { cantidad: e.target.value.replace(/\D/g, "") })}
                          className={campo}
                        />
                      </Campo>
                      <Campo etiqueta="Precio c/u">
                        <input
                          value={l.precio}
                          inputMode="numeric"
                          placeholder="$"
                          aria-invalid={leerPesos(l.precio) === null ? true : undefined}
                          onChange={(e) => cambiar(l.clave, { precio: e.target.value.replace(/[^\d.]/g, "") })}
                          className={campo}
                        />
                      </Campo>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <Campo etiqueta={lineas.length ? "Agregar otra pieza" : "Agregar una pieza"}>
            <select
              value=""
              onChange={(e) => sumar(e.target.value)}
              className={desplegable}
            >
              <option value="">Elegir del catálogo…</option>
              {catalogo.productos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                  {p.precio === null ? " (sin precio)" : ` · ${precio(p.precio)}`}
                </option>
              ))}
            </select>
          </Campo>
        </Tarjeta>

        <Tarjeta titulo="Cliente y entrega">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre" error={errorNombre || undefined}>
              <input
                id="pedido-nombre"
                value={nombre}
                maxLength={80}
                autoComplete="off"
                aria-invalid={errorNombre ? true : undefined}
                onChange={(e) => {
                  setNombre(e.target.value);
                  setErrorNombre("");
                }}
                className={campo}
              />
            </Campo>
            <Campo etiqueta="WhatsApp" opcional>
              <input
                value={telefono}
                type="tel"
                inputMode="tel"
                maxLength={40}
                autoComplete="off"
                onChange={(e) => setTelefono(e.target.value)}
                className={campo}
              />
            </Campo>
          </div>
          <fieldset className="mt-4">
            <legend className="mb-1.5 text-[0.9375rem] font-medium">Entrega</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["retiro", "Retiro en persona"],
                  ["envio", "Envío"],
                ] as const
              ).map(([id, texto]) => (
                <label
                  key={id}
                  className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-3 text-center font-medium shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-shadow duration-150 has-checked:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta"
                >
                  <input
                    type="radio"
                    name="entrega"
                    checked={entrega === id}
                    onChange={() => setEntrega(id)}
                    className="sr-only"
                  />
                  {texto}
                </label>
              ))}
            </div>
          </fieldset>
          {entrega === "envio" && (
            <Campo etiqueta="Ciudad y dirección" opcional className="mt-4">
              <input value={direccion} maxLength={300} onChange={(e) => setDireccion(e.target.value)} className={campo} />
            </Campo>
          )}
          <Campo etiqueta="Aclaraciones" opcional className="mt-4">
            <textarea
              rows={2}
              maxLength={600}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              className={`${campo} resize-y`}
            />
          </Campo>
        </Tarjeta>
      </div>

      <Tarjeta titulo="Total" className="lg:sticky lg:top-6">
        <dl className="flex flex-col text-[0.9375rem]">
          <div className="flex items-center justify-between gap-4 py-2">
            <dt className="text-tinta-2">Subtotal</dt>
            <dd>{precio(subtotal)}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-1">
            <dt className="text-tinta-2">
              <label htmlFor="nuevo-envio">Envío</label>
            </dt>
            <dd>
              <input
                id="nuevo-envio"
                value={envio}
                inputMode="numeric"
                placeholder="$ 0"
                onChange={(e) => setEnvio(e.target.value.replace(/[^\d.]/g, ""))}
                className={`${campo} w-32 text-right`}
              />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-1">
            <dt className="text-tinta-2">
              <label htmlFor="nuevo-descuento">Descuento</label>
            </dt>
            <dd>
              <input
                id="nuevo-descuento"
                value={descuento}
                inputMode="numeric"
                placeholder="$ 0"
                onChange={(e) => setDescuento(e.target.value.replace(/[^\d.]/g, ""))}
                className={`${campo} w-32 text-right`}
              />
            </dd>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-linea pt-4">
            <dt className="text-base font-semibold">Total</dt>
            <dd className="text-2xl font-bold">{precio(total)}</dd>
          </div>
        </dl>
        <button type="submit" disabled={guardando} className="boton boton-rojo mt-5 w-full">
          {guardando ? "Guardando…" : "Guardar el pedido"}
        </button>
        <p className="mt-3 text-[0.875rem] text-tinta-2">
          Entra como pedido nuevo. Después le cambiás el estado y el cobro desde su página.
        </p>
      </Tarjeta>
    </form>
  );
}
