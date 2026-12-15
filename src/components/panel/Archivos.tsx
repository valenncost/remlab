"use client";

// Sección "Archivos": los STL (y 3MF) de cada pieza, para imprimir y para el visor 3D.
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { base, sacar } from "@/lib/panel/base";
import { cuando } from "@/lib/panel/formato";
import {
  COLUMNAS_ARCHIVO,
  EXTENSIONES,
  asociarArchivo,
  borrarArchivo,
  descargarArchivo,
  esArchivo3D,
  esSTL,
  normalizar,
  pesoLegible,
  productoPorNombre,
  subirArchivo,
  type ArchivoSTL,
} from "@/lib/panel/stl";
import { IconoBuscar, IconoOjo, IconoSubir } from "./Iconos";
import { VistaSTL } from "./VistaSTL";
import {
  Cargando,
  ErrorDeCarga,
  Filtro,
  Insignia,
  TituloPagina,
  campo,
  desplegable,
  useConsulta,
  useInterfaz,
  Vacio,
} from "./ui";

interface ProductoCorto {
  id: string;
  slug: string;
  nombre: string;
}

interface Datos {
  archivos: ArchivoSTL[];
  productos: ProductoCorto[];
}

async function cargar(): Promise<Datos> {
  const b = base();
  const [archivos, productos] = await Promise.all([
    sacar<ArchivoSTL[]>(b.from("archivos_stl").select(COLUMNAS_ARCHIVO).order("creado", { ascending: false })),
    sacar<ProductoCorto[]>(b.from("productos").select("id,slug,nombre").order("nombre")),
  ]);
  return { archivos, productos };
}

interface Subida {
  clave: string;
  nombre: string;
  error?: string;
}

const VISTAS = [
  { id: "todos", nombre: "Todos", pasa: () => true },
  { id: "sin-asociar", nombre: "Sin producto", pasa: (a: ArchivoSTL) => !a.producto_id },
  { id: "asociados", nombre: "Con producto", pasa: (a: ArchivoSTL) => Boolean(a.producto_id) },
];

