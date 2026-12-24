# Sistema visual de REMLAB

Cómo se ve y se mueve la tienda, y por qué. Los valores viven en `src/app/globals.css` (bloque `@theme`); este documento explica las decisiones.

## La idea

**El taller de noche.** La tienda es el lugar donde está la impresora: fondo casi negro, la máquina bajo un foco de taller, con luz roja de un lado, y la pieza como único objeto con color propio.

**El inicio fabrica la marca.** Hay una impresora 3D en pantalla, inspirada en la que usa REMLAB (una Snapmaker U1): un gabinete blanco de bordes redondeados, con marco negro, puerta de vidrio y tapa abierta arriba, con cuatro cabezales que se intercambian, cuatro bobinas a los costados y la cama que baja a medida que crece la pieza. No lleva la marca del fabricante. El scroll la hace imprimir el logo "RL" de REMLAB capa por capa: la R en rojo y la L en blanco, como en el logo. En equipos sin placa de video se muestra una foto de esa misma escena (`public/marca/impresora-compu.webp` e `impresora-celu.webp`): si cambia la impresora, hay que sacarlas de nuevo. Al terminar, el logo se despega de la cama y se puede girar. Los productos vienen después, más abajo.

Reglas de esa escena:

- La cámara casi no gira: se acerca despacio, como en un timelapse.
- La pieza crece de a una capa (72 capas de 1 mm); la capa recién puesta se ve más viva.
- El cambio de color es real: el carro imprime la R con el cabezal rojo, lo deja en su lugar, toma el blanco e imprime la L. Cada cabezal lleva una franja con el color de su filamento.
- El tablero y la pantalla de la impresora muestran lo que realmente se ve (capa y porcentaje). No hay tiempos ni medidas inventadas.
- El recorrido dura dos pantallas y media de scroll, no más.

Marca: **rojo y negro**. La interfaz no usa azul; el único azul que aparece es el de los acentos del propio logo.

Lo que se evita a propósito: brillos de neón, degradés en el texto, tarjetas con ícono + título + texto, y efectos que no muestran el producto.

## Color

| Token | Valor | Uso |
|---|---|---|
| `fondo` | `#090a0c` | Fondo de toda la tienda (negro) |
| `panel` | `#101216` | Superficies: visor, tarjetas, resumen, pie |
| `panel-alto` | `#171a1f` | Panel al pasar el mouse |
| `linea` | `#272b32` | Divisores y bordes de campos |
| `tinta` | `#f2f0ea` | Texto principal (blanco cálido, como PLA natural) |
| `tinta-2` | `#a9adb5` | Texto secundario (contraste 8:1 sobre el fondo) |
| `rojo` | `#e5262b` | **La acción principal**: comprar, pedir, enviar; la selección de texto |
| `rojo-vivo` | `#f4393e` | Rojo al pasar el mouse, errores, cursor de los campos y avance de la impresión |

Reglas:

- El rojo es para la acción principal de cada pantalla (una por pantalla) y para acentos de marca sobre el negro: la segunda mitad de algunos títulos ("La imprimimos", "La hacemos"), el destello de los separadores, el borde de la tarjeta al pasar el mouse y parte de los puntos del fondo.
- El resto del color en pantalla es filamento: cada tono que se ve es un color real de un producto.
- El foco del teclado es un aro blanco cálido.
- El estado se distingue por una marca, no por un color: punto lleno = hay en stock, aro vacío = solo a pedido.

## Tipografía

- **Archivo** (variable, con eje de ancho). Títulos en ancho 122 % y peso 800: se leen como la chapa de una máquina. Texto corriente en ancho normal.
- **Martian Mono**, solo para datos: número de capa, reloj de impresión, categoría de la pieza, pasos numerados. Nunca como adorno.

Escala: `titular-xl` (hasta 96 px, títulos de página), `titular-l` (hasta 60 px, secciones y nombre de producto), `titular-m` (hasta 36 px). Texto corriente 16 a 18 px.

## Forma y espacio

- Radios: 8 px en botones y campos, 16 px en paneles, círculo completo solo en muestras de color y filtros.
- Bordes de 1,5 px hechos con sombra interior; sin sombras difusas debajo de los paneles. La única excepción es la tarjeta de producto al pasar el mouse: borde rojo y un resplandor rojo debajo.
- Un solo ancho de contenido (`.ancho`, 1360 px) con el mismo margen a izquierda y derecha.
- Zonas táctiles de 44 px como mínimo.

## Las piezas

- El modelo 3D reemplaza a la foto. Flota sobre un panel oscuro con un halo suave detrás.
- En tarjetas, la pieza gira solo cuando el mouse está encima (o, en celular, cuando la tarjeta está bien a la vista). Nunca giran todas a la vez.
- En la página de producto se gira con el dedo, se acerca con pellizco y, si el producto tiene varios colores, el selector la pinta en vivo. La lámpara cambia entre luz cálida y fría.
- Productos de un solo color o con combinación fija muestran los colores como dato, sin selector.
- Antes de que cargue el 3D se ve una portada liviana en el mismo encuadre y color.

## Movimiento

