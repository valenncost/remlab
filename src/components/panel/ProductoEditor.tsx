"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { IconoBasura, IconoCerrar } from "@/components/sitio/Iconos";
import { avisarALaTienda, base, sacar } from "@/lib/panel/base";
import { cargarCatalogo, DISPONIBILIDADES, type CatalogoPanel } from "@/lib/panel/catalogo";
import { aSlug, leerPesos } from "@/lib/panel/formato";
import { borrarFotos, subirFoto } from "@/lib/panel/fotos";
import { COLUMNAS_PRODUCTO, type FilaProducto } from "@/lib/tienda-base";
import type { Disponibilidad, Foto } from "@/lib/tipos";
import { IconoExterno, IconoIzquierda, IconoSubir } from "./Iconos";
import { ArchivosDeLaPieza } from "./ArchivosDePiezas";
import {
  Campo,
  Cargando,
  ErrorDeCarga,
  Interruptor,
  Tarjeta,
  TituloPagina,
  campo,
  desplegable,
  useConsulta,
  useInterfaz,
  Vacio,
} from "./ui";

/** Lo que se está escribiendo en el formulario (todo como texto, para no pelear con los campos). */
interface Borrador {
  nombre: string;
  descripcion: string;
  categoria: string;
  precio: string;
  disponibilidad: Disponibilidad;
  demora: string;
  colorModo: "elegir" | "fijo";
  colores: string[];
  medidas: [string, string, string];
  estrella: boolean;
  visible: boolean;
  fotos: Foto[];
  opcionNombre: string;
  opcionValores: { id: string; nombre: string; hex: string }[];
}

function borradorDe(fila: FilaProducto | null, categoriaInicial: string): Borrador {
  return {
    nombre: fila?.nombre ?? "",
    descripcion: fila?.descripcion ?? "",
    categoria: fila?.categoria ?? categoriaInicial,
    precio: fila?.precio == null ? "" : String(fila.precio),
    disponibilidad: fila?.disponibilidad ?? "a-pedido",
    demora: fila?.demora_dias == null ? "" : String(fila.demora_dias),
    colorModo: fila?.color_modo ?? "fijo",
    colores: fila?.colores ?? [],
    medidas: (fila?.medidas?.length === 3 ? fila.medidas.map(String) : ["", "", ""]) as Borrador["medidas"],
    estrella: fila?.estrella ?? false,
    visible: fila?.visible ?? true,
    fotos: fila?.fotos ?? [],
    opcionNombre: fila?.opcion?.nombre ?? "",
    opcionValores: fila?.opcion?.valores.map((v) => ({ id: v.id, nombre: v.nombre, hex: v.hex ?? "" })) ?? [],
  };
}

const aNumero = (texto: string) => Number(texto.replace(",", "."));

export function ProductoEditor() {
  const id = useSearchParams().get("id");
  const { datos, error, recargar, cargando } = useConsulta("catalogo-editor", cargarCatalogo);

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

  const fila = id ? (datos.productos.find((p) => p.id === id) ?? null) : null;
  // Recién creada: la lista todavía se está volviendo a pedir.
  if (id && !fila && cargando) {
    return (
      <>
        <Volver />
        <div className="mt-4">
          <Cargando />
        </div>
      </>
    );
  }
  if (id && !fila) {
    return (
      <>
        <Volver />
        <div className="mt-6">
          <Vacio
            titulo="Esa pieza no existe"
            accion={
              <Link prefetch={false} href="/panel/productos" className="boton boton-linea boton-chico">
                Ver todas las piezas
              </Link>
            }
          >
            Puede que la hayan eliminado.
          </Vacio>
        </div>
      </>
    );
  }
  if (!datos.categorias.length) {
    return (
      <>
        <Volver />
        <div className="mt-6">
          <Vacio
            titulo="Primero creá una categoría"
            accion={
              <Link prefetch={false} href="/panel/ajustes#categorias" className="boton boton-rojo boton-chico">
                Ir a categorías
              </Link>
            }
          >
            Cada pieza va dentro de una categoría del catálogo.
          </Vacio>
        </div>
      </>
    );
  }

  return <Formulario key={fila?.id ?? "nueva"} fila={fila} catalogo={datos} alGuardar={recargar} />;
}

