export type CategoriaId = "decoracion" | "lamparas" | "fidgets" | "escritorio";

export interface Categoria {
  id: CategoriaId;
  nombre: string;
}

export interface Filamento {
  /** Nombre que ve el cliente. */
  nombre: string;
  /** Color del filamento en hexadecimal; es el que pinta el modelo 3D. */
  hex: string;
}

/** Centímetros, en este orden: ancho × profundidad × alto. */
export type Medidas = [ancho: number, profundidad: number, alto: number];

/**
 * "stock-y-pedido": hay unidades listas y también se imprime a pedido.
 * "a-pedido": solo se imprime cuando se pide.
 * "a-consultar": todavía no está definido; se consulta por WhatsApp.
 */
export type Disponibilidad = "stock-y-pedido" | "a-pedido" | "a-consultar";

/** Una elección extra que no es de color (por ejemplo, luz cálida o fría). */
export interface OpcionProducto {
  nombre: string;
  valores: { id: string; nombre: string; hex?: string }[];
}

export interface Producto {
  /** Va en la dirección de la página: /producto/<slug>. Sin espacios ni acentos. */
  slug: string;
  nombre: string;
  categoria: CategoriaId;
  /**
   * Pesos argentinos, sin centavos. `null` = precio a consultar: la página
   * muestra "Consultar precio" y el botón abre WhatsApp en vez del carrito.
   */
  precio: number | null;
  /**
   * "elegir": el cliente elige entre varios colores y el modelo 3D cambia en vivo.
   * "fijo": un solo color o una combinación única; se muestra como dato, sin selector.
   */
  colorModo: "elegir" | "fijo";
  /** Ids de la lista `filamentos`. Vacío = colores a consultar. */
  colores: string[];
  medidas?: Medidas;
  disponibilidad: Disponibilidad;
  /** Días que tarda en salir el pedido. */
  demoraDias?: number;
  descripcion: string;
  /** Pieza estrella: aparece destacada en el inicio. */
  estrella: boolean;
  /**
   * Cantidad de fotos del producto. Los archivos están en /public/fotos como
   * <slug>-1.webp, <slug>-2.webp… (los arma `npm run fotos`).
   */
  fotos: number;
  /** Ruta al GLB dentro de /public. Sin modelo, la página muestra solo fotos. */
  modelo?: string;
  opcion?: OpcionProducto;
}

export interface Negocio {
  nombre: string;
  frase: string;
  dominio: string;
  descripcion: string;
  nosotros: string;
  /** Número completo con código de país y el 9, solo dígitos. */
  whatsapp: string;
  /** Cómo se muestra el número. */
  whatsappVisible: string;
  /** Usuario de Instagram, sin @. */
  instagram: string;
  mail: string;
  atencion: string;
  envios: { empresa: string; alcance: string; costo: string };
  retiro: { publico: string; costo: string };
  mediosDePago: { nombre: string; nota?: string }[];
  cambios: string;
  personalizados: {
    hacen: string[];
    cotizanPor: string[];
    /** Pesos argentinos. */
    desde: number;
    entrega: string;
  };
}
