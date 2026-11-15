# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS. Visor 3D con `<model-viewer>` de Google (rotación táctil, zoom, AR en celulares) y three.js para la impresora del inicio. Deploy en Hostinger plan Business como app Node.js desde GitHub.

## Users

- **Público general (principal):** personas que compran para sí mismas o para regalar: decoración, lámparas, escritorio y oficina, fidgets y juguetes. Llegan sobre todo desde el celular (Instagram / WhatsApp) y quieren ver la pieza antes de comprar.
- **Empresas y eventos** y **piezas técnicas:** pedidos personalizados por cantidad o a medida (se confirmó que hacen llaveros, vasos, soportes para celulares y más).

## Product Purpose

Tienda online de REMLAB (remlab3d.com), un emprendimiento de impresión 3D que comenzó en 2025. Vende piezas en stock y a pedido, y piezas personalizadas, con envío y retiro en persona. El éxito es que la persona vea la pieza en 3D, elija color cuando se puede, la agregue al carrito y termine el pedido por WhatsApp, o que arme un pedido personalizado que termine en WhatsApp.

## Positioning

La pieza se puede girar, acercar, cambiar de color en vivo (en los productos con varios colores) y ver en realidad aumentada en tu propio espacio antes de comprarla.

## Operating Context

- Precios en pesos argentinos (ARS).
- Atención por WhatsApp, 24 hs. Presencia en Instagram (@remlab.bb).
- Envíos por Vía Cargo en la ciudad, ciudades cercanas y otras provincias; el costo depende de la distancia y se coordina por WhatsApp. Retiro en persona en Bosque Alto, gratis.
- Pagos: Mercado Pago, transferencia y efectivo (efectivo solo para retiro en persona).
- Uso mayoritariamente móvil; el 3D tiene que andar fluido en celulares.
- Etapa 1: catálogo, producto, personalizados, carrito guardado en el navegador. Etapa 2 (hecha, falta conectar la base): panel en `/panel` con pedidos, productos, clientes y ajustes, sobre Supabase; el carrito guarda el pedido y lo confirma por WhatsApp. Etapa 3: pago con Mercado Pago.

## Capabilities and Constraints

- Páginas de etapa 1: Inicio (con Nosotros y Envíos), Catálogo (filtros por categoría), Producto, Personalizados, Carrito.
- Categorías con productos: Lámparas, Decoración, Escritorio y oficina, Fidgets y juguetes.
- Los productos y datos del negocio se editan desde el panel y viven en la base de datos; `src/data/tienda.ts` queda como carga inicial y respaldo (ver `PANEL.md`).
- Selector de color que cambia el modelo en vivo solo en los productos con varios colores a elegir. Combinaciones fijas y colores únicos se muestran como dato.
- **La dirección exacta de retiro no se muestra en la web pública**: solo "Retiro en Bosque Alto"; la dirección se pasa en la confirmación del pedido cuando el cliente elige retiro.
- Las fotos mandan: el catálogo y la ficha de cada producto muestran fotos reales. El modelo 3D queda como una vista más en los 8 productos que lo tienen (y es donde se ve el cambio de color y de luz).
- El dueño pidió (2026-11-11) usar todas las fotos que pasó y sumar al catálogo también los productos que no estaban en la lista con datos. Esos 19 productos tienen nombre y descripción escritos a partir de las fotos y **precio a consultar**: no se inventaron precios, medidas, colores ni demoras.
- **Pendiente:** precio, colores, medidas y demora de esos 19 productos; STL reales (hoy hay modelos 3D de referencia); videos; logo en vectores. Varias fotos son imágenes de promoción de los diseñadores originales de los modelos (con sus marcas a la vista), no fotos propias: el dueño fue avisado y decidió usarlas.

## Brand Commitments

- Nombre: REMLAB. Dominio: remlab3d.com.
- Colores de marca: **rojo y negro**. No usar azul como color de marca.
- Frase: "Tus ideas en otra dimensión".
- Logo: monograma "RL" en itálica, con la R roja y la L blanca (y acentos azules propios del logo), más la versión horizontal "RL | REMLAB". Se usan los PNG reales del cliente, recortados con fondo transparente; todavía no hay versión vectorial.
- El inicio muestra una impresora fabricando ese logo en 3D; los productos se muestran más abajo (pedido del dueño el 2026-11-11).
- Estética pedida: oscura, tecnológica. Nivel de tienda internacional.
- Idioma: español rioplatense (voseo).
- "Nosotros": una frase corta, sin inventar historia, números ni valores: "Somos un emprendimiento de impresión 3D que comenzó en 2025."

## Evidence on Hand

- Datos reales del negocio y los 8 productos, cargados el 2026-11-11.
- No hay fotos de producto, STL, videos, reseñas ni cifras de ventas. No inventar ninguno.

## Product Principles

1. La pieza es la protagonista: el 3D interactivo reemplaza a la foto y la interfaz se corre a un costado.
2. Celular primero: todo lo que se ve y se toca tiene que andar fluido en un teléfono de gama media.
3. Todo camino termina en una acción clara: agregar al carrito o abrir WhatsApp con el mensaje ya armado.
4. Los datos se cambian en un solo lugar: el dueño reemplaza productos y datos del negocio sin tocar componentes.
5. Nada inventado como real: lo provisorio se marca como provisorio hasta que lleguen los datos reales.