- **El momento de la tienda es la impresión con scroll.** El resto del movimiento acompaña sin competir.
- **El fondo negro está vivo** (pedido el 2026-11-12; `FondoVivo` + `fondo-vivo.ts`): detrás de todo el contenido flotan puntitos blancos y rojos, y algunas cruces chicas como marcas de calibración. Con mouse, los que rodean al cursor se corren, se encienden y se unen con líneas rojas, y un resplandor rojo sigue al cursor; el campo entero acompaña apenas al cursor y al scroll. Dos luces grandes (una roja, una blanca) derivan muy despacio. En celular los puntos flotan y titilan, sin cursor.
- **Viaje entre estrellas al cambiar de sección** (pedido el 2026-12-22; `ViajeEstelar`): el negro con estrellas tapa la sección donde estabas, recién ahí se navega, y la nueva aparece cuando el viaje termina (nunca antes). Medio segundo en total. No sale en los filtros del catálogo, con "reducir movimiento", sin placa de video ni con el fondo en "quieto".
- El fondo no se dibuja mientras la impresora del inicio ocupa la pantalla (esa sección tiene fondo propio) ni durante el scroll, y sin cursor moviéndose dibuja la mitad de los cuadros. Es un lienzo 2D con pocas formas y a baja resolución: no usa WebGL ni desenfoques.
- El fondo se regula solo: si la compu no llega a 45 cuadros por segundo de forma sostenida baja a "liviano" (la mitad de los puntos, luces fijas, sin resplandor del cursor) y, si sigue lento, a "quieto" (puntos fijos). El nivel se recuerda mientras dure la visita. Si ni con el fondo quieto mejoran los cuadros, el límite lo pone el navegador o la pantalla (ahorro de energía, 30 Hz) y el fondo vuelve a completo; la impresora del inicio hace lo mismo con su resolución.
- Para ver cómo va en una compu o celular: agregar `?medir` a cualquier dirección (por ejemplo `remlab3d.com/catalogo?medir`). Muestra los cuadros por segundo reales y el nivel del fondo.
- Los separadores entre secciones (`.divisor`) son una línea por la que pasa un destello rojo de 3 px con el centro casi blanco, cada 2,6 segundos, como el pico recorriendo una capa. Tiene que notarse que separa.
- Curva de salida `cubic-bezier(0.23, 1, 0.32, 1)` para todo lo que entra o responde; nunca `ease-in`.
- Botones: se achican a 0,97 al apretar (160 ms). Las interacciones de interfaz duran menos de 300 ms.
- El texto del inicio entra una sola vez al cargar, escalonado. Nada aparece con fundido al scrollear.
- Efectos de hover solo en dispositivos con mouse.
- Con "reducir movimiento" activado: la impresora queda quieta con la pieza terminada, las piezas no giran solas, las entradas pasan a ser un fundido y el fondo queda fijo (puntos quietos, sin resplandor ni destellos).

## Navidad (`/navidad`)

Es de temporada: se prende y se apaga desde `src/data/navidad.ts`, donde también está qué piezas van.

- **La idea es la misma del inicio:** el pico imprime un arbolito capa por capa con el scroll. Al terminar sube el cabezal, se cuelgan las bolas, se prenden las luces y la nieve se queda en las ramas. El árbol, los regalos y la nieve están hechos por código (`escena-arbol.ts`): no usan los archivos de ningún producto.
- **No cambia la identidad:** fondo negro, rojo para la acción y la segunda mitad del título. El verde, el dorado y el blanco son filamento; la luz cálida sale solo de las luces del árbol.
- En el inicio va el mismo árbol en un bloque sin fijar. Las dos escenas 3D nunca quedan prendidas a la vez: cada una existe solo cerca de la pantalla.
- **Las piezas giran 360° en video** (`public/vueltas/<slug>.mp4`, con su primer cuadro en `.webp`; lista en `src/data/vueltas.ts`) en el catálogo, el inicio, Navidad y la ficha, donde también se arrastran para girar. Las que tienen archivo del cliente salen de ese archivo; se usa video y no el modelo 3D para no publicar los archivos de los autores. Las demás se modelaron a partir de sus fotos (`scripts/modelos-3d/`) y se rehacen cuando llega el archivo. Giran solo mientras están a la vista.
- Sin placa de video va una foto de la escena (`arbol-compu.webp` y `arbol-celu.webp`): si cambia la escena, hay que sacarlas de nuevo. Con "reducir movimiento", el árbol aparece terminado y las piezas quietas.

## Voz

Español rioplatense, de vos. Frases cortas que dicen qué es la pieza y qué hace. Los botones nombran la acción ("Agregar al carrito", "Pedir una pieza a medida"). Los errores dicen qué falta y cómo seguir. Nada inventado: sin reseñas, cifras ni clientes que no existan.

## El panel (`/panel`)

El panel es una herramienta de trabajo, no una vidriera: manda la claridad. Usa los mismos colores, tipografía y radios que la tienda, pero sin fondo animado, sin la impresora y sin títulos gigantes.

- **Estructura:** menú fijo a la izquierda en compu; en celular, barra de abajo con las cinco secciones (se llega con el pulgar) y una barra de arriba con el logo.
- **Color:** el rojo sigue siendo la acción principal de cada pantalla y lo que pide atención (pedidos nuevos). Se suman dos colores que la tienda pública no usa: verde `ok` (cobrado, entregado, visible) y ámbar `aviso` (sin cobrar, imprimiendo, sin precio). Cada estado lleva además su texto: nunca se distingue solo por color.
- **Listas en vez de tablas:** cada pedido, pieza o cliente es una fila que en celular se acomoda en dos renglones. Nada tiene scroll horizontal.
- **Guardar:** los cambios rápidos (precio, visible, estrella, estado, cobro) se guardan al instante y avisan abajo a la derecha. Los formularios largos (pieza, datos del negocio) tienen una barra de guardado siempre a la vista, y el navegador avisa si se sale con cambios sin guardar.
- **Borrar:** siempre pide confirmación en una ventana, dice qué se pierde y ofrece la alternativa menos drástica (ocultar una pieza, cancelar un pedido).
- **Sin precarga:** los links del panel no precargan las otras pantallas (`prefetch={false}`): son muchas y no hace falta.
