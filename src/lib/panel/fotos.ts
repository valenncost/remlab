"use client";

// Fotos de producto: se achican en el navegador y se suben a la base (Storage).
import { conexion } from "@/data/conexion";
import type { Foto } from "@/lib/tipos";
import { base } from "./base";

const BALDE = "fotos";
/** Mismos tamaños que usa `npm run fotos` para las fotos de arranque. */
const LADO_GALERIA = 1500;
const LADO_MINIATURA = 640;
const PESO_MAXIMO = 25 * 1024 * 1024;

async function achicar(imagen: ImageBitmap, lado: number, calidad: number): Promise<Blob> {
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  const pincel = lienzo.getContext("2d");
  if (!pincel) throw new Error("Este navegador no puede preparar la foto.");
  pincel.imageSmoothingQuality = "high";
  pincel.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);

  const exportar = (tipo: string) =>
    new Promise<Blob | null>((listo) => lienzo.toBlob(listo, tipo, calidad));
  // Algunos navegadores no saben guardar WebP y devuelven PNG: ahí se usa JPG.
  let archivo = await exportar("image/webp");
  if (!archivo || archivo.type !== "image/webp") archivo = await exportar("image/jpeg");
  if (!archivo) throw new Error("No se pudo preparar la foto.");
  return archivo;
}

/** Achica una foto elegida por el usuario y la sube. Devuelve sus dos direcciones. */
export async function subirFoto(archivo: File): Promise<Foto> {
  if (archivo.size > PESO_MAXIMO) throw new Error(`"${archivo.name}" pesa más de 25 MB.`);

  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`No se pudo leer "${archivo.name}". Probá con una foto JPG o PNG.`);
  }

  try {
    const [grande, mini] = await Promise.all([
      achicar(imagen, LADO_GALERIA, 0.82),
      achicar(imagen, LADO_MINIATURA, 0.8),
    ]);
    const nombre = crypto.randomUUID();
    const extension = (blob: Blob) => (blob.type === "image/webp" ? "webp" : "jpg");
    const rutas = {
      grande: `productos/${nombre}.${extension(grande)}`,
      mini: `productos/${nombre}-m.${extension(mini)}`,
    };

    const balde = base().storage.from(BALDE);
    for (const [ruta, blob] of [
      [rutas.grande, grande],
      [rutas.mini, mini],
    ] as const) {
      const { error } = await balde.upload(ruta, blob, {
        contentType: blob.type,
        cacheControl: "31536000",
        upsert: false,
      });
      if (error) throw new Error(`No se pudo subir "${archivo.name}": ${error.message}`);
    }

    return {
      grande: balde.getPublicUrl(rutas.grande).data.publicUrl,
      mini: balde.getPublicUrl(rutas.mini).data.publicUrl,
    };
  } finally {
    imagen.close();
  }
}

/** Borra de la base las fotos subidas desde el panel. Las que vienen con el sitio (/fotos/…) no se tocan. */
export async function borrarFotos(fotos: Foto[]): Promise<void> {
  const prefijo = `${conexion.url}/storage/v1/object/public/${BALDE}/`;
  const rutas = fotos
    .flatMap((f) => [f.grande, f.mini])
    .filter((url) => url.startsWith(prefijo))
    .map((url) => decodeURIComponent(url.slice(prefijo.length)));
  if (!rutas.length) return;
  // Si falla, queda un archivo suelto en la base: no afecta a la tienda.
  await base().storage.from(BALDE).remove(rutas);
}
