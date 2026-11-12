// Escena 3D del inicio: una impresora de cubo con cambio de cabezal fabrica el
// logo de REMLAB capa por capa a medida que avanza el scroll. Three.js puro.
//
// La máquina está inspirada en la que usa REMLAB (una CoreXY con cuatro
// cabezales que se intercambian): la cama baja a medida que la pieza crece y
// el carro deja un cabezal y toma otro para cambiar de color. Está armada por
// código y no lleva la marca de ningún fabricante.
// Unidades: metros. Y hacia arriba.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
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
const MEDIO = 0.2; // medio ancho y medio fondo del cubo
const Z_BASE = -0.135; // fondo, donde esperan los cabezales
const BASES_X = [-0.108, -0.036, 0.036, 0.108];
const COLORES_CABEZAL = [ROJO, BLANCO, 0x4b5058, 0x24272c];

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
  [0.0, 1.55, 27, 73, 0.18, 0.72, 0.74],
  [0.5, 0.98, 19, 71, 0.2, 0.5, 0.38],
  [0.78, 0.74, 11, 71, 0.18, 0.38, 0.28],
  [1.0, 0.5, 22, 75, 0.165, 0.27, 0.2],
];

// ---------- Geometrías de apoyo ----------

type Eje = "x" | "y" | "z";

