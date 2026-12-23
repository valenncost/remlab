// Escena 3D del inicio: una impresora de cubo con cambio de cabezal fabrica el
// logo de REMLAB capa por capa a medida que avanza el scroll. Three.js puro.
//
// La máquina está inspirada en la que usa REMLAB: un gabinete de esquinas
// redondeadas con ventana adelante y techo abierto, cuatro cabezales que esperan
// arriba al fondo con sus tubos en arco, y dos bobinas de cada lado. La cama baja
// a medida que la pieza crece y el carro deja un cabezal y toma otro para cambiar
// de color. Está armada por código y no lleva la marca de ningún fabricante.
// Unidades: metros. Y hacia arriba.

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LOGO_L, LOGO_R } from "./logo-contorno";

export type Fase = "espera" | "imprime" | "lista";

export interface EstadoImpresion {
  capa: number;
  capas: number;
  fase: Fase;
}

export interface OpcionesEscena {
  lienzo: HTMLCanvasElement;
  /** Sin animaciones: la escena salta directo a cada estado. */
  quieto: boolean;
  /** Color del gabinete. */
  cuerpo?: "blanco" | "negro";
  alCambiar: (estado: EstadoImpresion) => void;
  alCargar: () => void;
}

export interface Escena {
  /** Avance del scroll, de 0 a 1. */
  progreso(p: number): void;
  destruir(): void;
}

// Colores de la marca
const ROJO = 0xe5262b;
/** El mismo rojo para plástico iluminado: más profundo, porque la luz lo aclara. */
const ROJO_PIEZA = 0xc80d14;
const BLANCO = 0xf2f0ea;
const FONDO = 0x090a0c;

// Tramos del scroll
const INICIO_IMPRESION = 0.05;
const FIN_IMPRESION = 0.74;
const FIN_RETIRO = 0.86;
/** Parte del logo que ya está impresa al llegar a la página. */
const ARRANQUE = 0.07;

// El logo impreso
const ALTO_LOGO = 0.072;
const GROSOR_LOGO = 0.016;
const CAPAS = 72;
const PASO = ALTO_LOGO / CAPAS; // 1 mm por capa
/** Cada cuántas capas el carro hace una vuelta completa: rojo, cambio, blanco, cambio. */
const CAPAS_POR_VUELTA = 6;

// La máquina
const PISO = -0.1;
/** Altura fija del pico. La cama baja desde acá a medida que crece la pieza. */
const Y_PICO = 0.26;
const Y_VIGA = Y_PICO + 0.062;
const Z_BASE = -0.135; // fondo, donde esperan los cabezales
const BASES_X = [-0.108, -0.036, 0.036, 0.108];
const COLORES_CABEZAL = [ROJO_PIEZA, 0xdedcd6, 0x8b9096, 0x2b2e34];
/** Gabinete: medio ancho, medio fondo, radio de las esquinas y espesor de la chapa. */
const GX = 0.21, GZ = 0.2, RADIO = 0.036, PARED = 0.012;
const Y_PISO_CAMARA = -0.025;
/** Ventana del frente. */
const VENTANA = { medio: 0.158, abajo: -0.012, arriba: 0.334 };
const Y_TAPA = 0.36;

const FOV = 26;
const TAU = Math.PI * 2;

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mezclar = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Tomas de cámara a lo largo del scroll. La cámara casi no gira: se acerca despacio.
 * [avance, distancia, giro°, inclinación°, altura del foco, ancho que debe entrar, alto que debe entrar]
 */
const TOMAS: [number, number, number, number, number, number, number][] = [
  [0.0, 1.62, 31, 71, 0.185, 0.72, 0.76],
  [0.5, 1.06, 20, 75, 0.215, 0.46, 0.38],
  [0.78, 0.76, 12, 76, 0.19, 0.38, 0.28],
  [1.0, 0.6, 20, 77, 0.168, 0.29, 0.22],
];

// ---------- Geometrías de apoyo ----------

/** Dos bobinas por lado: [lado, altura, fondo]. A la vista, la roja y la blanca. */
const POS_BOBINAS: [number, number, number][] = [[1, 0.04, 0.09], [1, 0.225, -0.075], [-1, 0.04, 0.09], [-1, 0.225, -0.075]];

type Eje = "x" | "y" | "z";

const cajaG = (w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();

const cilG = (r: number, largo: number, eje: Eje, x = 0, y = 0, z = 0, lados = 24) => {
  const g = new THREE.CylinderGeometry(r, r, largo, lados);
  if (eje === "x") g.rotateZ(Math.PI / 2);
  if (eje === "z") g.rotateX(Math.PI / 2);
  return g.translate(x, y, z).toNonIndexed();
};

/** Caja con los cantos redondeados: agarra la luz en los bordes como una pieza real. */
const cajaR = (w: number, h: number, d: number, r: number, x = 0, y = 0, z = 0) =>
  new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z);

/** Rectángulo de esquinas redondeadas, centrado. */
function rectangulo<T extends THREE.Path>(en: T, mx: number, my: number, r: number, cx = 0, cy = 0): T {
  const x0 = cx - mx, x1 = cx + mx, y0 = cy - my, y1 = cy + my;
  en.moveTo(x0 + r, y0);
  en.lineTo(x1 - r, y0);
  en.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  en.lineTo(x1, y1 - r);
  en.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  en.lineTo(x0 + r, y1);
  en.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  en.lineTo(x0, y0 + r);
  en.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return en;
}

/**
 * Suaviza las curvas y deja marcadas las aristas de más de `limite` radianes. Cada cara pesa
 * según su ángulo en el vértice: así las esquinas redondas no muestran facetas.
 */
function suavizar(g: THREE.BufferGeometry, limite: number) {
  const pos = g.attributes.position;
  const caras: THREE.Vector3[] = [];
  const pesos: number[] = [];
  const vecinos = new Map<string, number[]>();
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const l1 = new THREE.Vector3(), l2 = new THREE.Vector3();
  const clave = (i: number) => [pos.getX(i), pos.getY(i), pos.getZ(i)].map((n) => Math.round(n * 1e5)).join();
  for (let i = 0; i < pos.count; i += 3) {
    v.forEach((p, k) => p.fromBufferAttribute(pos, i + k));
    caras.push(new THREE.Vector3().crossVectors(l1.subVectors(v[1], v[0]), l2.subVectors(v[2], v[0])).normalize());
    for (let k = 0; k < 3; k++) {
      pesos.push(l1.subVectors(v[(k + 1) % 3], v[k]).angleTo(l2.subVectors(v[(k + 2) % 3], v[k])) || 0);
      const lista = vecinos.get(clave(i + k));
      if (lista) lista.push(i + k);
      else vecinos.set(clave(i + k), [i + k]);
    }
  }
  const minimo = Math.cos(limite);
  const suma = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const propia = caras[Math.floor(i / 3)];
    suma.set(0, 0, 0);
    for (const j of vecinos.get(clave(i))!) {
      const otra = caras[Math.floor(j / 3)];
      if (otra.dot(propia) > minimo) suma.addScaledVector(otra, pesos[j]);
    }
    suma.normalize();
    g.attributes.normal.setXYZ(i, suma.x, suma.y, suma.z);
  }
  return g;
}

