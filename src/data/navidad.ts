/**
 * SECCIÓN DE NAVIDAD
 *
 * Aparece en /navidad, en un bloque del inicio y en el menú.
 *   activa   pasala a `false` cuando terminen las fiestas: desaparece de los tres lados.
 *   piezas   qué productos van y en qué orden (slug). Solo se ven los que estén visibles en
 *            el panel: al mostrar uno que está en esta lista, aparece acá solo.
 *   vueltas  piezas que tienen su vuelta de 360° en /public/navidad (<slug>.mp4 y <slug>.webp).
 *            Las demás muestran su primera foto.
 *
 * No están el cascanueces minimalista (su autor no permite venderlo) ni el bowl del Grinch
 * (el personaje tiene dueño).
 */
export const navidad: { activa: boolean; piezas: string[]; vueltas: string[] } = {
  activa: true,
  piezas: [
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
    "casita-de-dulces",
  ],
  vueltas: [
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
  ],
};
