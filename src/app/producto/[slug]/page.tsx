import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { preload } from "react-dom";
import { FichaProducto } from "@/components/producto/FichaProducto";
import { TarjetaProducto } from "@/components/producto/TarjetaProducto";
import { negocio, productos } from "@/data/tienda";
import { buscarProducto, fotosDe, miniatura, nombreCategoria } from "@/lib/catalogo";

export function generateStaticParams() {
  return productos.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/producto/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const producto = buscarProducto(slug);
  if (!producto) return {};
  return {
    title: producto.nombre,
    description: producto.descripcion.slice(0, 155),
    alternates: { canonical: `/producto/${producto.slug}` },
  };
}

export default function PaginaProducto({ params }: PageProps<"/producto/[slug]">) {
  // Las piezas del catálogo se generan completas al compilar. El esqueleto solo
  // se ve un instante al navegar o si la dirección no corresponde a ninguna pieza.
  return (
    <Suspense fallback={<Esqueleto />}>
      <Contenido params={params} />
    </Suspense>
  );
}

function Esqueleto() {
  return (
    <div
      aria-busy="true"
      className="ancho min-h-[120svh] pt-[calc(var(--alto-header)+1.25rem)] pb-20 lg:pt-[calc(var(--alto-header)+2rem)]"
    >
      <div className="mt-16 grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-14">
        <div className="aspect-square animate-pulse rounded-2xl bg-panel lg:aspect-auto lg:h-[min(calc(100svh-var(--alto-header)-3rem),46rem)]" />
        <div className="flex flex-col gap-5 lg:py-4">
          <div className="h-24 w-4/5 animate-pulse rounded-lg bg-panel" />
          <div className="h-6 w-3/5 animate-pulse rounded-lg bg-panel" />
          <div className="h-10 w-2/5 animate-pulse rounded-lg bg-panel" />
        </div>
      </div>
    </div>
  );
}

async function Contenido({ params }: Pick<PageProps<"/producto/[slug]">, "params">) {
  const { slug } = await params;
  const producto = buscarProducto(slug);
  if (!producto) notFound();

  // La foto principal es lo más grande de la pantalla: se pide antes que el resto.
  if (producto.fotos > 0) {
    preload(fotosDe(producto)[0].grande, { as: "image", fetchPriority: "high" });
  }

  const relacionados = productos
    .filter((p) => p.slug !== producto.slug)
    .sort(
      (a, b) =>
        Number(b.categoria === producto.categoria) - Number(a.categoria === producto.categoria),
    )
    .slice(0, 4);

  const datosEstructurados = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: producto.nombre,
    description: producto.descripcion,
    image: `https://${negocio.dominio}${miniatura(producto)}`,
    brand: { "@type": "Brand", name: negocio.nombre },
    // Sin precio cargado no se publica oferta (undefined no se escribe en el JSON).
    offers: producto.precio === null ? undefined : {
      "@type": "Offer",
      price: producto.precio,
      priceCurrency: "ARS",
      availability:
        producto.disponibilidad === "stock-y-pedido"
          ? "https://schema.org/InStock"
          : "https://schema.org/PreOrder",
      url: `https://${negocio.dominio}/producto/${producto.slug}`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datosEstructurados).replace(/</g, "\\u003c") }}
      />
      <div className="ancho pt-[calc(var(--alto-header)+1.25rem)] pb-20 lg:pt-[calc(var(--alto-header)+2rem)]">
        <nav aria-label="Ubicación" className="text-[0.9375rem] text-tinta-2">
          <Link href="/catalogo" className="enlace inline-flex min-h-11 items-center hover:text-tinta">
            Catálogo
          </Link>
          <span aria-hidden className="mx-2.5">
            /
          </span>
          <Link
            href={`/catalogo?categoria=${producto.categoria}`}
            className="enlace inline-flex min-h-11 items-center hover:text-tinta"
          >
            {nombreCategoria(producto.categoria)}
          </Link>
        </nav>

        <FichaProducto producto={producto} />
      </div>

      <section className="border-t border-linea">
        <div className="ancho py-16 lg:py-24">
          <h2 className="titular titular-m">Otras piezas del catálogo</h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
            {relacionados.map((p) => (
              <li key={p.slug}>
                <TarjetaProducto producto={p} />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
