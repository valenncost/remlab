"use client";

import { useEffect, useState } from "react";
import { IconoBasura, IconoCerrar } from "@/components/sitio/Iconos";
import { avisarALaTienda, base, sacar } from "@/lib/panel/base";
import type { FilaCategoria, FilaFilamento } from "@/lib/panel/catalogo";
import { aSlug, leerPesos } from "@/lib/panel/formato";
import { completarNegocio } from "@/lib/tienda-base";
import type { Negocio } from "@/lib/tipos";
import { AppYAvisos } from "./App";
import { PagosConTarjeta } from "./PagosConTarjeta";
import { IconoAbajo, IconoArriba } from "./Iconos";
import { useSesion, useUsuario } from "./Sesion";
import {
  Campo,
  Cargando,
  ErrorDeCarga,
  Interruptor,
  Tarjeta,
  TituloPagina,
  campo,
  useConsulta,
  useInterfaz,
} from "./ui";

interface Usuario {
  email: string;
  nombre: string;
  /** Los dueños son los únicos que suman o quitan gente. */
  duenio: boolean;
}

interface DatosAjustes {
  negocio: Negocio;
  modelosProvisorios: boolean;
  direccionRetiro: string;
  categorias: FilaCategoria[];
  filamentos: FilaFilamento[];
  usuarios: Usuario[];
}

async function cargarAjustes(): Promise<DatosAjustes> {
  const b = base();
  const [ajustes, privados, categorias, filamentos, usuarios] = await Promise.all([
    sacar<{ id: string; valor: unknown }[]>(b.from("ajustes").select("id,valor")),
    sacar<{ valor: { direccion?: string } }[]>(b.from("ajustes_privados").select("valor").eq("id", "retiro")),
    sacar<FilaCategoria[]>(b.from("categorias").select("id,nombre,orden").order("orden").order("nombre")),
    sacar<FilaFilamento[]>(b.from("filamentos").select("id,nombre,hex,orden").order("orden").order("nombre")),
    sacar<Usuario[]>(b.from("panel_usuarios").select("email,nombre,duenio").order("creado")),
  ]);
  const opciones = ajustes.find((a) => a.id === "tienda")?.valor as { modelosProvisorios?: boolean } | undefined;
  return {
    negocio: completarNegocio(ajustes.find((a) => a.id === "negocio")?.valor as Partial<Negocio> | undefined),
    modelosProvisorios: opciones?.modelosProvisorios ?? true,
    direccionRetiro: privados[0]?.valor?.direccion ?? "",
    categorias,
    filamentos,
    usuarios,
  };
}

const SECCIONES = [
  ["negocio", "Negocio"],
  ["envios", "Envíos y retiro"],
  ["pagos", "Pagos"],
  ["tarjeta", "Tarjeta"],
  ["medida", "A medida"],
  ["categorias", "Categorías"],
  ["colores", "Colores"],
  ["usuarios", "Usuarios"],
  ["app", "App y avisos"],
] as const;

