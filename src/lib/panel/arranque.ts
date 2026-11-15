"use client";

// Primera carga de la base: pasa a la base lo que hoy está escrito en src/data/tienda.ts.
import { productoAFila, tiendaDeRespaldo } from "@/lib/tienda-base";
import { avisarALaTienda, base, sacar } from "./base";

/** `true` si la base ya tiene los datos del negocio (o sea, ya se cargó alguna vez). */
export async function baseCargada(): Promise<boolean> {
  const filas = await sacar<{ id: string }[]>(base().from("ajustes").select("id").eq("id", "negocio"));
  return filas.length > 0;
}

/**
 * Carga categorías, colores, productos y datos del negocio. Se puede correr más de una vez:
 * lo que ya existe (mismo id o misma dirección de producto) no se pisa.
 * La dirección privada de retiro NO se carga acá: se escribe a mano en Ajustes.
 */
export async function cargarCatalogoInicial(): Promise<number> {
  const tienda = tiendaDeRespaldo();
  const b = base();

  await sacar(
    b.from("categorias").upsert(
      tienda.categorias.map((c, i) => ({ id: c.id, nombre: c.nombre, orden: i })),
      { onConflict: "id", ignoreDuplicates: true },
    ),
  );
  await sacar(
    b.from("filamentos").upsert(
      Object.entries(tienda.filamentos).map(([id, f], i) => ({ id, nombre: f.nombre, hex: f.hex, orden: i })),
      { onConflict: "id", ignoreDuplicates: true },
    ),
  );
  await sacar(
    b.from("productos").upsert(
      tienda.productos.map((p, i) => productoAFila(p, (i + 1) * 10)),
      { onConflict: "slug", ignoreDuplicates: true },
    ),
  );
  // Los datos del negocio van al final: son la señal de que la base ya está cargada.
  await sacar(
    b.from("ajustes").upsert(
      [
        { id: "tienda", valor: { modelosProvisorios: tienda.modelosProvisorios } },
        { id: "negocio", valor: tienda.negocio },
      ],
      { onConflict: "id", ignoreDuplicates: true },
    ),
  );
  await avisarALaTienda();
  return tienda.productos.length;
}
