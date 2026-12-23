// Escena 3D de Navidad: el pico de la impresora arma un arbolito capa por capa a medida
// que se baja con el scroll. Cuando termina se cuelgan los adornos, se prenden las luces
// y cae nieve sobre las ramas. Three.js puro, todo hecho por código (no usa los archivos
// de ningún producto).
// Unidades: el árbol mide 1,62 de alto. Y hacia arriba.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface OpcionesArbol {
  lienzo: HTMLCanvasElement;
  /** Sin animaciones: el árbol aparece terminado y no se mueve. */
  quieto: boolean;
  alCargar: () => void;
  alCambiar?: (capa: number, capas: number) => void;
}

export interface EscenaArbol {
  /** Avance del scroll, de 0 a 1. */
  progreso(p: number): void;
  destruir(): void;
}

const TAU = Math.PI * 2;
export const CAPAS = 120;

// Tramos del scroll
const FIN_IMPRESION = 0.66;
const FIN_ADORNOS = 0.84;
/** Parte del árbol que ya está impresa al llegar. */
const ARRANQUE = 0.2;

// Colores de filamento
const VERDE = 0x14512f;
const ROJO = 0xc80d14;
const HUESO = 0xe9e6de;
const DORADO = 0xd99a2b;
const MADERA = 0x5a3a22;
const FONDO = 0x090a0c;

