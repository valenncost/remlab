import Link from "next/link";
import { MarcoTienda } from "@/components/sitio/MarcoTienda";

export default function NoEncontrada() {
  return (
    <MarcoTienda>
      <div className="ancho flex min-h-[80svh] flex-col justify-center pt-(--alto-header) pb-16">
        <p className="dato text-tinta-2">Error 404</p>
        <h1 className="titular titular-xl mt-3 max-w-[13ch]">Esta pieza no salió de la impresora</h1>
        <p className="mt-5 max-w-[44ch] text-lg text-tinta-2">
          La página que buscás no existe o cambió de lugar. El catálogo sigue donde siempre.
        </p>
        <div className="mt-8 flex flex-col gap-3 xs:flex-row">
          <Link href="/catalogo" className="boton boton-rojo">
            Ver el catálogo
          </Link>
          <Link href="/" className="boton boton-linea">
            Volver al inicio
          </Link>
        </div>
      </div>
    </MarcoTienda>
  );
}
