# Panel de REMLAB

El panel está en `/panel` (por ejemplo `https://remlab3d.com/panel`). Desde ahí se manejan los pedidos, los productos, los clientes y los datos del negocio, sin tocar código.

## Qué tiene

| Sección | Para qué |
|---|---|
| **Inicio** | Lo que hay para atender (pedidos nuevos, en preparación, listos, sin cobrar), ventas de los últimos 7 o 30 días y el estado del catálogo. |
| **Pedidos** | Todos los pedidos, con búsqueda y filtros. En cada uno: cambiar el estado, marcar el cobro, cargar el costo de envío o un descuento, notas internas, historial, y mensajes de WhatsApp ya escritos para el cliente. También se puede **cargar un pedido a mano** (ventas por WhatsApp, Instagram o en persona). |
| **Productos** | El catálogo. Desde la lista: cambiar el precio tocándolo, ocultar o mostrar una pieza, marcarla como estrella. En cada pieza: nombre, descripción, categoría, precio, disponibilidad, demora, fotos (subir, ordenar, quitar), colores, medidas y opción extra. |
| **Archivos STL** | Los STL (y 3MF) de cada pieza. Se suben muchos juntos arrastrándolos; si el archivo se llama como el producto, queda asociado solo, y si no, se elige el producto de la lista. Cada uno se puede ver en 3D, bajar o borrar. |
| **Clientes** | Cada persona que pidió, con su teléfono, cuánto compró, sus pedidos y notas. |
| **Ajustes** | Datos del negocio (frase, contacto, envíos, retiro, medios de pago, piezas a medida), categorías, colores de filamento y quién puede entrar al panel. |

Los cambios aparecen en la tienda enseguida (a lo sumo, en un minuto).

## Archivos STL

En **Archivos STL** se suben los archivos para imprimir. Cada archivo puede quedar asociado a un producto:

- En la ficha del producto aparece la tarjeta **Archivos STL**, con sus archivos para bajar y un botón para subir más (lo que se sube desde ahí queda asociado a esa pieza).
- En cada pedido aparece **Archivos para imprimir**, con el STL de cada pieza que lleva.

Cómo está hecho: los STL se comprimen en el navegador antes de subir (pesan de 3 a 6 veces menos) y se descomprimen al bajarlos, así se descargan igual que como se subieron. Van al balde privado `stl` de Supabase (máximo 50 MB por archivo ya comprimido) y quedan anotados en la tabla `archivos_stl`. Solo el panel los ve: no salen en la tienda. Código en `src/lib/panel/stl.ts` y `src/components/panel/Archivos.tsx`.

El visor 3D de la tienda sigue usando los GLB de `public/models/` (ver `npm run modelos`).

## Cómo funciona un pedido

