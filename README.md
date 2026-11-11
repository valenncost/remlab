# REMLAB · tienda online

Tienda de impresiones 3D de REMLAB (remlab3d.com). Next.js (App Router) + TypeScript + Tailwind, con visor 3D, cambio de color en vivo y realidad aumentada.

## Cambiar productos y datos del negocio

**Todo está en un solo archivo: [`src/data/tienda.ts`](src/data/tienda.ts).**

- `negocio`: WhatsApp, Instagram, zonas de envío, medios de pago.
- `filamentos`: los colores disponibles.
- `productos`: la lista de piezas, cada una con nombre, categorías, precio, colores, medidas, stock, demora, descripción, si es pieza estrella y su modelo 3D.
- `piezaDelInicio`: la pieza que imprime la impresora del inicio.
- `datosDePrueba`: pasalo a `false` cuando cargues los datos reales; saca el aviso del pie de página.

Después de cambiar los **colores** de un producto, corré `npm run posters` para regenerar sus portadas.

## Modelos 3D

| Comando | Qué hace |
|---|---|
| `npm run modelos` | Convierte los STL de `modelos-stl/` a GLB comprimido y genera las portadas |
| `npm run posters` | Solo regenera las portadas (una por pieza y color) |
| `npm run modelos:prueba` | Vuelve a crear los modelos de prueba hechos por código |

Para cargar un modelo real:

1. Guardá el STL en `modelos-stl/` con el slug del producto como nombre, por ejemplo `lampara-luna.stl`.
2. Corré `npm run modelos`. Queda en `public/models/lampara-luna.glb`, a tamaño real y con el material `filamento` (el que cambia de color).
3. En `tienda.ts`, el campo `modelo` del producto tiene que ser `"/models/lampara-luna.glb"`.

Las portadas se generan con el Chrome o Edge instalado en tu compu.

## Estructura

```
src/data/tienda.ts        datos (lo único que hay que editar a diario)
src/app/                  páginas: inicio, catalogo, producto/[slug], personalizados, carrito
src/components/inicio/    la impresora 3D que imprime con el scroll
src/components/visor/     visor 3D (model-viewer) y selector de color
src/components/producto/  tarjetas, catálogo con filtros, ficha de producto
src/components/carrito/   carrito (se guarda en el navegador)
src/lib/                  carrito, mensajes de WhatsApp, formato de precios
scripts/                  conversión STL → GLB y portadas
public/models|posters     modelos y portadas
```

## Más

- [`DEPLOY.md`](DEPLOY.md): cómo subirla a Hostinger.
- [`DESIGN.md`](DESIGN.md): colores, tipografías y reglas de diseño.
- [`PRODUCT.md`](PRODUCT.md): identidad y contexto de la marca.
- Logo: el "RL" actual es provisorio. Se reemplaza en `src/components/sitio/Logo.tsx` y `src/app/icon.svg`.

## Etapa 2 (pendiente)

Pago con Mercado Pago. Hoy el carrito termina en un mensaje de WhatsApp con el pedido armado.
