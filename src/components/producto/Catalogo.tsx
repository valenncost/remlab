"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTienda } from "@/components/sitio/ProveedorTienda";
import { esCategoria, productosDeCategoria } from "@/lib/catalogo";
import type { CategoriaId } from "@/lib/tipos";
import { TarjetaProducto } from "./TarjetaProducto";

/** Lee la categoría de la dirección: /catalogo?categoria=lamparas */
export function CatalogoFiltrable() {
  const tienda = useTienda();
  const pedida = useSearchParams().get("categoria");
  return <VistaCatalogo categoria={esCategoria(tienda, pedida) ? pedida : null} />;
}

export function VistaCatalogo({ categoria }: { categoria: CategoriaId | null }) {
  const tienda = useTienda();
  const visibles = productosDeCategoria(tienda, categoria);
  const filtros: { id: CategoriaId | null; nombre: string }[] = [
    { id: null, nombre: "Todo" },
    ...tienda.categorias,
  ];

  return (
    <>
      <nav
        aria-label="Categorías"
        className="-mx-5 mt-8 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0"
      >
        <ul className="flex w-max gap-2 md:w-auto md:flex-wrap">
          {filtros.map((f) => {
            const activo = f.id === categoria;
            return (
              <li key={f.id ?? "todo"}>
                <Link
                  href={f.id ? `/catalogo?categoria=${f.id}` : "/catalogo"}
                  replace
                  scroll={false}
                  aria-current={activo ? "true" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full px-4.5 text-[0.9375rem] font-medium whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-200 ease-salida active:scale-[0.96] ${
                    activo
                      ? "bg-tinta text-fondo"
                      : "text-tinta-2 shadow-[inset_0_0_0_1.5px_var(--color-linea)] hover:text-tinta hover:shadow-[inset_0_0_0_1.5px_var(--color-tinta-2)]"
                  }`}
                >
                  {f.nombre}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <p aria-live="polite" className="mt-6 text-[0.9375rem] text-tinta-2">
        {visibles.length} {visibles.length === 1 ? "pieza" : "piezas"}
      </p>

      {visibles.length ? (
        <MotionConfig reducedMotion="user">
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:gap-x-6 xl:grid-cols-4">
            <AnimatePresence mode="popLayout" initial={false}>
              {visibles.map((producto, i) => (
                <motion.li
                  key={producto.slug}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ type: "spring", duration: 0.45, bounce: 0 }}
                >
                  <TarjetaProducto producto={producto} prioridad={i < 4} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </MotionConfig>
      ) : (
        <div className="mt-10 max-w-md">
          <p className="text-lg">Todavía no hay piezas en esta categoría.</p>
          <Link href="/personalizados" className="boton boton-linea mt-5">
            Pedir una pieza a medida
          </Link>
        </div>
      )}
    </>
  );
}
