# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Elegido por el dueño: Next.js (App Router) + TypeScript + Tailwind CSS. Visor 3D con `<model-viewer>` de Google (rotación táctil, zoom, AR en celulares). Deploy en Hostinger plan Business como app Node.js desde GitHub.

## Users

- **Público general (principal):** personas en Argentina que compran para sí mismas o para regalar: decoración, fidgets y juguetes, llaveros, lámparas, accesorios de escritorio. Llegan sobre todo desde el celular (Instagram / WhatsApp) y quieren ver la pieza antes de comprar.
- **Empresas y eventos:** pedidos por cantidad: merchandising, souvenirs, regalos corporativos.
- **Piezas técnicas:** makers y talleres que necesitan repuestos, prototipos o piezas funcionales a medida.

## Product Purpose

Tienda online de REMLAB (remlab3d.com), un emprendimiento de impresión 3D. Vende piezas en stock y piezas personalizadas, con envío a domicilio a todo el país. El éxito es que el visitante vea la pieza en 3D, elija color, la agregue al carrito, o que arme un pedido personalizado que termine en una conversación de WhatsApp.

## Positioning

La pieza se puede girar, acercar, cambiar de color de filamento en vivo y ver en realidad aumentada en tu propio espacio antes de comprarla. Además de catálogo en stock, REMLAB fabrica a pedido a partir de una idea o una foto de referencia.

## Operating Context

- Mercado: Argentina, precios en pesos argentinos (ARS), envíos a domicilio a todo el país.
- Canal de contacto y cierre de pedidos personalizados: WhatsApp. Presencia en Instagram.
- Uso mayoritariamente móvil; el 3D tiene que andar fluido en celulares.
- Etapa 1: catálogo, producto, personalizados, carrito guardado en el navegador. Etapa 2: pago con Mercado Pago.

## Capabilities and Constraints

- Páginas de etapa 1: Inicio, Catálogo (filtros por categoría), Producto (visor 3D, selector de color en vivo, AR, precio, stock, agregar al carrito), Personalizados (formulario idea + foto que termina en mensaje armado a WhatsApp), Carrito (localStorage).
- Categorías: Decoración, Lámparas, Fidgets y juguetes, Llaveros, Escritorio y oficina, Regalos.
- Cada producto: nombre, categoría, precio, colores, medidas, en stock / a pedido, demora, descripción, pieza estrella, modelo 3D.
- Todos los productos y los datos del negocio (WhatsApp, Instagram, envíos, medios de pago) viven en un solo archivo de datos, fácil de reemplazar.
- Modelos 3D en GLB comprimido; se cargan solo cuando entran en pantalla. Script STL → GLB con gltf-transform.
- **Sin decidir / provisorio:** productos y precios son de prueba; WhatsApp, Instagram, zonas de envío y medios de pago son ficticios hasta que el dueño pase los reales; los STL reales todavía no existen (se usa un GLB de prueba).

## Brand Commitments

- Nombre: REMLAB. Dominio: remlab3d.com.
- Logo: monograma "RL" en rojo y azul sobre negro, con "REMLAB" debajo. El archivo real todavía no está disponible: se usa un SVG provisorio que el dueño reemplazará.
- Frase: "Tus ideas en otra dimensión".
- Estética pedida por el dueño: oscura, tecnológica. Nivel de tienda internacional, nada de plantilla genérica.
- Idioma: español rioplatense (voseo).

## Evidence on Hand

- No hay fotos de producto, STL, reseñas, cifras de ventas ni testimonios. No inventar ninguno.
- Productos de prueba definidos por el dueño: fidget hexagonal, cubo infinito, fidget de cadena triangular, fantasma leyendo, llavero carpincho, lámpara luna, señaladores de gatitos (precios inventados, a reemplazar).

## Product Principles

1. La pieza es la protagonista: el 3D interactivo reemplaza a la foto y la interfaz se corre a un costado.
2. Celular primero: todo lo que se ve y se toca tiene que andar fluido en un teléfono de gama media.
3. Todo camino termina en una acción clara: agregar al carrito o abrir WhatsApp con el mensaje ya armado.
4. Los datos se cambian en un solo lugar: el dueño reemplaza productos y datos del negocio sin tocar componentes.
5. Nada inventado como real: lo provisorio se marca como provisorio hasta que lleguen los datos reales.
