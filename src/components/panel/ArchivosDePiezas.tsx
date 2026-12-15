"use client";

// Los STL asociados a una o varias piezas, con su botón para bajarlos.
// Va en la ficha del producto y en el detalle de cada pedido.
import Link from "next/link";
import { useState } from "react";
import { archivosDe, descargarArchivo, pesoLegible, type ArchivoSTL } from "@/lib/panel/stl";
import { useConsulta, useInterfaz } from "./ui";

export function useArchivosDe(productoIds: (string | null)[]) {
  const ids = [...new Set(productoIds.filter((id): id is string => Boolean(id)))].sort();
  return useConsulta(`archivos:${ids.join(",")}`, () => archivosDe(ids));
}

export function BotonDescargar({ archivo }: { archivo: ArchivoSTL }) {
  const { avisarError } = useInterfaz();
  const [bajando, setBajando] = useState(false);
  return (
    <button
      type="button"
      disabled={bajando}
      onClick={async () => {
        setBajando(true);
        try {
          await descargarArchivo(archivo);
        } catch (falla) {
          avisarError(falla instanceof Error ? falla.message : String(falla));
        } finally {
          setBajando(false);
        }
      }}
      className="enlace inline-flex min-h-11 max-w-full items-center gap-1.5 text-left text-[0.9375rem] font-medium text-tinta-2 hover:text-tinta disabled:opacity-60"
    >
      <span className="truncate">{bajando ? "Bajando…" : archivo.nombre}</span>
      {!bajando && <span className="shrink-0 font-normal">({pesoLegible(archivo.peso)})</span>}
    </button>
  );
}

/** Tarjeta de la ficha del producto: sus archivos y un link para subir más. */
export function ArchivosDeLaPieza({ productoId }: { productoId: string }) {
  const { datos, error } = useArchivosDe([productoId]);
  return (
    <div>
      {error && !datos ? (
        <p className="text-[0.9375rem] text-rojo-vivo">No se pudieron cargar los archivos: {error}</p>
      ) : !datos ? (
        <p className="text-[0.9375rem] text-tinta-2">Cargando…</p>
      ) : datos.length ? (
        <ul className="flex flex-col">
          {datos.map((a) => (
            <li key={a.id}>
              <BotonDescargar archivo={a} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[0.9375rem] text-tinta-2">Esta pieza todavía no tiene su STL.</p>
      )}
      <Link
        prefetch={false}
        href={`/panel/archivos?producto=${productoId}`}
        className="boton boton-linea boton-chico mt-3 w-fit"
      >
        {datos?.length ? "Ver o subir archivos" : "Subir el STL"}
      </Link>
    </div>
  );
}

/** En el pedido: los archivos para imprimir cada pieza. */
export function ArchivosDelPedido({
  items,
  datos,
}: {
  items: { producto_id: string | null; nombre: string }[];
  datos: ArchivoSTL[];
}) {
  const piezas = items.filter(
    (item, i) => item.producto_id && items.findIndex((x) => x.producto_id === item.producto_id) === i,
  );
  return (
    <ul className="flex flex-col gap-3">
      {piezas.map((item) => {
        const suyos = datos.filter((a) => a.producto_id === item.producto_id);
        if (!suyos.length) return null;
        return (
          <li key={item.producto_id}>
            <p className="font-medium">{item.nombre}</p>
            <ul>
              {suyos.map((a) => (
                <li key={a.id}>
                  <BotonDescargar archivo={a} />
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
