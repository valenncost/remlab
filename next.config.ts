import type { NextConfig } from "next";

// Fotos, modelos 3D y logo: el navegador los guarda un día y, pasado ese día, sigue mostrando
// la copia guardada mientras busca la nueva en segundo plano. Así una foto cambiada con el
// mismo nombre se actualiza sola, sin frenar la carga.
const CACHE_ARCHIVOS = "public, max-age=86400, stale-while-revalidate=2592000";
// El decodificador Draco no cambia: un mes.
const CACHE_FIJO = "public, max-age=2592000, stale-while-revalidate=31536000";

// La tienda se compila con webpack (ver los scripts de package.json), no con Turbopack:
// en el servidor de Hostinger, Turbopack no puede levantar el proceso aparte que usa
// para los estilos y el deploy falla. Detalle en DEPLOY.md.
const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [
      ...["fotos", "posters", "models", "marca"].map((carpeta) => ({
        source: `/${carpeta}/:archivo*`,
        headers: [{ key: "Cache-Control", value: CACHE_ARCHIVOS }],
      })),
      { source: "/draco/:archivo*", headers: [{ key: "Cache-Control", value: CACHE_FIJO }] },
      { source: "/og.jpg", headers: [{ key: "Cache-Control", value: CACHE_ARCHIVOS }] },
    ];
  },
};

export default nextConfig;
