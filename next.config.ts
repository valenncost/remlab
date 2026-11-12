import type { NextConfig } from "next";

// La tienda se compila con webpack (ver los scripts de package.json), no con Turbopack:
// en el servidor de Hostinger, Turbopack no puede levantar el proceso aparte que usa
// para los estilos y el deploy falla. Detalle en DEPLOY.md.
const nextConfig: NextConfig = {
  cacheComponents: true,
};

export default nextConfig;
