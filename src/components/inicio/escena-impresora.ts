// Escena 3D del inicio: una impresora que imprime la pieza capa por capa
// a medida que avanza el scroll. Three.js puro, sin React.
//
// Unidades: metros. Y hacia arriba. La cama de impresión está en y = 0.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type Fase = "espera" | "imprime" | "lista";

export interface EstadoImpresion {
  capa: number;
  capas: number;
  fase: Fase;
}

export interface OpcionesEscena {
  lienzo: HTMLCanvasElement;
  /** Ruta al GLB de la pieza. */
  modelo: string;
  /** Color inicial del filamento. */
  color: string;
  /** Sin animaciones: la escena salta directo a cada estado. */
  quieto: boolean;
  alCambiar: (estado: EstadoImpresion) => void;
  alCargar: () => void;
}

export interface Escena {
  /** Avance del scroll, de 0 a 1. */
  progreso(p: number): void;
  color(hex: string): void;
  destruir(): void;
}

// Tramos del scroll
const INICIO_IMPRESION = 0.06;
const FIN_IMPRESION = 0.72;
const FIN_RETIRO = 0.84;
/** Parte de la pieza que ya está impresa al llegar a la página. */
const ARRANQUE = 0.07;
const ALTURA_CAPA = 0.0002; // 0,2 mm
const VUELTAS = 96;
const FOV = 27;

const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mezclar = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Tomas de cámara a lo largo del scroll:
 * [avance, distancia, giro°, inclinación°, altura del foco, ancho que debe entrar, alto que debe entrar].
 */
const TOMAS: [number, number, number, number, number, number, number][] = [
  [0.0, 1.3, 30, 74, 0.26, 0.56, 0.96],
  [0.3, 0.98, -14, 69, 0.12, 0.46, 0.6],
  [0.6, 0.76, -50, 63, 0.07, 0.32, 0.4],
  [0.8, 0.66, -22, 67, 0.06, 0.28, 0.34],
  [1.0, 0.56, 16, 71, 0.05, 0.24, 0.28],
];

