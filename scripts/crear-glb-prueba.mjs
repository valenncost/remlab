// Genera los modelos 3D DE PRUEBA en public/models/.
// Son formas simples hechas por código, a tamaño real (así el AR las muestra
// del tamaño correcto). Se reemplazan por los STL reales con `npm run modelos`.
//
// Uso: npm run modelos:prueba

import path from "node:path";
import { fileURLToPath } from "node:url";
import { escribirGLB } from "./lib/glb.mjs";

const DESTINO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "models");
const TAU = Math.PI * 2;

// --- Constructores de mallas (todo en milímetros, Y hacia arriba) -----------

/** Junta triángulos sueltos. */
class Malla {
  t = [];
  tri(a, b, c) {
    this.t.push(...a, ...b, ...c);
    return this;
  }
  quad(a, b, c, d) {
    return this.tri(a, b, c).tri(a, c, d);
  }
  sumar(otra, [dx, dy, dz] = [0, 0, 0]) {
    for (let i = 0; i < otra.t.length; i += 3) {
      this.t.push(otra.t[i] + dx, otra.t[i + 1] + dy, otra.t[i + 2] + dz);
    }
    return this;
  }
  /** Gira alrededor del eje Y. */
  girar(angulo) {
    const c = Math.cos(angulo), s = Math.sin(angulo);
    for (let i = 0; i < this.t.length; i += 3) {
      const x = this.t[i], z = this.t[i + 2];
      this.t[i] = x * c + z * s;
      this.t[i + 2] = -x * s + z * c;
    }
    return this;
  }
  /** Acuesta la pieza: lo que apuntaba hacia arriba pasa a apuntar al frente. */
  parar() {
    for (let i = 0; i < this.t.length; i += 3) {
      const y = this.t[i + 1], z = this.t[i + 2];
      this.t[i + 1] = -z;
      this.t[i + 2] = y;
    }
    return this;
  }
  enMetros() {
    return Float32Array.from(this.t, (v) => v / 1000);
  }
}

/** Polígono regular en el plano XZ. */
function poligono(lados, radio, giro = 0) {
  return Array.from({ length: lados }, (_, i) => {
    const a = giro + (i / lados) * TAU;
    return [Math.cos(a) * radio, Math.sin(a) * radio];
  });
}

/** Rectángulo con esquinas redondeadas en el plano XZ. */
function rectRedondeado(ancho, fondo, radio, pasos = 6) {
  const puntos = [];
  const esquinas = [
    [ancho / 2 - radio, fondo / 2 - radio, 0],
    [-ancho / 2 + radio, fondo / 2 - radio, 1],
    [-ancho / 2 + radio, -fondo / 2 + radio, 2],
    [ancho / 2 - radio, -fondo / 2 + radio, 3],
  ];
  for (const [cx, cz, cuadrante] of esquinas) {
    for (let p = 0; p <= pasos; p++) {
      const a = (cuadrante + p / pasos) * (Math.PI / 2);
      puntos.push([cx + Math.cos(a) * radio, cz + Math.sin(a) * radio]);
    }
  }
  return puntos;
}

/**
 * Extruye un contorno convexo del plano XZ hacia arriba, con bisel arriba y abajo.
 * `contorno` va en sentido antihorario visto desde arriba (eje Y).
 */
function extruir(contorno, alto, bisel = 0) {
  const m = new Malla();
  const centro = contorno.reduce(([x, z], [px, pz]) => [x + px, z + pz], [0, 0]).map((v) => v / contorno.length);
  // Achica el contorno hacia su centro una distancia fija.
  const achicar = (d) =>
    contorno.map(([x, z]) => {
      const dx = x - centro[0], dz = z - centro[1];
      const largo = Math.hypot(dx, dz) || 1;
      return [x - (dx / largo) * d, z - (dz / largo) * d];
    });

  const anillos = bisel
    ? [
        [achicar(bisel), 0],
        [contorno, bisel],
        [contorno, alto - bisel],
        [achicar(bisel), alto],
      ]
    : [
        [contorno, 0],
        [contorno, alto],
      ];

  const n = contorno.length;
  for (let a = 0; a < anillos.length - 1; a++) {
    const [abajo, y0] = anillos[a];
    const [arriba, y1] = anillos[a + 1];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      m.quad(
        [abajo[i][0], y0, abajo[i][1]],
        [arriba[i][0], y1, arriba[i][1]],
        [arriba[j][0], y1, arriba[j][1]],
        [abajo[j][0], y0, abajo[j][1]],
      );
    }
  }
  // Tapas
  const [base] = anillos[0];
  const [tapa, yTapa] = anillos[anillos.length - 1];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    m.tri([centro[0], 0, centro[1]], [base[i][0], 0, base[i][1]], [base[j][0], 0, base[j][1]]);
    m.tri([centro[0], yTapa, centro[1]], [tapa[j][0], yTapa, tapa[j][1]], [tapa[i][0], yTapa, tapa[i][1]]);
  }
  return m;
}