/** Extrusión con las curvas suavizadas y las aristas marcadas. */
function extruir(forma: THREE.Shape, alto: number, bisel = 0) {
  const g = new THREE.ExtrudeGeometry(forma, {
    depth: alto - bisel * 2,
    bevelEnabled: bisel > 0,
    bevelThickness: bisel,
    bevelSize: bisel,
    bevelOffset: -bisel,
    bevelSegments: 3,
    curveSegments: 14,
  }).translate(0, 0, bisel);
  return suavizar(g, 0.55);
}

/** Lo mismo, pero dibujado en planta (X y fondo) y levantado desde la altura y. */
const levantar = (forma: THREE.Shape, y: number, alto: number, bisel = 0) =>
  extruir(forma, alto, bisel).rotateX(-Math.PI / 2).translate(0, y, 0);

/** Anillo del gabinete visto de arriba. */
function anillo(mx: number, mz: number, r: number, espesor: number) {
  const forma = rectangulo(new THREE.Shape(), mx, mz, r);
  forma.holes.push(rectangulo(new THREE.Path(), mx - espesor, mz - espesor, Math.max(0.004, r - espesor)));
  return forma;
}

/** El mismo anillo, abierto adelante para la ventana (en planta, adelante es Y negativo). */
function herradura(mx: number, mz: number, r: number, espesor: number, hueco: number) {
  const f = new THREE.Shape();
  const ix = mx - espesor, iz = mz - espesor, ri = Math.max(0.004, r - espesor);
  const c = Math.PI / 2;
  f.moveTo(hueco, -mz);
  f.lineTo(mx - r, -mz);
  f.absarc(mx - r, -mz + r, r, -c, 0, false);
  f.lineTo(mx, mz - r);
  f.absarc(mx - r, mz - r, r, 0, c, false);
  f.lineTo(-mx + r, mz);
  f.absarc(-mx + r, mz - r, r, c, 2 * c, false);
  f.lineTo(-mx, -mz + r);
  f.absarc(-mx + r, -mz + r, r, 2 * c, 3 * c, false);
  f.lineTo(-hueco, -mz);
  f.lineTo(-hueco, -iz);
  f.lineTo(-ix + ri, -iz);
  f.absarc(-ix + ri, -iz + ri, ri, 3 * c, 2 * c, true);
  f.lineTo(-ix, iz - ri);
  f.absarc(-ix + ri, iz - ri, ri, 2 * c, c, true);
  f.lineTo(ix - ri, iz);
  f.absarc(ix - ri, iz - ri, ri, c, 0, true);
  f.lineTo(ix, -iz + ri);
  f.absarc(ix - ri, -iz + ri, ri, 0, -c, true);
  f.lineTo(hueco, -iz);
  return f;
}

/** Tapa de una bobina: disco con ventanas redondas y agujero para el eje. */
function tapaBobina(x: number) {
  const f = new THREE.Shape();
  f.absarc(0, 0, 0.088, 0, TAU, false);
  const hueco = (cx: number, cy: number, r: number) => {
    const h = new THREE.Path();
    h.absarc(cx, cy, r, 0, TAU, true);
    f.holes.push(h);
  };
  hueco(0, 0, 0.012);
  for (let i = 0; i < 6; i++) hueco(Math.cos((i * TAU) / 6) * 0.045, Math.sin((i * TAU) / 6) * 0.045, 0.0165);
  const g = new THREE.ExtrudeGeometry(f, {
    depth: 0.0024, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008,
    bevelSegments: 2, curveSegments: 28,
  });
  return suavizar(g, 0.6).rotateY(Math.PI / 2).translate(x - 0.0012, 0, 0);
}

/**
 * Estudio de fotos para los reflejos: cuarto oscuro con pantallas de luz largas.
 * Son las que dibujan esas líneas de brillo limpias en los cantos de la máquina.
 */
function estudio() {
  const cuarto = new THREE.Scene();
  const caja = new THREE.BoxGeometry(1, 1, 1);
  const pared = new THREE.Mesh(caja, new THREE.MeshBasicMaterial({ color: 0x0b0c0f, side: THREE.BackSide }));
  pared.scale.set(12, 8, 12);
  cuarto.add(pared);
  const pantalla = (color: number, fuerza: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(caja, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(fuerza) }));
    m.scale.set(w, h, 0.05);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    cuarto.add(m);
  };
  pantalla(0xfffbf6, 10, 4.2, 1.5, 0.5, 3.8, 1.6); // grande, de arriba
  pantalla(0xffffff, 6, 0.7, 4.5, 4.6, 0.9, 2.6); // vertical a la derecha
  pantalla(0xe8efff, 3.2, 0.6, 4, -4.4, 1, 3.2); // vertical a la izquierda
  pantalla(0xff2a30, 7, 1.2, 3.6, -4.2, 0.6, -2.8); // roja de la marca, atrás
  pantalla(0xffffff, 3, 5, 0.4, 0, 1.6, -5); // línea al fondo
  return {
    cuarto,
    tirar() {
      caja.dispose();
      cuarto.traverse((x) => x instanceof THREE.Mesh && (x.material as THREE.Material).dispose());
    },
  };
}

/** Letra del logo extruida, parada sobre la cama. */
function letra(puntos: [number, number][]) {
  const forma = new THREE.Shape(puntos.map(([x, y]) => new THREE.Vector2(x * ALTO_LOGO, y * ALTO_LOGO)));
  const bisel = 0.0007;
  return new THREE.ExtrudeGeometry(forma, {
    depth: GROSOR_LOGO - bisel * 2,
    bevelEnabled: true,
    bevelThickness: bisel,
    bevelSize: bisel,
    bevelOffset: -bisel,
    bevelSegments: 1,
    curveSegments: 1,
  }).translate(0, 0, -GROSOR_LOGO / 2 + bisel);
}

/** Para cada altura, entre qué X tiene material una letra: el pico recorre ese tramo. */
function tramosDe(puntos: [number, number][], cortes = 48) {
  const tabla: [number, number][] = [];
  for (let j = 0; j < cortes; j++) {
    const y = (j + 0.5) / cortes;
    let min = Infinity, max = -Infinity;
    puntos.forEach(([x1, y1], i) => {
      const [x2, y2] = puntos[(i + 1) % puntos.length];
      if (y1 > y !== y2 > y) {
        const x = x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
        min = Math.min(min, x);
        max = Math.max(max, x);
      }
    });
    tabla.push(min <= max ? [min * ALTO_LOGO, max * ALTO_LOGO] : (tabla[j - 1] ?? [-0.02, 0.02]));
  }
  return tabla;
}

