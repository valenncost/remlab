import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HeroNavidad } from "@/components/navidad/HeroNavidad";
import { TarjetaProducto } from "@/components/producto/TarjetaProducto";
import { navidad } from "@/data/navidad";
import { piezasDeNavidad, vueltaDe } from "@/lib/catalogo";
import { obtenerTienda } from "@/lib/tienda";
import { linkWhatsApp } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Navidad",
  description: "Gnomos, arbolitos y adornos de Navidad impresos en 3D por REMLAB. Se hacen a pedido.",
  alternates: { canonical: "/navidad" },
};

/**
 * Cuántas piezas van grandes (de a dos por fila) para que las demás, de a tres,
 * completen siempre la última fila.
 */
const cuantasGrandes = (total: number) => Math.min(total, [0, 4, 2][total % 3]);

export default async function Navidad() {
  if (!navidad.activa) notFound();
  const tienda = await obtenerTienda();
  const { negocio } = tienda;
  const piezas = piezasDeNavidad(tienda);
  const grandes = cuantasGrandes(piezas.length);

  return (
    <>
      <HeroNavidad
        whatsapp={linkWhatsApp(negocio, `Hola ${negocio.nombre}, quería consultar por las piezas de Navidad.`)}
      />

      <section id="piezas-navidad" className="divisor">
        <div className="ancho py-20 lg:py-28">
          <h2 className="titular titular-l">
            Para el árbol <span className="text-rojo-vivo">y para la mesa</span>
          </h2>
          <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-6 lg:gap-x-6 lg:gap-y-14">
            {piezas.map((producto, i) => (
              <li
                key={producto.slug}
                className={`${i === 0 && piezas.length % 2 ? "col-span-2" : ""} ${
                  i < grandes ? "lg:col-span-3" : "lg:col-span-2"
                }`}
              >
                <TarjetaProducto producto={producto} vuelta={vueltaDe(producto)} prioridad={i < 2} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="divisor">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_90%_at_82%_110%,rgb(229_38_43/0.2),transparent_70%)]"
        />
        <div className="ancho relative py-24 lg:py-32">
          <p className="titular titular-l max-w-[16ch]">
            ¿Buscás otro adorno? <span className="text-rojo-vivo">Lo imprimimos</span>
          </p>
          <div className="mt-9 flex flex-col gap-3 xs:flex-row">
            <Link href="/personalizados" className="boton boton-rojo">
              Pedir una pieza a medida
            </Link>
            <Link href="/catalogo" className="boton boton-linea">
              Ver el catálogo
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
