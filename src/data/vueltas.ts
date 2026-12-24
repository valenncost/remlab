/**
 * VUELTAS DE 360°
 *
 * Productos (slug) que se ven girando en el catálogo, el inicio, Navidad y su ficha.
 * Cada uno tiene en /public/vueltas su video (<slug>.mp4) y su primer cuadro (<slug>.webp).
 * Se hacen con scripts/modelos-3d/girar.py. Los que no están acá muestran su primera foto.
 */
export const vueltas = new Set([
  // Con el archivo de impresión del cliente.
  "mandarina",
  "huevo-frito",
  "tomate-giratorio-set-separado-de-pasta",
  "caja-para-relojes",
  "base-para-reloj-inteligente",
  "organizador-para-cargador",
  "soporte-de-celular-almohadon",
  "gnomo-de-navidad",
  "arbol-de-navidad",
  "ornamento-de-muneco-de-nieve",
  "ornamento-casa-de-navidad",
  "auto-navideno",
  "casita-de-jengibre-con-tapa",
  "trineo-dulcero-con-dos-renos",
  "cascanueces-clasico",
  "arbol-de-navidad-espiral",
  "mini-casita-de-chocolate-caliente",
  "mini-casita-de-pudin-navideno",
  "mini-iglu-navideno",

  // Modeladas a partir de las fotos, porque falta el archivo. Son aproximadas:
  // cuando llegue el STL o 3MF, conviene rehacerlas. Faltan el cisne y la pinza de freno.
  "lampara-de-luna",
  "exhibidor-de-perfumes",
  "cactus-organizador",
  "choclo-articulado",
  "soporte-de-celular",
  "soporte-vertical-para-notebook",
  "soporte-para-auriculares",
  "soporte-para-auriculares-arco",
  "soporte-de-celular-arco",
  "soporte-de-celular-desarmable",
  "organizador-hexagonal",
  "soporte-para-tablet",
  "soporte-para-notebook",
  "soporte-para-reloj",
  "cubo-de-queso",
  "organizador-de-cables-galletita",
  "set-de-pasta",
  "organizador-de-escritorio-modular",
]);