const cajaG = (w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();

const cilG = (r: number, largo: number, eje: Eje, x = 0, y = 0, z = 0, lados = 24) => {
  const g = new THREE.CylinderGeometry(r, r, largo, lados);
  if (eje === "x") g.rotateZ(Math.PI / 2);
  if (eje === "z") g.rotateX(Math.PI / 2);
  return g.translate(x, y, z).toNonIndexed();
};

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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog(FONDO, 2, 5);
  const camara = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environment = ambiente;
  escena.environmentIntensity = 0.4;

  const basura: { dispose(): void }[] = [ambiente, pmrem];
  const usar = <T extends { dispose(): void }>(recurso: T) => {
    basura.push(recurso);
    return recurso;
  };

  // ---------- Luces: foco de taller desde arriba, rojo de la marca de un lado ----------
  const foco = new THREE.SpotLight(0xfff3e8, 11, 0, 0.5, 0.75, 2);
  foco.position.set(0.55, 1.3, 1.0);
  foco.target.position.set(0, 0.12, 0);
  foco.castShadow = true;
  // El mapa de sombras se redibuja en cada cuadro: 1024 alcanza con el filtro suave
  // y cuesta la cuarta parte que 2048.
  foco.shadow.mapSize.set(1024, 1024);
  foco.shadow.camera.near = 0.6;
  foco.shadow.camera.far = 3;
  foco.shadow.bias = -0.0004;
  foco.shadow.normalBias = 0.004;
  const luzRoja = new THREE.PointLight(0xff2a30, 1.3, 0, 2);
  luzRoja.position.set(-0.72, 0.36, -0.46);
  const contraluz = new THREE.PointLight(0xffffff, 0.9, 0, 2);
  contraluz.position.set(0.74, 0.46, -0.5);
  // Tira de luz adentro de la máquina, sobre la zona de impresión
  const tira = new THREE.PointLight(0xfff0dc, 0.5, 1.1, 2);
  tira.position.set(0, 0.4, 0.13);
  escena.add(foco, foco.target, luzRoja, contraluz, tira, new THREE.AmbientLight(0xffffff, 0.1));
  // ---------- Materiales ----------
  const mat = (p: THREE.MeshStandardMaterialParameters) => usar(new THREE.MeshStandardMaterial(p));
  const M = {
    marco: mat({ color: 0x131518, metalness: 0.85, roughness: 0.38 }),
    chapa: mat({ color: 0x0c0d10, metalness: 0.6, roughness: 0.5 }),
    plastico: mat({ color: 0x0b0c0e, metalness: 0, roughness: 0.58 }),
    goma: mat({ color: 0x050505, metalness: 0, roughness: 0.92 }),
    acero: mat({ color: 0xc3c8cf, metalness: 1, roughness: 0.22 }),
    plata: mat({ color: 0x9a9fa6, metalness: 0.9, roughness: 0.42 }),
    carbono: mat({ color: 0x17181b, metalness: 0.35, roughness: 0.42 }),
    laton: mat({ color: 0xc9a24a, metalness: 1, roughness: 0.3 }),
    rojo: mat({ color: ROJO, metalness: 0.1, roughness: 0.42, emissive: ROJO, emissiveIntensity: 0.12 }),
    tubo: mat({ color: 0xc9d0d8, metalness: 0, roughness: 0.3, transparent: true, opacity: 0.5 }),
    carrete: mat({ color: 0x15171a, roughness: 0.35, transparent: true, opacity: 0.88 }),
    // Paneles laterales ahumados: se ve la máquina a través
    humo: mat({ color: 0x0a0b0d, metalness: 0, roughness: 0.15, transparent: true, opacity: 0.38, depthWrite: false }),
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
  const mesa = new THREE.Mesh(
    usar(new THREE.PlaneGeometry(9, 9)),
    mat({ color: 0x0d0e11, metalness: 0, roughness: 0.82 }),
  );
  mesa.rotation.x = -Math.PI / 2;
  mesa.position.y = PISO;
  mesa.receiveShadow = true;
  escena.add(mesa);

  // ---------- Estructura fija: un cubo abierto adelante y arriba ----------
  const impresora = new THREE.Group();
  escena.add(impresora);
  const ESQ = MEDIO - 0.015; // centro de los parantes
  const TOPE = 0.45;

  fundir(impresora, {
    marco: [
      // Parantes
      ...[-ESQ, ESQ].flatMap((x) => [-ESQ, ESQ].map((z) => cajaG(0.03, 0.48, 0.03, x, 0.21, z))),
      // Marco de arriba
      cajaG(0.4, 0.03, 0.03, 0, TOPE, ESQ),
      cajaG(0.4, 0.03, 0.03, 0, TOPE, -ESQ),
      cajaG(0.03, 0.03, 0.34, -ESQ, TOPE, 0),
      cajaG(0.03, 0.03, 0.34, ESQ, TOPE, 0),
      // Guías laterales del carro
      cajaG(0.014, 0.014, 0.35, -0.168, Y_VIGA, 0),
      cajaG(0.014, 0.014, 0.35, 0.168, Y_VIGA, 0),
    ],
    plastico: [
      cajaG(0.4, 0.07, 0.4, 0, PISO + 0.035, 0), // base con la electrónica
      cajaG(0.37, 0.024, 0.03, 0, Y_VIGA + 0.03, -0.172), // estante de los cabezales
      // Soportes de las bobinas
      ...[-1, 1].flatMap((lado) => [-0.1, 0.1].map((z) => cilG(0.013, 0.075, "x", lado * 0.237, 0.2, z, 16))),
    ],
    chapa: [
      cajaG(0.37, 0.45, 0.004, 0, 0.2, -0.196), // fondo
      cajaG(0.108, 0.066, 0.006, 0.1, PISO + 0.036, 0.2), // marco de la pantalla
      // Topes donde descansa cada cabezal
      ...BASES_X.map((x) => cajaG(0.05, 0.006, 0.03, x, Y_PICO + 0.098, Z_BASE - 0.012)),
    ],
    acero: [
      // Guías y husillo de la cama
      cilG(0.005, 0.44, "y", -0.125, 0.2, -0.165, 14),
      cilG(0.005, 0.44, "y", 0.125, 0.2, -0.165, 14),
      cilG(0.004, 0.44, "y", 0, 0.2, -0.172, 12),
    ],
    goma: [-0.17, 0.17].flatMap((x) => [-0.17, 0.17].map((z) => cilG(0.016, 0.01, "y", x, PISO + 0.004, z, 16))),
    rojo: [cajaG(0.4, 0.004, 0.006, 0, PISO + 0.071, 0.198)], // filete rojo al frente de la base
  });
  fundir(
    impresora,
    { humo: [cajaG(0.004, 0.42, 0.34, -MEDIO + 0.002, 0.2, 0), cajaG(0.004, 0.42, 0.34, MEDIO - 0.002, 0.2, 0)] },
    false,
  );

  // Tira de luz bajo el marco de adelante
  const tiraLuz = new THREE.Mesh(
    usar(cajaG(0.32, 0.004, 0.008, 0, TOPE - 0.017, ESQ - 0.004)),
    usar(new THREE.MeshBasicMaterial({ color: 0xfff1dd })),
  );
  impresora.add(tiraLuz);

  // Pantalla táctil: muestra el avance real de la impresión
  const lienzoPantalla = document.createElement("canvas");
  lienzoPantalla.width = 256;
  lienzoPantalla.height = 144;
  const ctxPantalla = lienzoPantalla.getContext("2d")!;
  const texturaPantalla = usar(new THREE.CanvasTexture(lienzoPantalla));
  texturaPantalla.colorSpace = THREE.SRGBColorSpace;
  const pantalla = new THREE.Mesh(
    usar(new THREE.PlaneGeometry(0.096, 0.054)),
    usar(new THREE.MeshBasicMaterial({ map: texturaPantalla })),
  );
  pantalla.position.set(0.1, PISO + 0.036, 0.2034);
  impresora.add(pantalla);

  function pintarPantalla(capa: number, fase: Fase) {
    const c = ctxPantalla;
    c.fillStyle = "#0c1014";
    c.fillRect(0, 0, 256, 144);
    c.fillStyle = "#e5262b";
    c.fillRect(0, 0, 256, 6);
    c.fillStyle = "#f2f0ea";
    c.font = "bold 20px Arial, sans-serif";
    c.fillText("REMLAB", 14, 36);
    c.font = "15px Arial, sans-serif";
    c.fillStyle = "#a9adb5";
    c.fillText(fase === "lista" ? "Listo" : fase === "espera" ? "En pausa" : "Imprimiendo", 14, 60);
    c.fillStyle = "#f2f0ea";
    c.font = "bold 40px Arial, sans-serif";
    c.fillText(`${Math.round((capa / CAPAS) * 100)}%`, 14, 106);
    c.font = "15px Arial, sans-serif";
    c.fillStyle = "#a9adb5";
    c.fillText(`capa ${capa}/${CAPAS}`, 142, 104);
    c.fillStyle = "#262b32";
    c.fillRect(14, 120, 228, 8);
    c.fillStyle = "#e5262b";
    c.fillRect(14, 120, (228 * capa) / CAPAS, 8);
    texturaPantalla.needsUpdate = true;
  }

  // Cuatro bobinas, dos por lado. A la vista, la roja y la blanca.
  const POS_BOBINAS: [number, number][] = [[1, 0.1], [1, -0.1], [-1, 0.1], [-1, -0.1]];
  const bobinas = POS_BOBINAS.map(([lado, z], i) => {
    const grupo = new THREE.Group();
    grupo.position.set(lado * 0.248, 0.2, z);
    fundir(grupo, {
      carrete: [cilG(0.09, 0.004, "x", -0.027, 0, 0, 48), cilG(0.09, 0.004, "x", 0.027, 0, 0, 48)],
      chapa: [0, 1, 2].flatMap((n) =>
        [-0.03, 0.03].map((x) => cajaG(0.0016, 0.014, 0.16, x, 0, 0).rotateX((n * Math.PI) / 3)),
      ),
    });
    const rollo = new THREE.Mesh(usar(cilG(0.07, 0.05, "x", 0, 0, 0, 48)), mat({ color: COLORES_CABEZAL[i], roughness: 0.5 }));
    rollo.castShadow = true;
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
  ctxLona.fillStyle = "#101114";
  ctxLona.fillRect(0, 0, 512, 512);
  // Textura granulada de la chapa de impresión
  for (let i = 0; i < 26000; i++) {
    const tono = 20 + Math.floor(Math.random() * 34);
    ctxLona.fillStyle = `rgb(${tono},${tono},${tono + 2})`;
    ctxLona.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6);
  }
  ctxLona.strokeStyle = "rgba(255,255,255,0.1)";
  ctxLona.lineWidth = 2;
  ctxLona.strokeRect(22, 22, 468, 468);
  const texturaCama = usar(new THREE.CanvasTexture(lona));
  texturaCama.colorSpace = THREE.SRGBColorSpace;
  texturaCama.anisotropy = 8;

  const chapaCama = new THREE.Mesh(
    usar(new THREE.BoxGeometry(0.27, 0.0016, 0.27)),
    mat({ map: texturaCama, roughness: 0.74, metalness: 0.25 }),
  );
  chapaCama.position.y = -0.0008;
  chapaCama.receiveShadow = true;
  chapaCama.castShadow = true;
  cama.add(chapaCama);

  const MARGEN = 0.012;
  const mitadX = 0.0875 + MARGEN, mitadZ = GROSOR_LOGO / 2 + MARGEN;
  fundir(cama, {
    plata: [cajaG(0.27, 0.004, 0.27, 0, -0.0036, 0)],
    chapa: [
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
    const material = mat({ color, roughness: 0.56, metalness: 0 });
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
  for (const [puntos, color] of [[LOGO_R, ROJO], [LOGO_L, BLANCO]] as const) {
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
      cilG(0.005, 0.336, "x", 0, Y_VIGA + 0.012, 0, 14),
      cilG(0.005, 0.336, "x", 0, Y_VIGA - 0.012, 0, 14),
    ],
    plastico: [cajaG(0.022, 0.05, 0.036, -0.168, Y_VIGA, 0), cajaG(0.022, 0.05, 0.036, 0.168, Y_VIGA, 0)],
  });

  // Carro: recorre la viga y es el que toma y deja los cabezales
  const carro = new THREE.Group();
  viga.add(carro);
  fundir(carro, {
    chapa: [cajaG(0.05, 0.05, 0.02, 0, Y_VIGA, -0.004)],
    plata: [cajaG(0.03, 0.03, 0.004, 0, Y_VIGA, -0.016)], // encastre
    goma: [cajaG(0.34, 0.0016, 0.006, 0, Y_VIGA, 0.007)], // correa
  });
  /** La viga va este tramo por delante del pico: así nunca cruza los cabezales que esperan al fondo. */
  const Z_CARRO = -0.034;

  // ---------- Cuatro cabezales: cada uno con su filamento ----------
  const cabezales = COLORES_CABEZAL.map((color) => {
    const grupo = new THREE.Group();
    fundir(grupo, {
      plastico: [
        cajaG(0.04, 0.066, 0.034, 0, 0.056, 0),
        cajaG(0.03, 0.006, 0.028, 0, 0.092, 0),
        cilG(0.0155, 0.003, "z", 0, 0.05, 0.0175, 24), // ventilador
      ],
      goma: [cajaG(0.02, 0.014, 0.018, 0, 0.014, 0)], // funda del bloque caliente
      plata: [cajaG(0.012, 0.014, 0.012, 0, 0.027, 0)],
      laton: [new THREE.ConeGeometry(0.004, 0.008, 18).rotateX(Math.PI).translate(0, 0.004, 0).toNonIndexed()],
      acero: [cilG(0.0038, 0.012, "y", 0, 0.1, 0, 10)],
    });
    // Franja con el color del filamento que lleva. Va abajo, para que se vea
    // también cuando el carro tiene tomado el cabezal.
    const franja = new THREE.Mesh(
      usar(cajaG(0.042, 0.016, 0.036, 0, 0.033, 0)),
      mat({ color, roughness: 0.45, emissive: color, emissiveIntensity: 0.1 }),
    );
    franja.castShadow = true;
    grupo.add(franja);
    impresora.add(grupo);
    return grupo;
  });

  const led = new THREE.PointLight(0xdfe8ff, 0.03, 0.6, 2);
  impresora.add(led);

  // ---------- Tubos del filamento: cadenas de tramos que siguen a cada cabezal ----------
  const TRAMO = usar(new THREE.CylinderGeometry(1, 1, 1, 8));
  const ARRIBA = new THREE.Vector3(0, 1, 0);
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vd = new THREE.Vector3();

  function cadena(tramos: number, radio: number, material: THREE.Material) {
    const piezas = Array.from({ length: tramos }, () => {
      const malla = new THREE.Mesh(TRAMO, material);
      malla.castShadow = true;
      impresora.add(malla);
      return malla;
    });
    const punto = (s: THREE.Vector3, p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, t: number) =>
      s.set(0, 0, 0).addScaledVector(p0, (1 - t) * (1 - t)).addScaledVector(p1, 2 * (1 - t) * t).addScaledVector(p2, t * t);
    /** Curva de p0 a p2 que pasa cerca de p1. */
    return (p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3) => {
      piezas.forEach((malla, i) => {
        punto(va, p0, p1, p2, i / tramos);
        punto(vb, p0, p1, p2, (i + 1) / tramos);
        malla.position.copy(va).add(vb).multiplyScalar(0.5);
        malla.scale.set(radio, va.distanceTo(vb) * 1.08, radio);
        malla.quaternion.setFromUnitVectors(ARRIBA, vd.subVectors(vb, va).normalize());
      });
    };
  }

  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  /** Por dónde entra cada tubo a la máquina, arriba y al fondo. */
  const entradas = BASES_X.map((x) => new THREE.Vector3(x * 0.7, TOPE + 0.02, -ESQ));
  const tubos = cabezales.map(() => cadena(14, 0.0018, M.tubo));
  // De cada bobina a su entrada (no se mueven: se calculan una sola vez)
  POS_BOBINAS.forEach(([lado, z], i) => {
    p0.set(lado * 0.248, 0.288, z);
    p1.set(lado * 0.262, TOPE + 0.045, z * 0.3 - 0.1);
    cadena(14, 0.0018, M.tubo)(p0, p1, entradas[i]);
  });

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
      // Tubo: de la entrada de arriba al cabezal, con panza hacia arriba
      p2.set(cabezal.position.x, cabezal.position.y + 0.106, cabezal.position.z);
      p1.set((entradas[i].x + p2.x) / 2, TOPE + 0.035, (entradas[i].z + p2.z) / 2 + 0.03);
      tubos[i](entradas[i], p1, p2);
    });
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
    const corrimientoX = vertical ? 0 : -ancho * mezclar(0.2, 0.16, p);
    const corrimientoY = vertical ? altoLienzo * mezclar(0.2, 0.21, p) : -altoLienzo * 0.02;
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
