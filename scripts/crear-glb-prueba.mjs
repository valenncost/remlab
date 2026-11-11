// Genera los modelos 3D DE REFERENCIA de los ocho productos en public/models/.
// Son formas simples hechas por código, al tamaño real de cada producto (así
// el AR las muestra del tamaño correcto). NO son los productos reales: se
// reemplazan con `npm run modelos` cuando estén los STL.
//
// Los nombres de material siguen la convención de src/lib/pintura.ts:
//   filamento       pieza entera, color elegido o color único
//   filamento-1..3  partes de una combinación fija
//   luz             parte que brilla (lámpara)
//
// Uso: npm run modelos:prueba

import { rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escribirGLB } from "./lib/glb.mjs";

const DESTINO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "models");
const TAU = Math.PI * 2;
const GRADOS = Math.PI / 180;

// --- Constructores de mallas (todo en milímetros, Y hacia arriba) -----------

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
  /** Inclina alrededor del eje X (ángulo en radianes). */
  rotarX(angulo) {
    const c = Math.cos(angulo), s = Math.sin(angulo);
    for (let i = 0; i < this.t.length; i += 3) {
      const y = this.t[i + 1], z = this.t[i + 2];
      this.t[i + 1] = y * c - z * s;
      this.t[i + 2] = y * s + z * c;
    }
    return this;
  }
  enMetros() {
    return Float32Array.from(this.t, (v) => v / 1000);
  }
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

/** Extruye un contorno convexo del plano XZ hacia arriba, con bisel arriba y abajo. */
function extruir(contorno, alto, bisel = 0) {
  const m = new Malla();
  const centro = contorno.reduce(([x, z], [px, pz]) => [x + px, z + pz], [0, 0]).map((v) => v / contorno.length);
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
  const cero = (r) => r < 1e-6;
  const punto = ([r, y], s) => {
    const a = (s / segmentos) * TAU;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  for (let p = 0; p < perfil.length - 1; p++) {
    for (let s = 0; s < segmentos; s++) {
      const a = punto(perfil[p], s), b = punto(perfil[p + 1], s);
      const c = punto(perfil[p + 1], s + 1), d = punto(perfil[p], s + 1);
      if (cero(perfil[p][0])) m.tri(a, b, c);
      else if (cero(perfil[p + 1][0])) m.tri(a, b, d);
      else m.quad(a, b, c, d);
    }
  }
  return m;
}

/** Arco de elipse como puntos de perfil [radio, altura]. Ángulos en grados. */
function elipse(radio, semialto, centroY, desde, hasta, pasos = 16) {
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const a = (desde + ((hasta - desde) * i) / pasos) * GRADOS;
    return [Math.max(0, Math.cos(a) * radio), centroY + Math.sin(a) * semialto];
  });
}

function trasladar(malla, desplazamiento) {
  return new Malla().sumar(malla, desplazamiento);
}

/** Esfera de radio `radio` con el centro en `centro`. */
const esfera = (radio, centro, pasos = 12, segmentos = 20) =>
  trasladar(torno(elipse(radio, radio, 0, -90, 90, pasos), segmentos), centro);

/** Cilindro entre dos puntos cualesquiera. */
function tubo([x1, y1, z1], [x2, y2, z2], r, lados = 20) {
  const m = new Malla();
  let dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
  const largo = Math.hypot(dx, dy, dz);
  dx /= largo; dy /= largo; dz /= largo;
  const a = Math.abs(dy) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let ux = dy * a[2] - dz * a[1], uy = dz * a[0] - dx * a[2], uz = dx * a[1] - dy * a[0];
  const lu = Math.hypot(ux, uy, uz);
  ux /= lu; uy /= lu; uz /= lu;
  const vx = uy * dz - uz * dy, vy = uz * dx - ux * dz, vz = ux * dy - uy * dx;
  const en = (x, y, z, i) => {
    const ang = (i / lados) * TAU;
    const c = Math.cos(ang) * r, s = Math.sin(ang) * r;
    return [x + ux * c + vx * s, y + uy * c + vy * s, z + uz * c + vz * s];
  };
  for (let i = 0; i < lados; i++) {
    m.quad(en(x1, y1, z1, i), en(x2, y2, z2, i), en(x2, y2, z2, i + 1), en(x1, y1, z1, i + 1));
    m.tri([x1, y1, z1], en(x1, y1, z1, i + 1), en(x1, y1, z1, i));
    m.tri([x2, y2, z2], en(x2, y2, z2, i), en(x2, y2, z2, i + 1));
  }
  return m;
}

/** Punto de una curva de Bézier cúbica en el plano XY. */
function bezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [0, 1].map(
    (e) => u ** 3 * p0[e] + 3 * u ** 2 * t * p1[e] + 3 * u * t ** 2 * p2[e] + t ** 3 * p3[e],
  );
}

const F = "filamento";

// --- Los ocho productos, al tamaño real (medidas en src/data/tienda.ts) -----

