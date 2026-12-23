import type { Negocio } from "@/lib/tipos";

/** Marco común de términos, privacidad y arrepentimiento. */
export function PaginaLegal({
  titulo,
  bajada,
  children,
}: {
  titulo: string;
  bajada: string;
  children: React.ReactNode;
}) {
  return (
    <div className="ancho min-h-[70svh] pt-[calc(var(--alto-header)+2.5rem)] pb-24 lg:pt-[calc(var(--alto-header)+4rem)]">
      <h1 className="titular titular-l max-w-[18ch]">{titulo}</h1>
      <p className="mt-5 max-w-[58ch] text-lg text-tinta-2">{bajada}</p>
      <div className="mt-10 max-w-[68ch]">{children}</div>
    </div>
  );
}

export function Punto({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-linea py-6">
      <h2 className="text-[1.125rem] font-semibold">{titulo}</h2>
      <div className="mt-2 flex flex-col gap-3 text-tinta-2 [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-tinta">
        {children}
      </div>
    </section>
  );
}

/** Quién vende: suma titular, CUIT y domicilio cuando están cargados en Ajustes. */
export function datosDelVendedor({ nombre, legales }: Negocio): string {
  return [
    legales.titular ? `${nombre}, de ${legales.titular}` : nombre,
    legales.cuit && `CUIT ${legales.cuit}`,
    legales.domicilio && `domicilio en ${legales.domicilio}`,
  ]
    .filter(Boolean)
    .join(", ");
}
