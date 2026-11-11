"use client";

import type { OpcionProducto } from "@/lib/tipos";

interface Props {
  /** Nombre del grupo de radios; tiene que ser único en la página. */
  nombre: string;
  opcion: OpcionProducto;
  elegido: string;
  alElegir: (id: string) => void;
}

/** Elección entre pocas opciones (por ejemplo, luz cálida o fría), como botones en fila. */
export function SelectorOpcion({ nombre, opcion, elegido, alElegir }: Props) {
  const actual = opcion.valores.find((v) => v.id === elegido) ?? opcion.valores[0];

  return (
    <fieldset>
      <legend className="text-[0.9375rem] text-tinta-2">
        {opcion.nombre}: <span className="font-semibold text-tinta">{actual.nombre}</span>
      </legend>
      <div className="mt-3 inline-flex rounded-lg p-1 shadow-[inset_0_0_0_1.5px_var(--color-linea)]">
        {opcion.valores.map((valor) => (
          <label
            key={valor.id}
            className="relative inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md px-5 text-[0.9375rem] font-medium transition-[background-color,color,transform] duration-200 ease-salida active:scale-[0.97] has-checked:bg-tinta has-checked:text-fondo has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-rojo-vivo [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/8 [@media(hover:hover)_and_(pointer:fine)]:has-checked:hover:bg-tinta"
          >
            <input
              type="radio"
              name={nombre}
              value={valor.id}
              checked={valor.id === actual.id}
              onChange={() => alElegir(valor.id)}
              className="sr-only"
            />
            {valor.hex && (
              <span
                aria-hidden
                className="size-3.5 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.25)]"
                style={{ backgroundColor: valor.hex }}
              />
            )}
            {valor.nombre}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
