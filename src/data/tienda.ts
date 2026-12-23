/**
 * DATOS DE ARRANQUE Y DE RESPALDO DE LA TIENDA
 *
 * Desde que existe el panel (/panel), los productos, las categorías, los colores
 * y los datos del negocio se editan ahí y viven en la base de datos.
 * Este archivo queda para dos cosas:
 *   1. Cargar la base la primera vez ("Cargar el catálogo de la tienda" en el panel).
 *   2. Respaldo: si la base no está conectada o no responde, la tienda muestra esto.
 */
import type { Categoria, Filamento, Negocio, ProductoSemilla } from "../lib/tipos";

/**
 * Mientras esto esté en `true`, la página de cada producto avisa que el modelo
 * 3D es de referencia. Pasalo a `false` cuando estén los modelos reales
 * (STL → `npm run modelos`).
 */
export const modelosProvisorios = true;

export const negocio: Negocio = {
  nombre: "REMLAB",
  frase: "Tus ideas en otra dimensión",
  dominio: "remlab3d.com",
  descripcion:
    "Emprendimiento de impresión 3D. Piezas en stock y a pedido, piezas personalizadas, envíos y retiro en persona.",
  nosotros: "Somos un emprendimiento de impresión 3D que comenzó en 2025.",
  whatsapp: "5492914712174", // con el 9, para los links de wa.me
  whatsappVisible: "+54 9 291 471-2174",
  instagram: "remlab.bb",
  mail: "remlabbahiablanca@gmail.com",
  atencion: "Atención por WhatsApp, 24 hs",
  envios: {
    empresa: "Vía Cargo",
    alcance: "En la ciudad, ciudades cercanas y otras provincias.",
    costo: "Envío a coordinar por WhatsApp",
  },
  retiro: { publico: "Retiro en Bosque Alto", costo: "Gratis" },
  mediosDePago: [
    { nombre: "Mercado Pago" },
    { nombre: "Transferencia" },
    { nombre: "Efectivo", nota: "solo para retiro en persona" },
  ],
  // Se completa desde el panel (Ajustes → Pagos): sin alias ni CBU, la tienda no los muestra.
  transferencia: { descuento: 0, alias: "", cbu: "", titular: "", banco: "" },
  cambios: "Si la pieza llega dañada, se hace la devolución en un plazo aproximado de 5 a 10 días.",
  // Se completa desde el panel (Ajustes → Pagos y cambios). Va en los términos.
  legales: { titular: "", cuit: "", domicilio: "" },
  personalizados: {
    hacen: ["Llaveros", "Vasos", "Soportes para celulares", "Y más"],
    cotizanPor: ["Horas de impresión", "Gramos de material", "Horas de diseño"],
    desde: 2000,
    entrega: "5 a 7 días",
  },
};

/**
 * DIRECCIÓN PRIVADA DE RETIRO.
 * No se muestra en la web pública: solo se le pasa al cliente en la
 * confirmación del pedido cuando elige retiro. Ningún componente la importa.
 */
export const retiroDireccionPrivada = "Barrio Privado Bosque Alto, Cedros 62";

export const categorias: Categoria[] = [
  { id: "lamparas", nombre: "Lámparas" },
  { id: "decoracion", nombre: "Decoración" },
  { id: "escritorio", nombre: "Escritorio y oficina" },
  { id: "fidgets", nombre: "Fidgets y juguetes" },
];

