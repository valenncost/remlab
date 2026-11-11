"use client";

import type { ColorDeProducto } from "@/lib/catalogo";

interface Props {
  /** Nombre del grupo de radios; tiene que ser único en la página. */
  nombre: string;
  colores: ColorDeProducto[];
  elegido: string;
  alElegir: (color: ColorDeProducto) => void;
}

/**
 * Muestras de filamento. Es un grupo de radios: funciona con teclado y lector de pantalla.
 * El nombre del color elegido se ve arriba y cambia al tocar; con mouse, cada muestra
 * también lo muestra al pasar por encima.
 */
export function SelectorColor({ nombre, colores, elegido, alElegir }: Props) {
  const actual = colores.find((c) => c.id === elegido) ?? colores[0];

  return (
    <fieldset>
      <legend className="text-[0.9375rem] text-tinta-2">
        Color del filamento: <span className="font-semibold text-tinta">{actual.nombre}</span>
      </legend>
      <div className="mt-3 flex flex-wrap gap-x-1 gap-y-0.5">
        {colores.map((color) => (
          <label
            key={color.id}
            title={color.nombre}
            className="group relative grid size-11 cursor-pointer place-items-center rounded-full transition-transform duration-150 ease-salida active:scale-[0.92]"
          >
            <input
              type="radio"
              name={nombre}
              value={color.id}
              checked={color.id === actual.id}
              onChange={() => alElegir(color)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className="absolute inset-0 rounded-full border-[1.5px] border-transparent transition-[border-color,transform] duration-200 ease-salida peer-checked:border-tinta peer-focus-visible:border-tinta peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-rojo-vivo"
            />
            <span
              aria-hidden
              className="size-8 rounded-full shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22),inset_0_-6px_10px_rgb(0_0_0/0.28)] transition-transform duration-200 ease-salida peer-checked:scale-[0.84] [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[0.92]"
              style={{ backgroundColor: color.hex }}
            />
            <span className="sr-only">{color.nombre}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
