import type { Metadata } from "next";
import Link from "next/link";
import { HeroImpresion } from "@/components/inicio/HeroImpresion";
import { BloqueNavidad } from "@/components/navidad/BloqueNavidad";
import { TarjetaProducto } from "@/components/producto/TarjetaProducto";
import { IconoFlecha } from "@/components/sitio/Iconos";
import { navidad } from "@/data/navidad";
import { piezasDeNavidad, productosEstrella } from "@/lib/catalogo";
import { precio } from "@/lib/formato";
import { obtenerTienda } from "@/lib/tienda";
import { linkWhatsApp } from "@/lib/whatsapp";

// El título y la descripción vienen del layout; acá solo se fija la dirección canónica del inicio.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Inicio() {
  const tienda = await obtenerTienda();
  const { negocio } = tienda;
  const estrellas = productosEstrella(tienda);
  const { personalizados } = negocio;
  const PASOS = [
    ["Nos contás la idea", "Con una descripción o una foto de referencia."],
    ["Te cotizamos", "Según las horas de impresión, los gramos de material y las horas de diseño."],
    ["Te la entregamos", `En ${personalizados.entrega}.`],
  ];

  return (
    <>
      <HeroImpresion frase={negocio.frase} />

      {navidad.activa && <BloqueNavidad piezas={piezasDeNavidad(tienda).slice(0, 4)} />}

      {/* Piezas estrella */}
      <section id="piezas" className={navidad.activa ? "divisor" : undefined}>
        <div className="ancho py-20 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 className="titular titular-l">
            Piezas <span className="text-rojo-vivo">estrella</span>
          </h2>
          <Link
            href="/catalogo"
            className="enlace inline-flex min-h-11 items-center gap-2 font-semibold"
          >
            Ver todo el catálogo <IconoFlecha className="size-4.5" />
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-6">
          {estrellas.map((producto) => (
            <li key={producto.slug}>
              <TarjetaProducto producto={producto} />
            </li>
          ))}
        </ul>
        </div>
      </section>

      {/* A medida */}
      <section className="divisor">
        <div className="ancho grid gap-12 py-20 lg:grid-cols-2 lg:gap-20 lg:py-28">
          <div>
            <h2 className="titular titular-l max-w-[14ch]">
              ¿No está en el catálogo? <span className="text-rojo-vivo">La hacemos</span>
            </h2>
            <p className="mt-5 max-w-[42ch] text-lg text-tinta-2">
              Hacemos {personalizados.hacen.slice(0, -1).join(", ").toLowerCase()} y más.
            </p>
            <ol className="mt-8 flex max-w-[32rem] flex-col">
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
          <dl className="self-center border-t border-linea">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-b border-linea py-6">
              <dt className="text-lg text-tinta-2">Precio</dt>
              <dd className="titular titular-m">Desde {precio(personalizados.desde)}</dd>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 border-b border-linea py-6">
              <dt className="text-lg text-tinta-2">Entrega</dt>
              <dd className="titular titular-m">{personalizados.entrega}</dd>
            </div>
            <div className="py-6">
              <dt className="text-lg text-tinta-2">Cotizamos según</dt>
              <dd className="mt-3 flex flex-wrap gap-2">
                {personalizados.cotizanPor.map((item) => (
                  <span
                    key={item}
                    className="rounded-full px-4 py-2 text-[0.9375rem] shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
                  >
                    {item}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Envíos, retiro y pagos */}
      <section id="envios" className="divisor">
        <div className="ancho grid gap-12 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-20 lg:py-28">
          <div>
            <h2 className="titular titular-l max-w-[12ch]">Envíos, retiro y pagos</h2>
            <p className="mt-5 max-w-[40ch] text-lg text-tinta-2">
              {negocio.envios.alcance} Por {negocio.envios.empresa}. El costo depende de la
              distancia.
            </p>
          </div>
          <div>
            <dl className="border-t border-linea">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 border-b border-linea py-4">
                <dt className="text-[1.0625rem] font-semibold">Envío por {negocio.envios.empresa}</dt>
                <dd className="text-right text-[1.0625rem]">{negocio.envios.costo}</dd>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 border-b border-linea py-4">
                <dt className="text-[1.0625rem] font-semibold">{negocio.retiro.publico}</dt>
                <dd className="text-right text-[1.0625rem]">{negocio.retiro.costo}</dd>
              </div>
              <div className="py-4">
                <dt className="text-[1.0625rem] font-semibold">Cambios</dt>
                <dd className="mt-1 text-[0.9375rem] text-tinta-2">{negocio.cambios}</dd>
              </div>
            </dl>
            <h3 className="mt-8 text-[0.9375rem] font-semibold text-tinta-2">Medios de pago</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {negocio.mediosDePago.map((medio) => (
                <li
                  key={medio.nombre}
                  className="rounded-full px-4 py-2 text-[0.9375rem] shadow-[inset_0_0_0_1.5px_var(--color-linea)]"
                >
                  {medio.nombre}
                  {medio.nota ? <span className="text-tinta-2"> · {medio.nota}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Cierre */}
      <section className="divisor">
        {/* Luz roja que sube desde abajo, como la del taller */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_90%_at_82%_110%,rgb(229_38_43/0.2),transparent_70%)]"
        />
        <div className="ancho relative py-24 lg:py-36">
          <p className="titular titular-xl max-w-[13ch]">
            ¿Tenés una idea? <span className="text-rojo-vivo">La imprimimos</span>
          </p>
          <div className="mt-9 flex flex-col gap-3 xs:flex-row">
            <a
              href={linkWhatsApp(negocio, `Hola ${negocio.nombre}, tengo una idea para imprimir.`)}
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

      {/* Nosotros */}
      <section id="nosotros" className="divisor">
        <div className="ancho grid gap-10 py-20 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:gap-20 lg:py-28">
          <div>
            <h2 className="titular titular-l">Nosotros</h2>
            <p className="mt-6 max-w-[46ch] text-[clamp(1.0625rem,0.95rem+0.55vw,1.375rem)] leading-relaxed font-medium text-pretty whitespace-pre-line">
              {negocio.nosotros}
            </p>
          </div>
          <div className="self-end">
            <p className="text-lg text-tinta-2">{negocio.atencion}.</p>
            <ul className="mt-4 flex flex-col text-[1.0625rem]">
              <li>
                <a
                  href={linkWhatsApp(negocio)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="enlace inline-flex min-h-11 items-center"
                >
                  WhatsApp {negocio.whatsappVisible}
                </a>
              </li>
              <li>
                <a
                  href={`https://www.instagram.com/${negocio.instagram}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="enlace inline-flex min-h-11 items-center"
                >
                  Instagram @{negocio.instagram}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${negocio.mail}`}
                  className="enlace inline-flex min-h-11 items-center break-all"
                >
                  {negocio.mail}
                </a>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
