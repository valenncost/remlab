// Punto de entrada para empaquetar la impresora del inicio en un solo archivo,
// que usa la vista previa (scripts/armar-vista-previa.mjs).
import { crearEscena } from "../src/components/inicio/escena-impresora";

(window as unknown as { RemlabEscena: unknown }).RemlabEscena = { crearEscena };
