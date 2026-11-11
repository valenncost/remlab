import Link from "next/link";
import { HeroImpresion } from "@/components/inicio/HeroImpresion";
import { TarjetaProducto } from "@/components/producto/TarjetaProducto";
import { IconoFlecha } from "@/components/sitio/Iconos";
import { Visor3D } from "@/components/visor/Visor3D";
import { filamentos, negocio, piezaALaMedida, piezaDelInicio } from "@/data/tienda";
import { buscarProducto, coloresDe, productosEstrella, rutaPoster } from "@/lib/catalogo";
import { medidas, precio } from "@/lib/formato";
import { linkWhatsApp } from "@/lib/whatsapp";

const PASOS = [
  ["Nos contás la idea", "Con una descripción o una foto de referencia."],
  ["Te pasamos precio y demora", "Por WhatsApp, antes de imprimir nada."],
  ["Te llega a tu casa", "Impresa en el color que elegiste."],
];

export default function Inicio() {
  const estrellas = productosEstrella();
  const pieza = buscarProducto(piezaDelInicio) ?? estrellas[0];
  const ejemplo = buscarProducto(piezaALaMedida.slug) ?? estrellas[0];
  const colorEjemplo = filamentos[piezaALaMedida.color] ?? coloresDe(ejemplo)[0];

  return (
    <>
      <HeroImpresion
        frase={negocio.frase}
        pieza={{
          slug: pieza.slug,
          codigo: pieza.codigo,
          nombre: pieza.nombre,
          precio: precio(pieza.precio),
          medidas: medidas(pieza.medidas),
          modelo: pieza.modelo,
          colores: coloresDe(pieza),
        }}
      />

      {/* Piezas estrella */}
      <section className="ancho py-20 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 className="titular titular-l">Piezas estrella</h2>
          <Link
            href="/catalogo"
            className="enlace inline-flex min-h-11 items-center gap-2 font-semibold"
          >
            Ver todo el catálogo <IconoFlecha className="size-4.5" />
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
          {estrellas.slice(0, 4).map((producto) => (
            <li key={producto.slug}>
              <TarjetaProducto producto={producto} />
            </li>
          ))}
        </ul>
      </section>

      {/* A medida */}
      <section className="border-t border-linea">
        <div className="ancho grid items-center gap-12 py-20 lg:grid-cols-2 lg:gap-20 lg:py-28">
          <div>
            <h2 className="titular titular-l max-w-[14ch]">¿No está en el catálogo? La hacemos</h2>
            <p className="mt-5 max-w-[42ch] text-lg text-tinta-2">
              Un regalo con nombre, un repuesto que no se consigue, llaveros con tu logo para un
              evento. Si se puede dibujar, se puede imprimir.
            </p>
            <ol className="mt-8 flex max-w-[30rem] flex-col">
              {PASOS.map(([titulo, detalle], i) => (
                <li key={titulo} className="grid grid-cols-[2.75rem_1fr] border-t border-linea py-4">
                  <span className="dato pt-1 text-tinta-2">{String(i + 1).padStart(2, "0")}</span>
                  <p>
                    <span className="font-semibold">{titulo}.</span>{" "}
                    <span className="text-tinta-2">{detalle}</span>
                  </p>
                </li>
              ))}
            </ol>
            <Link href="/personalizados" className="boton boton-rojo mt-8">
              Pedir una pieza a medida
            </Link>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-[34rem] overflow-hidden rounded-2xl bg-panel">
            <div
              aria-hidden
              className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,rgb(229_38_43/0.12),transparent_72%)]"
            />
            <Visor3D
              modelo={ejemplo.modelo}
              poster={rutaPoster(ejemplo, piezaALaMedida.color)}
              alt={`${ejemplo.nombre}, ejemplo de pieza hecha a medida`}
              color={colorEjemplo.hex}
              modo="tarjeta"
              girando
            />
          </div>
        </div>
      </section>

      {/* Envíos y pagos */}
      <section id="envios" className="border-t border-linea">
        <div className="ancho grid gap-12 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-20 lg:py-28">
          <div>
            <h2 className="titular titular-l max-w-[13ch]">Llega a tu casa, en todo el país</h2>
            <p className="mt-5 max-w-[40ch] text-lg text-tinta-2">
              Las piezas en stock salen en 24 horas. Las que se imprimen a pedido salen apenas
              terminan, y te avisamos por WhatsApp.
            </p>
          </div>
          <div>
            <h3 className="text-[0.9375rem] font-semibold text-tinta-2">Envíos</h3>
            <dl className="mt-3 border-t border-linea">
              {negocio.envios.map((e) => (
                <div
                  key={e.zona}
                  className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-1 border-b border-linea py-4"
                >
                  <dt className="text-[1.0625rem] font-semibold">{e.zona}</dt>
                  <dd className="text-right text-[1.0625rem]">{e.costo}</dd>
                  <dd className="col-span-2 text-[0.9375rem] text-tinta-2">Llega en {e.demora}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-10 text-[0.9375rem] font-semibold text-tinta-2">Medios de pago</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {negocio.mediosDePago.map((medio) => (
                <li
                  key={medio}
                  className="rounded-full px-4 py-2 text-[0.9375rem] shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
                >
                  {medio}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Cierre */}
      <section className="border-t border-linea">
        <div className="ancho py-24 lg:py-36">
          <p className="titular titular-xl max-w-[13ch]">¿Tenés una idea? La imprimimos</p>
          <div className="mt-9 flex flex-col gap-3 xs:flex-row">
            <a
              href={linkWhatsApp(`Hola ${negocio.nombre}, tengo una idea para imprimir.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="boton boton-rojo"
            >
              Escribinos por WhatsApp
            </a>
            <Link href="/catalogo" className="boton boton-linea">
              Ver el catálogo
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
