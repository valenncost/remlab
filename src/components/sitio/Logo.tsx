/**
 * LOGO PROVISORIO: monograma "RL" en rojo y azul.
 * Cuando tengas el archivo real, reemplazá el contenido de este componente
 * (o poné tu SVG en /public y usalo acá con <img>).
 */
export function Monograma({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" className={className} aria-hidden fill="none">
      {/* R */}
      <path
        d="M4 37V4h14.5a9.5 9.5 0 0 1 0 19H4m12 0 10.5 14"
        stroke="var(--color-rojo)"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      {/* L */}
      <path d="M39 1v32.5h22" stroke="var(--color-azul)" strokeWidth="7" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <Monograma className="h-6 w-auto" />
      <span className="text-[1.0625rem] font-extrabold tracking-[0.06em] [font-stretch:122%]">
        REMLAB
      </span>
    </span>
  );
}
