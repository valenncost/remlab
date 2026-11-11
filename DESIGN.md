# Sistema visual de REMLAB

Cómo se ve y se mueve la tienda, y por qué. Los valores viven en `src/app/globals.css` (bloque `@theme`); este documento explica las decisiones.

## La idea

**El taller de noche.** La tienda es el lugar donde está la impresora: fondo casi negro, la máquina iluminada de rojo por un lado y de azul por el otro (los colores del logo), y la pieza como único objeto con color propio. En el inicio hay una impresora 3D de verdad en pantalla, y el scroll la hace imprimir una pieza capa por capa, en cámara rápida.

Lo que se evita a propósito: brillos de neón, degradés en el texto, tarjetas con ícono + título + texto, y efectos que no muestran el producto.

## Color

| Token | Valor | Uso |
|---|---|---|
| `fondo` | `#090a0c` | Fondo de toda la tienda |
| `panel` | `#101216` | Superficies: visor, tarjetas, resumen, pie |
| `panel-alto` | `#171a1f` | Panel al pasar el mouse |
| `linea` | `#272b32` | Divisores y bordes de campos |
| `tinta` | `#f2f0ea` | Texto principal (blanco cálido, como PLA natural) |
| `tinta-2` | `#a9adb5` | Texto secundario (contraste 8:1 sobre el fondo) |
| `rojo` | `#e5262b` | **La acción principal**: comprar, pedir, enviar |
| `rojo-vivo` | `#f4393e` | Rojo al pasar el mouse y mensajes de error |
| `azul` | `#2f6bff` | Luz de la escena, selección de texto |
| `azul-claro` | `#86abff` | Foco del teclado, progreso de la impresión |

Reglas:

- El rojo es solo para la acción principal de cada pantalla. Una por pantalla.
- El resto del color en pantalla es filamento: cada tono que se ve es un color que se puede elegir.
- El estado se distingue por una marca, no por un color: punto lleno = en stock, aro vacío = a pedido.
- Sin violeta: el rojo y el azul nunca se mezclan en un degradé.

## Tipografía

- **Archivo** (variable, con eje de ancho). Títulos en ancho 122 % y peso 800: se leen como la chapa de una máquina. Texto corriente en ancho normal.
- **Martian Mono**, solo para datos y medidas: número de capa, reloj de impresión, código de catálogo (RL-001), pasos numerados. Nunca como adorno.

Escala: `titular-xl` (hasta 96 px, títulos de página), `titular-l` (hasta 60 px, secciones y nombre de producto), `titular-m` (hasta 36 px). Texto corriente 16 a 18 px. Los títulos no pasan de unas 13 letras por línea.

## Forma y espacio

- Radios: 8 px en botones y campos, 16 px en paneles, círculo completo solo en muestras de color y filtros.
- Bordes de 1,5 px hechos con sombra interior; sin sombras difusas debajo de los paneles.
- Un solo ancho de contenido (`.ancho`, 1360 px) con el mismo margen a izquierda y derecha.
- Zonas táctiles de 44 px como mínimo.

## Las piezas

- El modelo 3D reemplaza a la foto. Flota sobre un panel oscuro con un halo suave detrás.
- En tarjetas, la pieza gira solo cuando el mouse está encima (o, en celular, cuando la tarjeta está bien a la vista). Nunca giran todas a la vez.
- En la página de producto se gira con el dedo, se acerca con pellizco y el selector de color la pinta en vivo.
- Antes de que cargue el 3D se ve una portada liviana en el mismo encuadre y color.

## Movimiento

- **El momento de la tienda es la impresión con scroll.** El resto del movimiento es discreto.
- Curva de salida `cubic-bezier(0.23, 1, 0.32, 1)` para todo lo que entra o responde; nunca `ease-in`.
- Botones: se achican a 0,97 al apretar (160 ms). Las interacciones de interfaz duran menos de 300 ms.
- El texto del inicio entra una sola vez al cargar, escalonado. Nada aparece con fundido al scrollear.
- Efectos de hover solo en dispositivos con mouse.
- Con "reducir movimiento" activado: la impresora queda quieta con la pieza terminada, las piezas no giran solas y las entradas pasan a ser un fundido.

## Voz

Español rioplatense, de vos. Frases cortas que dicen qué es la pieza y qué hace. Los botones nombran la acción ("Agregar al carrito", "Pedir una pieza a medida"). Los errores dicen qué falta y cómo seguir. Nada inventado: sin reseñas, cifras ni clientes que no existan.
