import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { preload } from "react-dom";
import { FichaProducto } from "@/components/producto/FichaProducto";
import { TarjetaProducto } from "@/components/producto/TarjetaProducto";
import { buscarProducto, fotosDe, miniatura, nombreCategoria, urlAbsoluta, vueltaDe } from "@/lib/catalogo";
import { obtenerTienda } from "@/lib/tienda";

// Las piezas que existen al compilar quedan generadas; las que se sumen después
// desde el panel se arman la primera vez que alguien las visita.
export async function generateStaticParams() {
  const { productos } = await obtenerTienda();
  return productos.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/producto/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const tienda = await obtenerTienda();
  const { negocio } = tienda;
  const producto = buscarProducto(tienda, slug);
  if (!producto) return {};
  const descripcion = resumir(producto.descripcion);
  const imagen = producto.fotos.length > 0 ? fotosDe(producto)[0].grande : "/og.jpg";
  return {
    title: producto.nombre,
    description: descripcion,
    alternates: { canonical: `/producto/${producto.slug}` },
    // Al definir openGraph acá, reemplaza al del layout completo: se repiten los datos fijos.
    openGraph: {
      type: "website",
      locale: "es_AR",
      siteName: negocio.nombre,
      url: `/producto/${producto.slug}`,
      title: `${producto.nombre} · ${negocio.nombre}`,
      description: descripcion,
      images: [{ url: imagen, alt: producto.nombre }],
    },
    twitter: { card: "summary_large_image", images: [imagen] },
  };
}

/** Descripción corta para buscadores: hasta ~155 caracteres, cortada en una palabra entera. */
function resumir(texto: string, largo = 155): string {
  if (texto.length <= largo) return texto;
  const corte = texto.slice(0, largo - 1);
  return `${corte.slice(0, corte.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "")}…`;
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
  const tienda = await obtenerTienda();
  const { negocio, productos } = tienda;
  const producto = buscarProducto(tienda, slug);
  if (!producto) notFound();

  // La imagen principal es lo más grande de la pantalla: se pide antes que el resto.
  const vuelta = vueltaDe(producto);
  if (vuelta) preload(`${vuelta}.webp`, { as: "image", fetchPriority: "high" });
  else if (producto.fotos.length > 0) {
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
    url: `https://${negocio.dominio}/producto/${producto.slug}`,
    image:
      producto.fotos.length > 0
        ? fotosDe(producto).map((f) => urlAbsoluta(negocio.dominio, f.grande))
        : [urlAbsoluta(negocio.dominio, miniatura(producto))],
    category: nombreCategoria(tienda, producto.categoria),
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

  const migas = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Inicio", item: `https://${negocio.dominio}/` },
      { "@type": "ListItem", position: 2, name: "Catálogo", item: `https://${negocio.dominio}/catalogo` },
      {
        "@type": "ListItem",
        position: 3,
        name: producto.nombre,
        item: `https://${negocio.dominio}/producto/${producto.slug}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([datosEstructurados, migas]).replace(/</g, "\\u003c"),
        }}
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
            {nombreCategoria(tienda, producto.categoria)}
          </Link>
        </nav>

        <FichaProducto producto={producto} />
      </div>

      <section className="divisor">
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
