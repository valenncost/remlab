import Link from "next/link";
import { datosDePrueba, negocio } from "@/data/tienda";
import { linkWhatsApp } from "@/lib/whatsapp";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t border-linea bg-panel">
      <div className="ancho grid gap-12 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:py-20">
        <div>
          <Logo />
          <p className="mt-5 max-w-[26ch] text-lg font-semibold [font-stretch:112%]">
            {negocio.frase}.
          </p>
          <p className="mt-3 max-w-[38ch] text-[0.9375rem] text-tinta-2">{negocio.descripcion}</p>
        </div>

        <nav aria-label="Tienda">
          <h2 className="text-[0.9375rem] font-semibold">Tienda</h2>
          <ul className="mt-4 flex flex-col gap-1 text-[0.9375rem] text-tinta-2">
            {[
              ["/catalogo", "Catálogo"],
              ["/personalizados", "Piezas a medida"],
              ["/carrito", "Carrito"],
            ].map(([href, texto]) => (
              <li key={href}>
                <Link href={href} className="enlace inline-flex min-h-11 items-center hover:text-tinta">
                  {texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="text-[0.9375rem] font-semibold">Contacto</h2>
          <ul className="mt-4 flex flex-col gap-1 text-[0.9375rem] text-tinta-2">
            <li>
              <a
                href={linkWhatsApp()}
                target="_blank"
                rel="noopener noreferrer"
                className="enlace inline-flex min-h-11 items-center hover:text-tinta"
              >
                WhatsApp
              </a>
            </li>
            <li>
              <a
                href={`https://www.instagram.com/${negocio.instagram}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="enlace inline-flex min-h-11 items-center hover:text-tinta"
              >
                Instagram @{negocio.instagram}
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-[0.9375rem] font-semibold">Medios de pago</h2>
          <ul className="mt-4 flex flex-col gap-2.5 text-[0.9375rem] text-tinta-2">
            {negocio.mediosDePago.map((medio) => (
              <li key={medio}>{medio}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-linea">
        <div className="ancho flex flex-col gap-2 py-6 text-[0.8125rem] text-tinta-2 md:flex-row md:items-center md:justify-between">
          <p>
            {negocio.nombre} · {negocio.dominio} · Hecho en Argentina
          </p>
          {datosDePrueba && (
            <p>Sitio en preparación: los precios y los datos de contacto son de prueba.</p>
          )}
        </div>
      </div>
    </footer>
  );
}