export function Archivos() {
  const router = useRouter();
  const parametros = useSearchParams();
  const soloProducto = parametros.get("producto");
  const { avisar, avisarError, confirmar } = useInterfaz();
  const { datos, error, recargar, poner } = useConsulta("archivos", cargar);
  const [vista, setVista] = useState("todos");
  const [busqueda, setBusqueda] = useState("");
  const [subidas, setSubidas] = useState<Subida[]>([]);
  const [arrastrando, setArrastrando] = useState(false);
  const [viendo, setViendo] = useState<ArchivoSTL | null>(null);
  const [bajando, setBajando] = useState<string | null>(null);
  const elegir = useRef<HTMLInputElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  const productoFijo = soloProducto ? datos?.productos.find((p) => p.id === soloProducto) : undefined;
  const nombreProducto = (id: string | null) => datos?.productos.find((p) => p.id === id)?.nombre;

  /** Sube de a dos archivos por vez. Cada uno se asocia solo si su nombre es el de un producto. */
  const subir = async (lista: File[]) => {
    const validos = lista.filter((f) => esArchivo3D(f.name));
    const otros = lista.length - validos.length;
    if (otros) avisarError(`${otros === 1 ? "Un archivo no es" : `${otros} archivos no son`} STL ni 3MF y no se subieron.`);
    if (!validos.length) return;

    const cola = validos.map((archivo) => ({ archivo, clave: crypto.randomUUID() }));
    setSubidas((s) => [...s, ...cola.map(({ archivo, clave }) => ({ clave, nombre: archivo.name }))]);
    let bien = 0;

    const trabajar = async () => {
      for (let item = cola.shift(); item; item = cola.shift()) {
        const { archivo, clave } = item;
        try {
          const producto = soloProducto ?? productoPorNombre(archivo.name, datos?.productos ?? [])?.id ?? null;
          const fila = await subirArchivo(archivo, producto);
          poner((d) => ({ ...d, archivos: [fila, ...d.archivos] }));
          setSubidas((s) => s.filter((x) => x.clave !== clave));
          bien++;
        } catch (falla) {
          const mensaje = falla instanceof Error ? falla.message : String(falla);
          setSubidas((s) => s.map((x) => (x.clave === clave ? { ...x, error: mensaje } : x)));
        }
      }
    };
    await Promise.all([trabajar(), trabajar()]);
    if (bien) avisar(bien === 1 ? "Archivo subido." : `${bien} archivos subidos.`);
  };

  const asociar = async (archivo: ArchivoSTL, productoId: string | null) => {
    poner((d) => ({ ...d, archivos: d.archivos.map((a) => (a.id === archivo.id ? { ...a, producto_id: productoId } : a)) }));
    try {
      await asociarArchivo(archivo.id, productoId);
      avisar(productoId ? `Asociado a ${nombreProducto(productoId) ?? "la pieza"}.` : "Quedó sin producto.");
    } catch (falla) {
      poner((d) => ({ ...d, archivos: d.archivos.map((a) => (a.id === archivo.id ? archivo : a)) }));
      avisarError(falla instanceof Error ? falla.message : String(falla));
    }
  };

  const descargar = async (archivo: ArchivoSTL) => {
    setBajando(archivo.id);
    try {
      await descargarArchivo(archivo);
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    } finally {
      setBajando(null);
    }
  };

  const borrar = async (archivo: ArchivoSTL) => {
    const si = await confirmar({
      titulo: `¿Borrar "${archivo.nombre}"?`,
      texto: "Se borra el archivo de la base. No se puede deshacer.",
      accion: "Borrar",
      peligro: true,
    });
    if (!si) return;
    try {
      await borrarArchivo(archivo);
      poner((d) => ({ ...d, archivos: d.archivos.filter((a) => a.id !== archivo.id) }));
      avisar("Archivo borrado.");
    } catch (falla) {
      avisarError(falla instanceof Error ? falla.message : String(falla));
    }
  };

  const ver = (archivo: ArchivoSTL) => {
    setViendo(archivo);
    dialogo.current?.showModal();
  };

  const filtro = VISTAS.find((v) => v.id === vista) ?? VISTAS[0];
  const buscado = normalizar(busqueda);
  const visibles = datos?.archivos.filter(
    (a) =>
      (!soloProducto || a.producto_id === soloProducto) &&
      filtro.pasa(a) &&
      (!buscado ||
        normalizar(a.nombre).includes(buscado) ||
        normalizar(nombreProducto(a.producto_id) ?? "").includes(buscado)),
  );
  const sinProducto = datos?.archivos.filter((a) => !a.producto_id).length ?? 0;

  return (
    <div
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setArrastrando(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) setArrastrando(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setArrastrando(false);
        subir([...e.dataTransfer.files]);
      }}
    >
      <TituloPagina
        titulo={productoFijo ? `Archivos de ${productoFijo.nombre}` : "Archivos STL"}
        detalle={
          productoFijo
            ? "Lo que subas acá queda asociado a esta pieza."
            : datos
              ? `${datos.archivos.length} ${datos.archivos.length === 1 ? "archivo" : "archivos"}${
                  sinProducto ? `, ${sinProducto} sin producto` : ""
                }`
              : undefined
        }
      >
        {productoFijo && (
          <button type="button" onClick={() => router.push("/panel/archivos")} className="boton boton-linea boton-chico">
            Ver todos
          </button>
        )}
        <button type="button" onClick={() => elegir.current?.click()} className="boton boton-rojo boton-chico">
          <IconoSubir className="size-5" />
          Subir archivos
        </button>
      </TituloPagina>

      <input
        ref={elegir}
        type="file"
        multiple
        accept={EXTENSIONES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          subir([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />

      {/* Zona para soltar archivos */}
      <button
        type="button"
        onClick={() => elegir.current?.click()}
        className={`mt-6 flex w-full flex-col items-center gap-2 rounded-2xl border-[1.5px] border-dashed px-6 py-8 text-center transition-colors duration-150 ${
          arrastrando ? "border-tinta bg-white/6" : "border-linea hover:border-tinta-2"
        }`}
      >
        <IconoSubir className="size-7 text-tinta-2" />
        <span className="font-semibold">{arrastrando ? "Soltalos acá" : "Arrastrá los STL acá o tocá para elegirlos"}</span>
        <span className="max-w-[56ch] text-[0.9375rem] text-tinta-2">
          Podés subir muchos juntos (STL o 3MF). Si el archivo se llama como el producto (por ejemplo
          “lampara-de-luna.stl”), queda asociado solo.
        </span>
      </button>

      {subidas.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2" aria-live="polite">
          {subidas.map((s) => (
            <li key={s.clave} className="flex items-center gap-3 rounded-xl bg-panel px-4 py-3">
              {s.error ? (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{s.nombre}</p>
                    <p className="text-[0.875rem] text-rojo-vivo">{s.error}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubidas((x) => x.filter((y) => y.clave !== s.clave))}
                    className="boton boton-linea boton-chico"
                  >
                    Cerrar
                  </button>
                </>
              ) : (
                <>
                  <span className="size-5 shrink-0 animate-spin rounded-full border-2 border-linea border-t-tinta" />
                  <p className="min-w-0 flex-1 truncate">
                    Subiendo <span className="font-medium">{s.nombre}</span>…
                  </p>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex flex-col gap-4">
        <div className="relative lg:max-w-md">
          <IconoBuscar className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-tinta-2" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por archivo o producto"
            aria-label="Buscar archivos"
            className={`${campo} pl-10`}
          />
        </div>
        {!soloProducto && (
          <div className="flex flex-wrap gap-2">
            {VISTAS.map((v) => (
              <Filtro
                key={v.id}
                activo={v.id === vista}
                alElegir={() => setVista(v.id)}
                cuenta={datos && v.id !== "todos" ? datos.archivos.filter(v.pasa).length : undefined}
              >
                {v.nombre}
              </Filtro>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5">
        {error && !datos ? (
          <ErrorDeCarga mensaje={error} reintentar={recargar} />
        ) : !visibles || !datos ? (
          <Cargando filas={5} />
        ) : !visibles.length ? (
          datos.archivos.length && !soloProducto ? (
            <Vacio titulo="Ningún archivo coincide">Probá con otra vista o cambiá la búsqueda.</Vacio>
          ) : (
            <Vacio titulo="Todavía no hay archivos">
              Subí los STL de las piezas. Después se asocian a cada producto y se usan para el visor 3D de la tienda.
            </Vacio>
          )
        ) : (
          <ul className="flex flex-col gap-2.5">
            {visibles.map((a) => (
              <li
                key={a.id}
                className="grid gap-3 rounded-xl bg-panel p-4 sm:grid-cols-[minmax(0,1fr)_16rem_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium" title={a.nombre}>
                    {a.nombre}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.875rem] text-tinta-2">
                    {pesoLegible(a.peso)} · {cuando(a.creado)}
                    {!a.producto_id && <Insignia tono="aviso">Sin producto</Insignia>}
                  </p>
                </div>
                <select
                  value={a.producto_id ?? ""}
                  onChange={(e) => asociar(a, e.target.value || null)}
                  aria-label={`Producto de ${a.nombre}`}
                  className={desplegable}
                >
                  <option value="">Sin producto</option>
                  {datos.productos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-2">
                  {esSTL(a.nombre) && (
                    <button type="button" onClick={() => ver(a)} className="boton boton-linea boton-chico">
                      <IconoOjo className="size-5" />
                      Ver
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => descargar(a)}
                    disabled={bajando === a.id}
                    className="boton boton-linea boton-chico"
                  >
                    {bajando === a.id ? "Bajando…" : "Descargar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => borrar(a)}
                    className="boton boton-chico text-rojo-vivo shadow-[inset_0_0_0_1.5px_var(--color-linea)] hover:shadow-[inset_0_0_0_1.5px_var(--color-rojo-vivo)]"
                  >
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dialog
        ref={dialogo}
        onClose={() => setViendo(null)}
        onClick={(e) => e.target === e.currentTarget && dialogo.current?.close()}
        aria-label={viendo ? `Vista de ${viendo.nombre}` : "Vista del archivo"}
        className="dialogo m-auto w-[min(40rem,calc(100vw-2rem))] rounded-2xl bg-panel-alto p-0 text-left text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
      >
        {viendo && (
          <div className="p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="min-w-0 truncate font-semibold">{viendo.nombre}</p>
              <button type="button" onClick={() => dialogo.current?.close()} className="boton boton-linea boton-chico">
                Cerrar
              </button>
            </div>
            <VistaSTL archivo={viendo} />
          </div>
        )}
      </dialog>
    </div>
  );
}