const piezas = {
  // 15 × 15 × 15 cm: base baja y esfera que brilla.
  "lampara-de-luna": () => [
    {
      material: F,
      malla: torno([[0, 0], [54, 0], [56, 4], [56, 14], [50, 20], [44, 20]], 64),
    },
    { material: "luz", malla: torno(elipse(74, 74, 76, -50, 90, 36), 72) },
  ],

  // 10 × 10 × 9 cm: gajos abajo, cáscara arriba y una hojita.
  mandarina: () => [
    { material: "filamento-1", malla: torno(elipse(50, 42, 46, 0, 90, 18), 48) },
    { material: "filamento-2", malla: torno(elipse(48, 44, 46, -90, 0, 18), 48) },
    {
      material: "filamento-3",
      malla: new Malla()
        .sumar(extruir(rectRedondeado(30, 12, 5), 3, 0.8), [9, 85.5, 0])
        .sumar(tubo([0, 84, 0], [0, 88.5, 0], 3.2, 12)),
    },
  ],

  // 12 × 10 × 13 cm: base, columna y almohadilla redonda.
  "soporte-para-reloj": () => [
    {
      material: F,
      malla: new Malla()
        .sumar(extruir(rectRedondeado(120, 100, 10), 10, 2.5))
        .sumar(tubo([0, 8, -8], [0, 112, -8], 21, 28))
        .sumar(torno([[0, 106], [42, 106], [45, 118], [42, 130], [0, 130]], 48), [0, 0, -8]),
    },
  ],

  // 25 × 25 × 23 cm: tres niveles que se achican, con placa en contraste.
  "exhibidor-de-perfumes": () => {
    const chocolate = new Malla();
    const crema = new Malla();
    [[250, 0], [190, 76], [130, 152]].forEach(([lado, y]) => {
      chocolate.sumar(extruir(rectRedondeado(lado, lado, 9), 70, 3), [0, y, 0]);
      crema.sumar(extruir(rectRedondeado(lado - 16, lado - 16, 7), 6, 1.5), [0, y + 70, 0]);
    });
    return [
      { material: "filamento-1", malla: chocolate },
      { material: "filamento-2", malla: crema },
    ];
  },

  // 28 × 18 × 23 cm: cuenco para utensilios, cuello curvo y cabeza.
  "cisne-para-cocina": () => {
    const m = new Malla();
    m.sumar(torno([[0, 0], [72, 0], [88, 36], [90, 100], [84, 108], [76, 102], [76, 36], [0, 14]], 56));
    m.sumar(tubo([-84, 62, 0], [-138, 98, 0], 15, 20));
    m.sumar(esfera(15, [-138, 98, 0]));
    const P = [[56, 96], [135, 100], [40, 168], [96, 206]];
    const PASOS = 18;
    for (let i = 0; i <= PASOS; i++) {
      const t = i / PASOS;
      const [x, y] = bezier(...P, t);
      m.sumar(esfera(24 - 9 * t, [x, y, 0]));
    }
    const [cx, cy] = bezier(...P, 1);
    m.sumar(esfera(17, [cx + 6, cy + 8, 0]));
    m.sumar(tubo([cx + 18, cy + 8, 0], [cx + 40, cy + 3, 0], 6, 14));
    return [{ material: F, malla: m }];
  },

  // 22 × 16 × 27 cm: bandeja con maceta y cactus con dos brazos para colgar.
  "cactus-organizador": () => {
    const cactus = new Malla();
    cactus.sumar(tubo([0, 58, 0], [0, 234, 0], 36, 28));
    cactus.sumar(esfera(36, [0, 234, 0], 14, 28));
    // brazo izquierdo
    cactus.sumar(tubo([-30, 130, 0], [-92, 130, 0], 19, 20)).sumar(esfera(19, [-92, 130, 0]));
    cactus.sumar(tubo([-92, 130, 0], [-92, 190, 0], 19, 20)).sumar(esfera(19, [-92, 190, 0]));
    // brazo derecho
    cactus.sumar(tubo([30, 108, 0], [86, 108, 0], 19, 20)).sumar(esfera(19, [86, 108, 0]));
    cactus.sumar(tubo([86, 108, 0], [86, 164, 0], 19, 20)).sumar(esfera(19, [86, 164, 0]));
    const base = new Malla()
      .sumar(extruir(rectRedondeado(220, 160, 12), 12, 2.5))
      .sumar(torno([[0, 12], [42, 12], [50, 60], [0, 60]], 40));
    return [
      { material: "filamento-1", malla: cactus },
      { material: "filamento-2", malla: base },
    ];
  },

  // 5 × 5 × 15 cm: diez segmentos articulados.
  "choclo-articulado": () => {
    const m = new Malla();
    const radios = [17, 22, 25, 25, 25, 25, 25, 24, 21, 14];
    radios.forEach((r, i) => m.sumar(torno(elipse(r, 7.5, 7.5 + i * 15, -90, 90, 8), 28)));
    return [{ material: F, malla: m }];
  },

  // 10 × 9 × 10 cm: base, respaldo inclinado y tope delantero.
  "soporte-de-celular": () => [
    {
      material: F,
      malla: new Malla()
        .sumar(extruir(rectRedondeado(100, 90, 8), 8, 2))
        .sumar(extruir(rectRedondeado(80, 10, 3), 96, 1.5).rotarX(-15 * GRADOS), [0, 8, -22])
        .sumar(extruir(rectRedondeado(80, 12, 3), 20, 1.5), [0, 8, 30]),
    },
  ],
};

console.log("Modelos de referencia → public/models/");
await rm(DESTINO, { recursive: true, force: true });
for (const [nombre, crear] of Object.entries(piezas)) {
  const partes = crear().map(({ material, malla }) => ({ material, pos: malla.enMetros() }));
  await escribirGLB(partes, path.join(DESTINO, `${nombre}.glb`), nombre);
}
console.log("Listo. Para las portadas: npm run posters");