export function crearEscena(o: OpcionesEscena): Escena {
  const renderer = new THREE.WebGLRenderer({
    canvas: o.lienzo,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.localClippingEnabled = true;
  // Neutral: el rojo de la marca sale rojo (con ACES se lavaba a salmón).
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog(FONDO, 2, 5);
  const camara = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30);

  const set = estudio();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(set.cuarto, 0.015).texture;
  set.tirar();
  escena.environment = ambiente;
  escena.environmentIntensity = 0.62;

  const basura: { dispose(): void }[] = [ambiente, pmrem];
  const usar = <T extends { dispose(): void }>(recurso: T) => {
    basura.push(recurso);
    return recurso;
  };

  // ---------- Luces: foco de taller desde arriba, rojo de la marca de un lado ----------
  const foco = new THREE.SpotLight(0xfffaf4, 7, 0, 0.5, 0.8, 2);
  foco.position.set(0.7, 1.45, 1.05);
  foco.target.position.set(0, 0.12, 0);
  foco.castShadow = true;
  // El mapa de sombras se redibuja en cada cuadro: 1024 alcanza con el filtro suave
  // y cuesta la cuarta parte que 2048.
  foco.shadow.mapSize.set(1024, 1024);
  foco.shadow.camera.near = 0.6;
  foco.shadow.camera.far = 3;
  foco.shadow.bias = -0.0004;
  foco.shadow.normalBias = 0.004;
  const luzRoja = new THREE.PointLight(0xff2028, 0.42, 1.5, 2);
  luzRoja.position.set(-0.62, 0.34, -0.34);
  // Tiras de luz de adentro: iluminan la pieza y la cama
  const tira = new THREE.PointLight(0xfff8f0, 0.15, 1, 2);
  tira.position.set(0, 0.315, 0.16);
  const tiraBaja = new THREE.PointLight(0xfff8f0, 0.07, 0.8, 2);
  tiraBaja.position.set(0, 0.1, 0.12);
  escena.add(foco, foco.target, luzRoja, tira, tiraBaja);
  // ---------- Materiales ----------
  const mat = (p: THREE.MeshStandardMaterialParameters) => usar(new THREE.MeshStandardMaterial(p));
  const blanca = o.cuerpo !== "negro";
  const M = {
    cuerpo: usar(
      new THREE.MeshPhysicalMaterial(
        blanca
          ? { color: 0xe4e3e0, envMapIntensity: 1.35, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 }
          : { color: 0x2a2c31, envMapIntensity: 1.5, roughness: 0.4, metalness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.28 },
      ),
    ),
    negro: mat({ color: 0x0d0e10, metalness: 0.1, roughness: 0.36 }),
    interior: mat({ color: 0x303136, metalness: 0.1, roughness: 0.6 }),
    plastico: mat({ color: 0x101114, metalness: 0, roughness: 0.42 }),
    goma: mat({ color: 0x070708, metalness: 0, roughness: 0.85 }),
    acero: mat({ color: 0xd3d7dc, metalness: 1, roughness: 0.2 }),
    plata: mat({ color: 0x9ea3aa, metalness: 0.95, roughness: 0.36 }),
    carbono: mat({ color: 0x1a1b1f, metalness: 0.5, roughness: 0.3 }),
    laton: mat({ color: 0xd0a548, metalness: 1, roughness: 0.26 }),
    blanco: mat({ color: 0xe6e4df, metalness: 0, roughness: 0.38 }),
    rojo: mat({ color: ROJO_PIEZA, metalness: 0, roughness: 0.36 }),
    tubo: mat({ color: 0x24262b, metalness: 0, roughness: 0.28 }),
    carrete: mat({ color: 0x1b1d21, metalness: 0, roughness: 0.32 }),
    luz: usar(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2e0).multiplyScalar(1.5) })),
  };
  type Material = keyof typeof M;
  type Partes = Partial<Record<Material, THREE.BufferGeometry[]>>;

  /** Junta todas las piezas del mismo material en una sola malla. */
  function fundir(grupo: THREE.Object3D, partes: Partes, sombras = true) {
    for (const [nombre, lista] of Object.entries(partes) as [Material, THREE.BufferGeometry[]][]) {
      const geometria = usar(mergeGeometries(lista.map((g) => (g.index ? g.toNonIndexed() : g))));
      lista.forEach((g) => g.dispose());
      const malla = new THREE.Mesh(geometria, M[nombre]);
      malla.castShadow = sombras;
      malla.receiveShadow = sombras;
      grupo.add(malla);
    }
  }

  // ---------- Mesa ----------
  // La luz del piso va pintada: un resplandor rojo de un lado, uno blanco del otro y la
  // sombra de apoyo. Se apaga hacia los bordes, así la mesa se funde con la página.
  const lienzoMesa = document.createElement("canvas");
  lienzoMesa.width = lienzoMesa.height = 512;
  const ctxMesa = lienzoMesa.getContext("2d")!;
  const mancha = (x: number, y: number, r: number, color: string, fuerza: number) => {
    const g = ctxMesa.createRadialGradient(x, y, 0, x, y, r);
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(${color},${fuerza * (1 - i / 8) ** 2})`);
    ctxMesa.fillStyle = g;
    ctxMesa.fillRect(0, 0, 512, 512);
  };
  // 512 px = 2,4 m; el centro de la máquina está en el medio
  mancha(268, 268, 240, "38,40,46", 0.95);
  mancha(186, 250, 150, "150,14,20", 0.62);
  mancha(330, 320, 130, "120,116,112", 0.3);
  ctxMesa.filter = "blur(9px)";
  ctxMesa.fillStyle = "rgba(0,0,0,0.92)";
  ctxMesa.fillRect(256 - 47, 256 - 45, 94, 90);
  const texturaMesa = usar(new THREE.CanvasTexture(lienzoMesa));
  texturaMesa.colorSpace = THREE.SRGBColorSpace;
  const planoMesa = usar(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2));
  const mesa = new THREE.Mesh(
    planoMesa,
    usar(new THREE.MeshBasicMaterial({ map: texturaMesa, transparent: true, depthWrite: false })),
  );
  mesa.position.y = PISO;
  mesa.renderOrder = -2;
  const sombraMesa = new THREE.Mesh(planoMesa, usar(new THREE.ShadowMaterial({ opacity: 0.55, depthWrite: false })));
  sombraMesa.position.y = PISO + 0.0006;
  sombraMesa.receiveShadow = true;
  sombraMesa.renderOrder = -1;
  escena.add(mesa, sombraMesa);

  // ---------- Gabinete: esquinas redondeadas, ventana adelante y techo abierto ----------
  const impresora = new THREE.Group();
  escena.add(impresora);
  const altoVentana = VENTANA.arriba - VENTANA.abajo;
  const centroVentana = (VENTANA.arriba + VENTANA.abajo) / 2;

  const marcoVentana = rectangulo(new THREE.Shape(), VENTANA.medio + 0.008, altoVentana / 2 + 0.008, 0.016);
  marcoVentana.holes.push(rectangulo(new THREE.Path(), VENTANA.medio - 0.008, altoVentana / 2 - 0.008, 0.01));

  // La tapa negra de arriba: el hueco deja a la vista el carro y los cabezales
  const tapa = rectangulo(new THREE.Shape(), GX + 0.001, GZ + 0.001, RADIO + 0.001);
  tapa.holes.push(rectangulo(new THREE.Path(), 0.176, 0.166, 0.02));

  fundir(impresora, {
    cuerpo: [
      levantar(rectangulo(new THREE.Shape(), GX, GZ, RADIO), PISO + 0.01, Y_PISO_CAMARA - PISO - 0.01, 0.003),
      levantar(herradura(GX, GZ, RADIO, PARED, VENTANA.medio), Y_PISO_CAMARA - 0.004, VENTANA.arriba - Y_PISO_CAMARA + 0.004),
      levantar(anillo(GX, GZ, RADIO, PARED), VENTANA.arriba - 0.002, Y_TAPA - VENTANA.arriba + 0.004),
    ],
    negro: [
      levantar(tapa, Y_TAPA, 0.012, 0.0035),
      extruir(marcoVentana, 0.007, 0.0012).translate(0, centroVentana, GZ - 0.003),
      cajaR(0.012, 0.075, 0.012, 0.005, VENTANA.medio - 0.004, centroVentana - 0.01, GZ + 0.008), // manija
      cajaR(0.112, 0.06, 0.006, 0.0028, 0.118, PISO + 0.043, GZ), // marco de la pantalla
      // Estante donde descansan los cabezales
      cajaR(0.36, 0.02, 0.05, 0.004, 0, Y_TAPA + 0.004, -0.168),
      ...BASES_X.map((x) => cajaR(0.05, 0.05, 0.012, 0.003, x, Y_PICO + 0.09, Z_BASE - 0.026)),
    ],
    interior: [
      levantar(herradura(GX - PARED + 0.0005, GZ - PARED + 0.0005, RADIO - PARED, 0.004, VENTANA.medio - 0.006), Y_PISO_CAMARA, Y_TAPA - Y_PISO_CAMARA),
      cajaG(0.396, 0.002, 0.388, 0, Y_PISO_CAMARA + 0.001, 0),
      // Columnas de las guías, al fondo
      cajaR(0.03, 0.37, 0.018, 0.004, -0.125, 0.165, -0.178),
      cajaR(0.03, 0.37, 0.018, 0.004, 0.125, 0.165, -0.178),
      cajaR(0.034, 0.03, 0.03, 0.004, 0, Y_PISO_CAMARA + 0.015, -0.165), // motor de la cama
      // Rejilla de ventilación del fondo
      ...Array.from({ length: 7 }, (_, i) => cajaG(0.1, 0.003, 0.004, 0, 0.05 + i * 0.009, -0.183)),
    ],
    plata: [
      // Guías laterales del carro
      cajaR(0.012, 0.012, 0.345, 0.002, -0.172, Y_VIGA, 0),
      cajaR(0.012, 0.012, 0.345, 0.002, 0.172, Y_VIGA, 0),
    ],
    acero: [
      // Guías y husillo de la cama
      cilG(0.005, 0.36, "y", -0.125, 0.16, -0.163, 18),
      cilG(0.005, 0.36, "y", 0.125, 0.16, -0.163, 18),
      cilG(0.004, 0.36, "y", 0, 0.16, -0.17, 14),
      // Tornillos de la tapa
      ...[-1, 1].flatMap((x) => [-1, 1].map((z) => cilG(0.0032, 0.002, "y", x * (GX - 0.02), Y_TAPA + 0.0122, z * (GZ - 0.02), 14))),
    ],
    goma: [
      ...[-0.16, 0.16].flatMap((x) => [-0.15, 0.15].map((z) => cilG(0.018, 0.012, "y", x, PISO + 0.006, z, 20))),
      // Correas a los costados
      cajaG(0.0016, 0.006, 0.34, -0.163, Y_VIGA + 0.012, 0),
      cajaG(0.0016, 0.006, 0.34, 0.163, Y_VIGA + 0.012, 0),
    ],
    rojo: [cajaR(0.052, 0.0035, 0.003, 0.0014, -0.15, PISO + 0.043, GZ + 0.0008)], // testigo del frente
    // Ejes de las bobinas
    plastico: POS_BOBINAS.map(([lado, y, z]) => cilG(0.0115, 0.076, "x", lado * 0.238, y, z, 24)),
  });
  // Tiras de luz: una arriba de la ventana, por dentro, y dos en las columnas del fondo
  fundir(
    impresora,
    {
      luz: [
        cajaR(0.27, 0.004, 0.006, 0.0018, 0, VENTANA.arriba + 0.001, GZ - PARED - 0.008),
        cajaR(0.003, 0.26, 0.003, 0.0014, -0.188, 0.16, -0.165),
        cajaR(0.003, 0.26, 0.003, 0.0014, 0.188, 0.16, -0.165),
      ],
    },
    false,
  );

  // Pantalla táctil: muestra el avance real de la impresión
  const lienzoPantalla = document.createElement("canvas");
  lienzoPantalla.width = 512;
  lienzoPantalla.height = 256;
  const ctxPantalla = lienzoPantalla.getContext("2d")!;
  const texturaPantalla = usar(new THREE.CanvasTexture(lienzoPantalla));
  texturaPantalla.colorSpace = THREE.SRGBColorSpace;
  texturaPantalla.anisotropy = 8;
  const pantalla = new THREE.Mesh(
    usar(new THREE.PlaneGeometry(0.102, 0.051)),
    usar(new THREE.MeshBasicMaterial({ map: texturaPantalla })),
  );
  pantalla.position.set(0.118, PISO + 0.043, GZ + 0.0032);
  impresora.add(pantalla);

  function pintarPantalla(capa: number, fase: Fase) {
    const c = ctxPantalla;
    const avance = capa / CAPAS;
    c.fillStyle = "#0a0c0f";
    c.fillRect(0, 0, 512, 256);
    // La pieza, que se va llenando capa por capa
    c.fillStyle = "#14171c";
    c.beginPath();
    c.roundRect(18, 18, 214, 220, 16);
    c.fill();
    const escala = 76, x0 = 125, y0 = 164;
    for (const [puntos, color] of [[LOGO_R, "#e5262b"], [LOGO_L, "#f2f0ea"]] as const) {
      const trazo = new Path2D();
      puntos.forEach(([x, y], i) => (i ? trazo.lineTo(x0 + x * escala, y0 - y * escala) : trazo.moveTo(x0 + x * escala, y0 - y * escala)));
      trazo.closePath();
      c.fillStyle = "#2a2f37";
      c.fill(trazo);
      c.save();
      c.beginPath();
      c.rect(0, y0 - escala * avance, 256, escala + 4);
      c.clip();
      c.fillStyle = color;
      c.fill(trazo);
      c.restore();
    }
    c.fillStyle = "#a9adb5";
    c.font = "24px Arial, sans-serif";
    c.fillText(fase === "lista" ? "Listo" : fase === "espera" ? "En pausa" : "Imprimiendo", 254, 50);
    c.fillStyle = "#f2f0ea";
    c.font = "bold 82px Arial, sans-serif";
    c.fillText(`${Math.round(avance * 100)}%`, 250, 132);
    c.fillStyle = "#a9adb5";
    c.font = "24px Arial, sans-serif";
    c.fillText(`Capa ${capa} de ${CAPAS}`, 254, 176);
    c.fillStyle = "#262b32";
    c.beginPath();
    c.roundRect(254, 206, 234, 14, 7);
    c.fill();
    c.fillStyle = "#e5262b";
    c.beginPath();
    c.roundRect(254, 206, Math.max(14, 234 * avance), 14, 7);
    c.fill();
    texturaPantalla.needsUpdate = true;
  }

  // Relieve del filamento enrollado: vueltas finas una al lado de la otra
  const lienzoVueltas = document.createElement("canvas");
  lienzoVueltas.width = 4;
  lienzoVueltas.height = 32;
  const ctxVueltas = lienzoVueltas.getContext("2d")!;
  for (let i = 0; i < 32; i++) {
    const inclinacion = Math.cos((i / 32) * Math.PI); // de un lado al otro de cada vuelta
    ctxVueltas.fillStyle = `rgb(128,${Math.round(128 + inclinacion * 88)},${Math.round(128 + Math.sqrt(1 - (inclinacion * 0.7) ** 2) * 127)})`;
    ctxVueltas.fillRect(0, i, 4, 1);
  }
  const texturaVueltas = usar(new THREE.CanvasTexture(lienzoVueltas));
  texturaVueltas.wrapS = texturaVueltas.wrapT = THREE.RepeatWrapping;
  texturaVueltas.repeat.set(1, 26);
  texturaVueltas.anisotropy = 8;

  const bobinas = POS_BOBINAS.map(([lado, y, z], i) => {
    const grupo = new THREE.Group();
    grupo.position.set(lado * 0.251, y, z);
    fundir(grupo, {
      carrete: [tapaBobina(-0.03), tapaBobina(0.03), cilG(0.03, 0.056, "x", 0, 0, 0, 32)],
      // Etiqueta con el color de la marca en la tapa de afuera
      [i === 0 ? "rojo" : "blanco"]: [cilG(0.021, 0.0008, "x", lado * 0.0325, 0, 0, 32)],
      negro: [cilG(0.0125, 0.0014, "x", lado * 0.033, 0, 0, 24)],
    });
    const rollo = new THREE.Mesh(
      usar(cilG([0.076, 0.071, 0.066, 0.073][i], 0.056, "x", 0, 0, 0, 72)),
      mat({ color: COLORES_CABEZAL[i], roughness: 0.34, normalMap: texturaVueltas }),
    );
    rollo.castShadow = true;
    rollo.receiveShadow = true;
    grupo.add(rollo);
    impresora.add(grupo);
    return grupo;
  });

  // ---------- Cama (baja a medida que crece la pieza) ----------
  const cama = new THREE.Group();
  impresora.add(cama);

  const lona = document.createElement("canvas");
  lona.width = lona.height = 512;
  const ctxLona = lona.getContext("2d")!;
  ctxLona.fillStyle = "#1b1c20";
  ctxLona.fillRect(0, 0, 512, 512);
  // Textura granulada de la chapa de impresión
  for (let i = 0; i < 26000; i++) {
    const tono = 22 + Math.floor(Math.random() * 26);
    ctxLona.fillStyle = `rgb(${tono},${tono},${tono + 2})`;
    ctxLona.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6);
  }
  // Cuadrícula de referencia, como la de una cama de verdad
  ctxLona.strokeStyle = "rgba(255,255,255,0.07)";
  ctxLona.lineWidth = 1;
  for (let i = 1; i < 10; i++) {
    const t = 22 + i * 46.8;
    ctxLona.beginPath();
    ctxLona.moveTo(t, 22);
    ctxLona.lineTo(t, 490);
    ctxLona.moveTo(22, t);
    ctxLona.lineTo(490, t);
    ctxLona.stroke();
  }
  ctxLona.strokeStyle = "rgba(255,255,255,0.22)";
  ctxLona.lineWidth = 2;
  ctxLona.strokeRect(22, 22, 468, 468);
  const texturaCama = usar(new THREE.CanvasTexture(lona));
  texturaCama.colorSpace = THREE.SRGBColorSpace;
  texturaCama.anisotropy = 8;

  const chapaCama = new THREE.Mesh(
    usar(new THREE.BoxGeometry(0.27, 0.0016, 0.27)),
    mat({ map: texturaCama, roughness: 0.5, metalness: 0.45 }),
  );
  chapaCama.position.y = -0.0008;
  chapaCama.receiveShadow = true;
  chapaCama.castShadow = true;
  cama.add(chapaCama);

  const MARGEN = 0.012;
  const mitadX = 0.0875 + MARGEN, mitadZ = GROSOR_LOGO / 2 + MARGEN;
  fundir(cama, {
    plata: [cajaG(0.27, 0.004, 0.27, 0, -0.0036, 0)],
    negro: [
      // Brazos que sostienen la cama desde las guías del fondo
      cajaG(0.3, 0.014, 0.03, 0, -0.016, -0.158),
      cajaG(0.022, 0.014, 0.25, -0.11, -0.016, -0.035),
      cajaG(0.022, 0.014, 0.25, 0.11, -0.016, -0.035),
    ],
    laton: [cilG(0.009, 0.016, "y", 0, -0.016, -0.172, 12)], // tuerca del husillo
    // Falda: la primera vuelta de plástico alrededor de la pieza
    rojo: [
      cajaG(mitadX * 2, 0.0004, 0.0012, 0, 0.0002, mitadZ),
      cajaG(mitadX * 2, 0.0004, 0.0012, 0, 0.0002, -mitadZ),
      cajaG(0.0012, 0.0004, mitadZ * 2, mitadX, 0.0002, 0),
      cajaG(0.0012, 0.0004, mitadZ * 2, -mitadX, 0.0002, 0),
    ],
  });

  // ---------- El logo ----------
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), Y_PICO);
  const uAltura = { value: 0 };
  const uCaliente = { value: 1 };

  function filamento(color: number) {
    const material = mat({ color, roughness: 0.4, metalness: 0 });
    material.clippingPlanes = [corte];
    material.clipShadows = true;
    // Líneas de capa (una por milímetro) y el brillo de la capa recién puesta.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uAltura = uAltura;
      shader.uniforms.uCaliente = uCaliente;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vAlturaCapa;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlturaCapa = position.y;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying float vAlturaCapa;\nuniform float uAltura;\nuniform float uCaliente;",
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float faseCapa = vAlturaCapa * ${(TAU / PASO).toFixed(2)};
          float nitidez = clamp(1.0 - fwidth(faseCapa) / 2.6, 0.0, 1.0);
          diffuseColor.rgb *= 1.0 - 0.2 * nitidez * (0.5 + 0.5 * sin(faseCapa));
          float fresca = smoothstep(uAltura - 0.0026, uAltura - 0.0003, vAlturaCapa) * uCaliente;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + vec3(0.1, 0.03, 0.0), fresca);`,
        );
    };
    const interior = usar(new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
    interior.color.multiplyScalar(0.5);
    interior.clippingPlanes = [corte];
    return { material, interior };
  }

  const logo = new THREE.Group();
  cama.add(logo);
  for (const [puntos, color] of [[LOGO_R, ROJO_PIEZA], [LOGO_L, 0xdedcd6]] as const) {
    const geometria = usar(letra(puntos));
    const { material, interior } = filamento(color);
    const frente = new THREE.Mesh(geometria, material);
    frente.castShadow = true;
    frente.receiveShadow = true;
    logo.add(new THREE.Mesh(geometria, interior), frente);
  }
  const TRAMOS = [tramosDe(LOGO_R), tramosDe(LOGO_L)];

  // ---------- Viga del carro (se mueve adelante y atrás) ----------
  const viga = new THREE.Group();
  impresora.add(viga);
  fundir(viga, {
    carbono: [
      cilG(0.0055, 0.34, "x", 0, Y_VIGA + 0.014, 0, 20),
      cilG(0.0055, 0.34, "x", 0, Y_VIGA - 0.014, 0, 20),
    ],
    plastico: [
      cajaR(0.026, 0.052, 0.04, 0.005, -0.168, Y_VIGA, 0),
      cajaR(0.026, 0.052, 0.04, 0.005, 0.168, Y_VIGA, 0),
    ],
    acero: [-0.168, 0.168].flatMap((x) => [-0.012, 0.012].map((z) => cilG(0.0026, 0.0014, "y", x, Y_VIGA + 0.0264, z, 12))),
    goma: [cajaG(0.32, 0.006, 0.0016, 0, Y_VIGA, 0)], // correa
  });

  // Carro: recorre la viga y es el que toma y deja los cabezales
  const carro = new THREE.Group();
  viga.add(carro);
  fundir(carro, {
    blanco: [cajaR(0.047, 0.07, 0.026, 0.007, 0, Y_VIGA + 0.004, 0.004)],
    negro: [
      cajaR(0.04, 0.05, 0.012, 0.003, 0, Y_VIGA, -0.014), // encastre
      cilG(0.0125, 0.002, "z", 0, Y_VIGA + 0.01, 0.0172, 32),
    ],
    rojo: [cilG(0.0098, 0.0034, "z", 0, Y_VIGA + 0.01, 0.0176, 32)], // botón
  });
  // Barrita de luz con el color del filamento que está imprimiendo
  const matTestigo = usar(new THREE.MeshBasicMaterial({ color: ROJO }));
  const testigo = new THREE.Mesh(usar(cajaR(0.026, 0.0036, 0.0024, 0.0011, 0, Y_VIGA - 0.018, 0.0172)), matTestigo);
  carro.add(testigo);
  /** La viga va este tramo por delante del pico: así nunca cruza los cabezales que esperan al fondo. */
  const Z_CARRO = -0.036;

  // ---------- Cuatro cabezales: cada uno con su filamento ----------
  const cabezales = COLORES_CABEZAL.map((color) => {
    const grupo = new THREE.Group();
    fundir(grupo, {
      plastico: [
        cajaR(0.043, 0.07, 0.034, 0.005, 0, 0.068, 0),
        cajaR(0.03, 0.012, 0.026, 0.003, 0, 0.027, 0),
      ],
      interior: [
        cilG(0.0145, 0.0014, "z", 0, 0.062, 0.0172, 28), // ventilador
        ...[0, 1, 2, 3].map((i) => cajaG(0.0008, 0.024, 0.02, 0.0217, 0.06, 0).translate(0, 0, (i - 1.5) * 0.006)),
      ],
      negro: [cilG(0.004, 0.003, "z", 0, 0.062, 0.0176, 16)],
      goma: [cajaR(0.021, 0.014, 0.018, 0.003, 0, 0.0145, 0)], // funda del bloque caliente
      laton: [new THREE.ConeGeometry(0.0042, 0.0085, 24).rotateX(Math.PI).translate(0, 0.0042, 0).toNonIndexed()],
      acero: [cilG(0.0042, 0.012, "y", 0, 0.115, -0.004, 16)],
    });
    // Tapa con el color del filamento que lleva: es lo que asoma por el techo
    const franja = new THREE.Mesh(
      usar(mergeGeometries([cajaR(0.0436, 0.012, 0.0346, 0.004, 0, 0.1, 0), cajaR(0.0312, 0.005, 0.0272, 0.002, 0, 0.0285, 0)])),
      mat({ color, roughness: 0.36 }),
    );
    franja.castShadow = true;
    grupo.add(franja);
    impresora.add(grupo);
    return grupo;
  });

  const led = new THREE.PointLight(0xfff4e8, 0.012, 0.4, 2);
  impresora.add(led);

  // ---------- Tubos del filamento: arcos que siguen a cada cabezal ----------
  const va = new THREE.Vector3(), vt = new THREE.Vector3(), vn = new THREE.Vector3(), vb = new THREE.Vector3();
  const LADOS = 10;
  const LARGO = 28;

  /** Tubo que se vuelve a curvar en cada cuadro (Bézier de cuatro puntos). */
  function tuboVivo(radio: number, material: THREE.Material) {
    const g = usar(new THREE.CylinderGeometry(radio, radio, 1, LADOS, LARGO, true));
    const pos = g.attributes.position as THREE.BufferAttribute;
    const nor = g.attributes.normal as THREE.BufferAttribute;
    pos.setUsage(THREE.DynamicDrawUsage);
    const malla = new THREE.Mesh(g, material);
    malla.castShadow = true;
    malla.frustumCulled = false;
    impresora.add(malla);
    return (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
      vn.set(1, 0, 0);
      for (let i = 0, n = 0; i <= LARGO; i++) {
        const t = i / LARGO, q = 1 - t;
        va.set(0, 0, 0).addScaledVector(a, q * q * q).addScaledVector(b, 3 * q * q * t).addScaledVector(c, 3 * q * t * t).addScaledVector(d, t * t * t);
        vt.set(0, 0, 0).addScaledVector(a, -q * q).addScaledVector(b, q * q - 2 * q * t).addScaledVector(c, 2 * q * t - t * t).addScaledVector(d, t * t).normalize();
        vb.crossVectors(vt, vn).normalize();
        vn.crossVectors(vb, vt).normalize();
        for (let j = 0; j <= LADOS; j++, n++) {
          const ang = (j / LADOS) * TAU;
          const cs = Math.cos(ang), sn = Math.sin(ang);
          const nx = vn.x * cs + vb.x * sn, ny = vn.y * cs + vb.y * sn, nz = vn.z * cs + vb.z * sn;
          pos.setXYZ(n, va.x + nx * radio, va.y + ny * radio, va.z + nz * radio);
          nor.setXYZ(n, nx, ny, nz);
        }
      }
      pos.needsUpdate = true;
      nor.needsUpdate = true;
    };
  }

  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3();
  /** Por dónde entra cada tubo a la máquina, arriba y al fondo. */
  const entradas = BASES_X.map((x) => new THREE.Vector3(x + 0.012, Y_TAPA + 0.012, -0.184));
  const tubos = cabezales.map(() => tuboVivo(0.0024, M.tubo));
  fundir(impresora, { negro: entradas.map((e) => cilG(0.005, 0.016, "y", e.x, e.y + 0.006, e.z, 16)) });

  // ---------- Estado y bucle ----------
  let vivo = true;
  let visible = true;
  let objetivo = 0;
  let actual = 0;
  let entrada = o.quieto ? 1 : 0;
  let carroX = BASES_X[0];
  let carroZ = Z_BASE;
  let giro = 0;
  let velocidadGiro = 0;
  let arrastrando = false;
  let cuadro = 0;
  let anterior = 0;
  let ultimaCapa = -1;
  let ultimaFase: Fase | "" = "";
  let ancho = 1;
  let altoLienzo = 1;
  // Fluidez: tope de píxeles a dibujar y escalones de resolución si el equipo no da.
  const PIXELES_MAX = 2_300_000;
  let calidad = 1;
  let escalones = 0;
  let calentamiento = 45;
  /** Mediana entre cuadros antes de bajar el primer escalón, para saber si bajar sirvió. */
  let referencia = 0;
  let sinVigilar = false;
  const muestras: number[] = [];
  const centro = new THREE.Vector3();
  const destino = { x: 0, z: 0, lleva: -1 };

  /**
   * Dónde tiene que estar el carro en un punto de la vuelta (u de 0 a 1) y qué
   * cabezal lleva: imprime la R en rojo, deja ese cabezal, toma el blanco,
   * imprime la L y vuelve a cambiar.
   */
  function recorrido(u: number, ida: boolean, altura: number) {
    const nivel = Math.min(47, Math.floor((altura / ALTO_LOGO) * 48));
    const [r0, r1] = TRAMOS[0][nivel];
    const [l0, l1] = TRAMOS[1][nivel];
    const rA = ida ? r0 : r1, rB = ida ? r1 : r0;
    const lA = ida ? l0 : l1, lB = ida ? l1 : l0;
    const vaiven = Math.sin(u * TAU * 5) * 0.004; // relleno en zigzag
    // [hasta, x inicial, z inicial, x final, z final, cabezal]
    const tramos: [number, number, number, number, number, number][] = [
      [0.36, rA, 0, rB, 0, 0],
      [0.43, rB, 0, BASES_X[0], Z_BASE, 0],
      [0.47, BASES_X[0], Z_BASE, BASES_X[1], Z_BASE, -1],
      [0.54, BASES_X[1], Z_BASE, lA, 0, 1],
      [0.86, lA, 0, lB, 0, 1],
      [0.92, lB, 0, BASES_X[1], Z_BASE, 1],
      [0.95, BASES_X[1], Z_BASE, BASES_X[0], Z_BASE, -1],
      [1.0, BASES_X[0], Z_BASE, rB, 0, 0], // la vuelta siguiente arranca donde terminó esta
    ];
    let desde = 0;
    for (const [hasta, x0, z0, x1, z1, lleva] of tramos) {
      if (u <= hasta) {
        const t = suave(desde, hasta, u);
        destino.x = mezclar(x0, x1, t);
        destino.z = mezclar(z0, z1, t) + (z0 === 0 && z1 === 0 ? vaiven : 0);
        destino.lleva = lleva;
        return;
      }
      desde = hasta;
    }
  }

  function actualizar(dt: number) {
    const p = actual;
    const impresion = Math.min(1, Math.max(0, (p - INICIO_IMPRESION) / (FIN_IMPRESION - INICIO_IMPRESION)));
    const fraccion = Math.min(1, ARRANQUE * entrada + (1 - ARRANQUE) * impresion);
    const retiro = suave(FIN_IMPRESION, FIN_RETIRO, p);
    const muestra = suave(FIN_RETIRO, 0.97, p);

    // La pieza crece de a una capa: el pico pasa, y recién entonces la cama baja.
    const enCapas = fraccion * CAPAS;
    const capaActual = Math.min(CAPAS, Math.floor(enCapas));
    const dentro = enCapas - capaActual;
    const altura = Math.min(ALTO_LOGO, (capaActual + suave(0.72, 1, dentro)) * PASO);
    const terminado = fraccion >= 1;

    corte.constant = terminado ? 10 : Y_PICO + 0.00005;
    uAltura.value = altura;
    uCaliente.value = 1 - retiro;

    // La cama baja con cada capa; al terminar baja un poco más para mostrar la pieza.
    cama.position.y = Y_PICO - 0.0005 - altura - retiro * 0.09;
    logo.position.y = muestra * 0.028;
    logo.rotation.y = giro;

    // El carro: imprime, cambia de cabezal, imprime; al terminar los deja a todos en su lugar.
    if (terminado || retiro > 0) {
      destino.x = BASES_X[0];
      destino.z = Z_BASE;
      destino.lleva = -1;
    } else {
      const vuelta = enCapas / CAPAS_POR_VUELTA;
      recorrido(vuelta - Math.floor(vuelta), Math.floor(vuelta) % 2 === 0, altura);
    }
    const sigue = o.quieto || dt === 0 ? 1 : 1 - Math.exp(-dt * 12);
    carroX += (destino.x - carroX) * sigue;
    carroZ += (destino.z - carroZ) * sigue;
    viga.position.z = carroZ - Z_CARRO;
    carro.position.x = carroX;

    cabezales.forEach((cabezal, i) => {
      if (i === destino.lleva) cabezal.position.set(carroX, Y_PICO, carroZ);
      else cabezal.position.set(BASES_X[i], Y_PICO + 0.004, Z_BASE);
      // Tubo: sube desde la entrada del fondo, hace el arco y baja al cabezal
      p0.copy(entradas[i]);
      p3.set(cabezal.position.x, cabezal.position.y + 0.12, cabezal.position.z - 0.004);
      const lejos = p0.distanceTo(p3);
      p1.copy(p0).setY(p0.y + 0.15 - lejos * 0.25);
      p2.copy(p3).setY(p3.y + 0.15 - lejos * 0.25);
      tubos[i](p0, p1, p2, p3);
    });
    if (destino.lleva >= 0) matTestigo.color.set(destino.lleva === 0 ? 0xff2a30 : BLANCO);
    led.position.set(carroX, Y_PICO + 0.03, carroZ + 0.05);
    bobinas[0].rotation.x = -fraccion * 12;
    bobinas[1].rotation.x = -fraccion * 9;

    // Cámara
    let i = 0;
    while (i < TOMAS.length - 2 && p > TOMAS[i + 1][0]) i++;
    const a = TOMAS[i];
    const b = TOMAS[i + 1];
    const t = suave(a[0], b[0], p);
    const aspecto = ancho / altoLienzo;
    const vertical = aspecto < 0.85;
    const tangente = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    // La toma se aleja lo necesario para que entre lo que tiene que verse,
    // sea la pantalla angosta (celular) o baja (notebook).
    const libre = vertical ? 0.5 : 0.92; // parte de la pantalla que no tapa el texto
    const distancia = Math.max(
      mezclar(a[1], b[1], t),
      mezclar(a[5], b[5], t) / aspecto / (2 * tangente),
      mezclar(a[6], b[6], t) / libre / (2 * tangente),
    );
    const azimut = THREE.MathUtils.degToRad(mezclar(a[2], b[2], t));
    const polar = THREE.MathUtils.degToRad(mezclar(a[3], b[3], t));
    centro.set(0, mezclar(a[4], b[4], t), 0);
    camara.position.set(
      centro.x + distancia * Math.sin(polar) * Math.sin(azimut),
      centro.y + distancia * Math.cos(polar),
      centro.z + distancia * Math.sin(polar) * Math.cos(azimut),
    );
    camara.lookAt(centro);
    // En pantallas anchas la máquina va a la derecha y deja el texto a la izquierda;
    // en vertical sube para dejar el texto abajo.
    const corrimientoX = vertical ? 0 : -ancho * (p < 0.5 ? mezclar(0.2, 0.25, suave(0, 0.3, p)) : mezclar(0.25, 0.2, suave(0.7, 0.95, p)));
    const corrimientoY = vertical ? altoLienzo * mezclar(0.225, 0.235, p) : -altoLienzo * 0.02;
    camara.setViewOffset(ancho, altoLienzo, corrimientoX, corrimientoY, ancho, altoLienzo);
    // La niebla acompaña a la cámara: la mesa se pierde en el fondo de la página.
    // Con el logo terminado se cierra: la máquina queda en penumbra detrás.
    const niebla = escena.fog as THREE.Fog;
    niebla.near = distancia * mezclar(1.25, 1.12, muestra);
    niebla.far = distancia * mezclar(3.4, 1.9, muestra);

    const capa = terminado ? CAPAS : capaActual;
    const fase: Fase = terminado ? "lista" : p < INICIO_IMPRESION ? "espera" : "imprime";
    if (capa !== ultimaCapa || fase !== ultimaFase) {
      ultimaCapa = capa;
      ultimaFase = fase;
      pintarPantalla(capa, fase);
      o.alCambiar({ capa, capas: CAPAS, fase });
    }
    return { muestra, quieta: Math.abs(destino.x - carroX) + Math.abs(destino.z - carroZ) < 0.0005 };
  }

  function tic(ahora: number) {
    cuadro = 0;
    if (!vivo) return;
    const dt = Math.min(0.05, anterior ? (ahora - anterior) / 1000 : 0.016);
    if (anterior) vigilarFluidez(ahora - anterior);
    anterior = ahora;

    actual += (objetivo - actual) * (o.quieto ? 1 : 1 - Math.exp(-dt * 6));
    if (entrada < 1) entrada = Math.min(1, entrada + dt / 2.6);

    if (!arrastrando) {
      giro += velocidadGiro * dt;
      velocidadGiro *= Math.exp(-dt * 2.8);
    }
    const { muestra, quieta } = actualizar(dt);
    if (!arrastrando && muestra > 0 && !o.quieto) giro += dt * 0.3 * muestra;

    renderer.render(escena, camara);

    const sigue =
      Math.abs(objetivo - actual) > 0.0003 ||
      entrada < 1 ||
      !quieta ||
      arrastrando ||
      Math.abs(velocidadGiro) > 0.02 ||
      (muestra > 0 && !o.quieto && visible);
    if (sigue) pedir();
    else anterior = 0;
  }

  function pedir() {
    if (!cuadro && vivo) cuadro = requestAnimationFrame(tic);
  }

  // ---------- Tamaño ----------
  /**
   * Resolución del dibujo. Parte de la densidad de la pantalla, con un tope de píxeles
   * totales (una pantalla 4K no dibuja cuatro veces más que una Full HD), y `calidad`
   * la baja si el equipo no llega a dibujar fluido (ver `vigilarFluidez`).
   */
  function aplicarResolucion() {
    const densidad = Math.min(window.devicePixelRatio || 1, ancho < 700 ? 1.5 : 2);
    const tope = Math.sqrt(PIXELES_MAX / (ancho * altoLienzo));
    renderer.setPixelRatio(Math.max(0.6, Math.min(densidad, tope) * calidad));
    renderer.setSize(ancho, altoLienzo, false);
  }

  /**
   * Si los cuadros vienen lentos de forma sostenida, baja la resolución un escalón
   * (hasta tres veces).
   *
   * Bajar solo sirve si el problema es el dibujo. Hay equipos donde el navegador o la
   * pantalla limitan a 30 cuadros por segundo (ahorro de energía, pantalla de 30 Hz) y
   * ahí bajar la resolución no cambia nada: si después de los tres escalones los cuadros
   * siguen igual que al principio, vuelve a la resolución completa y no toca más.
   */
  function vigilarFluidez(ms: number) {
    if (sinVigilar || ms > 250) return; // un cuadro aislado larguísimo es otra cosa (pestaña oculta, carga)
    if (calentamiento > 0) {
      calentamiento--; // los primeros cuadros compilan shaders: no cuentan
      return;
    }
    muestras.push(ms);
    if (muestras.length < 40) return;
    muestras.sort((a, b) => a - b);
    const mediana = muestras[20];
    muestras.length = 0;
    if (mediana <= 24) return;
    if (escalones === 0) referencia = mediana;
    if (escalones >= 3) {
      if (mediana > referencia * 0.88) {
        escalones = 0;
        calidad = 1;
        aplicarResolucion();
      }
      sinVigilar = true;
      return;
    }
    escalones++;
    calidad *= 0.8;
    calentamiento = 20;
    aplicarResolucion();
  }

  function medir() {
    const caja = o.lienzo.getBoundingClientRect();
    ancho = Math.max(1, Math.round(caja.width));
    altoLienzo = Math.max(1, Math.round(caja.height));
    aplicarResolucion();
    camara.aspect = ancho / altoLienzo;
    camara.updateProjectionMatrix();
    pedir();
  }
  const observador = new ResizeObserver(medir);
  observador.observe(o.lienzo);
  medir();

  const enPantalla = new IntersectionObserver(([entradaObs]) => {
    visible = entradaObs.isIntersecting;
    if (visible) pedir();
  });
  enPantalla.observe(o.lienzo);

  // ---------- Girar el logo terminado arrastrando ----------
  let xAnterior = 0;
  let tAnterior = 0;
  const alApretar = (e: PointerEvent) => {
    if (actual < FIN_RETIRO || !e.isPrimary) return;
    arrastrando = true;
    velocidadGiro = 0;
    xAnterior = e.clientX;
    tAnterior = e.timeStamp;
    o.lienzo.setPointerCapture(e.pointerId);
    pedir();
  };
  const alMover = (e: PointerEvent) => {
    if (!arrastrando || !e.isPrimary) return;
    const dx = e.clientX - xAnterior;
    const dt = Math.max(1, e.timeStamp - tAnterior) / 1000;
    giro += dx * 0.011;
    velocidadGiro = (dx * 0.011) / dt;
    xAnterior = e.clientX;
    tAnterior = e.timeStamp;
  };
  const alSoltar = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    arrastrando = false;
    velocidadGiro = Math.max(-9, Math.min(9, velocidadGiro));
  };
  o.lienzo.addEventListener("pointerdown", alApretar);
  o.lienzo.addEventListener("pointermove", alMover);
  o.lienzo.addEventListener("pointerup", alSoltar);
  o.lienzo.addEventListener("pointercancel", alSoltar);

  o.alCargar();

  return {
    progreso(p) {
      objetivo = Math.min(1, Math.max(0, p));
      pedir();
    },
    destruir() {
      vivo = false;
      cancelAnimationFrame(cuadro);
      observador.disconnect();
      enPantalla.disconnect();
      o.lienzo.removeEventListener("pointerdown", alApretar);
      o.lienzo.removeEventListener("pointermove", alMover);
      o.lienzo.removeEventListener("pointerup", alSoltar);
      o.lienzo.removeEventListener("pointercancel", alSoltar);
      basura.forEach((recurso) => recurso.dispose());
      renderer.dispose();
    },
  };
}
