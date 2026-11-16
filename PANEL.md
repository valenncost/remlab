# Panel de REMLAB

El panel está en `/panel` (por ejemplo `https://remlab3d.com/panel`). Desde ahí se manejan los pedidos, los productos, los clientes y los datos del negocio, sin tocar código.

## Qué tiene

| Sección | Para qué |
|---|---|
| **Inicio** | Lo que hay para atender (pedidos nuevos, en preparación, listos, sin cobrar), ventas de los últimos 7 o 30 días y el estado del catálogo. |
| **Pedidos** | Todos los pedidos, con búsqueda y filtros. En cada uno: cambiar el estado, marcar el cobro, cargar el costo de envío o un descuento, notas internas, historial, y mensajes de WhatsApp ya escritos para el cliente. También se puede **cargar un pedido a mano** (ventas por WhatsApp, Instagram o en persona). |
| **Productos** | El catálogo. Desde la lista: cambiar el precio tocándolo, ocultar o mostrar una pieza, marcarla como estrella. En cada pieza: nombre, descripción, categoría, precio, disponibilidad, demora, fotos (subir, ordenar, quitar), colores, medidas y opción extra. |
| **Clientes** | Cada persona que pidió, con su teléfono, cuánto compró, sus pedidos y notas. |
| **Ajustes** | Datos del negocio (frase, contacto, envíos, retiro, medios de pago, piezas a medida), categorías, colores de filamento y quién puede entrar al panel. |

Los cambios aparecen en la tienda enseguida (a lo sumo, en un minuto).

## Cómo funciona un pedido

1. El cliente arma el carrito, completa nombre y WhatsApp y toca **Hacer el pedido**.
2. El pedido queda guardado en el panel como **Nuevo**, con su número (#1001, #1002…). Los precios los pone la base de datos, no el navegador del cliente.
3. Al cliente se le ofrece mandar el pedido por WhatsApp, con el número y el detalle ya escritos. Si no lo manda, el pedido igual está en el panel, con su teléfono.
4. Desde el panel se confirma, se pasa a impresión, se marca listo y entregado, y se marca cobrado.

Si la base de datos no responde, el carrito no se rompe: ofrece mandar el pedido por WhatsApp, como antes.

El cobro por ahora se coordina por WhatsApp. **Falta elegir y conectar una pasarela de pagos** (etapa siguiente).

### Pago de muestra

Para ver cómo va a quedar pagar con tarjeta antes de elegir la pasarela, hay una pasarela de mentira: abrí `https://remlab3d.com/carrito?demo`. En el carrito aparece **¿Cómo pagás?** (tarjeta, transferencia o efectivo para retiro) y, con tarjeta, una pantalla de pago con la tarjeta dibujada, cuotas, rechazo y pago aprobado.

- No cobra nada, no habla con ningún banco y el pedido pagado con tarjeta **no se guarda** en el panel.
- Solo lo ve quien entra con `?demo`, en esa pestaña. Los demás visitantes ven el carrito de siempre. Con `?demo=0` se apaga.
- Tarjetas de prueba: `4242 4242 4242 4242` se aprueba, `4000 0000 0000 0002` se rechaza (hay botones que las completan solas).
- El código está en `src/lib/pago-muestra.ts` y `src/components/carrito/PagoMuestra.tsx`. Al conectar la pasarela real, esa pantalla se reemplaza por la de la pasarela.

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
