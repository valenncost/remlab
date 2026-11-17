"use client";

// Los datos de la cuenta para pagar por transferencia, con un botón para copiar cada uno.
import { useState } from "react";
import { precio } from "@/lib/formato";
import type { Negocio } from "@/lib/tipos";

export function DatosParaTransferir({
  datos,
  total,
  className,
}: {
  datos: Negocio["transferencia"];
  total: number;
  className?: string;
}) {
  const filas = [
    { etiqueta: "Monto", valor: precio(total), copiar: String(total) },
    { etiqueta: "Alias", valor: datos.alias },
    { etiqueta: "CBU / CVU", valor: datos.cbu },
    { etiqueta: "Titular", valor: datos.titular, sinCopiar: true },
    { etiqueta: "Banco", valor: datos.banco, sinCopiar: true },
  ].filter((f) => f.valor);

  return (
    <dl className={`rounded-xl bg-panel p-4 shadow-[inset_0_0_0_1.5px_var(--color-linea)] ${className ?? ""}`}>
      {filas.map((f) => (
        <div key={f.etiqueta} className="flex items-center justify-between gap-3 border-b border-linea py-2 last:border-0">
          <div className="min-w-0">
            <dt className="text-[0.8125rem] text-tinta-2">{f.etiqueta}</dt>
            <dd className="dato break-all text-tinta">{f.valor}</dd>
          </div>
          {!f.sinCopiar && <Copiar texto={f.copiar ?? f.valor} nombre={f.etiqueta} />}
        </div>
      ))}
    </dl>
  );
}

function Copiar({ texto, nombre }: { texto: string; nombre: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copiar ${nombre.toLowerCase()}`}
      onClick={() =>
        navigator.clipboard.writeText(texto).then(() => {
          setCopiado(true);
          window.setTimeout(() => setCopiado(false), 2000);
        })
      }
      className="boton boton-linea boton-chico shrink-0"
    >
      <span aria-live="polite">{copiado ? "Copiado" : "Copiar"}</span>
    </button>
  );
}
