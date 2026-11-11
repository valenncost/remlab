export type CategoriaId =
  | "decoracion"
  | "lamparas"
  | "fidgets"
  | "llaveros"
  | "escritorio"
  | "regalos";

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

export interface Medidas {
  /** Milímetros. */
  ancho: number;
  alto: number;
  profundidad: number;
}

export type Disponibilidad = "en-stock" | "a-pedido";

export interface Producto {
  /** Va en la dirección de la página: /producto/<slug>. Sin espacios ni acentos. */
  slug: string;
  /** Número de catálogo. */
  codigo: string;
  nombre: string;
  /** La primera es la principal. */
  categorias: CategoriaId[];
  /** Pesos argentinos, sin centavos. */
  precio: number;
  /** Ids de la lista `filamentos`. El primero es el que se muestra por defecto. */
  colores: string[];
  medidas: Medidas;
  disponibilidad: Disponibilidad;
  /** Unidades listas para enviar. Solo para piezas en stock. */
  stock?: number;
  /** Cuánto tarda en salir el pedido. */
  demora: string;
  /** Una línea para la tarjeta del catálogo. */
  resumen: string;
  descripcion: string;
  /** Pieza estrella: aparece en el inicio. */
  estrella: boolean;
  /** Ruta al GLB dentro de /public. */
  modelo: string;
}

export interface ZonaEnvio {
  zona: string;
  costo: string;
  demora: string;
}

export interface Negocio {
  nombre: string;
  frase: string;
  dominio: string;
  descripcion: string;
  /** Número completo con código de país, solo dígitos. Ej: 5491112345678 */
  whatsapp: string;
  /** Usuario de Instagram, sin @. */
  instagram: string;
  envios: ZonaEnvio[];
  mediosDePago: string[];
}