export function Ajustes() {
  const { datos, error, recargar } = useConsulta("ajustes", cargarAjustes);

  return (
    <>
      <TituloPagina titulo="Ajustes" detalle="Los datos del negocio que muestra la tienda y quién entra al panel." />
      <nav aria-label="Secciones de ajustes" className="-mx-4 mt-5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {SECCIONES.map(([id, nombre]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="inline-flex min-h-11 items-center rounded-full px-4 text-[0.9375rem] font-medium whitespace-nowrap text-tinta-2 shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-[color,box-shadow] duration-150 hover:text-tinta hover:shadow-[inset_0_0_0_1.5px_var(--color-tinta-2)]"
              >
                {nombre}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-6">
        {error && !datos ? (
          <ErrorDeCarga mensaje={error} reintentar={recargar} />
        ) : !datos ? (
          <Cargando />
        ) : (
          <div className="flex flex-col gap-5">
            <DatosDelNegocio datos={datos} alGuardar={recargar} />
            <PagosConTarjeta />
            <Categorias iniciales={datos.categorias} />
            <Colores iniciales={datos.filamentos} />
            <Usuarios iniciales={datos.usuarios} />
            <div id="app" className="scroll-mt-20">
              <AppYAvisos />
            </div>
            <Cuenta />
          </div>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Datos del negocio (un solo formulario con su barra de guardado)     */
/* ------------------------------------------------------------------ */

interface Borrador {
  negocio: Negocio;
  modelosProvisorios: boolean;
  direccionRetiro: string;
  /** Las listas se escriben una por renglón. */
  hacen: string;
  cotizanPor: string;
  desde: string;
}

const aBorrador = (d: DatosAjustes): Borrador => ({
  negocio: d.negocio,
  modelosProvisorios: d.modelosProvisorios,
  direccionRetiro: d.direccionRetiro,
  hacen: d.negocio.personalizados.hacen.join("\n"),
  cotizanPor: d.negocio.personalizados.cotizanPor.join("\n"),
  desde: String(d.negocio.personalizados.desde),
});

const renglones = (texto: string) =>
  texto
    .split("\n")
    .map((r) => r.trim())
    .filter(Boolean);

function DatosDelNegocio({ datos, alGuardar }: { datos: DatosAjustes; alGuardar: () => void }) {
  const { avisar, avisarError } = useInterfaz();
  const [inicial, setInicial] = useState(() => aBorrador(datos));
  const [b, setB] = useState(inicial);
  const [guardando, setGuardando] = useState(false);
  const cambios = JSON.stringify(b) !== JSON.stringify(inicial);
  const n = b.negocio;

  useEffect(() => {
    if (!cambios) return;
    const avisarSalida = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisarSalida);
    return () => window.removeEventListener("beforeunload", avisarSalida);
  }, [cambios]);

  const poner = (cambio: Partial<Negocio>) => setB((v) => ({ ...v, negocio: { ...v.negocio, ...cambio } }));
  const texto = (clave: "nombre" | "frase" | "descripcion" | "nosotros" | "atencion" | "whatsappVisible" | "instagram" | "mail" | "cambios") => ({
    value: n[clave],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => poner({ [clave]: e.target.value }),
    className: campo,
  });

  const guardar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    const whatsapp = n.whatsapp.replace(/\D/g, "");
    if (n.nombre.trim().length < 2) return avisarError("El nombre del negocio no puede quedar vacío.");
    if (whatsapp.length < 10) {
      return avisarError("Escribí el WhatsApp completo, con código de país y de área. Ejemplo: 5492914712174.");
    }
    const hacen = renglones(b.hacen);
    if (hacen.length < 2) return avisarError("En “Qué hacen” escribí al menos dos renglones.");

    const negocio: Negocio = {
      ...n,
      nombre: n.nombre.trim(),
      frase: n.frase.trim(),
      whatsapp,
      instagram: n.instagram.trim().replace(/^@/, ""),
      mail: n.mail.trim(),
      mediosDePago: n.mediosDePago
        .map((m) => ({ nombre: m.nombre.trim(), ...(m.nota?.trim() ? { nota: m.nota.trim() } : {}) }))
        .filter((m) => m.nombre),
      transferencia: {
        descuento: n.transferencia.descuento,
        alias: n.transferencia.alias.trim(),
        cbu: n.transferencia.cbu.replace(/\s/g, ""),
        titular: n.transferencia.titular.trim(),
        banco: n.transferencia.banco.trim(),
      },
      personalizados: {
        hacen,
        cotizanPor: renglones(b.cotizanPor),
        desde: leerPesos(b.desde) ?? 0,
        entrega: n.personalizados.entrega.trim(),
      },
    };

    setGuardando(true);
    try {
      const bd = base();
      await sacar(
        bd.from("ajustes").upsert([
          { id: "negocio", valor: negocio },
          { id: "tienda", valor: { modelosProvisorios: b.modelosProvisorios } },
        ]),
      );
      await sacar(
        bd.from("ajustes_privados").upsert({ id: "retiro", valor: { direccion: b.direccionRetiro.trim() } }),
      );
      await avisarALaTienda();
      const nuevo = { ...b, negocio, direccionRetiro: b.direccionRetiro.trim() };
      setInicial(nuevo);
      setB(nuevo);
      avisar("Ajustes guardados.");
      alGuardar();
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} noValidate className="flex flex-col gap-5">
      <div id="negocio" className="scroll-mt-20">
        <Tarjeta titulo="Negocio">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre">
              <input maxLength={40} {...texto("nombre")} />
            </Campo>
            <Campo etiqueta="Frase" ayuda="Va en el inicio y en el pie de la tienda.">
              <input maxLength={80} {...texto("frase")} />
            </Campo>
            <Campo etiqueta="Descripción" ayuda="La usa Google y el pie de la tienda." className="sm:col-span-2">
              <textarea rows={2} maxLength={300} {...texto("descripcion")} className={`${campo} resize-y`} />
            </Campo>
            <Campo
              etiqueta="Nosotros"
              ayuda={`${n.nosotros.length} de 450 caracteres. Se ve al final del inicio, antes del pie.`}
              className="sm:col-span-2"
            >
              <textarea rows={4} maxLength={450} {...texto("nosotros")} className={`${campo} resize-y`} />
            </Campo>
            <Campo etiqueta="Atención" ayuda="Ejemplo: Atención por WhatsApp, 24 hs">
              <input maxLength={80} {...texto("atencion")} />
            </Campo>
            <Campo etiqueta="Mail">
              <input type="email" inputMode="email" autoCapitalize="none" maxLength={120} {...texto("mail")} />
            </Campo>
            <Campo etiqueta="WhatsApp para los links" ayuda="Solo números, con código de país y el 9: 5492914712174">
              <input
                inputMode="numeric"
                maxLength={20}
                value={n.whatsapp}
                onChange={(e) => poner({ whatsapp: e.target.value.replace(/[^\d]/g, "") })}
                className={campo}
              />
            </Campo>
            <Campo etiqueta="WhatsApp como se muestra" ayuda="Ejemplo: +54 9 291 471-2174">
              <input maxLength={30} {...texto("whatsappVisible")} />
            </Campo>
            <Campo etiqueta="Instagram" ayuda="El usuario, sin @.">
              <input autoCapitalize="none" maxLength={40} {...texto("instagram")} />
            </Campo>
          </div>
          <div className="mt-5 flex items-center justify-between gap-4 border-t border-linea pt-4">
            <div>
              <p className="font-medium">Avisar que los modelos 3D son de referencia</p>
              <p className="text-[0.875rem] text-tinta-2">
                Muestra una aclaración debajo del 3D de cada pieza. Apagalo cuando estén los modelos reales.
              </p>
            </div>
            <Interruptor
              activo={b.modelosProvisorios}
              alCambiar={(v) => setB((x) => ({ ...x, modelosProvisorios: v }))}
              etiqueta="Avisar que los modelos 3D son de referencia"
            />
          </div>
        </Tarjeta>
      </div>

      <div id="envios" className="scroll-mt-20">
        <Tarjeta titulo="Envíos y retiro">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Empresa de envíos">
              <input
                maxLength={40}
                value={n.envios.empresa}
                onChange={(e) => poner({ envios: { ...n.envios, empresa: e.target.value } })}
                className={campo}
              />
            </Campo>
            <Campo etiqueta="Costo del envío" ayuda="El texto que ve el cliente.">
              <input
                maxLength={80}
                value={n.envios.costo}
                onChange={(e) => poner({ envios: { ...n.envios, costo: e.target.value } })}
                className={campo}
              />
            </Campo>
            <Campo etiqueta="A dónde llegan los envíos" className="sm:col-span-2">
              <input
                maxLength={160}
                value={n.envios.alcance}
                onChange={(e) => poner({ envios: { ...n.envios, alcance: e.target.value } })}
                className={campo}
              />
            </Campo>
            <Campo etiqueta="Retiro, como lo ve el cliente" ayuda="Sin la dirección exacta.">
              <input
                maxLength={60}
                value={n.retiro.publico}
                onChange={(e) => poner({ retiro: { ...n.retiro, publico: e.target.value } })}
                className={campo}
              />
            </Campo>
            <Campo etiqueta="Costo del retiro">
              <input
                maxLength={40}
                value={n.retiro.costo}
                onChange={(e) => poner({ retiro: { ...n.retiro, costo: e.target.value } })}
                className={campo}
              />
            </Campo>
            <Campo
              etiqueta="Dirección exacta del retiro (privada)"
              ayuda="No se publica en la tienda. Solo aparece en el mensaje de “pedido listo para retirar” que mandás desde el panel."
              className="sm:col-span-2"
            >
              <input
                maxLength={200}
                autoComplete="off"
                value={b.direccionRetiro}
                onChange={(e) => setB((x) => ({ ...x, direccionRetiro: e.target.value }))}
                className={campo}
              />
            </Campo>
          </div>
        </Tarjeta>
      </div>

      <div id="pagos" className="scroll-mt-20">
        <Tarjeta titulo="Pagos y cambios">
          <p className="mb-1.5 text-[0.9375rem] font-medium">Medios de pago</p>
          <ul className="flex flex-col gap-2">
            {n.mediosDePago.map((medio, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] gap-2">
                <input
                  value={medio.nombre}
                  maxLength={40}
                  placeholder="Nombre"
                  aria-label={`Medio de pago ${i + 1}`}
                  onChange={(e) =>
                    poner({ mediosDePago: n.mediosDePago.map((m, x) => (x === i ? { ...m, nombre: e.target.value } : m)) })
                  }
                  className={campo}
                />
                <input
                  value={medio.nota ?? ""}
                  maxLength={80}
                  placeholder="Aclaración (opcional)"
                  aria-label={`Aclaración del medio de pago ${i + 1}`}
                  onChange={(e) =>
                    poner({ mediosDePago: n.mediosDePago.map((m, x) => (x === i ? { ...m, nota: e.target.value } : m)) })
                  }
                  className={campo}
                />
                <button
                  type="button"
                  aria-label={`Quitar el medio de pago ${i + 1}`}
                  onClick={() => poner({ mediosDePago: n.mediosDePago.filter((_, x) => x !== i) })}
                  className="grid size-11 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 hover:text-tinta active:scale-[0.9]"
                >
                  <IconoCerrar className="size-5" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => poner({ mediosDePago: [...n.mediosDePago, { nombre: "" }] })}
            className="boton boton-linea boton-chico mt-3"
          >
            Agregar un medio de pago
          </button>
          <div className="mt-6 border-t border-linea pt-5">
            <p className="font-semibold">Transferencia</p>
            <p className="mt-0.5 text-[0.9375rem] text-tinta-2">
              El cliente ve estos datos al hacer el pedido, con botones para copiarlos. El descuento lo calcula la base,
              sobre las piezas (no sobre el envío).
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Descuento por transferencia (%)" ayuda="0 si no hay descuento.">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={50}
                  value={String(n.transferencia.descuento)}
                  onChange={(e) =>
                    poner({
                      transferencia: {
                        ...n.transferencia,
                        descuento: Math.min(50, Math.max(0, Math.round(Number(e.target.value) || 0))),
                      },
                    })
                  }
                  className={campo}
                />
              </Campo>
              <Campo etiqueta="Alias">
                <input
                  value={n.transferencia.alias}
                  maxLength={40}
                  onChange={(e) => poner({ transferencia: { ...n.transferencia, alias: e.target.value } })}
                  className={campo}
                />
              </Campo>
              <Campo etiqueta="CBU o CVU">
                <input
                  value={n.transferencia.cbu}
                  inputMode="numeric"
                  maxLength={30}
                  onChange={(e) => poner({ transferencia: { ...n.transferencia, cbu: e.target.value } })}
                  className={campo}
                />
              </Campo>
              <Campo etiqueta="Titular de la cuenta">
                <input
                  value={n.transferencia.titular}
                  maxLength={80}
                  onChange={(e) => poner({ transferencia: { ...n.transferencia, titular: e.target.value } })}
                  className={campo}
                />
              </Campo>
              <Campo etiqueta="Banco o billetera" opcional>
                <input
                  value={n.transferencia.banco}
                  maxLength={60}
                  onChange={(e) => poner({ transferencia: { ...n.transferencia, banco: e.target.value } })}
                  className={campo}
                />
              </Campo>
            </div>
          </div>
          <Campo etiqueta="Cambios y devoluciones" className="mt-5">
            <textarea rows={2} maxLength={400} {...texto("cambios")} className={`${campo} resize-y`} />
          </Campo>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {(
              [
                ["titular", "Quién factura (nombre o razón social)"],
                ["cuit", "CUIT"],
                ["domicilio", "Domicilio legal"],
              ] as const
            ).map(([clave, etiqueta]) => (
              <Campo key={clave} etiqueta={etiqueta} ayuda={clave === "titular" ? "Los tres van en los términos." : undefined}>
                <input
                  maxLength={120}
                  value={n.legales[clave]}
                  onChange={(e) => poner({ legales: { ...n.legales, [clave]: e.target.value } })}
                  className={campo}
                />
              </Campo>
            ))}
          </div>
        </Tarjeta>
      </div>

      <div id="medida" className="scroll-mt-20">
        <Tarjeta titulo="Piezas a medida">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Qué hacen" ayuda="Una cosa por renglón. El último renglón cierra la lista (ej. “Y más”).">
              <textarea
                rows={4}
                value={b.hacen}
                onChange={(e) => setB((x) => ({ ...x, hacen: e.target.value }))}
                className={`${campo} resize-y`}
              />
            </Campo>
            <Campo etiqueta="Según qué se cotiza" ayuda="Una cosa por renglón.">
              <textarea
                rows={4}
                value={b.cotizanPor}
                onChange={(e) => setB((x) => ({ ...x, cotizanPor: e.target.value }))}
                className={`${campo} resize-y`}
              />
            </Campo>
            <Campo etiqueta="Precio desde">
              <span className="relative block">
                <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tinta-2">
                  $
                </span>
                <input
                  inputMode="numeric"
                  value={b.desde}
                  onChange={(e) => setB((x) => ({ ...x, desde: e.target.value.replace(/[^\d.]/g, "") }))}
                  className={`${campo} pl-7`}
                />
              </span>
            </Campo>
            <Campo etiqueta="Entrega" ayuda="Ejemplo: 5 a 7 días">
              <input
                maxLength={40}
                value={n.personalizados.entrega}
                onChange={(e) => poner({ personalizados: { ...n.personalizados, entrega: e.target.value } })}
                className={campo}
              />
            </Campo>
          </div>
        </Tarjeta>
      </div>

      {cambios && (
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 lg:bottom-0">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-panel-alto p-3 shadow-[inset_0_0_0_1.5px_var(--color-linea),0_-12px_32px_-12px_rgb(0_0_0/0.7)] lg:mb-4">
            <p className="px-1 text-[0.9375rem] text-tinta-2">Hay cambios sin guardar en los datos del negocio.</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setB(inicial)} disabled={guardando} className="boton boton-linea boton-chico">
                Descartar
              </button>
              <button type="submit" disabled={guardando} className="boton boton-rojo boton-chico">
                {guardando ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Categorías                                                          */
/* ------------------------------------------------------------------ */

function Categorias({ iniciales }: { iniciales: FilaCategoria[] }) {
  const { avisar, avisarError, confirmar } = useInterfaz();
  const [lista, setLista] = useState(iniciales);
  const [nueva, setNueva] = useState("");

  const fallar = (falla: unknown) => avisarError(falla instanceof Error ? falla.message : String(falla));

  const agregar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    const nombre = nueva.trim();
    const id = aSlug(nombre);
    if (!id) return avisarError("Escribí el nombre de la categoría.");
    if (lista.some((c) => c.id === id)) return avisarError("Ya hay una categoría con ese nombre.");
    const orden = Math.max(-1, ...lista.map((c) => c.orden)) + 1;
    try {
      await sacar(base().from("categorias").insert({ id, nombre, orden }));
      setLista((l) => [...l, { id, nombre, orden }]);
      setNueva("");
      await avisarALaTienda();
      avisar(`Categoría “${nombre}” creada.`);
    } catch (falla) {
      fallar(falla);
    }
  };

  const renombrar = async (categoria: FilaCategoria, nombre: string) => {
    if (!nombre || nombre === categoria.nombre) return;
    try {
      await sacar(base().from("categorias").update({ nombre }).eq("id", categoria.id));
      setLista((l) => l.map((c) => (c.id === categoria.id ? { ...c, nombre } : c)));
      await avisarALaTienda();
      avisar("Nombre guardado.");
    } catch (falla) {
      fallar(falla);
    }
  };

  const mover = async (indice: number, paso: -1 | 1) => {
    const otra = indice + paso;
    if (otra < 0 || otra >= lista.length) return;
    const nuevaLista = [...lista];
    [nuevaLista[indice], nuevaLista[otra]] = [nuevaLista[otra], nuevaLista[indice]];
    const conOrden = nuevaLista.map((c, i) => ({ ...c, orden: i }));
    setLista(conOrden);
    try {
      await sacar(base().from("categorias").upsert(conOrden));
      await avisarALaTienda();
    } catch (falla) {
      setLista(lista);
      fallar(falla);
    }
  };

  const borrar = async (categoria: FilaCategoria) => {
    const seguro = await confirmar({
      titulo: `¿Eliminar la categoría “${categoria.nombre}”?`,
      texto: "Solo se puede eliminar si no tiene piezas adentro.",
      accion: "Eliminar",
      peligro: true,
    });
    if (!seguro) return;
    try {
      await sacar(base().from("categorias").delete().eq("id", categoria.id));
      setLista((l) => l.filter((c) => c.id !== categoria.id));
      await avisarALaTienda();
      avisar("Categoría eliminada.");
    } catch (falla) {
      fallar(falla);
    }
  };

  const boton =
    "grid size-11 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 hover:text-tinta active:scale-[0.9] disabled:opacity-30";

  return (
    <div id="categorias" className="scroll-mt-20">
      <Tarjeta titulo="Categorías">
        <p className="-mt-2 mb-4 text-[0.9375rem] text-tinta-2">
          Son los filtros del catálogo, en este orden. Los cambios se guardan solos.
        </p>
        <ul className="flex flex-col gap-2">
          {lista.map((c, i) => (
            <li key={c.id} className="flex items-center gap-1">
              <input
                defaultValue={c.nombre}
                maxLength={40}
                aria-label={`Nombre de la categoría ${c.nombre}`}
                onBlur={(e) => void renombrar(c, e.target.value.trim())}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className={`${campo} mr-1`}
              />
              <button type="button" disabled={i === 0} onClick={() => void mover(i, -1)} aria-label={`Subir ${c.nombre}`} className={boton}>
                <IconoArriba className="size-5" />
              </button>
              <button
                type="button"
                disabled={i === lista.length - 1}
                onClick={() => void mover(i, 1)}
                aria-label={`Bajar ${c.nombre}`}
                className={boton}
              >
                <IconoAbajo className="size-5" />
              </button>
              <button type="button" onClick={() => void borrar(c)} aria-label={`Eliminar ${c.nombre}`} className={boton}>
                <IconoBasura className="size-5" />
              </button>
            </li>
          ))}
        </ul>
        <form onSubmit={agregar} className="mt-4 flex gap-2 border-t border-linea pt-4">
          <input
            value={nueva}
            maxLength={40}
            placeholder="Nueva categoría"
            aria-label="Nombre de la nueva categoría"
            onChange={(e) => setNueva(e.target.value)}
            className={campo}
          />
          <button type="submit" className="boton boton-linea boton-chico shrink-0">
            Agregar
          </button>
        </form>
      </Tarjeta>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Colores de filamento                                                */
/* ------------------------------------------------------------------ */

function Colores({ iniciales }: { iniciales: FilaFilamento[] }) {
  const { avisar, avisarError, confirmar } = useInterfaz();
  const [lista, setLista] = useState(iniciales);
  const [nuevo, setNuevo] = useState({ nombre: "", hex: "#e5262b" });

  const fallar = (falla: unknown) => avisarError(falla instanceof Error ? falla.message : String(falla));

  const guardar = async (color: FilaFilamento, cambios: Partial<FilaFilamento>) => {
    if (cambios.nombre !== undefined && (!cambios.nombre || cambios.nombre === color.nombre)) return;
    if (cambios.hex !== undefined && cambios.hex === color.hex) return;
    try {
      await sacar(base().from("filamentos").update(cambios).eq("id", color.id));
      setLista((l) => l.map((c) => (c.id === color.id ? { ...c, ...cambios } : c)));
      await avisarALaTienda();
      avisar("Color guardado.");
    } catch (falla) {
      fallar(falla);
    }
  };

  const agregar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    const nombre = nuevo.nombre.trim();
    const id = aSlug(nombre);
    if (!id) return avisarError("Escribí el nombre del color.");
    if (lista.some((c) => c.id === id)) return avisarError("Ya hay un color con ese nombre.");
    const fila = { id, nombre, hex: nuevo.hex, orden: Math.max(-1, ...lista.map((c) => c.orden)) + 1 };
    try {
      await sacar(base().from("filamentos").insert(fila));
      setLista((l) => [...l, fila]);
      setNuevo((n) => ({ ...n, nombre: "" }));
      await avisarALaTienda();
      avisar(`Color “${nombre}” creado.`);
    } catch (falla) {
      fallar(falla);
    }
  };

  const borrar = async (color: FilaFilamento) => {
    const seguro = await confirmar({
      titulo: `¿Eliminar el color “${color.nombre}”?`,
      texto: "Las piezas que lo tengan marcado dejan de mostrarlo.",
      accion: "Eliminar",
      peligro: true,
    });
    if (!seguro) return;
    try {
      await sacar(base().from("filamentos").delete().eq("id", color.id));
      setLista((l) => l.filter((c) => c.id !== color.id));
      await avisarALaTienda();
      avisar("Color eliminado.");
    } catch (falla) {
      fallar(falla);
    }
  };

  const muestra =
    "size-11 shrink-0 cursor-pointer rounded-lg bg-fondo p-1 shadow-[inset_0_0_0_1.5px_var(--color-linea)]";

  return (
    <div id="colores" className="scroll-mt-20">
      <Tarjeta titulo="Colores de filamento">
        <p className="-mt-2 mb-4 text-[0.9375rem] text-tinta-2">
          Los colores que se pueden marcar en cada pieza. Los cambios se guardan solos.
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {lista.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <input
                type="color"
                defaultValue={c.hex}
                aria-label={`Tono de ${c.nombre}`}
                onBlur={(e) => void guardar(c, { hex: e.target.value })}
                className={muestra}
              />
              <input
                defaultValue={c.nombre}
                maxLength={30}
                aria-label={`Nombre del color ${c.nombre}`}
                onBlur={(e) => void guardar(c, { nombre: e.target.value.trim() })}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className={campo}
              />
              <button
                type="button"
                onClick={() => void borrar(c)}
                aria-label={`Eliminar el color ${c.nombre}`}
                className="grid size-11 shrink-0 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 hover:text-tinta active:scale-[0.9]"
              >
                <IconoBasura className="size-5" />
              </button>
            </li>
          ))}
        </ul>
        <form onSubmit={agregar} className="mt-4 flex gap-2 border-t border-linea pt-4">
          <input
            type="color"
            value={nuevo.hex}
            aria-label="Tono del nuevo color"
            onChange={(e) => setNuevo((n) => ({ ...n, hex: e.target.value }))}
            className={muestra}
          />
          <input
            value={nuevo.nombre}
            maxLength={30}
            placeholder="Nuevo color"
            aria-label="Nombre del nuevo color"
            onChange={(e) => setNuevo((n) => ({ ...n, nombre: e.target.value }))}
            className={campo}
          />
          <button type="submit" className="boton boton-linea boton-chico shrink-0">
            Agregar
          </button>
        </form>
      </Tarjeta>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Usuarios del panel                                                  */
/* ------------------------------------------------------------------ */

function Usuarios({ iniciales }: { iniciales: Usuario[] }) {
  const yo = useUsuario();
  const { avisar, avisarError, confirmar } = useInterfaz();
  const [lista, setLista] = useState(iniciales);
  const [nuevo, setNuevo] = useState({ email: "", nombre: "" });
  const [ocupado, setOcupado] = useState(false);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);

  /** Habilita el mail (si hace falta) y trae un link de un solo uso para que elija su contraseña. */
  const pedirLink = async (email: string, nombre: string): Promise<boolean> => {
    setOcupado(true);
    try {
      const { data, error } = await base().functions.invoke<{ llave: string; tipo: string }>("accesos", {
        body: { email, nombre },
      });
      if (error || !data?.llave) {
        const respuesta = (error as { context?: Response } | null)?.context;
        const detalle = (await respuesta?.json?.().catch(() => null)) as { error?: string } | null;
        throw new Error(detalle?.error ?? "No se pudo crear el link. Probá de nuevo.");
      }
      setLink({ email, url: `${window.location.origin}/panel#acceso=${data.llave}&tipo=${data.tipo}` });
      return true;
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const agregar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    const email = nuevo.email.trim().toLowerCase();
    const nombre = nuevo.nombre.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return avisarError("Escribí el mail completo de la persona.");
    if (lista.some((u) => u.email === email)) return avisarError("Ese mail ya tiene acceso.");
    if (await pedirLink(email, nombre)) {
      setLista((l) => [...l, { email, nombre, duenio: false }]);
      setNuevo({ email: "", nombre: "" });
      avisar(`${email} ya tiene acceso. Pasale el link.`);
    }
  };

  const quitar = async (usuario: Usuario) => {
    const seguro = await confirmar({
      titulo: `¿Quitarle el acceso a ${usuario.email}?`,
      texto: "Deja de poder entrar al panel. Lo podés volver a sumar cuando quieras.",
      accion: "Quitar el acceso",
      peligro: true,
    });
    if (!seguro) return;
    try {
      await sacar(base().from("panel_usuarios").delete().eq("email", usuario.email));
      setLista((l) => l.filter((u) => u.email !== usuario.email));
      setLink((l) => (l?.email === usuario.email ? null : l));
      avisar("Acceso quitado.");
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    }
  };

  return (
    <div id="usuarios" className="scroll-mt-20">
      <Tarjeta titulo="Usuarios del panel">
        <p className="-mt-2 mb-4 text-[0.9375rem] text-tinta-2">
          {yo.duenio
            ? "Los mails que pueden entrar. Al sumar a alguien te damos un link para pasarle: lo abre, elige su contraseña y ya está adentro."
            : "Los mails que pueden entrar. Para sumar o quitar a alguien, pedíselo a los dueños."}
        </p>
        <ul className="flex flex-col">
          {lista.map((u) => (
            <li key={u.email} className="flex items-center gap-3 border-b border-linea py-2.5 first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{u.nombre || u.email}</p>
                {u.nombre && <p className="truncate text-[0.875rem] text-tinta-2">{u.email}</p>}
              </div>
              {u.email === yo.email || u.duenio ? (
                <span className="text-[0.875rem] text-tinta-2">{u.email === yo.email ? "Vos" : "Dueño"}</span>
              ) : (
                yo.duenio && (
                  <>
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => void pedirLink(u.email, u.nombre)}
                      className="enlace min-h-11 text-[0.9375rem] text-tinta-2 hover:text-tinta"
                    >
                      Link nuevo
                    </button>
                    <button
                      type="button"
                      onClick={() => void quitar(u)}
                      aria-label={`Quitar el acceso de ${u.email}`}
                      className="grid size-11 shrink-0 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 hover:text-tinta active:scale-[0.9]"
                    >
                      <IconoBasura className="size-5" />
                    </button>
                  </>
                )
              )}
            </li>
          ))}
        </ul>
        {link && (
          <div role="status" className="mt-4 rounded-xl bg-panel-alto p-4">
            <p className="font-semibold">Link para {link.email}</p>
            <p className="mt-1 text-[0.9375rem] text-tinta-2">
              Sirve una sola vez y vence en un rato. Pasáselo solo a esa persona.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Te di acceso al panel de REMLAB. Abrí este link y elegí tu contraseña: ${link.url}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="boton boton-rojo boton-chico"
              >
                Mandarlo por WhatsApp
              </a>
              <button
                type="button"
                onClick={() =>
                  navigator.clipboard.writeText(link.url).then(
                    () => avisar("Link copiado."),
                    () => avisarError("No se pudo copiar. Mandalo por WhatsApp."),
                  )
                }
                className="boton boton-linea boton-chico"
              >
                Copiar el link
              </button>
            </div>
          </div>
        )}
        {yo.duenio && (
          <form onSubmit={agregar} noValidate className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]">
            <input
              type="email"
              inputMode="email"
              autoCapitalize="none"
              value={nuevo.email}
              maxLength={120}
              placeholder="mail@ejemplo.com"
              aria-label="Mail de la persona"
              onChange={(e) => setNuevo((n) => ({ ...n, email: e.target.value }))}
              className={campo}
            />
            <input
              value={nuevo.nombre}
              maxLength={60}
              placeholder="Nombre (opcional)"
              aria-label="Nombre de la persona"
              onChange={(e) => setNuevo((n) => ({ ...n, nombre: e.target.value }))}
              className={campo}
            />
            <button type="submit" disabled={ocupado} className="boton boton-linea boton-chico">
              {ocupado ? "Un momento…" : "Dar acceso"}
            </button>
          </form>
        )}
      </Tarjeta>
    </div>
  );
}

function Cuenta() {
  const yo = useUsuario();
  const { salir } = useSesion();
  return (
    <Tarjeta titulo="Tu sesión">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 break-all text-tinta-2">Entraste como {yo.email}</p>
        <button type="button" onClick={salir} className="boton boton-linea boton-chico">
          Salir del panel
        </button>
      </div>
    </Tarjeta>
  );
}
