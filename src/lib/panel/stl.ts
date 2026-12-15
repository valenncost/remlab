"use client";

// Archivos para imprimir (STL y 3MF): se suben desde la sección "Archivos" del panel.
// Los STL se comprimen en el navegador antes de subir (pesan entre 3 y 6 veces menos)
// y se descomprimen al bajarlos, así se descargan tal cual se subieron.
import { base, sacar } from "./base";

const BALDE = "stl";
/** Lo máximo que acepta la base por archivo (ya comprimido). */
const PESO_MAXIMO = 50 * 1024 * 1024;
/** Lo máximo que se intenta comprimir en el navegador. */
const PESO_MAXIMO_ORIGINAL = 400 * 1024 * 1024;

export const EXTENSIONES = [".stl", ".3mf"];

export interface ArchivoSTL {
  id: string;
  nombre: string;
  ruta: string;
  peso: number;
  comprimido: boolean;
  producto_id: string | null;
  notas: string;
  creado: string;
}

export const COLUMNAS_ARCHIVO = "id,nombre,ruta,peso,comprimido,producto_id,notas,creado";

export const esArchivo3D = (nombre: string) => EXTENSIONES.some((e) => nombre.toLowerCase().endsWith(e));
export const esSTL = (nombre: string) => nombre.toLowerCase().endsWith(".stl");

/** "lampara-de-luna.stl" → "lampara-de-luna". */
export const sinExtension = (nombre: string) => nombre.replace(/\.(stl|3mf)$/i, "");

export function pesoLegible(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;
}

async function comprimir(archivo: File): Promise<Blob> {
  const flujo = archivo.stream().pipeThrough(new CompressionStream("gzip"));
  return new Response(flujo).blob();
}

/** Sube un STL o 3MF y lo anota en la base. Devuelve la fila nueva. */
export async function subirArchivo(archivo: File, productoId: string | null): Promise<ArchivoSTL> {
  if (!esArchivo3D(archivo.name)) throw new Error(`"${archivo.name}" no es un STL ni un 3MF.`);
  if (archivo.size > PESO_MAXIMO_ORIGINAL) throw new Error(`"${archivo.name}" pesa más de 400 MB.`);

  // Los 3MF ya vienen comprimidos por dentro (son un ZIP): se suben tal cual.
  const comprimido = esSTL(archivo.name) && typeof CompressionStream !== "undefined";
  const cuerpo: Blob = comprimido ? await comprimir(archivo) : archivo;
  if (cuerpo.size > PESO_MAXIMO) {
    throw new Error(
      `"${archivo.name}" es muy pesado para subir (${pesoLegible(cuerpo.size)}${comprimido ? " comprimido" : ""}; el máximo es 50 MB).`,
    );
  }

  const extension = esSTL(archivo.name) ? (comprimido ? "stl.gz" : "stl") : "3mf";
  const ruta = `${crypto.randomUUID()}.${extension}`;
  const tipo = comprimido ? "application/gzip" : esSTL(archivo.name) ? "application/octet-stream" : "model/3mf";

  const balde = base().storage.from(BALDE);
  const { error } = await balde.upload(ruta, cuerpo, { contentType: tipo, upsert: false });
  if (error) throw new Error(`No se pudo subir "${archivo.name}": ${error.message}`);

  try {
    return await sacar<ArchivoSTL>(
      base()
        .from("archivos_stl")
        .insert({ nombre: archivo.name, ruta, peso: archivo.size, comprimido, producto_id: productoId })
        .select(COLUMNAS_ARCHIVO)
        .single(),
    );
  } catch (e) {
    await balde.remove([ruta]);
    throw e;
  }
}

/** Trae el archivo tal como se subió (descomprimido si hace falta). */
export async function bajarArchivo(archivo: Pick<ArchivoSTL, "ruta" | "comprimido" | "nombre">): Promise<Blob> {
  const { data, error } = await base().storage.from(BALDE).download(archivo.ruta);
  if (error || !data) throw new Error(`No se pudo bajar "${archivo.nombre}". Probá de nuevo.`);
  if (!archivo.comprimido) return data;
  const flujo = data.stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(flujo).blob();
}

/** Baja el archivo y lo guarda en la compu o el celular con su nombre original. */
export async function descargarArchivo(archivo: Pick<ArchivoSTL, "ruta" | "comprimido" | "nombre">) {
  const blob = await bajarArchivo(archivo);
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(blob);
  enlace.download = archivo.nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000);
}

export async function borrarArchivo(archivo: Pick<ArchivoSTL, "id" | "ruta">): Promise<void> {
  await sacar(base().from("archivos_stl").delete().eq("id", archivo.id));
  // Si falla, queda el archivo suelto en la base: no afecta a nada.
  await base().storage.from(BALDE).remove([archivo.ruta]);
}

export async function asociarArchivo(id: string, productoId: string | null): Promise<void> {
  await sacar(base().from("archivos_stl").update({ producto_id: productoId }).eq("id", id));
}

/** Los archivos de varios productos (para la ficha del producto y los pedidos). */
export async function archivosDe(productoIds: string[]): Promise<ArchivoSTL[]> {
  const ids = [...new Set(productoIds)];
  if (!ids.length) return [];
  return sacar<ArchivoSTL[]>(
    base().from("archivos_stl").select(COLUMNAS_ARCHIVO).in("producto_id", ids).order("nombre"),
  );
}

/** Compara nombres sin tildes, mayúsculas ni signos: "Lámpara de Luna v2" ≈ "lampara-de-luna-v2". */
export const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Si el nombre del archivo es el de un producto (o su slug), devuelve ese producto. */
export function productoPorNombre<T extends { id: string; slug: string; nombre: string }>(
  nombreArchivo: string,
  productos: T[],
): T | undefined {
  const clave = normalizar(sinExtension(nombreArchivo));
  return productos.find((p) => normalizar(p.slug) === clave || normalizar(p.nombre) === clave);
}
