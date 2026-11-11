import type { DetailedHTMLProps, HTMLAttributes } from "react";

// Permite escribir <model-viewer> en JSX con sus atributos.
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        [atributo: string]: unknown;
      };
    }
  }
}
