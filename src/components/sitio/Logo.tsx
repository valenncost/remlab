/**
 * Logo real de REMLAB, recortado de los PNG del cliente y con fondo transparente:
 *   /marca/remlab-horizontal.webp   "RL | REMLAB"
 *   /marca/rl.webp                  monograma "RL"
 * Si llega el logo en vectores (SVG), reemplazá esos dos archivos.
 */
export function Logo({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- logo chico, ya optimizado en WebP
    <img
      src="/marca/remlab-horizontal.webp"
      alt="REMLAB"
      width={854}
      height={144}
      className={`h-7 w-auto ${className ?? ""}`}
    />
  );
}