1. El cliente arma el carrito, completa nombre y WhatsApp y toca **Hacer el pedido**.
2. El pedido queda guardado en el panel como **Nuevo**, con su número (#1001, #1002…). Los precios los pone la base de datos, no el navegador del cliente.
3. Al cliente se le ofrece mandar el pedido por WhatsApp, con el número y el detalle ya escritos. Si no lo manda, el pedido igual está en el panel, con su teléfono.
4. Desde el panel se confirma, se pasa a impresión, se marca listo, enviado (con el código de seguimiento) y entregado, y se marca cobrado. Si pagó con tarjeta, queda cobrado solo.

Si la base de datos no responde, el carrito no se rompe: ofrece mandar el pedido por WhatsApp, como antes.

Cada pedido tiene su **página del pedido** (`/pedido?c=<código>`), donde el cliente ve cómo va: recibido, pagado, en preparación, enviado o listo para retirar, y entregado, con el código y el link de seguimiento del envío. El código es largo y no se puede adivinar. El link sale en la pantalla de "pedido recibido", en el mensaje de despacho y en el panel (**Página del pedido → Copiar link**).

## Cómo paga el cliente

En el carrito aparece **¿Cómo pagás?** con las opciones que estén disponibles:

| Opción | Cuándo aparece | Qué pasa |
|---|---|---|
| **Tarjeta de crédito o débito** (Mobbex) o **Mercado Pago** | Con el cobro en línea activo y sin modo prueba (en modo prueba, solo con `?demo`) | Paga en la página de la pasarela y vuelve con el pedido cobrado solo. |
| **Transferencia** | Con alias o CBU cargado en Ajustes → Pagos | Ve el precio con el descuento por transferencia; al pedir, le aparecen los datos para transferir (con botones para copiar) y el botón **Mandar el comprobante** por WhatsApp. El cobro se marca a mano en el panel. |
| **Efectivo** | Solo con retiro | Se paga al retirar. |

**Descuento por transferencia:** se pone en Ajustes → Pagos → Transferencia (en %). Lo calcula la base sobre las piezas, así que nadie lo puede cambiar desde el navegador. El pedido queda con el descuento cargado.

## Cobrar en línea (Mercado Pago o Mobbex)

Se elige en **Ajustes → Cobrar en línea**. Las dos funcionan igual para el resto de la tienda (página del pedido, avisos, envíos); se puede cambiar de una a otra cuando se quiera.

- **Mobbex (la elegida, 16/11/2026):** tarjetas, cuotas, efectivo y QR. Acredita en una cuenta bancaria o virtual (CBU/CVU) a nombre de REMLAB. Pide el DNI en la tienda.
- **Mercado Pago:** la más conocida, con tarjetas, cuotas, Rapipago, Pago Fácil y dinero en cuenta. La plata queda en Mercado Pago y, en cuentas nuevas, a veces la retiene un tiempo. Comisión más alta. Queda disponible por si se quiere.

Antes de activar el cobro real, preguntarle a la pasarela: comisión, en cuántos días acredita y a qué cuenta (suele tener que estar a nombre de REMLAB). La transferencia con descuento no pasa por ninguna pasarela: llega directo al alias o CBU de Ajustes, sin comisión.

Si el cliente paga en efectivo (Rapipago, Pago Fácil), el pedido queda **pendiente** hasta que paga; cuando la pasarela lo acredita, se marca cobrado solo y llega el aviso.

**Seguridad:** el total lo pone la base, no el navegador. Los avisos de la pasarela nunca se creen: la función le pregunta a la pasarela, con las credenciales de REMLAB, si ese pedido está pagado y por el total correcto, y recién ahí lo marca cobrado. Las credenciales se guardan en el servidor (tabla `pasarela_config`), no se vuelven a mostrar y no van en el código ni en el ZIP.

### Ponerla en marcha con Mercado Pago

1. Con la cuenta de Mercado Pago de REMLAB, entrar a [mercadopago.com.ar/developers](https://www.mercadopago.com.ar/developers) → **Tus integraciones** → **Crear aplicación** (producto: Checkout Pro / pagos online).
2. En la aplicación: **Credenciales de producción** → copiar el **Access token** (empieza con `APP_USR-`).
3. En el panel: **Ajustes → Cobrar en línea** → elegir **Mercado Pago** → pegar el access token → apagar **Modo prueba** → dejar prendido **Cobrar en línea en la tienda** → **Guardar**.
4. Hacer una compra chica de verdad y devolverla desde Mercado Pago.

Para probar antes sin plata: en la misma aplicación, **Credenciales de prueba** (el token empieza con `TEST-`), con **Modo prueba** prendido, y pagar desde `remlab3d.com/carrito?demo` con las [tarjetas de prueba de Mercado Pago](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/additional-content/your-integrations/test/cards).

### Ponerla en marcha con Mobbex

1. REMLAB crea su cuenta en [mobbex.com](https://mobbex.com) como comercio y la valida.
2. En su cuenta, en la parte de desarrolladores, copia la **API key** y el **Access token**.
3. En el panel: **Ajustes → Cobrar en línea** → **Mobbex** → pegar las dos → apagar **Modo prueba** → **Guardar**.

Mobbex tiene una cuenta de prueba pública: con **Modo prueba** y sin claves, ya funciona con sus [tarjetas de prueba](https://mobbex.dev/medios-de-pago-para-pruebas) (por ejemplo Visa `4507 9831 9008 2450`, vencimiento `12/34`, titular `Demo`, DNI `12123123`, código `200` aprobado o `400` rechazado).

### Modo prueba

- El pago en línea aparece **solo entrando con `https://remlab3d.com/carrito?demo`**, así ningún cliente paga con una tarjeta de prueba.
- Los pedidos pagados así quedan con medio de pago **Tarjeta (prueba)**. Conviene borrarlos después.
- Hoy (16/11/2026) está activo **Mobbex en modo prueba** con la cuenta de prueba pública, para poder probar ya. Cuando REMLAB tenga el token de Mercado Pago, se cambia desde Ajustes.

### Cómo está hecho

- `supabase/functions/pagos/index.ts` (función **pagos** de Supabase): arma el cobro en la pasarela elegida, recibe sus avisos y verifica cada pago. En un proyecto nuevo: `supabase functions deploy pagos --no-verify-jwt`.
- `src/lib/pedidos.ts` (`abrirPago`, `verificarPago`, `verPedido`), `src/components/carrito/Carrito.tsx`, `src/components/carrito/SeguimientoPedido.tsx` (página del pedido) y `src/components/carrito/DatosParaTransferir.tsx`.
- Las pasarelas no vuelven a direcciones locales (`localhost`): desde la compu de desarrollo, después de pagar se vuelve a remlab3d.com.

### Pago de muestra (sin pasarela)

Si el cobro en línea está apagado, `?demo` muestra la pasarela de mentira de antes: una pantalla dibujada que no cobra ni guarda nada. Código en `src/lib/pago-muestra.ts` y `src/components/carrito/PagoMuestra.tsx`.

## Envíos y seguimiento

Los pedidos con envío pasan por **Listo → Enviado → Entregado**. En el pedido, la tarjeta **Envío** tiene la empresa (por defecto la de Ajustes, hoy Vía Cargo), el código y el link de seguimiento.

1. Se despacha el paquete en la empresa de envíos y se copia el código que dan.
2. En el pedido: **Código de seguimiento**, y si la empresa da un link para seguirlo, **Link de seguimiento** → **Guardar y marcar como enviado**.
3. **Mensajes para el cliente → Avisar que se despachó**: abre WhatsApp con el código, el link y la página del pedido. En esa página el cliente ve "Tu pedido va en camino", el código para copiar y el botón **Seguir el envío**.

Vía Cargo no tiene una conexión pública para que la tienda genere las etiquetas sola, así que el código se carga a mano. Si más adelante se quiere generar la etiqueta y el seguimiento automáticos, se puede sumar un integrador de envíos (Zipnova, Envíopack: trabajan con Correo Argentino, Andreani, OCA, Andesmar y otros). Hace falta una cuenta de REMLAB en ese servicio.

## El panel como app y los avisos de pedidos

El panel se instala desde el navegador, sin tienda de apps. Queda con su ícono en el celular o la compu y se abre en su propia ventana.

- **Instalar:** botón **Instalar app** (en el menú en la compu, arriba en el celular y en Ajustes → App y avisos). En Chrome, Edge y Android se instala con un toque. En iPhone se hace desde Safari: Compartir → **Agregar a inicio** (el botón lo explica).
- **Avisos:** en Inicio aparece **Activar avisos**, y también está en Ajustes → App y avisos, con un botón para mandar un aviso de prueba. Desde ahí, cada pedido que entra por la tienda llega como notificación, aunque el panel esté cerrado. Tocarla abre el pedido. Se activan en cada aparato por separado. En iPhone funcionan solo con el panel instalado (iOS 16.4 o más nuevo). Los pedidos cargados a mano no avisan.

Cómo funciona:

- `public/panel.webmanifest` y `public/app-panel/` son el nombre, los colores y los íconos de la app. `public/panel-sw.js` es el service worker: muestra el aviso y abre el pedido al tocarlo.
- `src/lib/panel/app.ts` instala la app y suscribe el aparato a los avisos. Cada aparato queda en la tabla `panel_avisos`.
- Cuando entra un pedido de la tienda, la base (`privado.avisar_pedido_nuevo`, con `pg_net`) llama a la función **avisos** de Supabase (`supabase/functions/avisos/index.ts`), que manda la notificación.
- Las claves de los avisos las crea esa función la primera vez y quedan en `panel_avisos_config`, que solo lee el servidor. No hay nada que cargar a mano ni variables de entorno.
- En un proyecto nuevo de Supabase: correr el esquema y cambiar `url_funcion` en `panel_avisos_config` por la dirección del proyecto nuevo. Después, subir la función con `supabase functions deploy avisos --no-verify-jwt`. Al transferir el proyecto no cambia nada.

## Dónde viven los datos

En una base de datos de **Supabase** (Postgres). Ahí están los productos, los pedidos, los clientes, los ajustes y las fotos que se suban desde el panel.

- `supabase/esquema.sql`: las tablas y los permisos. Se corre una sola vez en un proyecto nuevo.
- `src/data/conexion.ts`: la dirección del proyecto y su clave pública. Es lo único que hay que cambiar para apuntar a otra cuenta.
- `src/data/tienda.ts`: los datos de arranque. Sirven para cargar la base la primera vez y como **respaldo**: si la base no está conectada, la tienda muestra esos datos.

**Hoy** la tienda está conectada al proyecto de Supabase **Remlab 3D** (`hzqerpxlahbztwyxvppi`, región São Paulo), creado el 15/11/2026 en la cuenta de Valentino. Falta pasarlo a una cuenta de REMLAB (ver "Pasar el proyecto a otra cuenta"). La contraseña de la base está anotada en `supabase/.env.secreto`, un archivo que no se sube a GitHub ni entra en el ZIP; la tienda y el panel no la usan.

La **dirección exacta de retiro** se guarda en una tabla que solo ve el panel. No sale a la tienda pública: solo aparece en el mensaje de "pedido listo para retirar" que se manda desde el panel. Se carga en Ajustes → Envíos y retiro.

## Conectar el panel a una cuenta de Supabase

Sirve tanto para la primera vez como para mudar todo a la cuenta del cliente.

1. En [supabase.com/dashboard](https://supabase.com/dashboard): **New project**. Región: South America (São Paulo). La contraseña de la base se genera ahí y no hace falta en ningún otro lado.
2. **SQL Editor** → pegar todo `supabase/esquema.sql` → **Run**.
3. En el mismo SQL Editor, cargar los mails que van a entrar al panel:

   ```sql
   insert into public.panel_usuarios (email, nombre) values
     ('mail-de-la-persona@gmail.com', 'Nombre');
   ```

4. **Authentication → URL Configuration → Site URL**: `https://remlab3d.com/panel`. Así el link del mail de confirmación vuelve al panel.
5. **Project Settings → API**: copiar la **Project URL** y la **Publishable key** (o "anon public") a `src/data/conexion.ts`. Nunca la clave `service_role` ni la `secret`.
6. Commit, armar el ZIP y redeployar en Hostinger (ver `DEPLOY.md`). No hace falta ninguna variable de entorno.
7. Entrar a `/panel` → **Es mi primera vez** → elegir contraseña → confirmar el mail → entrar.
8. La primera vez el panel ofrece **Cargar las piezas**: pasa a la base el catálogo y los datos del negocio de `src/data/tienda.ts`.
9. En Ajustes → Envíos y retiro, escribir la dirección exacta del retiro.

### Sobre los mails de Supabase

Con la configuración de fábrica, Supabase solo manda mails (confirmación de cuenta, recuperar contraseña) a las direcciones que son **miembros de la organización** dueña del proyecto, y pocos por hora. Para el dueño de la cuenta alcanza. Para sumar a otra persona hay dos caminos: invitarla a la organización de Supabase, o configurar un servidor de correo propio en **Authentication → Emails → SMTP Settings**.

### Pasar el proyecto a otra cuenta

Es lo más simple para dárselo al cliente: se muda el proyecto entero (datos, fotos, usuarios) y la dirección y la clave no cambian, así que no hay que tocar el código ni redeployar.

1. El cliente crea su cuenta en Supabase e invita a quien tiene hoy el proyecto a su organización (**Team → Invite**).
2. En el proyecto: **Project Settings → General → Transfer project** → elegir la organización del cliente.

Guía de Supabase: <https://supabase.com/docs/guides/platform/project-transfer>.

### Mudar los datos de un proyecto a otro

Solo hace falta si se quiere un proyecto nuevo en vez de transferir el que está. Si el proyecto viejo solo tiene datos de prueba, no hay nada que mudar: se conecta el nuevo y se carga el catálogo desde el panel. Si ya tiene pedidos y cambios reales, hay que exportar las tablas del viejo e importarlas en el nuevo (Supabase → Database → Backups, o `pg_dump`) y copiar la carpeta `fotos` de Storage.

## Seguridad

- Al panel solo entran los mails cargados en Usuarios, con su contraseña y el mail confirmado.
- La clave que está en `conexion.ts` es pública por diseño. Lo que protege los datos son los permisos de la base: un visitante solo puede leer productos visibles, categorías, colores y datos públicos del negocio, y crear un pedido. No puede leer pedidos, clientes ni la dirección de retiro.
- `/panel` no se indexa en buscadores.

## Fotos

Las fotos que se suben desde el panel se achican solas en el navegador (1500 px para la galería, 640 px para las miniaturas) y se guardan en Supabase Storage. Las fotos originales de las 27 piezas siguen en `public/fotos/`.

## Probar el panel sin tocar la base real

```bash
npm run prueba:panel
```

Levanta un simulador local de Supabase (`pruebas/simulador.mjs`: un Postgres de verdad con `supabase/esquema.sql` y sus permisos), compila la tienda contra él y recorre todo en compu y en celular: ingreso, carga del catálogo, precios, fotos, pieza nueva, pedido desde el carrito, estados y cobro, pedido a mano, clientes y ajustes. Deja capturas en `pruebas/.tmp/capturas/`.

Compila con la conexión del simulador: antes de publicar, volvé a correr `npm run build`.
