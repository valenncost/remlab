import type { Metadata } from "next";
import { FormularioPedido } from "@/components/personalizados/FormularioPedido";
import { precio } from "@/lib/formato";
import { obtenerTienda } from "@/lib/tienda";

export async function generateMetadata(): Promise<Metadata> {
  const { personalizados } = (await obtenerTienda()).negocio;
  return {
    title: "Piezas a medida",
    description: `Piezas personalizadas impresas en 3D: ${personalizados.hacen.join(", ").toLowerCase()}. Desde ${precio(personalizados.desde)}, entrega en ${personalizados.entrega}.`,
    alternates: { canonical: "/personalizados" },
  };
}

export default async function Personalizados() {
  const { personalizados } = (await obtenerTienda()).negocio;
  const PASOS = [
    ["Contanos la idea", "Con una descripción alcanza. Si tenés una foto o un dibujo, mejor."],
    [
      "Te cotizamos",
      `Según las horas de impresión, los gramos de material y las horas de diseño. Desde ${precio(personalizados.desde)}.`,
    ],
    ["Te la entregamos", `En ${personalizados.entrega}, por envío o retiro en persona.`],
  ];

  return (
    <div className="ancho grid grid-cols-[minmax(0,1fr)] gap-12 pt-[calc(var(--alto-header)+2.5rem)] pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-20 lg:pt-[calc(var(--alto-header)+4rem)]">
      <div className="lg:sticky lg:top-[calc(var(--alto-header)+4rem)] lg:self-start">
        <h1 className="titular titular-l max-w-[12ch]">
          Si la imaginás, <span className="text-rojo-vivo">la imprimimos</span>
        </h1>
        <p className="mt-6 max-w-[44ch] text-lg text-tinta-2">
          Hacemos {personalizados.hacen.slice(0, -1).join(", ").toLowerCase()} y más. Escribinos
          qué necesitás y lo armamos juntos.
        </p>
        <ol className="mt-10 flex max-w-[30rem] flex-col">
          {PASOS.map(([titulo, detalle], i) => (
            <li key={titulo} className="grid grid-cols-[2.75rem_1fr] border-t border-linea py-5">
              <span className="dato pt-1 text-tinta-2">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h2 className="text-[1.0625rem] font-semibold">{titulo}</h2>
                <p className="mt-1 text-[0.9375rem] text-tinta-2">{detalle}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="rounded-2xl bg-panel/60 p-5 sm:p-8 lg:p-10">
        <FormularioPedido />
      </div>
    </div>
  );
}
