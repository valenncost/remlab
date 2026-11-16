// Íconos propios, todos con el mismo trazo.
type Props = { className?: string };

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const IconoBolsa = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M5 8h14l-1 12H6L5 8Z" />
    <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
  </svg>
);

export const IconoMenu = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M4 8h16M4 16h16" />
  </svg>
);

export const IconoCerrar = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

export const IconoFlecha = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M5 12h14m-5-5 5 5-5 5" />
  </svg>
);

export const IconoMas = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M12 6v12M6 12h12" />
  </svg>
);

export const IconoMenos = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M6 12h12" />
  </svg>
);

export const IconoTilde = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export const IconoCandado = ({ className }: Props) => (
  <svg {...base} className={className}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
  </svg>
);

export const IconoTarjeta = ({ className }: Props) => (
  <svg {...base} className={className}>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <path d="M3 10h18M7 14.5h4" />
  </svg>
);

export const IconoAlerta = ({ className }: Props) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5.5M12 16.5v.01" />
  </svg>
);

export const IconoAR = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="m12 3 7.5 4.25v9.5L12 21l-7.5-4.25v-9.5L12 3Z" />
    <path d="M12 12 4.5 7.25M12 12l7.5-4.75M12 12v9" />
  </svg>
);

export const IconoGirar = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M3 12c0-2.2 4-4 9-4s9 1.8 9 4-4 4-9 4" />
    <path d="m9 13-3 3 3 3" />
  </svg>
);

export const IconoImagen = ({ className }: Props) => (
  <svg {...base} className={className}>
    <rect x="3.5" y="5" width="17" height="14" rx="2" />
    <path d="m4 16 4.5-4.5 4 4 2.5-2.5 5 5" />
    <circle cx="15.5" cy="9.5" r="1.25" />
  </svg>
);

export const IconoBasura = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />
  </svg>
);
