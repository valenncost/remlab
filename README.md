# REMLAB · tienda online

Tienda de impresiones 3D de REMLAB (remlab3d.com). Next.js (App Router) + TypeScript + Tailwind, con visor 3D, cambio de color en vivo y realidad aumentada.

## Cambiar productos y datos del negocio

**Todo está en un solo archivo: [`src/data/tienda.ts`](src/data/tienda.ts).**

- `negocio`: WhatsApp, Instagram, mail, atención, envíos, retiro, medios de pago, cambios y datos de personalizados.
- `retiroDireccionPrivada`: la dirección exacta de retiro. **No se muestra en la web**; es para la confirmación del pedido. Ningún componente la importa.
- `filamentos`: los colores disponibles.
- `productos`: la lista de piezas. Cada una tiene nombre, categoría, precio, colores, medidas (en cm), disponibilidad, demora, descripción, si es pieza estrella y su modelo 3D.
- `modelosProvisorios`: mientras sea `true`, cada producto avisa que su modelo 3D es de referencia. Pasalo a `false` cuando estén los STL reales.

### Cómo se cargan los colores de un producto

- `colorModo: "elegir"` con varios colores: aparece el selector y el modelo 3D cambia en vivo.
- `colorModo: "fijo"`: un solo color o una combinación única; se muestran como dato, sin selector. En las combinaciones, cada parte del modelo se pinta con un color, en el orden de `colores`.
- `opcion`: una elección extra que no es de color (hoy, luz cálida o fría de la lámpara).

Después de cambiar los **colores** de un producto, corré `npm run posters` para regenerar sus portadas.

## Fotos de los productos

Las fotos originales están en `material/fotos/` (no se suben a GitHub). Para la web se usan versiones livianas en `public/fotos/`.

1. Qué foto va con qué producto, y en qué orden, está en [`scripts/fotos-mapa.json`](scripts/fotos-mapa.json). La primera de cada lista es la que se ve en el catálogo.
2. Corré `npm run fotos`: arma `public/fotos/<slug>-1.webp`, `-2.webp`… y sus miniaturas. Los GIF quedan animados.
3. En `tienda.ts`, poné en `fotos` la cantidad de fotos de ese producto.

### Productos que faltan completar

Hay 19 productos que se sumaron a partir de las fotos (están al final de la lista, bajo el cartel "PRODUCTOS SUMADOS DESDE LAS FOTOS"). Tienen nombre, descripción y fotos, pero **les falta precio, colores, medidas, disponibilidad y demora**. En la página, cada dato que falta aparece marcado "A confirmar". Mientras `precio` sea `null`, el botón abre WhatsApp en vez de sumar al carrito. Al cargarle el precio, el producto pasa a venderse como los demás.

## Navidad

La sección de Navidad (página `/navidad`, bloque en el inicio y link del menú) se maneja desde [`src/data/navidad.ts`](src/data/navidad.ts): `activa: false` la saca de los tres lados. Solo muestra piezas visibles en el panel.

## Modelos 3D

| Comando | Qué hace |
|---|---|
| `npm run modelos` | Convierte los STL de `modelos-stl/` a GLB comprimido y genera las portadas |
| `npm run posters` | Solo regenera las portadas |
| `npm run modelos:fotos` | Vuelve a crear los modelos hechos a partir de las fotos (`scripts/modelos-3d/`) |

Para cargar un modelo real:

1. Guardá el STL en `modelos-stl/` con el slug del producto como nombre, por ejemplo `lampara-de-luna.stl`.
2. Corré `npm run modelos`. Queda en `public/models/lampara-de-luna.glb`, a tamaño real y con el material `filamento` (el que cambia de color).
3. En `tienda.ts`, el campo `modelo` del producto tiene que ser `"/models/lampara-de-luna.glb"`.

Los productos con **combinación fija de colores** (mandarina, exhibidor de perfumes, cactus) y la **lámpara** necesitan un modelo con varias partes, cada una con su material (`filamento-1`, `filamento-2`, `filamento-3`; `luz` para la parte que brilla). Un STL suelto es de una sola pieza: para esos casos hay que exportar cada parte por separado o pasarme los modelos para armarlos.

Las portadas se generan con el Chrome o Edge instalado en tu compu.

## Estructura

```
src/data/tienda.ts        datos (lo único que hay que editar a diario)
src/app/                  páginas: inicio, catalogo, producto/[slug], personalizados, carrito
src/components/inicio/    la impresora 3D que imprime con el scroll
src/components/visor/     visor 3D (model-viewer), selector de color y de opción
src/components/producto/  tarjetas, catálogo con filtros, ficha de producto
src/components/carrito/   carrito (se guarda en el navegador)
src/lib/                  carrito, mensajes de WhatsApp, formato de precios, pintura del modelo
scripts/                  conversión STL → GLB y portadas
public/models|posters     modelos y portadas
```

## Más

- [`DEPLOY.md`](DEPLOY.md): cómo subirla a Hostinger.
- [`DESIGN.md`](DESIGN.md): colores, tipografías y reglas de diseño.
- [`PRODUCT.md`](PRODUCT.md): identidad y contexto de la marca.
- Logo: es el real, recortado de los PNG del cliente y con fondo transparente (`public/marca/remlab-horizontal.webp`, `public/marca/rl.webp`, `src/app/icon.png`). Si llega en vectores (SVG), se reemplazan esos archivos.
- Inicio: la impresora fabrica el logo "RL" en 3D. El contorno de las letras está en `src/components/inicio/logo-contorno.ts` (trazado del PNG del logo); si el logo cambia, hay que volver a trazarlo.
- `material/` guarda las fotos originales del cliente. No se sube a GitHub (está en `.gitignore`).

## Etapa 2 (pendiente)

Pago con Mercado Pago. Hoy el carrito termina en un mensaje de WhatsApp con el pedido armado (con envío o retiro). La confirmación con la dirección de retiro también queda para esa etapa.

## Panel

La tienda tiene un panel en `/panel` para manejar pedidos, productos, clientes y datos del negocio. Cómo funciona, cómo se conecta a la base de datos y cómo se prueba: ver `PANEL.md`.
