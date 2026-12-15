"use client";

// Vista previa de un STL en el panel: para revisar que el archivo subido es el que corresponde.
import { useEffect, useRef, useState } from "react";
import { bajarArchivo, type ArchivoSTL } from "@/lib/panel/stl";

export function VistaSTL({ archivo }: { archivo: ArchivoSTL }) {
  const caja = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");
  const [medidas, setMedidas] = useState("");

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    let vivo = true;
    let limpiar = () => {};

    (async () => {
      const [THREE, { STLLoader }, { OrbitControls }, blob] = await Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/STLLoader.js"),
        import("three/examples/jsm/controls/OrbitControls.js"),
        bajarArchivo(archivo),
      ]);
      if (!vivo) return;
      const geometria = new STLLoader().parse(await blob.arrayBuffer());
      if (!vivo) return;
      // Los STL de impresión vienen en milímetros y con Z hacia arriba.
      geometria.rotateX(-Math.PI / 2);
      geometria.computeBoundingBox();
      const caja3 = geometria.boundingBox!;
      const tam = caja3.getSize(new THREE.Vector3());
      setMedidas(
        `${[tam.x, tam.z, tam.y].map((n) => (n / 10).toLocaleString("es-AR", { maximumFractionDigits: 1 })).join(" × ")} cm`,
      );
      const centro = caja3.getCenter(new THREE.Vector3());
      geometria.translate(-centro.x, -caja3.min.y, -centro.z);
      // Muchos STL traen las normales en cero: se calculan de nuevo (caras planas).
      geometria.deleteAttribute("normal");
      geometria.computeVertexNormals();

      const escena = new THREE.Scene();
      const pieza = new THREE.Mesh(
        geometria,
        new THREE.MeshStandardMaterial({ color: 0xd9d4cc, roughness: 0.55, metalness: 0.05 }),
      );
      escena.add(pieza);
      escena.add(new THREE.HemisphereLight(0xffffff, 0x444444, 1.6));
      const sol = new THREE.DirectionalLight(0xffffff, 2.2);
      sol.position.set(1, 2, 1.5);
      escena.add(sol);
      const radio = Math.max(tam.x, tam.y, tam.z);
      const piso = new THREE.GridHelper(radio * 2.2, 22, 0x555555, 0x333333);
      escena.add(piso);

      const camara = new THREE.PerspectiveCamera(35, 1, radio / 100, radio * 50);
      camara.position.set(radio * 1.7, radio * 1.4, radio * 2.1);
      const pintor = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      pintor.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      el.append(pintor.domElement);
      pintor.domElement.style.touchAction = "none";

      const controles = new OrbitControls(camara, pintor.domElement);
      controles.target.set(0, tam.y / 2, 0);
      controles.enableDamping = true;
      controles.autoRotate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      controles.autoRotateSpeed = 1.5;
      controles.addEventListener("start", () => (controles.autoRotate = false));

      const medir = () => {
        const { width, height } = el.getBoundingClientRect();
        pintor.setSize(width, height);
        camara.aspect = width / Math.max(1, height);
        camara.updateProjectionMatrix();
      };
      medir();
      const observador = new ResizeObserver(medir);
      observador.observe(el);
      pintor.setAnimationLoop(() => {
        controles.update();
        pintor.render(escena, camara);
      });
      setEstado("listo");

      limpiar = () => {
        observador.disconnect();
        pintor.setAnimationLoop(null);
        controles.dispose();
        geometria.dispose();
        pintor.dispose();
        pintor.domElement.remove();
      };
    })().catch(() => vivo && setEstado("error"));

    return () => {
      vivo = false;
      limpiar();
    };
  }, [archivo]);

  return (
    <div className="relative">
      <div ref={caja} className="aspect-square w-full overflow-hidden rounded-xl bg-fondo" />
      {estado === "cargando" && (
        <div aria-busy="true" className="absolute inset-0 grid place-items-center text-tinta-2">
          <span className="size-8 animate-spin rounded-full border-2 border-linea border-t-tinta" />
        </div>
      )}
      {estado === "error" && (
        <p role="alert" className="absolute inset-0 grid place-items-center p-6 text-center text-tinta-2">
          No se pudo mostrar este archivo. Igual se puede descargar.
        </p>
      )}
      {medidas && <p className="mt-2 text-[0.875rem] text-tinta-2">Tamaño: {medidas} (si el archivo está en mm)</p>}
    </div>
  );
}