export function crearEscena(o: OpcionesEscena): Escena {
  const renderer = new THREE.WebGLRenderer({
    canvas: o.lienzo,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(FOV, 1, 0.05, 20);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environment = ambiente;
  escena.environmentIntensity = 0.42;

  // ---------- Luces: blanca de trabajo + rojo y azul de la marca ----------
  const principal = new THREE.DirectionalLight(0xffffff, 2.1);
  principal.position.set(0.5, 1, 0.9);
  const luzRoja = new THREE.PointLight(0xff2a30, 1.05, 0, 2);
  luzRoja.position.set(-0.62, 0.34, -0.42);
  const luzAzul = new THREE.PointLight(0x2f6bff, 1.9, 0, 2);
  luzAzul.position.set(0.62, 0.3, -0.38);
  escena.add(principal, luzRoja, luzAzul, new THREE.AmbientLight(0xffffff, 0.12));

  // ---------- Materiales ----------
  const metalOscuro = new THREE.MeshStandardMaterial({ color: 0x191b20, metalness: 0.75, roughness: 0.4 });
  const plastico = new THREE.MeshStandardMaterial({ color: 0x0d0e11, metalness: 0, roughness: 0.62 });
  const acero = new THREE.MeshStandardMaterial({ color: 0xb9bec6, metalness: 1, roughness: 0.24 });
  const laton = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.3 });
  const rojo = new THREE.MeshStandardMaterial({
    color: 0xe5262b,
    roughness: 0.45,
    emissive: 0xe5262b,
    emissiveIntensity: 0.18,
  });
  const pantalla = new THREE.MeshBasicMaterial({ color: 0x5c8cff });
  const filamento = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.58, metalness: 0 });
  const filamentoBobina = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.5, metalness: 0 });
  const interior = new THREE.MeshBasicMaterial({ color: o.color, side: THREE.BackSide });
  interior.color.multiplyScalar(0.55);

  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  filamento.clippingPlanes = [corte];
  interior.clippingPlanes = [corte];

  // Líneas de capa sobre la pieza: una banda sutil cada 1,2 mm, que se apaga
  // sola cuando la pieza queda lejos y las líneas serían más finas que un píxel.
  filamento.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vAlturaCapa;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlturaCapa = position.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vAlturaCapa;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float faseCapa = vAlturaCapa * 5235.99;
        float nitidez = clamp(1.0 - fwidth(faseCapa) / 2.6, 0.0, 1.0);
        diffuseColor.rgb *= 1.0 - 0.24 * nitidez * (0.5 + 0.5 * sin(faseCapa));`,
      );
  };

  const caja = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const malla = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    malla.position.set(x, y, z);
    return malla;
  };
  const cilindro = (r: number, h: number, m: THREE.Material, lados = 32) =>
    new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, lados), m);

  // ---------- Impresora ----------
  const impresora = new THREE.Group();
  escena.add(impresora);
  const FONDO_Z = -0.034; // plano del pórtico, detrás del pico

  // Base con pantalla
  impresora.add(caja(0.44, 0.05, 0.36, plastico, 0, -0.072, 0.01));
  impresora.add(caja(0.44, 0.004, 0.36, metalOscuro, 0, -0.045, 0.01));
  const visor = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.026), pantalla);
  visor.position.set(0.135, -0.07, 0.1905);
  impresora.add(visor);
  impresora.add(caja(0.074, 0.034, 0.002, metalOscuro, 0.135, -0.07, 0.1895));
  const perilla = cilindro(0.011, 0.008, acero);
  perilla.rotation.x = Math.PI / 2;
  perilla.position.set(0.19, -0.07, 0.194);
  impresora.add(perilla);
  for (const x of [-0.19, 0.19]) for (const z of [-0.14, 0.16]) {
    impresora.add(caja(0.03, 0.012, 0.03, plastico, x, -0.102, z));
  }

  // Guías de la cama
  for (const x of [-0.07, 0.07]) {
    const guia = cilindro(0.004, 0.34, acero, 16);
    guia.rotation.x = Math.PI / 2;
    guia.position.set(x, -0.03, 0.01);
    impresora.add(guia);
  }

  // Pórtico
  for (const x of [-0.2, 0.2]) {
    impresora.add(caja(0.022, 0.5, 0.04, metalOscuro, x, 0.2, FONDO_Z));
    const husillo = cilindro(0.0038, 0.44, acero, 12);
    husillo.position.set(x * 0.86, 0.19, FONDO_Z);
    impresora.add(husillo);
    impresora.add(caja(0.028, 0.012, 0.046, rojo, x, 0.456, FONDO_Z));
  }
  impresora.add(caja(0.422, 0.022, 0.04, metalOscuro, 0, 0.439, FONDO_Z));

  // Bobina de filamento
  const bobina = new THREE.Group();
  bobina.position.set(-0.085, 0.545, FONDO_Z);
  const rollo = cilindro(0.066, 0.046, filamentoBobina, 48);
  rollo.rotation.x = Math.PI / 2;
  bobina.add(rollo);
  for (const z of [-0.026, 0.026]) {
    const ala = cilindro(0.088, 0.004, plastico, 48);
    ala.rotation.x = Math.PI / 2;
    ala.position.z = z;
    bobina.add(ala);
    // Rayos para que se note el giro
    for (let i = 0; i < 3; i++) {
      const rayo = caja(0.15, 0.012, 0.0015, metalOscuro, 0, 0, z + Math.sign(z) * 0.003);
      rayo.rotation.z = (i * Math.PI) / 3;
      bobina.add(rayo);
    }
  }
  impresora.add(bobina);
  impresora.add(caja(0.014, 0.1, 0.014, metalOscuro, -0.085, 0.495, FONDO_Z - 0.036));
  const eje = cilindro(0.008, 0.09, acero, 16);
  eje.rotation.x = Math.PI / 2;
  eje.position.set(-0.085, 0.545, FONDO_Z);
  impresora.add(eje);

  // Cama (se mueve adelante y atrás, con la pieza encima)
  const cama = new THREE.Group();
  impresora.add(cama);
  const lona = document.createElement("canvas");
  lona.width = lona.height = 512;
  const ctx = lona.getContext("2d")!;
  ctx.fillStyle = "#0c0d10";
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 12; i++) {
    const p = 16 + i * 40;
    ctx.beginPath();
    ctx.moveTo(p, 16);
    ctx.lineTo(p, 496);
    ctx.moveTo(16, p);
    ctx.lineTo(496, p);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.strokeRect(16, 16, 480, 480);
  const texturaCama = new THREE.CanvasTexture(lona);
  texturaCama.colorSpace = THREE.SRGBColorSpace;
  texturaCama.anisotropy = 8;
  const placa = caja(
    0.24, 0.005, 0.24,
    new THREE.MeshStandardMaterial({ map: texturaCama, roughness: 0.82, metalness: 0.1 }),
    0, -0.0026, 0,
  );
  cama.add(placa);
  cama.add(caja(0.2, 0.012, 0.2, metalOscuro, 0, -0.012, 0));
  cama.add(caja(0.06, 0.012, 0.012, plastico, 0, -0.008, 0.123));

  const giroPieza = new THREE.Group();
  cama.add(giroPieza);

  // Puente (sube con cada capa) y cabezal (se mueve a los costados)
  const puente = new THREE.Group();
  impresora.add(puente);
  puente.add(caja(0.4, 0.022, 0.022, metalOscuro, 0, 0.064, FONDO_Z + 0.004));
  for (const x of [-0.2, 0.2]) puente.add(caja(0.04, 0.05, 0.05, plastico, x, 0.064, FONDO_Z));
  const varilla = cilindro(0.0035, 0.38, acero, 12);
  varilla.rotation.z = Math.PI / 2;
  varilla.position.set(0, 0.086, FONDO_Z + 0.004);
  puente.add(varilla);

  const cabezal = new THREE.Group();
  puente.add(cabezal);
  const pico = new THREE.Mesh(new THREE.ConeGeometry(0.0042, 0.008, 20), laton);
  pico.rotation.x = Math.PI;
  pico.position.y = 0.004;
  cabezal.add(pico);
  cabezal.add(caja(0.016, 0.01, 0.018, acero, 0, 0.013, 0));
  cabezal.add(caja(0.012, 0.014, 0.012, acero, 0, 0.025, 0));
  cabezal.add(caja(0.046, 0.056, 0.044, plastico, 0, 0.06, -0.004));
  cabezal.add(caja(0.036, 0.03, 0.002, rojo, 0, 0.064, 0.019));
  const ventilador = cilindro(0.0125, 0.003, metalOscuro, 24);
  ventilador.rotation.x = Math.PI / 2;
  ventilador.position.set(0, 0.064, 0.0205);
  cabezal.add(ventilador);
  cabezal.add(caja(0.022, 0.008, 0.016, plastico, 0, 0.022, 0.016)); // tobera de aire
  const led = new THREE.PointLight(0xd6e4ff, 0.022, 0.6, 2);
  led.position.set(0, 0.03, 0.06);
  cabezal.add(led);

  // Hilo de filamento entre la bobina y el cabezal
  const hilo = cilindro(0.0009, 1, filamentoBobina, 6);
  impresora.add(hilo);
  const desde = new THREE.Vector3();
  const hasta = new THREE.Vector3();
  const ARRIBA = new THREE.Vector3(0, 1, 0);

  // Piso: un halo suave para apoyar la máquina
  const halo = document.createElement("canvas");
  halo.width = halo.height = 256;
  const hctx = halo.getContext("2d")!;
  const degrade = hctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  degrade.addColorStop(0, "rgba(70,84,110,0.42)");
  degrade.addColorStop(0.45, "rgba(40,48,66,0.16)");
  degrade.addColorStop(1, "rgba(0,0,0,0)");
  hctx.fillStyle = degrade;
  hctx.fillRect(0, 0, 256, 256);
  const texturaHalo = new THREE.CanvasTexture(halo);
  const piso = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.7),
    new THREE.MeshBasicMaterial({ map: texturaHalo, transparent: true, depthWrite: false }),
  );
  piso.rotation.x = -Math.PI / 2;
  piso.position.y = -0.108;
  escena.add(piso);

  // ---------- Pieza ----------
  let alto = 0.08;
  let capas = Math.round(alto / ALTURA_CAPA);
  let radios: number[] = [0.03];
  let cargada = false;
  let entrada = 0;

  const draco = new DRACOLoader().setDecoderPath("/draco/");
  new GLTFLoader().setDRACOLoader(draco).load(
    o.modelo,
    (gltf) => {
      if (!vivo) return;
      let geometria: THREE.BufferGeometry | undefined;
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((nodo) => {
        const malla = nodo as THREE.Mesh;
        if (!geometria && malla.isMesh) {
          geometria = malla.geometry.clone().applyMatrix4(malla.matrixWorld);
        }
      });
      if (!geometria) return;
      geometria.computeBoundingBox();
      alto = geometria.boundingBox!.max.y;
      capas = Math.round(alto / ALTURA_CAPA);

      // Radio de la pieza a cada altura, para que el pico siga su silueta.
      const TRAMOS = 48;
      const tabla = new Array<number>(TRAMOS).fill(0);
      const pos = geometria.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const tramo = Math.min(TRAMOS - 1, Math.floor((pos.getY(i) / alto) * TRAMOS));
        tabla[tramo] = Math.max(tabla[tramo], Math.hypot(pos.getX(i), pos.getZ(i)));
      }
      let ultimoRadio = tabla.find((r) => r > 0) ?? 0.03;
      radios = tabla.map((r) => (r > 0 ? (ultimoRadio = r) : ultimoRadio));

      giroPieza.add(new THREE.Mesh(geometria, interior), new THREE.Mesh(geometria, filamento));
      cargada = true;
      if (o.quieto) entrada = 1;
      o.alCargar();
      pedir();
    },
    undefined,
    () => o.alCargar(),
  );

  // ---------- Estado y bucle ----------
  let vivo = true;
  let visible = true;
  let objetivo = 0;
  let actual = 0;
  let giro = 0;
  let velocidadGiro = 0;
  let arrastrando = false;
  let cuadro = 0;
  let anterior = 0;
  let ultimaCapa = -1;
  let ultimaFase: Fase | "" = "";
  let ancho = 1;
  let altoLienzo = 1;

  const foco = new THREE.Vector3();

  function actualizar() {
    const p = actual;
    const impresion = Math.min(1, Math.max(0, (p - INICIO_IMPRESION) / (FIN_IMPRESION - INICIO_IMPRESION)));
    const fraccion = Math.min(1, ARRANQUE * entrada + (1 - ARRANQUE) * impresion);
    const retiro = suave(FIN_IMPRESION, FIN_RETIRO, p);
    const muestra = suave(FIN_RETIRO, 0.96, p);
    const altura = fraccion * alto;

    corte.constant = altura;

    // El pico recorre la silueta; la cama acompaña en el otro eje.
    const tramo = Math.min(radios.length - 1, Math.floor(fraccion * radios.length));
    const radio = radios[tramo] * 0.86;
    const angulo = fraccion * VUELTAS * Math.PI * 2;
    const enMarcha = 1 - retiro;
    cabezal.position.x = mezclar(-0.13, Math.cos(angulo) * radio, enMarcha);
    cama.position.z = Math.sin(angulo) * radio * enMarcha;
    puente.position.y = altura + 0.0006 + retiro * Math.min(0.14, 0.33 - altura);
    bobina.rotation.z = -fraccion * 26;
    giroPieza.rotation.y = giro * (cargada ? 1 : 0);

    // Hilo
    desde.set(bobina.position.x + 0.066, bobina.position.y - 0.012, FONDO_Z);
    hasta.set(cabezal.position.x, puente.position.y + 0.088, -0.004);
    hilo.position.copy(desde).add(hasta).multiplyScalar(0.5);
    hilo.scale.y = desde.distanceTo(hasta);
    hilo.quaternion.setFromUnitVectors(ARRIBA, hasta.clone().sub(desde).normalize());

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
    const libre = vertical ? 0.5 : 0.94; // parte de la pantalla que no tapa el texto
    const distancia = Math.max(
      mezclar(a[1], b[1], t),
      mezclar(a[5], b[5], t) / aspecto / (2 * tangente),
      mezclar(a[6], b[6], t) / libre / (2 * tangente),
    );
    const azimut = THREE.MathUtils.degToRad(mezclar(a[2], b[2], t));
    const polar = THREE.MathUtils.degToRad(mezclar(a[3], b[3], t));
    foco.set(0, mezclar(mezclar(a[4], b[4], t), alto * 0.5, muestra), 0);
    camara.position.set(
      foco.x + distancia * Math.sin(polar) * Math.sin(azimut),
      foco.y + distancia * Math.cos(polar),
      foco.z + distancia * Math.sin(polar) * Math.cos(azimut),
    );
    camara.lookAt(foco);
    // En pantallas anchas la máquina va a la derecha y deja el texto a la izquierda;
    // en vertical sube para dejar el texto abajo.
    const corrimientoX = vertical ? 0 : -ancho * mezclar(0.2, 0.17, p);
    const corrimientoY = vertical ? altoLienzo * mezclar(0.21, 0.2, p) : -altoLienzo * 0.03;
    camara.setViewOffset(ancho, altoLienzo, corrimientoX, corrimientoY, ancho, altoLienzo);

    const capa = Math.round(fraccion * capas);
    const fase: Fase = fraccion >= 1 ? "lista" : p < INICIO_IMPRESION ? "espera" : "imprime";
    if (capa !== ultimaCapa || fase !== ultimaFase) {
      ultimaCapa = capa;
      ultimaFase = fase;
      o.alCambiar({ capa, capas, fase });
    }
    return muestra;
  }

  function tic(ahora: number) {
    cuadro = 0;
    if (!vivo) return;
    const dt = Math.min(0.05, anterior ? (ahora - anterior) / 1000 : 0.016);
    anterior = ahora;

    actual += (objetivo - actual) * (o.quieto ? 1 : 1 - Math.exp(-dt * 6.5));
    if (cargada && entrada < 1) entrada = Math.min(1, entrada + dt / 2.2);

    if (!arrastrando) {
      giro += velocidadGiro * dt;
      velocidadGiro *= Math.exp(-dt * 2.8);
    }
    const muestra = actualizar();
    if (!arrastrando && muestra > 0 && !o.quieto) giro += dt * 0.32 * muestra;

    renderer.render(escena, camara);

    const sigue =
      Math.abs(objetivo - actual) > 0.0003 ||
      (cargada && entrada < 1) ||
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

  // ---------- Girar la pieza terminada arrastrando ----------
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

  return {
    progreso(p) {
      objetivo = Math.min(1, Math.max(0, p));
      pedir();
    },
    color(hex) {
      filamento.color.set(hex);
      filamentoBobina.color.set(hex);
      interior.color.set(hex).multiplyScalar(0.55);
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
      escena.traverse((nodo) => {
        const malla = nodo as THREE.Mesh;
        if (malla.isMesh) malla.geometry.dispose();
      });
      [metalOscuro, plastico, acero, laton, rojo, pantalla, filamento, filamentoBobina, interior].forEach(
        (m) => m.dispose(),
      );
      texturaCama.dispose();
      texturaHalo.dispose();
      ambiente.dispose();
      pmrem.dispose();
      draco.dispose();
      renderer.dispose();
    },
  };
}