function Volver() {
  return (
    <Link prefetch={false}
      href="/panel/productos"
      className="enlace inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium text-tinta-2 hover:text-tinta"
    >
      <IconoIzquierda className="size-4.5" /> Productos
    </Link>
  );
}

function Formulario({
  fila,
  catalogo,
  alGuardar,
}: {
  fila: FilaProducto | null;
  catalogo: CatalogoPanel;
  alGuardar: () => void;
}) {
  const router = useRouter();
  const idCampo = useId();
  const { avisar, avisarError, confirmar } = useInterfaz();
  const [inicial, setInicial] = useState(() => borradorDe(fila, catalogo.categorias[0].id));
  const [b, setB] = useState(inicial);
  const [errores, setErrores] = useState<Partial<Record<"nombre" | "medidas" | "opcion" | "demora", string>>>({});
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(0);
  const [soltando, setSoltando] = useState(false);
  const entradaFotos = useRef<HTMLInputElement>(null);

  const cambios = JSON.stringify(b) !== JSON.stringify(inicial);
  const poner = <K extends keyof Borrador>(campoB: K, valor: Borrador[K]) => setB((v) => ({ ...v, [campoB]: valor }));

  // Si hay cambios sin guardar, el navegador avisa antes de cerrar o recargar.
  useEffect(() => {
    if (!cambios) return;
    const avisarSalida = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisarSalida);
    return () => window.removeEventListener("beforeunload", avisarSalida);
  }, [cambios]);

  const sumarFotos = async (archivos: File[]) => {
    const imagenes = archivos.filter((a) => a.type.startsWith("image/"));
    if (!imagenes.length) return;
    setSubiendo(imagenes.length);
    for (const archivo of imagenes) {
      try {
        const foto = await subirFoto(archivo);
        setB((v) => ({ ...v, fotos: [...v.fotos, foto] }));
      } catch (falla) {
        avisarError(falla instanceof Error ? falla.message : String(falla));
      }
      setSubiendo((n) => n - 1);
    }
    if (entradaFotos.current) entradaFotos.current.value = "";
  };

  const moverFoto = (desde: number, hacia: number) =>
    setB((v) => {
      const fotos = [...v.fotos];
      const [foto] = fotos.splice(desde, 1);
      fotos.splice(hacia, 0, foto);
      return { ...v, fotos };
    });

  const alternarColor = (colorId: string) =>
    setB((v) => ({
      ...v,
      colores: v.colores.includes(colorId) ? v.colores.filter((c) => c !== colorId) : [...v.colores, colorId],
    }));

  const guardar = async () => {
    const nombre = b.nombre.trim();
    const medidas = b.medidas.map((m) => m.trim());
    const conMedidas = medidas.some(Boolean);
    const valores = b.opcionValores.filter((v) => v.nombre.trim());
    const opcionNombre = b.opcionNombre.trim();

    const faltan: typeof errores = {};
    if (nombre.length < 2) faltan.nombre = "Escribí el nombre de la pieza.";
    if (conMedidas && medidas.some((m) => !(aNumero(m) > 0))) {
      faltan.medidas = "Completá las tres medidas con números mayores a cero, o dejá las tres vacías.";
    }
    if (b.demora.trim() && !(Number.isInteger(Number(b.demora)) && Number(b.demora) > 0)) {
      faltan.demora = "Escribí la demora en días enteros, por ejemplo 2.";
    }
    if ((opcionNombre || valores.length) && (!opcionNombre || valores.length < 2)) {
      faltan.opcion = "La opción extra necesita un nombre y al menos dos valores, o dejala vacía.";
    }
    setErrores(faltan);
    if (Object.keys(faltan).length) {
      avisarError("Revisá los campos marcados antes de guardar.");
      if (faltan.nombre) document.getElementById(`${idCampo}-nombre`)?.focus();
      return;
    }

    const datos = {
      nombre,
      descripcion: b.descripcion.trim(),
      categoria: b.categoria,
      precio: leerPesos(b.precio),
      disponibilidad: b.disponibilidad,
      demora_dias: b.demora.trim() ? Number(b.demora) : null,
      color_modo: b.colorModo,
      colores: b.colores,
      medidas: conMedidas ? medidas.map(aNumero) : null,
      estrella: b.estrella,
      visible: b.visible,
      fotos: b.fotos,
      opcion:
        opcionNombre && valores.length >= 2
          ? {
              nombre: opcionNombre,
              valores: valores.map((v) => ({
                id: v.id || aSlug(v.nombre),
                nombre: v.nombre.trim(),
                ...(v.hex ? { hex: v.hex } : {}),
              })),
            }
          : null,
    };

    setGuardando(true);
    try {
      let guardada: FilaProducto;
      if (fila) {
        guardada = await sacar<FilaProducto>(
          base().from("productos").update(datos).eq("id", fila.id).select(COLUMNAS_PRODUCTO).single(),
        );
      } else {
        // La dirección de la página sale del nombre. Si ya existe, se le suma un número.
        const raiz = aSlug(nombre) || "pieza";
        const usados = new Set(catalogo.productos.map((p) => p.slug));
        let slug = raiz;
        for (let n = 2; usados.has(slug); n++) slug = `${raiz}-${n}`;
        const orden = Math.max(0, ...catalogo.productos.map((p) => p.orden)) + 10;
        guardada = await sacar<FilaProducto>(
          base().from("productos").insert({ ...datos, slug, orden }).select(COLUMNAS_PRODUCTO).single(),
        );
      }

      // Las fotos que se quitaron se borran recién ahora, con el cambio ya guardado.
      const quedan = new Set(guardada.fotos.map((f) => f.grande));
      void borrarFotos(inicial.fotos.filter((f) => !quedan.has(f.grande)));
      await avisarALaTienda();
      avisar(fila ? "Cambios guardados." : "Pieza creada.");
      alGuardar();

      if (fila) {
        const nuevo = borradorDe(guardada, guardada.categoria);
        setInicial(nuevo);
        setB(nuevo);
      } else {
        router.replace(`/panel/productos/editar?id=${guardada.id}`);
      }
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    } finally {
      setGuardando(false);
    }
  };

  const descartar = async () => {
    if (cambios) {
      const seguro = await confirmar({
        titulo: "¿Descartar los cambios?",
        texto: "Se pierde lo que escribiste desde la última vez que guardaste.",
        accion: "Descartar",
        peligro: true,
      });
      if (!seguro) return;
    }
    if (fila) setB(inicial);
    else router.push("/panel/productos");
  };

  const eliminar = async () => {
    if (!fila) return;
    const seguro = await confirmar({
      titulo: `¿Eliminar "${fila.nombre}"?`,
      texto:
        "Se borra del catálogo y de la tienda para siempre. Los pedidos que ya la incluyen no cambian. Si solo querés que no se vea, ocultala.",
      accion: "Eliminar para siempre",
      peligro: true,
    });
    if (!seguro) return;
    try {
      await sacar(base().from("productos").delete().eq("id", fila.id));
      void borrarFotos(fila.fotos);
      await avisarALaTienda();
      avisar(`"${fila.nombre}" eliminada.`);
      router.replace("/panel/productos");
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    }
  };

  const botonChico =
    "grid size-9 place-items-center rounded-md bg-fondo/85 text-tinta transition-transform duration-150 active:scale-[0.9] disabled:opacity-30";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
    >
      <Volver />
      <div className="mt-2">
        <TituloPagina titulo={fila ? fila.nombre : "Nueva pieza"} detalle={fila ? `/producto/${fila.slug}` : undefined}>
          {fila && (
            <a
              href={`/producto/${fila.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="boton boton-linea boton-chico"
            >
              Ver en la tienda <IconoExterno className="size-4.5" />
            </a>
          )}
        </TituloPagina>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-5">
          <Tarjeta titulo="Datos">
            <div className="flex flex-col gap-4">
              <Campo etiqueta="Nombre" error={errores.nombre}>
                <input
                  id={`${idCampo}-nombre`}
                  value={b.nombre}
                  maxLength={90}
                  aria-invalid={errores.nombre ? true : undefined}
                  onChange={(e) => poner("nombre", e.target.value)}
                  className={campo}
                />
              </Campo>
              <Campo etiqueta="Descripción" ayuda="Qué es la pieza y para qué sirve, en dos o tres frases.">
                <textarea
                  rows={4}
                  maxLength={1200}
                  value={b.descripcion}
                  onChange={(e) => poner("descripcion", e.target.value)}
                  className={`${campo} resize-y`}
                />
              </Campo>
              <Campo etiqueta="Categoría">
                <select value={b.categoria} onChange={(e) => poner("categoria", e.target.value)} className={desplegable}>
                  {catalogo.categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
          </Tarjeta>

          <Tarjeta titulo="Fotos">
            <input
              ref={entradaFotos}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              id={`${idCampo}-fotos`}
              onChange={(e) => void sumarFotos(Array.from(e.target.files ?? []))}
            />
            {b.fotos.length > 0 && (
              <ul className="mb-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {b.fotos.map((foto, i) => (
                  <li key={foto.grande} className="group relative aspect-square overflow-hidden rounded-xl bg-fondo">
                    {/* eslint-disable-next-line @next/next/no-img-element -- miniatura ya optimizada */}
                    <img src={foto.mini} alt={`Foto ${i + 1}`} className="size-full object-cover" />
                    {i === 0 && (
                      <span className="absolute top-1.5 left-1.5 rounded-md bg-tinta px-1.5 py-0.5 text-[0.6875rem] font-semibold text-fondo">
                        Portada
                      </span>
                    )}
                    <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
                      <span className="flex gap-1">
                        <button
                          type="button"
                          disabled={i === 0}
                          onClick={() => moverFoto(i, i - 1)}
                          aria-label={`Mover la foto ${i + 1} hacia el principio`}
                          className={botonChico}
                        >
                          <IconoIzquierda className="size-4.5" />
                        </button>
                        <button
                          type="button"
                          disabled={i === b.fotos.length - 1}
                          onClick={() => moverFoto(i, i + 1)}
                          aria-label={`Mover la foto ${i + 1} hacia el final`}
                          className={botonChico}
                        >
                          <IconoIzquierda className="size-4.5 rotate-180" />
                        </button>
                      </span>
                      <button
                        type="button"
                        onClick={() => poner("fotos", b.fotos.filter((_, n) => n !== i))}
                        aria-label={`Quitar la foto ${i + 1}`}
                        className={botonChico}
                      >
                        <IconoBasura className="size-4.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <label
              htmlFor={`${idCampo}-fotos`}
              onDragOver={(e) => {
                e.preventDefault();
                setSoltando(true);
              }}
              onDragLeave={() => setSoltando(false)}
              onDrop={(e) => {
                e.preventDefault();
                setSoltando(false);
                void sumarFotos(Array.from(e.dataTransfer.files));
              }}
              className={`flex min-h-24 cursor-pointer items-center gap-4 rounded-xl border-[1.5px] border-dashed px-4 py-4 transition-colors duration-150 ${
                soltando ? "border-tinta text-tinta" : "border-tinta-2/45 text-tinta-2 hover:border-tinta-2 hover:text-tinta"
              }`}
            >
              <IconoSubir className="size-7 shrink-0" />
              <span className="text-[0.9375rem]">
                <span className="font-semibold text-tinta">
                  {subiendo > 0 ? `Subiendo ${subiendo} ${subiendo === 1 ? "foto" : "fotos"}…` : "Subir fotos"}
                </span>
                <br />
                Elegí varias a la vez o arrastralas acá. La primera es la portada.
              </span>
            </label>
          </Tarjeta>

          <Tarjeta titulo="Colores">
            <fieldset>
              <legend className="sr-only">Cómo se elige el color</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ["fijo", "Viene en un color fijo", "Un solo color, o una combinación que no cambia."],
                    ["elegir", "El cliente elige el color", "La tienda muestra un selector con los colores marcados."],
                  ] as const
                ).map(([modo, titulo, detalle]) => (
                  <label
                    key={modo}
                    className="flex cursor-pointer flex-col rounded-lg px-4 py-3 shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-shadow duration-150 has-checked:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta"
                  >
                    <input
                      type="radio"
                      name={`${idCampo}-modo`}
                      checked={b.colorModo === modo}
                      onChange={() => poner("colorModo", modo)}
                      className="sr-only"
                    />
                    <span className="font-semibold">{titulo}</span>
                    <span className="text-[0.875rem] text-tinta-2">{detalle}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <p className="mt-5 text-[0.9375rem] font-medium">
              {b.colorModo === "elegir" ? "Colores disponibles" : "Color o colores de la pieza"}
            </p>
            {catalogo.filamentos.length ? (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {catalogo.filamentos.map((f) => {
                  const puesto = b.colores.indexOf(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={puesto >= 0}
                      onClick={() => alternarColor(f.id)}
                      className={`inline-flex min-h-11 items-center gap-2 rounded-full pr-3.5 pl-2.5 text-[0.9375rem] transition-[box-shadow,transform] duration-150 ease-salida active:scale-[0.96] ${
                        puesto >= 0
                          ? "bg-white/8 shadow-[inset_0_0_0_1.5px_var(--color-tinta)]"
                          : "text-tinta-2 shadow-[inset_0_0_0_1.5px_var(--color-linea)] hover:text-tinta"
                      }`}
                    >
                      <span
                        aria-hidden
                        className="size-5 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.25)]"
                        style={{ backgroundColor: f.hex }}
                      />
                      {f.nombre}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-tinta-2">
                Todavía no hay colores cargados.{" "}
                <Link prefetch={false} href="/panel/ajustes#colores" className="enlace text-tinta">
                  Cargar colores
                </Link>
              </p>
            )}
            <p className="mt-3 text-[0.875rem] text-tinta-2">
              {b.colores.length === 0
                ? "Sin colores marcados, la tienda muestra “A confirmar”."
                : b.colorModo === "fijo" && b.colores.length > 1
                  ? "Con varios colores fijos, la tienda la muestra como combinación única."
                  : "Se muestran en el orden en que los marcaste."}
            </p>
          </Tarjeta>

          <Tarjeta titulo="Opción extra">
            <p className="-mt-2 mb-4 text-[0.9375rem] text-tinta-2">
              Una elección que no es de color, con el mismo precio. Por ejemplo: Luz → Cálida o Fría.
            </p>
            <Campo etiqueta="Nombre de la opción" opcional error={errores.opcion}>
              <input
                value={b.opcionNombre}
                maxLength={30}
                placeholder="Luz"
                onChange={(e) => poner("opcionNombre", e.target.value)}
                className={campo}
              />
            </Campo>
            <ul className="mt-3 flex flex-col gap-2">
              {b.opcionValores.map((valor, i) => (
                <li key={i} className="flex items-center gap-2">
                  <input
                    value={valor.nombre}
                    maxLength={30}
                    placeholder={`Valor ${i + 1}`}
                    aria-label={`Valor ${i + 1} de la opción`}
                    onChange={(e) =>
                      poner(
                        "opcionValores",
                        b.opcionValores.map((v, n) => (n === i ? { ...v, nombre: e.target.value } : v)),
                      )
                    }
                    className={campo}
                  />
                  <input
                    type="color"
                    value={valor.hex || "#ffffff"}
                    aria-label={`Color del valor ${i + 1}`}
                    title="Color con que se muestra este valor"
                    onChange={(e) =>
                      poner(
                        "opcionValores",
                        b.opcionValores.map((v, n) => (n === i ? { ...v, hex: e.target.value } : v)),
                      )
                    }
                    className="size-11 shrink-0 cursor-pointer rounded-lg bg-fondo p-1 shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
                  />
                  <button
                    type="button"
                    aria-label={`Quitar el valor ${i + 1}`}
                    onClick={() => poner("opcionValores", b.opcionValores.filter((_, n) => n !== i))}
                    className="grid size-11 shrink-0 place-items-center rounded-md text-tinta-2 transition-[color,transform] duration-150 hover:text-tinta active:scale-[0.9]"
                  >
                    <IconoCerrar className="size-5" />
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => poner("opcionValores", [...b.opcionValores, { id: "", nombre: "", hex: "" }])}
              className="boton boton-linea boton-chico mt-3"
            >
              Agregar un valor
            </button>
          </Tarjeta>
        </div>

        <div className="flex flex-col gap-5">
          <Tarjeta titulo="Precio y entrega">
            <div className="flex flex-col gap-4">
              <Campo etiqueta="Precio" ayuda="Vacío = “Consultar precio”: el botón de la tienda abre WhatsApp.">
                <span className="relative block">
                  <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tinta-2">
                    $
                  </span>
                  <input
                    value={b.precio}
                    inputMode="numeric"
                    placeholder="Sin precio"
                    onChange={(e) => poner("precio", e.target.value.replace(/[^\d.]/g, ""))}
                    className={`${campo} pl-7`}
                  />
                </span>
              </Campo>
              <Campo
                etiqueta="Disponibilidad"
                ayuda={DISPONIBILIDADES.find((d) => d.id === b.disponibilidad)?.detalle}
              >
                <select
                  value={b.disponibilidad}
                  onChange={(e) => poner("disponibilidad", e.target.value as Disponibilidad)}
                  className={desplegable}
                >
                  {DISPONIBILIDADES.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Demora en días" opcional error={errores.demora} ayuda="Cuánto tarda en salir el pedido.">
                <input
                  value={b.demora}
                  inputMode="numeric"
                  maxLength={3}
                  aria-invalid={errores.demora ? true : undefined}
                  onChange={(e) => poner("demora", e.target.value.replace(/\D/g, ""))}
                  className={`${campo} max-w-28`}
                />
              </Campo>
            </div>
          </Tarjeta>

          <Tarjeta titulo="En la tienda">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium">Visible</p>
                <p className="text-[0.875rem] text-tinta-2">
                  {b.visible ? "Se ve en el catálogo." : "Oculta: solo la ve el panel."}
                </p>
              </div>
              <Interruptor activo={b.visible} alCambiar={(v) => poner("visible", v)} etiqueta="Visible en la tienda" />
            </div>
            <div className="mt-3 flex items-center justify-between gap-4 border-t border-linea pt-3">
              <div>
                <p className="font-medium">Pieza estrella</p>
                <p className="text-[0.875rem] text-tinta-2">Aparece destacada en el inicio.</p>
              </div>
              <Interruptor activo={b.estrella} alCambiar={(v) => poner("estrella", v)} etiqueta="Pieza estrella" />
            </div>
          </Tarjeta>

          <Tarjeta titulo="Medidas">
            <fieldset>
              <legend className="sr-only">Medidas en centímetros</legend>
              <div className="grid grid-cols-3 gap-2">
                {(["Ancho", "Profundidad", "Alto"] as const).map((etiqueta, i) => (
                  <Campo key={etiqueta} etiqueta={etiqueta}>
                    <input
                      value={b.medidas[i]}
                      inputMode="decimal"
                      maxLength={6}
                      aria-invalid={errores.medidas ? true : undefined}
                      onChange={(e) => {
                        const medidas = [...b.medidas] as Borrador["medidas"];
                        medidas[i] = e.target.value.replace(/[^\d.,]/g, "");
                        poner("medidas", medidas);
                      }}
                      className={campo}
                    />
                  </Campo>
                ))}
              </div>
            </fieldset>
            <p className={`mt-2 text-[0.875rem] ${errores.medidas ? "text-rojo-vivo" : "text-tinta-2"}`}>
              {errores.medidas ?? "En centímetros. Vacías = “A confirmar”."}
            </p>
          </Tarjeta>

          {fila && (
            <Tarjeta titulo="Archivos STL">
              <ArchivosDeLaPieza productoId={fila.id} />
            </Tarjeta>
          )}

          {fila?.modelo && (
            <Tarjeta titulo="Modelo 3D">
              <p className="text-[0.9375rem] text-tinta-2">
                Esta pieza tiene un modelo 3D que se gira en la tienda. El modelo se cambia desde los archivos
                del sitio, no desde el panel.
              </p>
            </Tarjeta>
          )}

          {fila && (
            <button
              type="button"
              onClick={eliminar}
              className="boton boton-chico self-start text-rojo-vivo shadow-[inset_0_0_0_1.5px_var(--color-linea)] hover:shadow-[inset_0_0_0_1.5px_var(--color-rojo-vivo)]"
            >
              Eliminar esta pieza
            </button>
          )}
        </div>
      </div>

      {/* Barra de guardado: queda siempre a mano */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mt-6 lg:bottom-0">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-panel-alto p-3 shadow-[inset_0_0_0_1.5px_var(--color-linea),0_-12px_32px_-12px_rgb(0_0_0/0.7)] lg:mb-4">
          <p className="px-1 text-[0.9375rem] text-tinta-2" aria-live="polite">
            {subiendo > 0
              ? "Esperá a que terminen de subir las fotos."
              : cambios
                ? "Hay cambios sin guardar."
                : fila
                  ? "Todo guardado."
                  : "Completá los datos y guardá."}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={descartar} disabled={guardando} className="boton boton-linea boton-chico">
              {fila ? "Descartar" : "Cancelar"}
            </button>
            <button
              type="submit"
              disabled={guardando || subiendo > 0 || (Boolean(fila) && !cambios)}
              className="boton boton-rojo boton-chico"
            >
              {guardando ? "Guardando…" : fila ? "Guardar cambios" : "Crear la pieza"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
