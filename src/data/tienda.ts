/**
 * ÚNICO ARCHIVO DE DATOS DE LA TIENDA
 *
 * Todo lo que cambia en el negocio se edita acá: datos de contacto, envíos,
 * medios de pago, colores de filamento, categorías y productos.
 * Ningún otro archivo tiene datos escritos adentro.
 */
import type { Categoria, Filamento, Negocio, Producto } from "../lib/tipos";

/**
 * Mientras esto esté en `true`, el pie de página avisa que los precios y los
 * datos de contacto son de prueba. Pasalo a `false` cuando cargues los reales.
 */
export const datosDePrueba = true;

export const negocio: Negocio = {
  nombre: "REMLAB",
  frase: "Tus ideas en otra dimensión",
  dominio: "remlab3d.com",
  descripcion:
    "Impresión 3D en Argentina. Piezas en stock y hechas a tu medida, con envío a domicilio a todo el país.",
  whatsapp: "5491100000000", // DE PRUEBA
  instagram: "remlab3d", // DE PRUEBA
  envios: [
    // DE PRUEBA
    { zona: "CABA y Gran Buenos Aires", costo: "$4.500", demora: "24 a 48 h" },
    { zona: "Resto del país", costo: "desde $7.900", demora: "3 a 6 días hábiles" },
  ],
  mediosDePago: ["Transferencia bancaria", "Mercado Pago", "Efectivo al retirar"], // DE PRUEBA
};

/** Slug de la pieza que la impresora del inicio imprime con el scroll. */
export const piezaDelInicio = "fantasma-leyendo";

/** Pieza y color que se muestran como ejemplo en la sección "a medida" del inicio. */
export const piezaALaMedida = { slug: "llavero-carpincho", color: "naranja" };

export const categorias: Categoria[] = [
  { id: "decoracion", nombre: "Decoración" },
  { id: "lamparas", nombre: "Lámparas" },
  { id: "fidgets", nombre: "Fidgets y juguetes" },
  { id: "llaveros", nombre: "Llaveros" },
  { id: "escritorio", nombre: "Escritorio y oficina" },
  { id: "regalos", nombre: "Regalos" },
];

/** Colores de filamento disponibles. Los productos los usan por su id. */
export const filamentos: Record<string, Filamento> = {
  negro: { nombre: "Negro", hex: "#1c1c1f" },
  blanco: { nombre: "Blanco", hex: "#efece4" },
  gris: { nombre: "Gris", hex: "#8b9096" },
  rojo: { nombre: "Rojo", hex: "#d8262c" },
  azul: { nombre: "Azul", hex: "#1f55d6" },
  celeste: { nombre: "Celeste", hex: "#57b6e6" },
  verde: { nombre: "Verde", hex: "#2f9e58" },
  amarillo: { nombre: "Amarillo", hex: "#f1c11c" },
  naranja: { nombre: "Naranja", hex: "#ef7a1c" },
  rosa: { nombre: "Rosa", hex: "#ee8fb2" },
  marron: { nombre: "Marrón", hex: "#8a5a37" },
  marfil: { nombre: "Marfil", hex: "#f3e9d0" },
};