/** Sólido de revolución alrededor del eje Y. `perfil`: puntos [radio, altura] de abajo hacia arriba. */
function torno(perfil, segmentos = 48) {
  const m = new Malla();
  const punto = ([r, y], s) => {
    const a = (s / segmentos) * TAU;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  for (let p = 0; p < perfil.length - 1; p++) {
    for (let s = 0; s < segmentos; s++) {
      const a = punto(perfil[p], s), b = punto(perfil[p + 1], s);
      const c = punto(perfil[p + 1], s + 1), d = punto(perfil[p], s + 1);
      if (perfil[p][0] === 0) m.tri(a, b, c);
      else if (perfil[p + 1][0] === 0) m.tri(a, b, d);
      else m.quad(a, b, c, d);
    }
  }
  return m;
}

/** Arco de círculo como puntos de perfil [radio, altura]. Ángulos en grados desde el eje horizontal. */
function arco(radio, centroY, desde, hasta, pasos = 16) {
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const a = ((desde + ((hasta - desde) * i) / pasos) * Math.PI) / 180;
    return [Math.max(0, Math.cos(a) * radio), centroY + Math.sin(a) * radio];
  });
}

/** Anillo (toro) acostado en el plano XZ. */
function anillo(radio, grosor, segmentos = 36, lados = 12) {
  const m = new Malla();
  const punto = (i, j) => {
    const a = (i / segmentos) * TAU, b = (j / lados) * TAU;
    const r = radio + Math.cos(b) * grosor;
    return [Math.cos(a) * r, Math.sin(b) * grosor, Math.sin(a) * r];
  };
  for (let i = 0; i < segmentos; i++) {
    for (let j = 0; j < lados; j++) {
      m.quad(punto(i, j), punto(i, j + 1), punto(i + 1, j + 1), punto(i + 1, j));
    }
  }
  return m;
}

// --- Las siete piezas de prueba ---------------------------------------------

const piezas = {
  // Hexágono biselado con un disco giratorio al centro.
  "fidget-hexagonal": () =>
    extruir(poligono(6, 31), 14, 2.5).sumar(extruir(poligono(40, 13), 4, 1.2), [0, 14, 0]),

  // Ocho cubos de 19 mm con 2 mm de luz entre ellos.
  "cubo-infinito": () => {
    const m = new Malla();
    const cubo = extruir(rectRedondeado(19, 19, 2.2, 3), 19, 1.6);
    for (const x of [-10.5, 10.5]) for (const y of [0, 21]) for (const z of [-10.5, 10.5]) m.sumar(cubo, [x, y, z]);
    return m;
  },

  // Tres eslabones triangulares en fila, el del medio invertido.
  "fidget-cadena-triangular": () => {
    const m = new Malla();
    const eslabon = (giro) => extruir(poligono(3, 19.5, giro), 12, 2);
    m.sumar(eslabon(Math.PI / 2), [-31, 0, 0]);
    m.sumar(eslabon(-Math.PI / 2), [0, 0, -3]);
    m.sumar(eslabon(Math.PI / 2), [31, 0, 0]);
    return m;
  },

  // Cuerpo de fantasma torneado, con un librito apoyado adelante.
  "fantasma-leyendo": () => {
    const cuerpo = torno([[0, 0], [33, 0], [35, 4], [31, 12], [30, 58], ...arco(30, 62, 8, 90, 14)]);
    const libro = extruir(rectRedondeado(34, 24, 2, 2), 5, 1);
    return cuerpo.sumar(libro, [0, 26, 34]);
  },

  // Chapa redondeada con el lomo del carpincho en relieve y la argolla.
  "llavero-carpincho": () => {
    const chapa = extruir(rectRedondeado(40, 28, 9), 3, 0.8);
    const lomo = extruir(rectRedondeado(26, 15, 7), 2, 0.6);
    const cabeza = extruir(rectRedondeado(12, 10, 4.5), 2, 0.6);
    return chapa
      .sumar(lomo, [-3, 3, 1])
      .sumar(cabeza, [12, 3, -5])
      .sumar(anillo(5, 1.1), [-22, 1.6, 0]);
  },

  // Esfera sobre una base baja.
  "lampara-luna": () =>
    torno([[0, 0], [44, 0], [46, 3], [46, 14], [40, 20], [22, 22]], 64).sumar(
      torno(arco(58, 80, -78, 90, 30), 64),
    ),

  // Tres señaladores finitos con orejas, uno al lado del otro.
  "senaladores-gatitos": () => {
    const m = new Malla();
    const cuerpo = extruir(rectRedondeado(24, 96, 5), 1.6, 0.4);
    const oreja = extruir(poligono(3, 6.5, -Math.PI / 2), 1.6, 0.4);
    const gatito = new Malla().sumar(cuerpo).sumar(oreja, [-6.5, 0, -51]).sumar(oreja, [6.5, 0, -51]);
    for (const x of [-30, 0, 30]) m.sumar(gatito, [x, 0, 0]);
    return m.parar();
  },
};

console.log("Modelos de prueba → public/models/");
for (const [nombre, crear] of Object.entries(piezas)) {
  await escribirGLB(crear().enMetros(), path.join(DESTINO, `${nombre}.glb`), nombre);
}
console.log("Listo. Para las portadas: npm run posters");
