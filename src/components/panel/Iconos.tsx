// Íconos del panel, con el mismo trazo que los de la tienda.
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

export const IconoInicio = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-7.5Z" />
  </svg>
);

export const IconoPedidos = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M7 4h10a1 1 0 0 1 1 1v15l-3-1.75L12 20l-3-1.75L6 20V5a1 1 0 0 1 1-1Z" />
    <path d="M9.5 9h5M9.5 12.5h5" />
  </svg>
);

export const IconoProductos = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="m12 3.5 8 4.25v8.5L12 20.5l-8-4.25v-8.5L12 3.5Z" />
    <path d="m4 7.75 8 4.25 8-4.25M12 12v8.5" />
  </svg>
);

export const IconoArchivos = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M14 3.5H7a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-12l-4-4Z" />
    <path d="M14 3.5v4h4M12 10.5l3 1.6v3.3l-3 1.6-3-1.6v-3.3l3-1.6Zm0 3.2v3.3m0-3.3 3-1.6m-3 1.6-3-1.6" />
  </svg>
);

export const IconoClientes = ({ className }: Props) => (
  <svg {...base} className={className}>
    <circle cx="9.5" cy="8.5" r="3.25" />
    <path d="M3.5 19c.6-3 2.9-4.75 6-4.75s5.4 1.75 6 4.75M16 5.6a3.25 3.25 0 0 1 0 5.8M18 14.6c1.4.7 2.2 2.2 2.5 4.4" />
  </svg>
);

export const IconoAjustes = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M5 7h9M18 7h1M5 12h2M11 12h8M5 17h9M18 17h1" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="9" cy="12" r="2" />
    <circle cx="16" cy="17" r="2" />
  </svg>
);

export const IconoSalir = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M14 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8M10 12h10m-3.5-3.5L20 12l-3.5 3.5" />
  </svg>
);

export const IconoBuscar = ({ className }: Props) => (
  <svg {...base} className={className}>
    <circle cx="11" cy="11" r="6" />
    <path d="m15.5 15.5 4 4" />
  </svg>
);

export const IconoEditar = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M5 19h3.5L19 8.5 15.5 5 5 15.5V19Z" />
    <path d="m13.5 7 3.5 3.5" />
  </svg>
);

export const IconoOjo = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M3 12s3.25-6 9-6 9 6 9 6-3.25 6-9 6-9-6-9-6Z" />
    <circle cx="12" cy="12" r="2.5" />
  </svg>
);

export const IconoOjoTachado = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M10 6.2A8.6 8.6 0 0 1 12 6c5.75 0 9 6 9 6a15 15 0 0 1-2.6 3.3M14.1 14.1A3 3 0 0 1 9.9 9.9M6.6 7.6A14.6 14.6 0 0 0 3 12s3.25 6 9 6a8.3 8.3 0 0 0 3.6-.8M4 4l16 16" />
  </svg>
);

export const IconoEstrella = ({ className, llena }: Props & { llena?: boolean }) => (
  <svg {...base} fill={llena ? "currentColor" : "none"} className={className}>
    <path d="m12 4 2.35 4.9 5.4.7-3.95 3.75 1 5.35L12 16.1l-4.8 2.6 1-5.35L4.25 9.6l5.4-.7L12 4Z" />
  </svg>
);

export const IconoSubir = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M12 16V5m-4 4 4-4 4 4M5 19h14" />
  </svg>
);

export const IconoIzquierda = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M19 12H5m5-5-5 5 5 5" />
  </svg>
);

export const IconoArriba = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="m7 14 5-5 5 5" />
  </svg>
);

export const IconoAbajo = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="m7 10 5 5 5-5" />
  </svg>
);

export const IconoExterno = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M13 5h6v6M19 5l-8 8M10 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-4" />
  </svg>
);

export const IconoMensaje = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M12 4.5a7.5 7.5 0 0 0-6.5 11.25L4.5 19.5l3.9-.95A7.5 7.5 0 1 0 12 4.5Z" />
  </svg>
);

export const IconoCopiar = ({ className }: Props) => (
  <svg {...base} className={className}>
    <rect x="8.5" y="8.5" width="11" height="11" rx="1.5" />
    <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
  </svg>
);

export const IconoCampana = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2Z" />
    <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
  </svg>
);

export const IconoInstalar = ({ className }: Props) => (
  <svg {...base} className={className}>
    <rect x="6.5" y="2.75" width="11" height="18.5" rx="2.25" />
    <path d="M12 7.5v6.5M9.25 11.5 12 14.25l2.75-2.75" />
  </svg>
);

/** El botón "Compartir" de Safari, para explicar cómo instalar en iPhone. */
export const IconoCompartir = ({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M12 3.5v11M8.5 7 12 3.5 15.5 7" />
    <path d="M8 10.5H6.5a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-8.5a1 1 0 0 0-1-1H16" />
  </svg>
);

export const IconoAlerta =({ className }: Props) => (
  <svg {...base} className={className}>
    <path d="M12 4.5 20.5 19h-17L12 4.5Z" />
    <path d="M12 10v4M12 16.6v.1" />
  </svg>
);