/** PRODUCTOS DE PRUEBA: nombres, precios, medidas y modelos son provisorios. */
export const productos: Producto[] = [
  {
    slug: "fidget-hexagonal",
    codigo: "RL-001",
    nombre: "Fidget hexagonal",
    categorias: ["fidgets", "regalos"],
    precio: 7500,
    colores: ["rojo", "azul", "negro", "blanco", "amarillo", "verde"],
    medidas: { ancho: 62, alto: 18, profundidad: 54 },
    disponibilidad: "en-stock",
    stock: 12,
    demora: "Sale en 24 h",
    resumen: "Gira entre los dedos y entra en cualquier bolsillo.",
    descripcion:
      "Un hexágono macizo con el centro giratorio. Pesa lo justo para dar vueltas largas y los bordes biselados no raspan. Impreso en PLA de una sola pieza, sin tornillos ni rulemanes.",
    estrella: true,
    modelo: "/models/fidget-hexagonal.glb",
  },
  {
    slug: "cubo-infinito",
    codigo: "RL-002",
    nombre: "Cubo infinito",
    categorias: ["fidgets", "escritorio"],
    precio: 9800,
    colores: ["azul", "negro", "rojo", "gris", "naranja"],
    medidas: { ancho: 40, alto: 40, profundidad: 40 },
    disponibilidad: "en-stock",
    stock: 8,
    demora: "Sale en 24 h",
    resumen: "Ocho cubos unidos que se pliegan sin fin.",
    descripcion:
      "Ocho cubos articulados que se doblan en cualquier dirección y siempre vuelven a cerrarse. Las bisagras salen impresas en la misma pieza, así que no hay nada que se despegue.",
    estrella: true,
    modelo: "/models/cubo-infinito.glb",
  },
  {
    slug: "fidget-cadena-triangular",
    codigo: "RL-003",
    nombre: "Fidget de cadena triangular",
    categorias: ["fidgets"],
    precio: 6200,
    colores: ["verde", "amarillo", "rojo", "azul", "rosa"],
    medidas: { ancho: 96, alto: 12, profundidad: 34 },
    disponibilidad: "en-stock",
    stock: 15,
    demora: "Sale en 24 h",
    resumen: "Tres eslabones triangulares que se enroscan en la mano.",
    descripcion:
      "Una cadena de eslabones triangulares que se imprime ya armada. Se enrosca, se estira y hace un clic suave al acomodarse.",
    estrella: false,
    modelo: "/models/fidget-cadena-triangular.glb",
  },
  {
    slug: "fantasma-leyendo",
    codigo: "RL-004",
    nombre: "Fantasma leyendo",
    categorias: ["decoracion", "regalos"],
    precio: 12500,
    colores: ["blanco", "marfil", "celeste", "rosa", "negro"],
    medidas: { ancho: 70, alto: 95, profundidad: 70 },
    disponibilidad: "a-pedido",
    demora: "Se imprime en 3 a 5 días",
    resumen: "Un fantasmita lector para la biblioteca.",
    descripcion:
      "Un fantasma chiquito concentrado en su libro. Queda bien entre los lomos de una biblioteca o al lado de la compu. Se imprime cuando lo pedís, en el color que elijas.",
    estrella: true,
    modelo: "/models/fantasma-leyendo.glb",
  },
  {
    slug: "llavero-carpincho",
    codigo: "RL-005",
    nombre: "Llavero carpincho",
    categorias: ["llaveros", "regalos"],
    precio: 3900,
    colores: ["marron", "naranja", "negro", "verde"],
    medidas: { ancho: 45, alto: 5, profundidad: 32 },
    disponibilidad: "en-stock",
    stock: 25,
    demora: "Sale en 24 h",
    resumen: "El carpincho más tranquilo, colgado de tus llaves.",
    descripcion:
      "Un carpincho en relieve sobre una chapa liviana y resistente. Viene con argolla metálica. Por cantidad lo hacemos con tu logo o tu nombre.",
    estrella: false,
    modelo: "/models/llavero-carpincho.glb",
  },
  {
    slug: "lampara-luna",
    codigo: "RL-006",
    nombre: "Lámpara luna",
    categorias: ["lamparas", "decoracion", "regalos"],
    precio: 28500,
    colores: ["marfil", "blanco"],
    medidas: { ancho: 120, alto: 140, profundidad: 120 },
    disponibilidad: "a-pedido",
    demora: "Se imprime en 5 a 7 días",
    resumen: "Una luna de 12 cm que ilumina desde adentro.",
    descripcion:
      "Una esfera con el relieve de la luna que se enciende desde adentro con luz cálida. Incluye base y cable USB. La impresión lleva casi un día entero, por eso se hace a pedido.",
    estrella: true,
    modelo: "/models/lampara-luna.glb",
  },
  {
    slug: "senaladores-gatitos",
    codigo: "RL-007",
    nombre: "Señaladores de gatitos",
    categorias: ["escritorio", "regalos"],
    precio: 4800,
    colores: ["naranja", "negro", "gris", "blanco", "rosa"],
    medidas: { ancho: 28, alto: 2, profundidad: 110 },
    disponibilidad: "en-stock",
    stock: 20,
    demora: "Sale en 24 h",
    resumen: "Pack de tres gatitos que asoman entre las páginas.",
    descripcion:
      "Tres señaladores finitos con orejas de gato que quedan asomando arriba del libro. Flexibles, no marcan la hoja. El precio es por el pack de tres del mismo color.",
    estrella: false,
    modelo: "/models/senaladores-gatitos.glb",
  },
];