/** Colores de filamento. Los productos los usan por su id. */
export const filamentos: Record<string, Filamento> = {
  negro: { nombre: "Negro", hex: "#1c1c1f" },
  blanco: { nombre: "Blanco", hex: "#efece4" },
  gris: { nombre: "Gris", hex: "#8b9096" },
  rojo: { nombre: "Rojo", hex: "#d8262c" },
  azul: { nombre: "Azul", hex: "#1f55d6" },
  celeste: { nombre: "Celeste", hex: "#57b6e6" },
  violeta: { nombre: "Violeta", hex: "#7b4fd6" },
  marron: { nombre: "Marrón", hex: "#8a5a37" },
  bordo: { nombre: "Bordó", hex: "#6d1424" },
  dorado: { nombre: "Dorado", hex: "#c9a24a" },
  plateado: { nombre: "Plateado", hex: "#bfc4cb" },
  rosa: { nombre: "Rosa", hex: "#ee8fb2" },
  amarillo: { nombre: "Amarillo", hex: "#f1c11c" },
  "verde-oscuro": { nombre: "Verde oscuro", hex: "#1f5a38" },
  "verde-claro": { nombre: "Verde claro", hex: "#7fcf6b" },
  naranja: { nombre: "Naranja", hex: "#ef7a1c" },
  "amarillo-claro": { nombre: "Amarillo claro", hex: "#f6e68f" },
  verde: { nombre: "Verde", hex: "#2f9e58" },
  "marron-chocolate": { nombre: "Marrón chocolate", hex: "#4a2c1d" },
  crema: { nombre: "Crema", hex: "#f1e6cf" },
  "verde-oliva": { nombre: "Verde oliva", hex: "#6b7a3a" },
  "beige-arena": { nombre: "Beige arena", hex: "#d6c3a0" },
};

