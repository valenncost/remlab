// Escena 3D del inicio: una impresora de perfiles de aluminio que fabrica el
// logo de REMLAB capa por capa a medida que avanza el scroll. Three.js puro.
//
// La máquina es del tipo más común (estructura abierta, cama que se desliza),
// armada por código y sin la marca de ningún fabricante.
// Unidades: metros. Y hacia arriba. La cama de impresión está en y = 0.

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
/** Cada cuántas capas el pico cruza la pieza de punta a punta. */
const CAPAS_POR_PASADA = 3;

const FOV = 26;
const FONDO_Z = -0.04; // plano del pórtico, detrás del pico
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
  [0.0, 1.5, 26, 73, 0.27, 0.7, 0.86],
  [0.5, 1.0, 17, 71, 0.12, 0.5, 0.5],
  [0.78, 0.74, 9, 72, 0.06, 0.38, 0.3],
  [1.0, 0.5, 22, 75, 0.075, 0.27, 0.2],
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

/** Sección de un perfil de aluminio 2020 con sus cuatro ranuras. */
const SECCION_PERFIL = (() => {
  const m = 0.01, r = 0.003, f = 0.005;
  return new THREE.Shape(
    [
      [-m, -m], [-r, -m], [-r, -f], [r, -f], [r, -m], [m, -m],
      [m, -r], [f, -r], [f, r], [m, r], [m, m],
      [r, m], [r, f], [-r, f], [-r, m], [-m, m],
      [-m, r], [-f, r], [-f, -r], [-m, -r],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
})();

/**
 * Perfil de aluminio ranurado. `doble` lo hace de 20×40:
 * "h" duplica a lo ancho y "v" a lo alto de la sección.
 */
function perfil(largo: number, eje: Eje, x: number, y: number, z: number, doble?: "h" | "v") {
  const corrimientos = doble ? [-0.01, 0.01] : [0];
  return corrimientos.map((c) => {
    const g = new THREE.ExtrudeGeometry(SECCION_PERFIL, { depth: largo, bevelEnabled: false, steps: 1 });
    g.translate(doble === "h" ? c : 0, doble === "v" ? c : 0, -largo / 2);
    if (eje === "x") g.rotateY(Math.PI / 2);
    if (eje === "y") g.rotateX(-Math.PI / 2);
    return g.translate(x, y, z);
  });
}

/** Motor paso a paso: cuerpo negro con tapas plateadas y eje. */
function motor(eje: Eje, x: number, y: number, z: number) {
  const L = 0.042;
  const dim = (largo: number): [number, number, number] =>
    eje === "x" ? [largo, L, L] : eje === "y" ? [L, largo, L] : [L, L, largo];
  const en = (d: number): [number, number, number] =>
    eje === "x" ? [x + d, y, z] : eje === "y" ? [x, y + d, z] : [x, y, z + d];
  return {
    cuerpo: [cajaG(...dim(0.024), ...en(0))],
    tapas: [cajaG(...dim(0.008), ...en(-0.016)), cajaG(...dim(0.008), ...en(0.016)), cilG(0.0025, 0.014, eje, ...en(0.027), 10)],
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

/** Para cada altura, entre qué X hay material: el pico recorre ese tramo. */
function tramosDelLogo(cortes: number) {
  const bordes = [LOGO_R, LOGO_L].flatMap((p) =>
    p.map((a, i) => [a, p[(i + 1) % p.length]] as const),
  );
  const tabla: [number, number][] = [];
  for (let j = 0; j < cortes; j++) {
    const y = (j + 0.5) / cortes;
    let min = Infinity, max = -Infinity;
    for (const [[x1, y1], [x2, y2]] of bordes) {
      if (y1 > y !== y2 > y) {
        const x = x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
        min = Math.min(min, x);
        max = Math.max(max, x);
      }
    }
    tabla.push(min <= max ? [min * ALTO_LOGO, max * ALTO_LOGO] : (tabla[j - 1] ?? [-0.05, 0.05]));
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
  escena.environmentIntensity = 0.38;

  const basura: { dispose(): void }[] = [ambiente, pmrem];
  const usar = <T extends { dispose(): void }>(recurso: T) => {
    basura.push(recurso);
    return recurso;
  };

  // ---------- Luces: un foco de taller desde arriba, rojo de la marca de un lado ----------
  const chico = o.lienzo.clientWidth < 700;
  const foco = new THREE.SpotLight(0xfff3e8, 11, 0, 0.5, 0.75, 2);
  foco.position.set(0.55, 1.3, 1.0);
  foco.target.position.set(0, 0.1, 0);
  foco.castShadow = true;
  foco.shadow.mapSize.set(chico ? 1024 : 2048, chico ? 1024 : 2048);
  foco.shadow.camera.near = 0.6;
  foco.shadow.camera.far = 3;
  foco.shadow.bias = -0.0004;
  foco.shadow.normalBias = 0.004;
  foco.shadow.radius = 5;
  const luzRoja = new THREE.PointLight(0xff2a30, 1.25, 0, 2);
  luzRoja.position.set(-0.7, 0.36, -0.46);
  const contraluz = new THREE.PointLight(0xffffff, 1.0, 0, 2);
  contraluz.position.set(0.72, 0.42, -0.5);
  escena.add(foco, foco.target, luzRoja, contraluz, new THREE.AmbientLight(0xffffff, 0.1));

  // ---------- Materiales ----------
  const mat = (p: THREE.MeshStandardMaterialParameters) => usar(new THREE.MeshStandardMaterial(p));
  const M = {
    aluminio: mat({ color: 0x15171a, metalness: 0.9, roughness: 0.36 }), // anodizado negro
    chapa: mat({ color: 0x0c0d10, metalness: 0.6, roughness: 0.5 }),
    plastico: mat({ color: 0x0b0c0e, metalness: 0, roughness: 0.6 }),
    goma: mat({ color: 0x050505, metalness: 0, roughness: 0.92 }),
    acero: mat({ color: 0xc3c8cf, metalness: 1, roughness: 0.22 }),
    plata: mat({ color: 0x9a9fa6, metalness: 0.9, roughness: 0.42 }),
    laton: mat({ color: 0xc9a24a, metalness: 1, roughness: 0.3 }),
    rojo: mat({ color: ROJO, metalness: 0.1, roughness: 0.42, emissive: ROJO, emissiveIntensity: 0.12 }),
    tubo: mat({ color: 0xe4e9ee, metalness: 0, roughness: 0.25, transparent: true, opacity: 0.82 }),
    bobinaRoja: mat({ color: ROJO, roughness: 0.5 }),
    bobinaBlanca: mat({ color: BLANCO, roughness: 0.5 }),
    carrete: mat({ color: 0x15171a, roughness: 0.35, transparent: true, opacity: 0.9 }),
  };
  type Material = keyof typeof M;
  type Partes = Partial<Record<Material, THREE.BufferGeometry[]>>;

  /** Junta todas las piezas del mismo material en una sola malla. */
  function fundir(grupo: THREE.Object3D, partes: Partes) {
    for (const [nombre, lista] of Object.entries(partes) as [Material, THREE.BufferGeometry[]][]) {
      const geometria = usar(mergeGeometries(lista.map((g) => (g.index ? g.toNonIndexed() : g))));
      lista.forEach((g) => g.dispose());
      const malla = new THREE.Mesh(geometria, M[nombre]);
      malla.castShadow = true;
      malla.receiveShadow = true;
      grupo.add(malla);
    }
  }

  // ---------- Mesa ----------
  const mesa = new THREE.Mesh(
    usar(new THREE.PlaneGeometry(9, 9)),
    mat({ color: 0x0d0e11, metalness: 0, roughness: 0.82 }),
  );
  mesa.rotation.x = -Math.PI / 2;
  mesa.position.y = -0.1;
  mesa.receiveShadow = true;
  escena.add(mesa);

  // ---------- Estructura fija ----------
  const impresora = new THREE.Group();
  escena.add(impresora);

  // El husillo va a la derecha: así no se cruza delante del texto en la toma final.
  const HUSILLO_X = 0.2;
  const motorZ = motor("y", HUSILLO_X, -0.062, FONDO_Z + 0.046);
  fundir(impresora, {
    aluminio: [
      ...perfil(0.4, "z", -0.21, -0.07, 0, "v"),
      ...perfil(0.4, "z", 0.21, -0.07, 0, "v"),
      ...perfil(0.4, "x", 0, -0.07, 0.19, "v"),
      ...perfil(0.4, "x", 0, -0.07, -0.19, "v"),
      ...perfil(0.46, "z", 0, -0.06, 0, "h"), // guía de la cama
      ...perfil(0.52, "y", -0.21, 0.17, FONDO_Z, "v"),
      ...perfil(0.52, "y", 0.21, 0.17, FONDO_Z, "v"),
      ...perfil(0.44, "x", 0, 0.44, FONDO_Z),
    ],
    chapa: [
      // Escuadras de las esquinas
      cajaG(0.05, 0.05, 0.004, -0.21, -0.03, FONDO_Z + 0.022),
      cajaG(0.05, 0.05, 0.004, 0.21, -0.03, FONDO_Z + 0.022),
      cajaG(0.05, 0.03, 0.004, -0.2, 0.44, FONDO_Z + 0.012),
      cajaG(0.05, 0.03, 0.004, 0.2, 0.44, FONDO_Z + 0.012),
      // Soporte de las bobinas
      cajaG(0.03, 0.14, 0.004, 0.11, 0.51, FONDO_Z - 0.012),
      // Caja de la pantalla
      cajaG(0.1, 0.064, 0.03, 0.27, -0.035, 0.16).rotateX(0),
      ...motorZ.cuerpo,
    ],
    plata: [
      // Fuente de alimentación, atrás a la derecha
      cajaG(0.056, 0.115, 0.2, 0.25, 0.008, -0.085),
      ...motorZ.tapas,
    ],
    acero: [
      cilG(0.004, 0.44, "y", HUSILLO_X, 0.2, FONDO_Z + 0.046, 12), // husillo
      cilG(0.011, 0.19, "z", 0.11, 0.565, FONDO_Z - 0.03, 16), // eje de las bobinas
      cilG(0.009, 0.01, "z", 0.307, -0.035, 0.177, 20), // perilla de la pantalla
    ],
    laton: [cilG(0.008, 0.018, "y", HUSILLO_X, -0.03, FONDO_Z + 0.046, 12)], // acople del husillo
    goma: [
      ...[-0.21, 0.21].flatMap((x) => [-0.18, 0.18].map((z) => cilG(0.016, 0.012, "y", x, -0.095, z, 16))),
      cajaG(0.4, 0.0016, 0.006, 0, -0.049, 0), // correa de la cama
    ],
    rojo: [
      cajaG(0.022, 0.006, 0.042, -0.21, 0.433, FONDO_Z),
      cajaG(0.022, 0.006, 0.042, 0.21, 0.433, FONDO_Z),
    ],
  });

  // Pantalla de la impresora: muestra el avance real de la impresión
  const lienzoPantalla = document.createElement("canvas");
  lienzoPantalla.width = 256;
  lienzoPantalla.height = 144;
  const ctxPantalla = lienzoPantalla.getContext("2d")!;
  const texturaPantalla = usar(new THREE.CanvasTexture(lienzoPantalla));
  texturaPantalla.colorSpace = THREE.SRGBColorSpace;
  const pantalla = new THREE.Mesh(
    usar(new THREE.PlaneGeometry(0.066, 0.037)),
    usar(new THREE.MeshBasicMaterial({ map: texturaPantalla })),
  );
  pantalla.position.set(0.258, -0.035, 0.1756);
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

  // Bobinas: roja adelante, blanca atrás
  const bobinas = [M.bobinaRoja, M.bobinaBlanca].map((material, i) => {
    const grupo = new THREE.Group();
    grupo.position.set(0.11, 0.565, FONDO_Z + 0.02 - i * 0.075);
    fundir(grupo, {
      carrete: [
        cilG(0.09, 0.004, "z", 0, 0, -0.027, 48),
        cilG(0.09, 0.004, "z", 0, 0, 0.027, 48),
      ],
      chapa: [0, 1, 2].flatMap((n) =>
        [-0.03, 0.03].map((z) => cajaG(0.16, 0.014, 0.0016, 0, 0, z).rotateZ((n * Math.PI) / 3)),
      ),
    });
    const rollo = new THREE.Mesh(usar(cilG(0.07, 0.05, "z", 0, 0, 0, 48)), material);
    rollo.castShadow = true;
    grupo.add(rollo);
    impresora.add(grupo);
    return grupo;
  });

  // ---------- Cama (se desliza adelante y atrás, con el logo encima) ----------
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
    usar(new THREE.BoxGeometry(0.235, 0.0016, 0.235)),
    mat({ map: texturaCama, roughness: 0.74, metalness: 0.25 }),
  );
  chapaCama.position.y = -0.0008;
  chapaCama.receiveShadow = true;
  chapaCama.castShadow = true;
  cama.add(chapaCama);

  const MARGEN = 0.012;
  const mitadX = 0.0875 + MARGEN, mitadZ = GROSOR_LOGO / 2 + MARGEN;
  fundir(cama, {
    plata: [cajaG(0.235, 0.004, 0.235, 0, -0.0036, 0), cajaG(0.2, 0.003, 0.2, 0, -0.024, 0)],
    plastico: [
      ...[-0.095, 0.095].flatMap((x) => [-0.095, 0.095].map((z) => cilG(0.017, 0.008, "y", x, -0.016, z, 18))),
      cajaG(0.05, 0.012, 0.018, 0.06, -0.012, -0.124), // toma del cable de la cama
    ],
    acero: [-0.095, 0.095].flatMap((x) => [-0.095, 0.095].map((z) => cilG(0.003, 0.02, "y", x, -0.014, z, 8))),
    // Falda: la primera vuelta de plástico alrededor de la pieza
    rojo: [
      cajaG(mitadX * 2, 0.0004, 0.0012, 0, 0.0002, mitadZ),
      cajaG(mitadX * 2, 0.0004, 0.0012, 0, 0.0002, -mitadZ),
      cajaG(0.0012, 0.0004, mitadZ * 2, mitadX, 0.0002, 0),
      cajaG(0.0012, 0.0004, mitadZ * 2, -mitadX, 0.0002, 0),
    ],
  });

  // ---------- El logo ----------
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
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
  const TRAMOS = tramosDelLogo(48);

  // ---------- Puente (sube con cada capa) ----------
  const puente = new THREE.Group();
  impresora.add(puente);
  const ALTO_VIGA = 0.064; // altura de la viga respecto de la punta del pico
  const motorX = motor("z", -0.2, ALTO_VIGA, FONDO_Z - 0.036);
  const motorExtrusor = motor("z", -0.2, ALTO_VIGA + 0.052, FONDO_Z + 0.03);
  fundir(puente, {
    aluminio: perfil(0.44, "x", 0, ALTO_VIGA, FONDO_Z),
    chapa: [
      cajaG(0.058, 0.115, 0.004, -0.2, ALTO_VIGA + 0.022, FONDO_Z + 0.0125),
      cajaG(0.05, 0.06, 0.004, 0.2, ALTO_VIGA, FONDO_Z + 0.0125),
      cajaG(0.03, 0.006, 0.05, HUSILLO_X, ALTO_VIGA - 0.03, FONDO_Z + 0.03), // brazo de la tuerca
      ...motorX.cuerpo,
      ...motorExtrusor.cuerpo,
    ],
    plata: [...motorX.tapas, ...motorExtrusor.tapas],
    goma: [
      cajaG(0.4, 0.0016, 0.006, 0, ALTO_VIGA + 0.0108, FONDO_Z), // correa
      cilG(0.011, 0.01, "z", 0.2, ALTO_VIGA + 0.024, FONDO_Z + 0.02, 16), // ruedas
      cilG(0.011, 0.01, "z", 0.2, ALTO_VIGA - 0.024, FONDO_Z + 0.02, 16),
    ],
    laton: [cilG(0.009, 0.012, "y", HUSILLO_X, ALTO_VIGA - 0.03, FONDO_Z + 0.046, 12)], // tuerca del husillo
    // Palanca del extrusor
    rojo: [cajaG(0.03, 0.012, 0.012, -0.196, ALTO_VIGA + 0.082, FONDO_Z + 0.058)],
    acero: [cilG(0.006, 0.014, "z", -0.2, ALTO_VIGA + 0.052, FONDO_Z + 0.064, 14)],
  });

  // ---------- Cabezal (se mueve a los costados) ----------
  const cabezal = new THREE.Group();
  puente.add(cabezal);
  fundir(cabezal, {
    chapa: [
      cajaG(0.07, 0.074, 0.004, 0, ALTO_VIGA, FONDO_Z + 0.0135), // placa del carro
      cajaG(0.042, 0.006, 0.034, 0, 0.087, -0.004), // tapa
    ],
    goma: [
      cilG(0.0115, 0.01, "z", -0.022, ALTO_VIGA + 0.021, FONDO_Z + 0.007, 16),
      cilG(0.0115, 0.01, "z", 0.022, ALTO_VIGA + 0.021, FONDO_Z + 0.007, 16),
      cilG(0.0115, 0.01, "z", 0, ALTO_VIGA - 0.021, FONDO_Z + 0.007, 16),
      cajaG(0.022, 0.014, 0.019, 0, 0.0135, 0), // funda del bloque caliente
    ],
    // Carcasa roja del cabezal, con el hueco del ventilador
    rojo: [
      cajaG(0.044, 0.056, 0.03, 0, 0.056, -0.006),
      cajaG(0.044, 0.004, 0.008, 0, 0.082, 0.013),
      cajaG(0.044, 0.004, 0.008, 0, 0.03, 0.013),
      cajaG(0.004, 0.056, 0.008, -0.02, 0.056, 0.013),
      cajaG(0.004, 0.056, 0.008, 0.02, 0.056, 0.013),
    ],
    plastico: [
      cilG(0.019, 0.004, "z", 0, 0.056, 0.0085, 28), // fondo del ventilador
      cilG(0.024, 0.014, "x", 0.031, 0.05, -0.004, 24), // turbina lateral
      cajaG(0.016, 0.024, 0.014, 0.03, 0.027, 0.002), // tobera de aire
    ],
    plata: [cajaG(0.012, 0.016, 0.012, 0, 0.028, 0)],
    laton: [new THREE.ConeGeometry(0.004, 0.008, 18).rotateX(Math.PI).translate(0, 0.004, 0).toNonIndexed()],
    acero: [cilG(0.004, 0.012, "y", 0, 0.094, -0.004, 10)],
  });

  // Aspas del ventilador
  const aspas = new THREE.Group();
  aspas.position.set(0, 0.056, 0.0125);
  fundir(aspas, {
    chapa: [
      cilG(0.006, 0.004, "z", 0, 0, 0, 14),
      ...Array.from({ length: 7 }, (_, i) =>
        cajaG(0.0155, 0.0052, 0.0012, 0.0105, 0, 0).rotateX(0.5).rotateZ((i / 7) * TAU),
      ),
    ],
  });
  cabezal.add(aspas);

  const led = new THREE.PointLight(0xdfe8ff, 0.03, 0.6, 2);
  led.position.set(0, 0.03, 0.06);
  cabezal.add(led);

  // ---------- Tubo, cables e hilos: cadenas de tramos que siguen al cabezal ----------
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

  const tuboFilamento = cadena(12, 0.0022, M.tubo);
  const mangaCables = cadena(12, 0.0042, M.goma);
  const hiloRojo = cadena(1, 0.0009, M.bobinaRoja);
  const hiloBlanco = cadena(1, 0.0009, M.bobinaBlanca);
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3();

  // ---------- Estado y bucle ----------
  let vivo = true;
  let visible = true;
  let objetivo = 0;
  let actual = 0;
  let entrada = o.quieto ? 1 : 0;
  let picoX = 0;
  let giro = 0;
  let velocidadGiro = 0;
  let arrastrando = false;
  let cuadro = 0;
  let anterior = 0;
  let ultimaCapa = -1;
  let ultimaFase: Fase | "" = "";
  let ancho = 1;
  let altoLienzo = 1;
  const centro = new THREE.Vector3();

  function actualizar(dt: number) {
    const p = actual;
    const impresion = Math.min(1, Math.max(0, (p - INICIO_IMPRESION) / (FIN_IMPRESION - INICIO_IMPRESION)));
    const fraccion = Math.min(1, ARRANQUE * entrada + (1 - ARRANQUE) * impresion);
    const retiro = suave(FIN_IMPRESION, FIN_RETIRO, p);
    const muestra = suave(FIN_RETIRO, 0.97, p);

    // La pieza sube de a una capa: el pico cruza, y recién entonces sube.
    const enCapas = fraccion * CAPAS;
    const capaActual = Math.min(CAPAS, Math.floor(enCapas));
    const dentro = enCapas - capaActual;
    const altura = Math.min(ALTO_LOGO, (capaActual + suave(0.72, 1, dentro)) * PASO);
    const terminado = fraccion >= 1;

    corte.constant = terminado ? 10 : altura + 0.00005;
    uAltura.value = altura;
    uCaliente.value = 1 - retiro;

    // El pico recorre el tramo con material a esta altura, ida y vuelta.
    const [desdeX, hastaX] = TRAMOS[Math.min(TRAMOS.length - 1, Math.floor((altura / ALTO_LOGO) * TRAMOS.length))];
    const pasada = enCapas / CAPAS_POR_PASADA;
    const ida = Math.floor(pasada) % 2 === 0;
    const recorrido = suave(0.04, 0.96, pasada - Math.floor(pasada));
    const destinoX = mezclar(desdeX, hastaX, ida ? recorrido : 1 - recorrido);
    // Sigue al destino con suavidad, para que dibuje en vez de saltar.
    picoX += (destinoX - picoX) * (o.quieto || dt === 0 ? 1 : 1 - Math.exp(-dt * 11));

    const enMarcha = 1 - retiro;
    cabezal.position.x = mezclar(-0.12, picoX, enMarcha);
    cama.position.z = Math.sin(enCapas * 0.9) * 0.0045 * enMarcha;
    puente.position.y = altura + 0.0005 + retiro * Math.min(0.15, 0.33 - altura);
    aspas.rotation.z = fraccion * 260;
    bobinas[0].rotation.z = -fraccion * 14;
    bobinas[1].rotation.z = -fraccion * 9;

    // El logo terminado se despega de la cama y gira
    logo.position.y = muestra * 0.028;
    logo.rotation.y = giro;

    // Tubo del filamento: del extrusor (izquierda) al cabezal
    const py = puente.position.y;
    const cx = cabezal.position.x;
    p0.set(-0.2, py + ALTO_VIGA + 0.085, FONDO_Z + 0.03);
    p2.set(cx, py + 0.1, -0.004);
    p1.set((p0.x + p2.x) / 2 - 0.01, py + 0.2, 0.03);
    tuboFilamento(p0, p1, p2);
    // Cables: del cabezal a la estructura
    p0.set(cx + 0.012, py + 0.09, -0.012);
    p2.set(0.205, 0.4, FONDO_Z - 0.01);
    p1.set((p0.x + p2.x) / 2 + 0.03, Math.max(py + 0.21, 0.36), 0.02);
    mangaCables(p0, p1, p2);
    // Hilos que bajan de las bobinas al extrusor
    p2.set(-0.2, py + ALTO_VIGA + 0.09, FONDO_Z + 0.03);
    p0.set(0.045, 0.545, bobinas[0].position.z);
    hiloRojo(p0, p0, p2);
    p0.set(0.045, 0.55, bobinas[1].position.z);
    hiloBlanco(p0, p0, p2);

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
    const niebla = escena.fog as THREE.Fog;
    // Con el logo terminado se cierra: la máquina queda en penumbra detrás.
    niebla.near = distancia * mezclar(1.25, 1.12, muestra);
    niebla.far = distancia * mezclar(3.4, 1.8, muestra);

    const capa = terminado ? CAPAS : capaActual;
    const fase: Fase = terminado ? "lista" : p < INICIO_IMPRESION ? "espera" : "imprime";
    if (capa !== ultimaCapa || fase !== ultimaFase) {
      ultimaCapa = capa;
      ultimaFase = fase;
      pintarPantalla(capa, fase);
      o.alCambiar({ capa, capas: CAPAS, fase });
    }
    return { muestra, quieta: Math.abs(destinoX - picoX) < 0.0004 };
  }

  function tic(ahora: number) {
    cuadro = 0;
    if (!vivo) return;
    const dt = Math.min(0.05, anterior ? (ahora - anterior) / 1000 : 0.016);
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
  function medir() {
    const caja = o.lienzo.getBoundingClientRect();
    ancho = Math.max(1, Math.round(caja.width));
    altoLienzo = Math.max(1, Math.round(caja.height));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ancho < 700 ? 1.75 : 2));
    renderer.setSize(ancho, altoLienzo, false);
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
