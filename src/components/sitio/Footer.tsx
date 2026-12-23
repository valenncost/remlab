import Link from "next/link";
import type { Negocio } from "@/lib/tipos";
import { linkWhatsApp } from "@/lib/whatsapp";
import { Logo } from "./Logo";

export function Footer({ negocio }: { negocio: Negocio }) {
  return (
    <footer className="divisor bg-panel">
      <div className="ancho grid gap-12 py-14 md:grid-cols-[1.4fr_1fr_1.2fr_1fr] md:py-20">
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
              ["/#nosotros", "Nosotros"],
              ["/#envios", "Envíos, retiro y pagos"],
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
          <p className="mt-4 text-[0.9375rem] text-tinta-2">{negocio.atencion}</p>
          <ul className="mt-2 flex flex-col gap-1 text-[0.9375rem] text-tinta-2">
            <li>
              <a
                href={linkWhatsApp(negocio)}
                target="_blank"
                rel="noopener noreferrer"
                className="enlace inline-flex min-h-11 items-center hover:text-tinta"
              >
                WhatsApp {negocio.whatsappVisible}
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
            <li>
              <a
                href={`mailto:${negocio.mail}`}
                className="enlace inline-flex min-h-11 items-center break-all hover:text-tinta"
              >
                {negocio.mail}
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-[0.9375rem] font-semibold">Medios de pago</h2>
          <ul className="mt-4 flex flex-col gap-2.5 text-[0.9375rem] text-tinta-2">
            {negocio.mediosDePago.map((medio) => (
              <li key={medio.nombre}>
                {medio.nombre}
                {medio.nota ? <span className="block text-[0.8125rem]">{medio.nota}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-linea">
        <div className="ancho flex flex-wrap items-center gap-x-6 gap-y-2 py-5 text-[0.875rem] text-tinta-2">
          <p className="mr-auto">
            {negocio.nombre} · {negocio.dominio}
          </p>
          <Link href="/terminos" className="enlace inline-flex min-h-11 items-center hover:text-tinta">
            Términos
          </Link>
          <Link href="/privacidad" className="enlace inline-flex min-h-11 items-center hover:text-tinta">
            Privacidad
          </Link>
          <Link href="/arrepentimiento" className="boton boton-linea boton-chico">
            Botón de arrepentimiento
          </Link>
        </div>
      </div>
    </footer>
  );
}