export const productos: ProductoSemilla[] = [
  {
    slug: "lampara-de-luna",
    nombre: "Lámpara de luna",
    categoria: "lamparas",
    precio: 49990,
    colorModo: "fijo",
    colores: ["blanco"],
    medidas: [15, 15, 15],
    disponibilidad: "a-pedido",
    demoraDias: 2,
    descripcion:
      "Lámpara de luna ideal para mejorar tu ambiente con una luz cálida o fría, a tu elección.",
    estrella: true,
    fotos: 2,
    modelo: "/models/lampara-de-luna.glb",
    opcion: {
      nombre: "Luz",
      valores: [
        { id: "calida", nombre: "Cálida", hex: "#ffb36b" },
        { id: "fria", nombre: "Fría", hex: "#cfe1ff" },
      ],
    },
  },
  {
    slug: "mandarina",
    nombre: "Mandarina",
    categoria: "fidgets",
    precio: 14990,
    colorModo: "fijo",
    colores: ["naranja", "amarillo-claro", "verde"],
    medidas: [10, 10, 9],
    disponibilidad: "stock-y-pedido",
    demoraDias: 1,
    descripcion:
      "Mandarina impresa en 3D, articulada y desmontable, con gajos móviles y cáscara que encaja. Decorativa y didáctica, ideal para regalar o para tener en el escritorio.",
    estrella: true,
    fotos: 3,
    modelo: "/models/mandarina.glb",
  },
  {
    slug: "soporte-para-reloj",
    nombre: "Soporte para reloj",
    categoria: "escritorio",
    precio: 12990,
    colorModo: "elegir",
    colores: ["negro", "blanco", "gris", "rojo", "azul", "celeste", "violeta", "marron"],
    medidas: [12, 10, 13],
    disponibilidad: "stock-y-pedido",
    demoraDias: 1,
    descripcion:
      "Soporte para reloj impreso en 3D, con diseño moderno y elegante. Ideal para exhibir, organizar y tener tu reloj siempre a mano, sumando estilo a tu escritorio o habitación.",
    estrella: true,
    fotos: 2,
    modelo: "/models/soporte-para-reloj.glb",
  },
  {
    slug: "exhibidor-de-perfumes",
    nombre: "Exhibidor de perfumes",
    categoria: "decoracion",
    precio: 24990,
    colorModo: "fijo",
    colores: ["marron-chocolate", "crema"],
    medidas: [25, 25, 23],
    disponibilidad: "a-pedido",
    demoraDias: 1,
    descripcion:
      "Exhibidor de perfumes impreso en 3D, con un diseño elegante de tres niveles y acabados en contraste. Ideal para organizar y destacar tus fragancias favoritas, con un toque moderno y sofisticado.",
    estrella: false,
    fotos: 2,
    modelo: "/models/exhibidor-de-perfumes.glb",
  },
  {
    slug: "cisne-para-cocina",
    nombre: "Cisne para cocina",
    categoria: "decoracion",
    precio: 22990,
    colorModo: "elegir",
    colores: ["blanco", "negro", "gris"],
    medidas: [28, 18, 23],
    disponibilidad: "a-pedido",
    demoraDias: 1,
    descripcion:
      "Organizador de utensilios de cocina impreso en 3D, con un elegante diseño de cisne y detalles de plumas. Ideal para tener cucharas, espátulas y batidores en orden, combinando funcionalidad y decoración.",
    estrella: false,
    fotos: 2,
    modelo: "/models/cisne-para-cocina.glb",
  },
  {
    slug: "cactus-organizador",
    nombre: "Cactus organizador",
    categoria: "escritorio",
    precio: 24990,
    colorModo: "fijo",
    colores: ["verde-oliva", "beige-arena"],
    medidas: [22, 16, 27],
    disponibilidad: "a-pedido",
    demoraDias: 1,
    descripcion:
      "Organizador multifunción impreso en 3D con diseño de cactus. Ideal para colgar auriculares y relojes inteligentes, con una bandeja inferior para guardar pequeños accesorios.",
    estrella: false,
    fotos: 1,
    modelo: "/models/cactus-organizador.glb",
  },
  {
    slug: "choclo-articulado",
    nombre: "Choclo articulado",
    categoria: "fidgets",
    precio: 8990,
    colorModo: "fijo",
    colores: ["amarillo"],
    medidas: [5, 5, 15],
    disponibilidad: "stock-y-pedido",
    demoraDias: 1,
    descripcion:
      "Choclo articulado impreso en 3D, con granos móviles y diseño original. Ideal como juguete antiestrés. Una pieza creativa y entretenida para regalar.",
    estrella: false,
    fotos: 2,
    modelo: "/models/choclo-articulado.glb",
  },
  {
    slug: "soporte-de-celular",
    nombre: "Soporte de celular",
    categoria: "escritorio",
    precio: 7990,
    colorModo: "elegir",
    colores: [
      "negro",
      "blanco",
      "gris",
      "marron",
      "celeste",
      "azul",
      "violeta",
      "rojo",
      "bordo",
      "dorado",
      "plateado",
      "rosa",
      "amarillo",
      "verde-oscuro",
      "verde-claro",
    ],
    medidas: [10, 9, 10],
    disponibilidad: "stock-y-pedido",
    demoraDias: 1,
    descripcion:
      "Soporte para celular impreso en 3D, con diseño moderno. Ideal para tener tu teléfono firme mientras mirás videos, hacés videollamadas o trabajás.",
    estrella: false,
    fotos: 3,
    modelo: "/models/soporte-de-celular.glb",
  },

  // ---------------------------------------------------------------------------
  // PRODUCTOS SUMADOS DESDE LAS FOTOS (no estaban en la lista con datos).
  // El nombre y la descripción salen de lo que se ve en las fotos.
  // FALTA COMPLETAR en cada uno: precio, colores, medidas, disponibilidad y demora.
  // En la página, cada dato que falta aparece marcado "A confirmar". Mientras
  // `precio` sea null, el botón abre WhatsApp en vez de sumar al carrito.
  // ---------------------------------------------------------------------------
  {
    slug: "caja-para-relojes",
    nombre: "Caja organizadora de relojes",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Caja impresa en 3D para guardar y exhibir relojes, con un lugar para cada uno. En las fotos se ve en versión para uno, para tres y para seis relojes.",
    estrella: false,
    fotos: 4,
  },
  {
    slug: "cubo-de-queso",
    nombre: "Cubo de queso articulado",
    categoria: "fidgets",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Cubo con forma de queso impreso en 3D, con piezas que giran y se deslizan entre sí. Un juguete antiestrés para tener en el escritorio o para regalar.",
    estrella: false,
    fotos: 3,
  },
  {
    slug: "organizador-para-cargador",
    nombre: "Organizador para cargador",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Base impresa en 3D que sostiene el cargador y deja el cable enrollado alrededor. Cargador y cable quedan juntos y ordenados sobre el escritorio.",
    estrella: false,
    fotos: 3,
  },
  {
    slug: "organizador-de-cables-galletita",
    nombre: "Organizador de cables galletita",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Organizador de cables con forma de galletita rellena: el cable se enrolla en el medio, entre las dos tapas. Son dos piezas que se unen con un giro.",
    estrella: false,
    fotos: 5,
  },
  {
    slug: "base-para-reloj-inteligente",
    nombre: "Base de carga para reloj inteligente",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Base impresa en 3D con forma de onda para apoyar el reloj inteligente mientras carga. Tiene el hueco para encajar el cargador del reloj.",
    estrella: false,
    fotos: 3,
  },
  {
    slug: "soporte-para-notebook",
    nombre: "Soporte para notebook",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte de dos piezas impreso en 3D que levanta e inclina la notebook sobre el escritorio.",
    estrella: false,
    fotos: 3,
  },
  {
    slug: "soporte-para-tablet",
    nombre: "Soporte para tablet",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte impreso en 3D, de líneas onduladas, que sostiene la tablet inclinada para mirar videos, leer o trabajar.",
    estrella: false,
    fotos: 3,
  },
  {
    slug: "soporte-para-tablet-ondas",
    nombre: "Soporte para tablet ondas",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte chico para tablet con forma de ondas, impreso en 3D. En las fotos se ve en rosa, celeste y verde claro.",
    estrella: false,
    fotos: 2,
  },
  {
    slug: "soporte-vertical-para-notebook",
    nombre: "Soporte vertical para notebook",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte con forma de ondas que sostiene la notebook cerrada y parada, para ganar lugar en el escritorio.",
    estrella: false,
    fotos: 4,
  },
  {
    slug: "soporte-para-auriculares",
    nombre: "Soporte para auriculares",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte de pie impreso en 3D para colgar los auriculares, con base y apoyo acanalados.",
    estrella: false,
    fotos: 2,
  },
  {
    slug: "soporte-para-auriculares-arco",
    nombre: "Soporte para auriculares arco",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte de pie para auriculares con forma de arco alargado, impreso en 3D. Los auriculares quedan colgados y a la vista.",
    estrella: false,
    fotos: 1,
  },
  {
    slug: "soporte-de-celular-almohadon",
    nombre: "Soporte de celular almohadón",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte para celular impreso en 3D con forma de almohadón. El teléfono queda apoyado e inclinado, como recostado.",
    estrella: false,
    fotos: 3,
  },
  {
    slug: "soporte-de-celular-arco",
    nombre: "Soporte de celular arco",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte para celular impreso en 3D, hecho de arcos entrelazados. Sostiene el teléfono parado o acostado.",
    estrella: false,
    fotos: 4,
  },
  {
    slug: "soporte-de-celular-pinza-de-freno",
    nombre: "Soporte de celular pinza de freno",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte para celular impreso en 3D con forma de pinza de freno de auto. Para fanáticos de los fierros.",
    estrella: false,
    fotos: 1,
  },
  {
    slug: "soporte-de-celular-desarmable",
    nombre: "Soporte de celular desarmable",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Soporte para celular de dos piezas planas que se encastran. Desarmado queda chato y entra en cualquier lado.",
    estrella: false,
    fotos: 1,
  },
  {
    slug: "set-de-pasta",
    nombre: "Set de pasta",
    categoria: "fidgets",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Set de juguete impreso en 3D con temática de pasta: bol con fideos, tomates, frasco de salsa, caja de fideos y un fideo gigante en espiral.",
    estrella: false,
    fotos: 2,
  },
  {
    slug: "huevo-frito",
    nombre: "Huevo frito",
    categoria: "decoracion",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Huevo frito impreso en 3D, con la clara dividida en cuadraditos y la yema en amarillo. Una pieza divertida para la cocina.",
    estrella: false,
    fotos: 1,
  },
  {
    slug: "organizador-hexagonal",
    nombre: "Organizador hexagonal",
    categoria: "decoracion",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Organizador de módulos hexagonales a distintas alturas, impreso en 3D. Sirve para ordenar perfumes, maquillaje o útiles de escritorio.",
    estrella: false,
    fotos: 2,
  },
  {
    slug: "organizador-de-escritorio-modular",
    nombre: "Organizador de escritorio modular",
    categoria: "escritorio",
    precio: null,
    colorModo: "fijo",
    colores: [],
    disponibilidad: "a-consultar",
    descripcion:
      "Set organizador de escritorio impreso en 3D, con soporte para el celular y espacios para lapiceras, tijeras y otros útiles.",
    estrella: false,
    fotos: 1,
  },
];