// El árbol
const Y_RAMAS = 0.13;
const Y_PUNTA = 1.5;
const Y_ESTRELLA = 1.585;
const ALTO_IMPRESO = 1.72;
const PISOS = 5;
const PLIEGUES = 12;
const RADIO = 0.56;
const PASO = Y_PUNTA / CAPAS;

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mezclar = (a: number, b: number, t: number) => a + (b - a) * t;
/** Llega, se pasa apenas y vuelve: para los adornos que se cuelgan. */
const rebote = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 1.9 * (t - 1) ** 3 + 0.9 * (t - 1) ** 2);
/** Azar con semilla: el árbol sale igual en cada visita. */
function azar(semilla: number) {
  let s = semilla;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Altura donde empieza cada piso de ramas: los de arriba son más cortos. */
const base = (piso: number) => Y_RAMAS + (Y_PUNTA - Y_RAMAS) * (1 - (1 - piso / PISOS) ** 1.18);
const radioEn = (y: number) => RADIO * (1 - (y - Y_RAMAS) / (Y_PUNTA - Y_RAMAS)) ** 0.92;

/** Radio de las ramas en el piso `i`, a una fracción `t` de su altura y en el ángulo `a`. */
function rama(i: number, t: number, a: number) {
  const abajo = radioEn(base(i)) + 0.035;
  const arriba = i === PISOS - 1 ? 0.012 : radioEn(base(i + 1)) * 0.66;
  const r = mezclar(abajo, arriba, t ** 0.62);
  const pliegue = Math.cos(a * PLIEGUES + i * Math.PI + t * 0.7);
  return r * (1 + 0.085 * (1 - t) ** 1.3 * pliegue);
}

/** Radio del árbol a cualquier altura (para el pico y las luces). */
function contorno(y: number, a: number) {
  if (y < Y_RAMAS) return 0.085;
  for (let i = PISOS - 1; i >= 0; i--) {
    if (y >= base(i)) return rama(i, Math.min(1, (y - base(i)) / (base(i + 1) - base(i))), a);
  }
  return 0.085;
}

function geometriaRamas() {
  const LADOS = 216;
  const pos: number[] = [];
  const ind: number[] = [];
  let filas = 0;
  const fila = (y: number, r: (a: number) => number) => {
    for (let j = 0; j < LADOS; j++) {
      const a = (j / LADOS) * TAU;
      pos.push(Math.cos(a) * r(a), y, Math.sin(a) * r(a));
    }
    if (filas > 0) {
      const f0 = (filas - 1) * LADOS, f1 = filas * LADOS;
      for (let j = 0; j < LADOS; j++) {
        const k = (j + 1) % LADOS;
        ind.push(f0 + j, f1 + j, f1 + k, f0 + j, f1 + k, f0 + k);
      }
    }
    filas++;
  };
  for (let i = 0; i < PISOS; i++) {
    const y0 = base(i), y1 = base(i + 1);
    const adentro = i === 0 ? () => 0.07 : (a: number) => rama(i - 1, 1, a);
    // Por abajo de cada piso: sale desde el tronco y redondea el borde.
    fila(y0 - 0.002, adentro);
    fila(y0 - 0.006, (a) => rama(i, 0, a) * 0.8);
    fila(y0 - 0.004, (a) => rama(i, 0, a) * 0.965);
    fila(y0 + 0.004, (a) => rama(i, 0, a) * 0.995);
    for (let k = 1; k <= 30; k++) {
      const t = (k / 30) ** 1.25;
      fila(mezclar(y0, y1, t) + (k === 1 ? 0.006 : 0), (a) => rama(i, t, a));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}

function geometriaEstrella(radio: number) {
  const forma = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? radio * 0.46 : radio;
    const a = Math.PI / 2 + (i / 10) * TAU;
    if (i) forma.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else forma.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  // Dos pirámides espalda con espalda: cada punta tiene su arista, como una estrella plegada.
  const g = new THREE.BufferGeometry();
  const p = forma.getPoints().slice(0, 10);
  const v: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = p[i], b = p[(i + 1) % 10];
    v.push(a.x, a.y, 0, b.x, b.y, 0, 0, 0, radio * 0.36);
    v.push(b.x, b.y, 0, a.x, a.y, 0, 0, 0, -radio * 0.36);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

export function crearArbol(o: OpcionesArbol): EscenaArbol {
  const renderer = new THREE.WebGLRenderer({
    canvas: o.lienzo,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const basura: { dispose(): void }[] = [];
  const usar = <T extends { dispose(): void }>(recurso: T) => {
    basura.push(recurso);
    return recurso;
  };
  const mat = (p: THREE.MeshStandardMaterialParameters) => usar(new THREE.MeshStandardMaterial(p));

  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog(FONDO, 6, 13);
  const camara = new THREE.PerspectiveCamera(26, 1, 0.1, 40);

  const pmrem = usar(new THREE.PMREMGenerator(renderer));
  const cuarto = new RoomEnvironment();
  escena.environment = usar(pmrem.fromScene(cuarto, 0.03).texture);
  escena.environmentIntensity = 0.3;
  cuarto.dispose();

  // ---------- Luces: foco de taller, rojo de la marca de un lado, frío del otro ----------
  const foco = new THREE.SpotLight(0xfff4e6, 62, 0, 0.42, 0.85, 2);
  foco.position.set(2.1, 4.1, 3.2);
  foco.target.position.set(0, 0.6, 0);
  foco.castShadow = true;
  foco.shadow.mapSize.set(1024, 1024);
  foco.shadow.camera.near = 2;
  foco.shadow.camera.far = 9;
  foco.shadow.bias = -0.0006;
  foco.shadow.normalBias = 0.012;
  foco.shadow.radius = 5;
  const luzRoja = new THREE.PointLight(0xff2028, 9, 7, 2);
  luzRoja.position.set(-2, 0.9, -1.1);
  const luzFria = new THREE.PointLight(0xa9c4ff, 5, 8, 2);
  luzFria.position.set(1.5, 1.9, -2);
  // Se prende con las luces del árbol y entibia la base y los regalos.
  const tibia = new THREE.PointLight(0xffa64d, 0, 3.4, 2);
  tibia.position.set(0, 0.75, 1.15);
  escena.add(foco, foco.target, luzRoja, luzFria, tibia);

  // ---------- Mesa: resplandor pintado que se funde con la página ----------
  const lienzoMesa = document.createElement("canvas");
  lienzoMesa.width = lienzoMesa.height = 512;
  const c = lienzoMesa.getContext("2d")!;
  const mancha = (x: number, y: number, r: number, color: string, fuerza: number) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(${color},${fuerza * (1 - i / 8) ** 2})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
  };
  mancha(256, 262, 250, "40,42,48", 0.95);
  mancha(170, 236, 150, "150,14,20", 0.42);
  mancha(330, 320, 130, "120,116,112", 0.26);
  const texturaMesa = usar(new THREE.CanvasTexture(lienzoMesa));
  texturaMesa.colorSpace = THREE.SRGBColorSpace;
  const plano = usar(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2));
  const mesa = new THREE.Mesh(
    plano,
    usar(new THREE.MeshBasicMaterial({ map: texturaMesa, transparent: true, depthWrite: false, fog: false })),
  );
  mesa.position.y = -0.075;
  mesa.renderOrder = -2;
  const sombra = new THREE.Mesh(plano, usar(new THREE.ShadowMaterial({ opacity: 0.6, depthWrite: false })));
  sombra.position.y = -0.074;
  sombra.receiveShadow = true;
  sombra.renderOrder = -1;
  escena.add(mesa, sombra);

  // ---------- Cama de la impresora ----------
  const lona = document.createElement("canvas");
  lona.width = lona.height = 512;
  const l = lona.getContext("2d")!;
  l.fillStyle = "#17181b";
  l.fillRect(0, 0, 512, 512);
  const suerte = azar(7);
  for (let i = 0; i < 16000; i++) {
    const tono = 20 + Math.floor(suerte() * 24);
    l.fillStyle = `rgb(${tono},${tono},${tono + 2})`;
    l.fillRect(suerte() * 512, suerte() * 512, 1.6, 1.6);
  }
  l.strokeStyle = "rgba(255,255,255,0.08)";
  for (let i = 1; i < 12; i++) {
    const t = 20 + i * 39.3;
    l.beginPath();
    l.moveTo(t, 20);
    l.lineTo(t, 492);
    l.moveTo(20, t);
    l.lineTo(492, t);
    l.stroke();
  }
  l.lineWidth = 2;
  l.strokeStyle = "rgba(255,255,255,0.24)";
  l.strokeRect(20, 20, 472, 472);
  const texturaLona = usar(new THREE.CanvasTexture(lona));
  texturaLona.colorSpace = THREE.SRGBColorSpace;
  texturaLona.anisotropy = 8;

  const giratorio = new THREE.Group(); // todo lo que gira junto con el árbol
  escena.add(giratorio);
  const chapa = new THREE.Mesh(
    usar(new RoundedBoxGeometry(1.66, 0.016, 1.66, 2, 0.007)),
    mat({ color: 0x9ea3aa, metalness: 0.9, roughness: 0.38 }),
  );
  chapa.position.y = -0.0105;
  const lamina = new THREE.Mesh(
    usar(new THREE.PlaneGeometry(1.62, 1.62).rotateX(-Math.PI / 2)),
    mat({ map: texturaLona, roughness: 0.52, metalness: 0.35 }),
  );
  lamina.position.y = -0.0015;
  lamina.receiveShadow = true;
  const zocalo = new THREE.Mesh(
    usar(new RoundedBoxGeometry(1.5, 0.05, 1.5, 3, 0.02)),
    mat({ color: 0x0e0f12, roughness: 0.4 }),
  );
  zocalo.position.y = -0.045;
  for (const m of [chapa, zocalo]) m.castShadow = m.receiveShadow = true;
  giratorio.add(chapa, lamina, zocalo);

  // ---------- Filamento: líneas de capa, capa recién puesta y nieve encima ----------
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const uAltura = { value: 0 };
  const uCaliente = { value: 1 };
  const uNieve = { value: 0 };

  function filamento(color: number, nieve: number) {
    const material = mat({ color, roughness: 0.42 });
    material.clippingPlanes = [corte];
    material.clipShadows = true;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uAltura, uCaliente, uNieve });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vLugar;\nvarying vec3 vArriba;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvLugar = (modelMatrix * vec4(position, 1.0)).xyz;\nvArriba = normalize(mat3(modelMatrix) * normal);",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vLugar;
          varying vec3 vArriba;
          uniform float uAltura;
          uniform float uCaliente;
          uniform float uNieve;`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float fase = vLugar.y * ${(TAU / PASO).toFixed(2)};
          float nitidez = clamp(1.0 - fwidth(fase) / 3.1, 0.0, 1.0);
          float surco = 0.5 + 0.5 * sin(fase);
          diffuseColor.rgb *= 1.0 - 0.42 * nitidez * surco;
          float grumo = 0.05 * sin(vLugar.x * 31.0 + vLugar.y * 17.0) * sin(vLugar.z * 29.0 - vLugar.y * 11.0);
          float blanco = smoothstep(0.62, 0.74, vArriba.y + grumo * 1.6) * uNieve * ${nieve.toFixed(2)};
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.96), blanco);
          float fresca = smoothstep(uAltura - 0.035, uAltura, vLugar.y) * uCaliente;`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += (diffuseColor.rgb * 0.35 + vec3(0.55, 0.1, 0.02)) * fresca * fresca;`,
        );
    };
    const interior = usar(new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
    interior.color.multiplyScalar(0.28);
    interior.clippingPlanes = [corte];
    return { material, interior };
  }

  function impreso(g: THREE.BufferGeometry, color: number, nieve = 0) {
    usar(g);
    const { material, interior } = filamento(color, nieve);
    const frente = new THREE.Mesh(g, material);
    frente.castShadow = frente.receiveShadow = true;
    giratorio.add(new THREE.Mesh(g, interior), frente);
  }

  impreso(geometriaRamas(), VERDE, 1);
  impreso(new THREE.CylinderGeometry(0.075, 0.095, Y_RAMAS + 0.01, 48, 8).translate(0, (Y_RAMAS + 0.01) / 2, 0), MADERA);

  // Regalos al pie: se imprimen junto con el árbol. [x, z, ancho, alto, giro, caja, moño]
  const REGALOS: [number, number, number, number, number, number, number][] = [
    [0.55, 0.4, 0.23, 0.2, 0.35, ROJO, HUESO],
    [0.3, 0.63, 0.17, 0.12, -0.3, HUESO, ROJO],
    [-0.56, 0.44, 0.21, 0.15, 0.7, DORADO, HUESO],
    [-0.34, -0.6, 0.24, 0.18, 0.2, ROJO, HUESO],
  ];
  for (const [x, z, w, h, giro, caja, cinta] of REGALOS) {
    const ubicar = (g: THREE.BufferGeometry) => g.rotateY(giro).translate(x, 0, z);
    impreso(ubicar(new RoundedBoxGeometry(w, h, w, 3, 0.008).translate(0, h / 2, 0)), caja, 0.9);
    const lazo = (s: number) =>
      new THREE.TorusGeometry(0.03, 0.0085, 10, 28)
        .scale(1, 0.72, 1)
        .rotateZ(s * 0.5)
        .translate(s * 0.03, h + 0.024, 0);
    impreso(
      ubicar(
        mergeGeometries(
          [
            new THREE.BoxGeometry(w + 0.006, h + 0.004, 0.03).translate(0, h / 2, 0),
            new THREE.BoxGeometry(0.03, h + 0.004, w + 0.006).translate(0, h / 2, 0),
            lazo(1),
            lazo(-1),
          ].map((g) => {
            const plana = g.toNonIndexed();
            g.dispose();
            return plana;
          }),
        ),
      ),
      cinta,
      0.6,
    );
  }

  // ---------- Estrella ----------
  const matEstrella = mat({ color: DORADO, roughness: 0.32, metalness: 0.15, emissive: 0xffa630, emissiveIntensity: 0, flatShading: true });
  const estrella = new THREE.Mesh(usar(geometriaEstrella(0.12)), matEstrella);
  estrella.castShadow = true;
  giratorio.add(estrella);

  // ---------- Bolas: cuelgan de los pliegues que más sobresalen ----------
  const sorteo = azar(20261225);
  interface Bola { x: number; y: number; z: number; r: number; orden: number }
  const grupos: { color: number; bolas: Bola[] }[] = [
    { color: ROJO, bolas: [] },
    { color: HUESO, bolas: [] },
    { color: DORADO, bolas: [] },
  ];
  let n = 0;
  for (let i = 0; i < PISOS - 1; i++) {
    for (let k = i % 2; k < PLIEGUES; k += 2) {
      const a = ((k - i / 2) / PLIEGUES) * TAU; // donde el pliegue sale para afuera
      const r = 0.052 - i * 0.005;
      const d = rama(i, 0, a) - 0.006;
      grupos[n++ % 3].bolas.push({
        x: Math.cos(a) * d,
        y: base(i) - r * 0.82,
        z: Math.sin(a) * d,
        r,
        orden: (i / PISOS) * 0.62 + sorteo() * 0.2,
      });
    }
  }
  const gBola = usar(new THREE.SphereGeometry(1, 36, 26));
  const gTapita = usar(new THREE.CylinderGeometry(0.24, 0.28, 0.26, 16).translate(0, 1.06, 0));
  const matTapita = mat({ color: 0xc9a45c, metalness: 0.9, roughness: 0.3 });
  const colgadas = grupos.map(({ color, bolas }) => {
    const m = new THREE.InstancedMesh(
      gBola,
      usar(new THREE.MeshPhysicalMaterial({ color, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.6 })),
      bolas.length,
    );
    const t = new THREE.InstancedMesh(gTapita, matTapita, bolas.length);
    m.castShadow = true;
    m.frustumCulled = t.frustumCulled = false;
    giratorio.add(m, t);
    basura.push(m, t);
    return { m, t, bolas };
  });

  // ---------- Luces y nieve: puntos suaves ----------
  const uTiempo = { value: 0 };
  const uPixeles = { value: 1 };
  const uLuces = { value: 0 };

  const LUCES = 96;
  const gLuces = usar(new THREE.BufferGeometry());
  {
    const pos: number[] = [], dato: number[] = [];
    for (let i = 0; i < LUCES; i++) {
      const t = (i + 0.5) / LUCES;
      const y = mezclar(Y_RAMAS + 0.05, Y_PUNTA - 0.05, 1 - (1 - t) ** 1.45);
      const a = t * TAU * 6.4;
      const r = contorno(y, a) + 0.014;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      dato.push(t, sorteo());
    }
    gLuces.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    gLuces.setAttribute("dato", new THREE.Float32BufferAttribute(dato, 2));
  }
  const luces = new THREE.Points(
    gLuces,
    usar(
      new THREE.ShaderMaterial({
        uniforms: { uTiempo, uPixeles, uLuces },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          attribute vec2 dato;
          uniform float uTiempo, uPixeles, uLuces;
          varying float vFuerza;
          void main() {
            vec4 p = modelViewMatrix * vec4(position, 1.0);
            // Se prenden de abajo hacia arriba y después titilan apenas, cada una a su ritmo.
            float prendida = smoothstep(dato.x * 0.8, dato.x * 0.8 + 0.2, uLuces);
            vFuerza = prendida * (0.78 + 0.22 * sin(uTiempo * (1.2 + dato.y * 1.6) + dato.y * 40.0));
            gl_Position = projectionMatrix * p;
            gl_PointSize = uPixeles * 0.13 / -p.z;
          }`,
        fragmentShader: `
          varying float vFuerza;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            if (d > 1.0) discard;
            float nucleo = smoothstep(0.24, 0.1, d);
            float halo = pow(1.0 - d, 2.6);
            gl_FragColor = vec4(mix(vec3(1.0, 0.55, 0.16), vec3(1.0, 0.93, 0.78), nucleo), (nucleo + halo * 0.62) * vFuerza);
          }`,
      }),
    ),
  );
  giratorio.add(luces);

  // Resplandor detrás de la estrella
  const lienzoHalo = document.createElement("canvas");
  lienzoHalo.width = lienzoHalo.height = 128;
  const h = lienzoHalo.getContext("2d")!;
  const radial = h.createRadialGradient(64, 64, 0, 64, 64, 64);
  radial.addColorStop(0, "rgba(255,196,110,0.9)");
  radial.addColorStop(0.25, "rgba(255,150,50,0.32)");
  radial.addColorStop(1, "rgba(255,120,30,0)");
  h.fillStyle = radial;
  h.fillRect(0, 0, 128, 128);
  const matHalo = usar(
    new THREE.SpriteMaterial({
      map: usar(new THREE.CanvasTexture(lienzoHalo)),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0,
      fog: false,
    }),
  );
  const halo = new THREE.Sprite(matHalo);
  halo.position.set(0, Y_ESTRELLA, 0);
  halo.scale.setScalar(1.05);
  escena.add(halo);

  const COPOS = 420;
  const gNieve = usar(new THREE.BufferGeometry());
  {
    const pos: number[] = [], dato: number[] = [];
    for (let i = 0; i < COPOS; i++) {
      pos.push((sorteo() - 0.5) * 6.4, sorteo() * 4, (sorteo() - 0.5) * 4.6);
      dato.push(0.5 + sorteo() ** 2, sorteo());
    }
    gNieve.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    gNieve.setAttribute("dato", new THREE.Float32BufferAttribute(dato, 2));
  }
  const nieve = new THREE.Points(
    gNieve,
    usar(
      new THREE.ShaderMaterial({
        uniforms: { uTiempo, uPixeles },
        transparent: true,
        depthWrite: false,
        vertexShader: `
          attribute vec2 dato;
          uniform float uTiempo, uPixeles;
          varying float vFuerza;
          void main() {
            vec3 q = position;
            q.y = mod(q.y - uTiempo * (0.13 + 0.12 * dato.x), 4.0) - 0.6;
            q.x += sin(uTiempo * 0.5 + dato.y * 30.0) * 0.12;
            q.z += cos(uTiempo * 0.37 + dato.y * 50.0) * 0.1;
            vec4 p = modelViewMatrix * vec4(q, 1.0);
            vFuerza = smoothstep(-0.6, -0.1, q.y) * (0.3 + 0.6 * dato.y);
            gl_Position = projectionMatrix * p;
            gl_PointSize = max(1.5, uPixeles * 0.03 * dato.x / -p.z);
          }`,
        fragmentShader: `
          varying float vFuerza;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(0.95, 0.96, 1.0, smoothstep(1.0, 0.25, d) * vFuerza);
          }`,
      }),
    ),
  );
  nieve.frustumCulled = false;
  escena.add(nieve);

  // ---------- Cabezal: recorre el borde de la capa que se está imprimiendo ----------
  const puente = new THREE.Group();
  const carro = new THREE.Group();
  escena.add(puente);
  puente.add(carro);
  const pieza = (en: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material) => {
    const malla = new THREE.Mesh(usar(g), m);
    malla.castShadow = true;
    en.add(malla);
  };
  const negro = mat({ color: 0x131417, roughness: 0.36, metalness: 0.2 });
  const blanco = mat({ color: 0xe4e3e0, roughness: 0.38 });
  const laton = mat({ color: 0xd0a548, metalness: 1, roughness: 0.26 });
  const rojo = mat({ color: ROJO, roughness: 0.36 });
  const varilla = mat({ color: 0x2a2c31, metalness: 0.6, roughness: 0.3 });
  pieza(carro, new THREE.ConeGeometry(0.024, 0.05, 28).rotateX(Math.PI).translate(0, 0.025, 0), laton);
  pieza(carro, new RoundedBoxGeometry(0.1, 0.055, 0.085, 2, 0.01).translate(0, 0.078, 0), negro);
  pieza(carro, new RoundedBoxGeometry(0.2, 0.27, 0.16, 4, 0.026).translate(0, 0.24, 0), blanco);
  pieza(carro, new THREE.CylinderGeometry(0.056, 0.056, 0.01, 40).rotateX(Math.PI / 2).translate(0, 0.23, 0.081), negro);
  pieza(carro, new THREE.CylinderGeometry(0.02, 0.02, 0.014, 28).rotateX(Math.PI / 2).translate(0, 0.23, 0.084), rojo);
  pieza(carro, new RoundedBoxGeometry(0.202, 0.03, 0.162, 2, 0.01).translate(0, 0.345, 0), rojo);
  for (const y of [0.19, 0.29]) {
    pieza(puente, new THREE.CylinderGeometry(0.016, 0.016, 9, 20).rotateZ(Math.PI / 2).translate(0, y, -0.1), varilla);
  }
  const punta = new THREE.PointLight(0xff6a2a, 0.35, 0.7, 2);
  punta.position.y = -0.01;
  carro.add(punta);

  // ---------- Estado y bucle ----------
  let vivo = true;
  let visible = true;
  let objetivo = 0;
  let actual = 0;
  let entrada = o.quieto ? 1 : 0;
  let tiempo = 12;
  let giro = 0.32;
  let velocidadGiro = 0;
  let arrastrando = false;
  let cuadro = 0;
  let anterior = 0;
  let ultimaCapa = -1;
  let ancho = 1;
  let alto = 1;
  // Fluidez: tope de píxeles y escalones de resolución si el equipo no llega.
  const PIXELES_MAX = 2_300_000;
  let calidad = 1;
  let calentamiento = 45;
  const muestras: number[] = [];

  const lugar = new THREE.Object3D();
  const centro = new THREE.Vector3();

  function actualizar(dt: number) {
    const p = actual;
    const fraccion = Math.min(1, ARRANQUE * entrada + (1 - ARRANQUE) * Math.min(1, p / FIN_IMPRESION));
    const listo = fraccion >= 1;
    const enCapas = fraccion * CAPAS;
    const capa = Math.floor(enCapas);
    const altura = (capa + suave(0.6, 1, enCapas - capa)) * PASO;
    const retiro = suave(FIN_IMPRESION, FIN_IMPRESION + 0.12, p);
    const adornos = Math.min(1, Math.max(0, (p - FIN_IMPRESION) / (FIN_ADORNOS - FIN_IMPRESION)));
    const luz = suave(0.8, 0.94, p);

    corte.constant = listo ? ALTO_IMPRESO : altura;
    uAltura.value = altura;
    uCaliente.value = 1 - retiro;
    uNieve.value = suave(0.74, 0.97, p);
    uLuces.value = luz;
    uTiempo.value = tiempo;
    tibia.intensity = luz * 1.5;
    foco.intensity = mezclar(62, 40, luz);
    giratorio.rotation.y = giro;

    // Los adornos se cuelgan de abajo hacia arriba.
    for (const { m, t, bolas } of colgadas) {
      bolas.forEach((b, i) => {
        const s = Math.max(0.0001, rebote((adornos - b.orden) / 0.2) * b.r);
        lugar.position.set(b.x, b.y + (b.r - s) * 0.9, b.z);
        lugar.scale.setScalar(s);
        lugar.updateMatrix();
        m.setMatrixAt(i, lugar.matrix);
        t.setMatrixAt(i, lugar.matrix);
      });
      m.instanceMatrix.needsUpdate = t.instanceMatrix.needsUpdate = true;
    }

    // La estrella baja a la punta y se prende.
    const llega = suave(0.62, 1, adornos);
    estrella.visible = llega > 0.001;
    estrella.position.y = Y_ESTRELLA + (1 - llega) * 0.42;
    estrella.scale.setScalar(Math.max(0.001, mezclar(0.7, 1, llega)));
    estrella.rotation.y = (1 - llega) * 5;
    const pulso = 0.94 + 0.06 * Math.sin(tiempo * 1.4);
    matEstrella.emissiveIntensity = luz * 0.8 * pulso;
    matHalo.opacity = luz * 0.85 * pulso;

    // El pico da vueltas sobre el borde de la capa; al terminar sube y sale de cuadro.
    const a = tiempo * 1.7;
    const r = contorno(altura, a - giro) * mezclar(0.985, 0.2, retiro);
    const y = altura + 0.004 + retiro * 1.9;
    puente.visible = retiro < 1;
    puente.position.set(0, y, Math.sin(a) * r);
    carro.position.x = Math.cos(a) * r;
    punta.intensity = 0.35 * (1 - retiro);

    // Cámara: de cerca mientras arranca, se aleja al crecer el árbol.
    const aspecto = ancho / alto;
    const vertical = aspecto < 0.85;
    const abre = suave(0.05, 0.85, p);
    const tangente = Math.tan(THREE.MathUtils.degToRad(13));
    const libre = vertical ? 0.56 : 0.9;
    const distancia = Math.max(
      mezclar(1.66, 2.16, abre) / libre / (2 * tangente),
      mezclar(1.5, 1.66, abre) / (aspecto * (vertical ? 1 : 0.62)) / (2 * tangente),
    );
    const polar = THREE.MathUtils.degToRad(mezclar(70, 79, abre));
    centro.set(0, mezclar(0.5, 0.75, abre), 0);
    camara.position.set(0, centro.y + distancia * Math.cos(polar), distancia * Math.sin(polar));
    camara.lookAt(centro);
    const x = vertical ? 0 : -ancho * 0.215;
    const yy = vertical ? alto * 0.19 : -alto * 0.025;
    camara.setViewOffset(ancho, alto, x, yy, ancho, alto);
    const niebla = escena.fog as THREE.Fog;
    niebla.near = distancia * 1.1;
    niebla.far = distancia * 2.2;
    uPixeles.value = (renderer.domElement.height / (2 * tangente));

    if (capa !== ultimaCapa) {
      ultimaCapa = capa;
      o.alCambiar?.(capa, CAPAS);
    }
    if (!arrastrando && !o.quieto) giro += dt * mezclar(0.1, 0.26, abre);
  }

  function tic(ahora: number) {
    cuadro = 0;
    if (!vivo) return;
    const dt = Math.min(0.05, anterior ? (ahora - anterior) / 1000 : 0.016);
    if (anterior) vigilarFluidez(ahora - anterior);
    anterior = ahora;
    if (!o.quieto) tiempo += dt;
    actual += (objetivo - actual) * (o.quieto ? 1 : 1 - Math.exp(-dt * 6));
    if (entrada < 1) entrada = Math.min(1, entrada + dt / 2.4);
    if (!arrastrando) {
      giro += velocidadGiro * dt;
      velocidadGiro *= Math.exp(-dt * 2.8);
    }
    actualizar(dt);
    renderer.render(escena, camara);
    // La nieve cae siempre: mientras se ve la escena, se dibuja.
    if ((visible && !o.quieto) || arrastrando) pedir();
    else anterior = 0;
  }

  function pedir() {
    if (!cuadro && vivo) cuadro = requestAnimationFrame(tic);
  }

  function aplicarResolucion() {
    const densidad = Math.min(window.devicePixelRatio || 1, ancho < 700 ? 1.5 : 2);
    const tope = Math.sqrt(PIXELES_MAX / (ancho * alto));
    renderer.setPixelRatio(Math.max(0.6, Math.min(densidad, tope) * calidad));
    renderer.setSize(ancho, alto, false);
  }

  /** Si los cuadros vienen lentos de forma sostenida, baja la resolución (hasta tres veces). */
  function vigilarFluidez(ms: number) {
    if (calidad < 0.55 || ms > 250) return;
    if (calentamiento > 0) {
      calentamiento--;
      return;
    }
    muestras.push(ms);
    if (muestras.length < 40) return;
    muestras.sort((a, b) => a - b);
    const mediana = muestras[20];
    muestras.length = 0;
    if (mediana <= 24) return;
    calidad *= 0.8;
    calentamiento = 20;
    aplicarResolucion();
  }

  const observador = new ResizeObserver(() => {
    ancho = Math.max(1, o.lienzo.clientWidth);
    alto = Math.max(1, o.lienzo.clientHeight);
    aplicarResolucion();
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    pedir();
  });
  observador.observe(o.lienzo);

  const enPantalla = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) pedir();
  });
  enPantalla.observe(o.lienzo);

  // ---------- Girar el árbol arrastrando ----------
  let xAnterior = 0;
  let tAnterior = 0;
  const alApretar = (e: PointerEvent) => {
    if (!e.isPrimary || o.quieto) return;
    arrastrando = true;
    velocidadGiro = 0;
    xAnterior = e.clientX;
    tAnterior = e.timeStamp;
    o.lienzo.setPointerCapture(e.pointerId);
  };
  const alMover = (e: PointerEvent) => {
    if (!arrastrando || !e.isPrimary) return;
    const dx = e.clientX - xAnterior;
    giro += dx * 0.009;
    velocidadGiro = (dx * 0.009) / (Math.max(1, e.timeStamp - tAnterior) / 1000);
    xAnterior = e.clientX;
    tAnterior = e.timeStamp;
  };
  const alSoltar = (e: PointerEvent) => {
    if (!e.isPrimary || !arrastrando) return;
    arrastrando = false;
    velocidadGiro = Math.max(-8, Math.min(8, velocidadGiro));
    pedir();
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
