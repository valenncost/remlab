"use client";

import { IconoMas, IconoMenos } from "@/components/sitio/Iconos";

interface Props {
  valor: number;
  maximo?: number;
  /** Para lectores de pantalla: "Cantidad de Fidget hexagonal". */
  etiqueta: string;
  alCambiar: (valor: number) => void;
}

export function Cantidad({ valor, maximo = 99, etiqueta, alCambiar }: Props) {
  const boton =
    "grid size-11 place-items-center rounded-md text-tinta transition-[transform,background-color] duration-150 ease-salida active:scale-[0.9] disabled:text-linea disabled:active:scale-100 [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-white/8";
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className="inline-flex h-13 items-center rounded-lg px-1 shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
    >
      <button
        type="button"
        className={boton}
        aria-label="Quitar una unidad"
        disabled={valor <= 1}
        onClick={() => alCambiar(valor - 1)}
      >
        <IconoMenos className="size-5" />
      </button>
      <output aria-live="polite" className="min-w-9 text-center text-[1.0625rem] font-semibold">
        {valor}
      </output>
      <button
        type="button"
        className={boton}
        aria-label="Sumar una unidad"
        disabled={valor >= maximo}
        onClick={() => alCambiar(valor + 1)}
      >
        <IconoMas className="size-5" />
      </button>
    </div>
  );
}
