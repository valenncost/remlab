-- =====================================================================
-- REMLAB · Base de datos de la tienda y del panel (Supabase / Postgres)
--
-- Se corre UNA vez en un proyecto nuevo de Supabase (SQL Editor → pegar → Run).
-- Después, desde el panel, "Cargar el catálogo de la tienda" pasa los productos
-- y los datos del negocio que hoy están en src/data/tienda.ts.
--
-- Quién puede qué:
--   · Cualquiera (la tienda pública): leer productos visibles, categorías,
--     colores y datos públicos del negocio; crear un pedido con crear_pedido().
--   · Usuarios del panel (mails cargados en panel_usuarios): todo.
--   · La dirección de retiro vive en ajustes_privados: solo la ve el panel.
-- =====================================================================

create schema if not exists privado;

-- ---------------------------------------------------------------------
-- Usuarios del panel
-- ---------------------------------------------------------------------
create table public.panel_usuarios (
  email text primary key check (email = lower(btrim(email)) and email like '%_@_%'),
  nombre text not null default '',
  creado timestamptz not null default now()
);

-- true si quien hace el pedido inició sesión con un mail confirmado que está en panel_usuarios.
create or replace function privado.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users a
    join public.panel_usuarios u on u.email = lower(a.email)
    where a.id = (select auth.uid())
      and a.email_confirmed_at is not null
  );
$$;

revoke all on function privado.es_admin() from public;
grant usage on schema privado to anon, authenticated;
grant execute on function privado.es_admin() to anon, authenticated;

create or replace function privado.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Datos del negocio
-- ---------------------------------------------------------------------
-- ajustes: id 'negocio' (contacto, envíos, pagos, textos) e id 'tienda' (opciones de la tienda).
create table public.ajustes (
  id text primary key,
  valor jsonb not null,
  actualizado timestamptz not null default now()
);

-- ajustes_privados: id 'retiro' → { "direccion": "..." }. Nunca sale a la tienda pública.
create table public.ajustes_privados (
  id text primary key,
  valor jsonb not null,
  actualizado timestamptz not null default now()
);

create table public.categorias (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre text not null check (btrim(nombre) <> ''),
  orden integer not null default 0
);

create table public.filamentos (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre text not null check (btrim(nombre) <> ''),
  hex text not null check (hex ~ '^#[0-9a-fA-F]{6}$'),
  orden integer not null default 0
);

-- ---------------------------------------------------------------------
-- Productos
-- ---------------------------------------------------------------------
create table public.productos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre text not null check (btrim(nombre) <> ''),
  categoria text not null references public.categorias (id) on update cascade,
  -- Pesos, sin centavos. null = "Consultar precio".
  precio integer check (precio is null or precio >= 0),
  color_modo text not null default 'fijo' check (color_modo in ('elegir', 'fijo')),
  colores text[] not null default '{}',
  -- Centímetros: ancho, profundidad, alto.
  medidas numeric[] check (medidas is null or array_length(medidas, 1) = 3),
  disponibilidad text not null default 'a-consultar'
    check (disponibilidad in ('stock-y-pedido', 'a-pedido', 'a-consultar')),
  demora_dias integer check (demora_dias is null or demora_dias > 0),
  descripcion text not null default '',
  estrella boolean not null default false,
  visible boolean not null default true,
  -- [{ "grande": "url", "mini": "url" }, ...] en el orden en que se muestran.
  fotos jsonb not null default '[]'::jsonb check (jsonb_typeof(fotos) = 'array'),
  modelo text,
  opcion jsonb,
  orden integer not null default 0,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

create index productos_categoria on public.productos (categoria);

create trigger productos_actualizado before update on public.productos
  for each row execute function privado.tocar_actualizado();
create trigger ajustes_actualizado before update on public.ajustes
  for each row execute function privado.tocar_actualizado();
create trigger ajustes_privados_actualizado before update on public.ajustes_privados
  for each row execute function privado.tocar_actualizado();

-- ---------------------------------------------------------------------
-- Clientes y pedidos
-- ---------------------------------------------------------------------
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text not null default '',
  -- El teléfono solo con dígitos: así un mismo cliente no se duplica.
  telefono_clave text unique,
  notas text not null default '',
  creado timestamptz not null default now()
);

create sequence public.pedidos_numero start with 1001;

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero integer not null unique default nextval('public.pedidos_numero'),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  origen text not null default 'web' check (origen in ('web', 'manual')),
  estado text not null default 'nuevo'
    check (estado in ('nuevo', 'confirmado', 'en-produccion', 'listo', 'enviado', 'entregado', 'cancelado')),
  pago text not null default 'pendiente' check (pago in ('pendiente', 'pagado')),
  medio_pago text not null default '',
  entrega text not null check (entrega in ('envio', 'retiro')),
  cliente_id uuid references public.clientes (id) on delete set null,
  nombre text not null,
  telefono text not null default '',
  direccion text not null default '',
  nota_cliente text not null default '',
  nota_interna text not null default '',
  subtotal integer not null default 0 check (subtotal >= 0),
  costo_envio integer not null default 0 check (costo_envio >= 0),
  descuento integer not null default 0 check (descuento >= 0),
  total integer generated always as (greatest(subtotal + costo_envio - descuento, 0)) stored,
  -- Código para la página pública del pedido (/pedido?c=...).
  seguimiento uuid not null default gen_random_uuid() unique,
  email text not null default '',
  dni text not null default '',
  -- Pago con tarjeta: último estado que informó la pasarela y su número de operación.
  pasarela_estado text not null default '',
  pasarela_operacion text not null default '',
  -- Envío: empresa, código y link de seguimiento, y cuándo salió.
  envio_empresa text not null default '',
  envio_codigo text not null default '',
  envio_link text not null default '',
  despachado timestamptz
);

alter sequence public.pedidos_numero owned by public.pedidos.numero;
create index pedidos_creado on public.pedidos (creado desc);
create index pedidos_cliente on public.pedidos (cliente_id);

create trigger pedidos_actualizado before update on public.pedidos
  for each row execute function privado.tocar_actualizado();

create table public.pedido_items (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  producto_id uuid references public.productos (id) on delete set null,
  -- Copia de los datos al momento del pedido: si después cambia el producto, el pedido no.
  nombre text not null,
  variante text not null default '',
  precio integer not null check (precio >= 0),
  cantidad integer not null check (cantidad between 1 and 999),
  foto text not null default '',
  orden integer not null default 0
);

create index pedido_items_pedido on public.pedido_items (pedido_id);

-- Historial de cada pedido: cuándo entró y cada cambio de estado o de pago.
create table public.pedido_eventos (
  id bigint generated always as identity primary key,
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  creado timestamptz not null default now(),
  tipo text not null check (tipo in ('creado', 'estado', 'pago')),
  de text not null default '',
  a text not null default '',
  autor text not null default ''
);

create index pedido_eventos_pedido on public.pedido_eventos (pedido_id, creado);

create or replace function privado.registrar_evento_de_pedido()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_autor text := coalesce((select auth.jwt()) ->> 'email', '');
begin
  if tg_op = 'INSERT' then
    insert into public.pedido_eventos (pedido_id, tipo, a, autor)
    values (new.id, 'creado', new.origen, v_autor);
  else
    if new.estado is distinct from old.estado then
      insert into public.pedido_eventos (pedido_id, tipo, de, a, autor)
      values (new.id, 'estado', old.estado, new.estado, v_autor);
    end if;
    if new.pago is distinct from old.pago then
      insert into public.pedido_eventos (pedido_id, tipo, de, a, autor)
      values (new.id, 'pago', old.pago, new.pago, v_autor);
    end if;
  end if;
  return new;
end;
$$;

revoke all on function privado.registrar_evento_de_pedido() from public;

create trigger pedidos_eventos after insert or update on public.pedidos
  for each row execute function privado.registrar_evento_de_pedido();

-- ---------------------------------------------------------------------
-- Crear un pedido (lo llama el carrito de la tienda y el panel)
--
-- datos = {
--   "nombre": "...", "telefono": "...", "entrega": "envio" | "retiro",
--   "direccion": "...", "nota": "...",
--   "items": [{ "slug": "...", "color": "...", "opcion": "...", "cantidad": 1 }]
-- }
-- Los precios salen SIEMPRE de la tabla productos: el navegador no los manda.
-- Desde el panel se puede sumar "precio" en un ítem (venta con otro precio o
-- producto sin precio cargado) y "costo_envio" / "descuento" en el pedido.
-- ---------------------------------------------------------------------
create or replace function public.crear_pedido(datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin boolean := privado.es_admin();
  v_nombre text := btrim(coalesce(datos ->> 'nombre', ''));
  v_telefono text := btrim(coalesce(datos ->> 'telefono', ''));
  v_clave text := nullif(regexp_replace(coalesce(datos ->> 'telefono', ''), '\D', '', 'g'), '');
  v_entrega text := coalesce(datos ->> 'entrega', '');
  v_direccion text := left(btrim(coalesce(datos ->> 'direccion', '')), 300);
  v_nota text := left(btrim(coalesce(datos ->> 'nota', '')), 600);
  v_email text := left(lower(btrim(coalesce(datos ->> 'email', ''))), 120);
  v_dni text := left(regexp_replace(coalesce(datos ->> 'dni', ''), '\D', '', 'g'), 11);
  -- Desde la tienda solo se aceptan los medios que ofrece el carrito.
  v_medio text := case when coalesce(datos ->> 'medio_pago', '') in ('Tarjeta', 'Transferencia', 'Efectivo')
                       then datos ->> 'medio_pago' else '' end;
  v_seguimiento uuid;
  v_items jsonb := datos -> 'items';
  v_item jsonb;
  v_prod public.productos%rowtype;
  v_cantidad integer;
  v_precio integer;
  v_color text;
  v_opcion text;
  v_partes text[];
  v_cliente uuid;
  v_pedido uuid;
  v_numero integer;
  v_subtotal integer := 0;
  v_envio integer := 0;
  v_descuento integer := 0;
  v_orden integer := 0;
begin
  if char_length(v_nombre) < 2 or char_length(v_nombre) > 80 then
    raise exception 'nombre_invalido' using errcode = 'P0001';
  end if;
  if v_entrega not in ('envio', 'retiro') then
    raise exception 'entrega_invalida' using errcode = 'P0001';
  end if;
  if v_items is null or jsonb_typeof(v_items) <> 'array'
     or jsonb_array_length(v_items) < 1 or jsonb_array_length(v_items) > 40 then
    raise exception 'items_invalidos' using errcode = 'P0001';
  end if;

  if not v_admin then
    -- Desde la tienda el teléfono es obligatorio: es la forma de contactar al cliente.
    if v_clave is null or char_length(v_clave) < 6 or char_length(v_clave) > 15 then
      raise exception 'telefono_invalido' using errcode = 'P0001';
    end if;
    -- Freno simple contra pedidos automáticos en masa.
    if (select count(*) from public.pedidos p
        where p.origen = 'web' and p.creado > now() - interval '1 hour') >= 60 then
      raise exception 'demasiados_pedidos' using errcode = 'P0001';
    end if;
  else
    v_envio := greatest(coalesce((datos ->> 'costo_envio')::integer, 0), 0);
    v_descuento := greatest(coalesce((datos ->> 'descuento')::integer, 0), 0);
  end if;

  if v_clave is not null then
    insert into public.clientes (nombre, telefono, telefono_clave)
    values (v_nombre, left(v_telefono, 40), v_clave)
    on conflict (telefono_clave) do update set telefono = excluded.telefono
    returning id into v_cliente;
  elsif v_admin then
    insert into public.clientes (nombre) values (v_nombre) returning id into v_cliente;
  end if;

  insert into public.pedidos (origen, entrega, cliente_id, nombre, telefono, direccion,
                              nota_cliente, costo_envio, descuento, email, dni, medio_pago)
  values (case when v_admin then 'manual' else 'web' end, v_entrega, v_cliente, v_nombre,
          left(v_telefono, 40), v_direccion, v_nota, v_envio, v_descuento, v_email, v_dni, v_medio)
  returning id, numero, seguimiento into v_pedido, v_numero, v_seguimiento;

  for v_item in select * from jsonb_array_elements(v_items) loop
    select * into v_prod from public.productos p where p.slug = v_item ->> 'slug';
    if not found or (not v_admin and not v_prod.visible) then
      raise exception 'producto_no_disponible: %', coalesce(v_item ->> 'slug', '') using errcode = 'P0001';
    end if;

    v_cantidad := coalesce((v_item ->> 'cantidad')::integer, 0);
    if v_cantidad < 1 or v_cantidad > 99 then
      raise exception 'cantidad_invalida' using errcode = 'P0001';
    end if;

    v_precio := v_prod.precio;
    if v_admin and v_item ? 'precio' and (v_item ->> 'precio') is not null then
      v_precio := greatest((v_item ->> 'precio')::integer, 0);
    end if;
    if v_precio is null then
      raise exception 'producto_sin_precio: %', v_prod.slug using errcode = 'P0001';
    end if;

    -- La variante se arma con los nombres reales del color y de la opción.
    v_partes := '{}';
    v_color := coalesce(v_item ->> 'color', '');
    if v_color <> '' and v_color = any (v_prod.colores) then
      v_partes := v_partes || coalesce(
        (select f.nombre from public.filamentos f where f.id = v_color), v_color);
    end if;
    v_opcion := coalesce(v_item ->> 'opcion', '');
    if v_opcion <> '' and v_prod.opcion is not null then
      v_partes := v_partes || coalesce(
        (select (v_prod.opcion ->> 'nombre') || ' ' || lower(o ->> 'nombre')
         from jsonb_array_elements(v_prod.opcion -> 'valores') o
         where o ->> 'id' = v_opcion
         limit 1),
        v_opcion);
    end if;

    insert into public.pedido_items (pedido_id, producto_id, nombre, variante, precio, cantidad, foto, orden)
    values (v_pedido, v_prod.id, v_prod.nombre, array_to_string(v_partes, ' · '), v_precio, v_cantidad,
            coalesce(v_prod.fotos -> 0 ->> 'mini', ''), v_orden);

    v_subtotal := v_subtotal + v_precio * v_cantidad;
    v_orden := v_orden + 1;
  end loop;

  -- Descuento por transferencia: el porcentaje sale de los datos del negocio (Ajustes),
  -- se aplica sobre las piezas y lo calcula la base, no el navegador.
  if not v_admin and v_medio = 'Transferencia' then
    v_descuento := round(v_subtotal * least(greatest(coalesce(
      (select (a.valor -> 'transferencia' ->> 'descuento')::numeric
       from public.ajustes a where a.id = 'negocio'), 0), 0), 50) / 100);
  end if;

  update public.pedidos set subtotal = v_subtotal, descuento = v_descuento where id = v_pedido;

  return jsonb_build_object('id', v_pedido, 'numero', v_numero, 'subtotal', v_subtotal,
                            'descuento', v_descuento,
                            'total', greatest(v_subtotal + v_envio - v_descuento, 0),
                            'seguimiento', v_seguimiento);
end;
$$;

revoke all on function public.crear_pedido(jsonb) from public;
grant execute on function public.crear_pedido(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Permisos (RLS)
-- ---------------------------------------------------------------------
alter table public.panel_usuarios enable row level security;
alter table public.ajustes enable row level security;
alter table public.ajustes_privados enable row level security;
alter table public.categorias enable row level security;
alter table public.filamentos enable row level security;
alter table public.productos enable row level security;
alter table public.clientes enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_items enable row level security;
alter table public.pedido_eventos enable row level security;

-- Supabase les da por defecto todos los permisos a anon y authenticated sobre las tablas nuevas.
-- Se quitan y se dan solo los que hacen falta; encima de eso siguen las reglas por fila.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select on public.ajustes, public.categorias, public.filamentos, public.productos to anon;
grant select, insert, update, delete on
  public.panel_usuarios, public.ajustes, public.ajustes_privados, public.categorias,
  public.filamentos, public.productos, public.clientes, public.pedidos,
  public.pedido_items to authenticated;
grant select on public.pedido_eventos to authenticated;
grant usage on sequence public.pedidos_numero to authenticated;

-- Lectura pública
create policy "tienda lee ajustes" on public.ajustes
  for select to anon, authenticated using (true);
create policy "tienda lee categorias" on public.categorias
  for select to anon, authenticated using (true);
create policy "tienda lee filamentos" on public.filamentos
  for select to anon, authenticated using (true);
create policy "tienda lee productos visibles" on public.productos
  for select to anon, authenticated using (visible or (select privado.es_admin()));

-- El panel escribe
create policy "panel escribe ajustes" on public.ajustes
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "panel escribe categorias" on public.categorias
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "panel escribe filamentos" on public.filamentos
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "panel escribe productos" on public.productos
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));

-- Solo el panel
create policy "solo panel" on public.panel_usuarios
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "solo panel" on public.ajustes_privados
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "solo panel" on public.clientes
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "solo panel" on public.pedidos
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "solo panel" on public.pedido_items
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "solo panel lee" on public.pedido_eventos
  for select to authenticated using ((select privado.es_admin()));

-- ---------------------------------------------------------------------
-- Fotos de productos (Storage)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "panel ve fotos" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos' and (select privado.es_admin()));
create policy "panel sube fotos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos' and (select privado.es_admin()));
create policy "panel cambia fotos" on storage.objects
  for update to authenticated
  using (bucket_id = 'fotos' and (select privado.es_admin()))
  with check (bucket_id = 'fotos' and (select privado.es_admin()));
create policy "panel borra fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos' and (select privado.es_admin()));

-- ---------------------------------------------------------------------
-- Archivos STL para imprimir (sección "Archivos" del panel)
--
-- Los STL se suben comprimidos (gzip) a un balde privado: solo el panel los ve
-- y los baja. Cada archivo puede quedar asociado a un producto, y así aparece
-- en la ficha del producto y en cada pedido que lo lleve.
-- ---------------------------------------------------------------------
create table public.archivos_stl (
  id uuid primary key default gen_random_uuid(),
  -- Nombre original del archivo, con su extensión (.stl o .3mf).
  nombre text not null check (btrim(nombre) <> ''),
  ruta text not null unique,
  -- Bytes del archivo original, sin comprimir.
  peso bigint not null check (peso >= 0),
  comprimido boolean not null default false,
  producto_id uuid references public.productos (id) on delete set null,
  notas text not null default '',
  creado timestamptz not null default now()
);
create index archivos_stl_producto on public.archivos_stl (producto_id);
alter table public.archivos_stl enable row level security;
revoke all on public.archivos_stl from anon, authenticated;
grant select, insert, update, delete on public.archivos_stl to authenticated;
create policy "solo panel" on public.archivos_stl
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stl', 'stl', false, 52428800, array['application/gzip', 'model/3mf', 'application/octet-stream'])
on conflict (id) do nothing;

create policy "panel ve stl" on storage.objects
  for select to authenticated using (bucket_id = 'stl' and (select privado.es_admin()));
create policy "panel sube stl" on storage.objects
  for insert to authenticated with check (bucket_id = 'stl' and (select privado.es_admin()));
create policy "panel borra stl" on storage.objects
  for delete to authenticated using (bucket_id = 'stl' and (select privado.es_admin()));

-- ---------------------------------------------------------------------
-- Avisos de pedidos nuevos (el panel instalado como app)
--
-- Cada celular o compu que activa los avisos queda en panel_avisos. Cuando entra
-- un pedido desde la tienda, la base llama a la función "avisos" de Supabase
-- (supabase/functions/avisos), que manda la notificación. Las claves de los
-- avisos las crea esa función la primera vez y quedan en panel_avisos_config,
-- que solo lee el servidor.
-- ---------------------------------------------------------------------
create extension if not exists pg_net with schema extensions;

create table public.panel_avisos (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  email text not null default lower(coalesce(auth.jwt() ->> 'email', '')),
  dispositivo text not null default '',
  creado timestamptz not null default now()
);

create table public.panel_avisos_config (
  id integer primary key default 1 check (id = 1),
  -- La dirección de la función en ESTE proyecto: https://<ref-del-proyecto>.supabase.co/functions/v1/avisos
  url_funcion text not null,
  secreto text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  vapid_publica text,
  vapid_privada text
);

insert into public.panel_avisos_config (url_funcion)
values ('https://hzqerpxlahbztwyxvppi.supabase.co/functions/v1/avisos');

alter table public.panel_avisos enable row level security;
alter table public.panel_avisos_config enable row level security;
revoke all on public.panel_avisos, public.panel_avisos_config from anon, authenticated;
grant select, insert, update, delete on public.panel_avisos to authenticated;

create policy "solo panel" on public.panel_avisos
  for all to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));

create or replace function privado.avisar_pedido_nuevo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_config public.panel_avisos_config;
begin
  select * into v_config from public.panel_avisos_config where id = 1;
  if v_config.url_funcion is null or not exists (select 1 from public.panel_avisos) then
    return new;
  end if;
  perform net.http_post(
    url := v_config.url_funcion,
    body := jsonb_build_object('accion', 'pedido', 'pedido_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', v_config.secreto),
    timeout_milliseconds := 8000
  );
  return new;
exception when others then
  -- Si el aviso falla, el pedido entra igual.
  return new;
end;
$$;

revoke all on function privado.avisar_pedido_nuevo() from public;

create trigger pedidos_avisar after insert on public.pedidos
  for each row when (new.origen = 'web')
  execute function privado.avisar_pedido_nuevo();

-- ---------------------------------------------------------------------
-- Pagos en línea (Mercado Pago) y seguimiento del pedido
--
-- · Cada pedido tiene un código de seguimiento (uuid) para la página pública
--   /pedido?c=<código>, donde el cliente ve el estado, el pago y el envío.
-- · El access token de Mercado Pago vive en
--   pasarela_config: los escribe el panel con guardar_pasarela() y solo los lee
--   el servidor (la función "pagos" de Supabase). Nunca vuelven al navegador.
-- ---------------------------------------------------------------------

create table public.pasarela_config (
  id integer primary key default 1 check (id = 1),
  -- Con qué pasarela se cobra: Mercado Pago (Checkout Pro). Mobbex se dejó de usar en
  -- diciembre de 2026; sus columnas quedan solo para no tocar la base en producción.
  proveedor text not null default 'mercadopago' check (proveedor in ('mercadopago', 'mobbex')),
  -- Mobbex (en desuso): API key y access token.
  api_key text not null default '',
  access_token text not null default '',
  -- Mercado Pago: access token (los de prueba empiezan con TEST-).
  mp_access_token text not null default '',
  -- En modo prueba se cobra con tarjetas de prueba y no se mueve plata.
  prueba boolean not null default true,
  -- Si la tienda ofrece pagar con tarjeta.
  activa boolean not null default false,
  actualizado timestamptz not null default now()
);
insert into public.pasarela_config default values;
alter table public.pasarela_config enable row level security;
revoke all on public.pasarela_config from anon, authenticated;

-- Para la tienda: si se puede pagar con tarjeta y con qué pasarela.
create or replace function public.pasarela_publica()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('activa', activa, 'prueba', prueba, 'proveedor', proveedor)
  from public.pasarela_config where id = 1;
$$;
revoke all on function public.pasarela_publica() from public;
grant execute on function public.pasarela_publica() to anon, authenticated;

-- Para el panel: cómo está configurada, sin devolver las claves.
create or replace function public.pasarela_panel()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not privado.es_admin() then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'proveedor', proveedor, 'activa', activa, 'prueba', prueba,
      'mobbex', jsonb_build_object('conectada', api_key <> '' and access_token <> '', 'termina', right(api_key, 4)),
      'mercadopago', jsonb_build_object('conectada', mp_access_token <> '', 'termina', right(mp_access_token, 4),
                                        'deprueba', mp_access_token like 'TEST-%'),
      'actualizado', actualizado)
    from public.pasarela_config where id = 1);
end;
$$;
revoke all on function public.pasarela_panel() from public;
grant execute on function public.pasarela_panel() to authenticated;

-- El panel guarda la configuración. Las claves solo se cambian si vienen escritas.
create or replace function public.guardar_pasarela(datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not privado.es_admin() then
    raise exception 'sin_permiso' using errcode = '42501';
  end if;
  update public.pasarela_config set
    proveedor = case when datos ->> 'proveedor' in ('mercadopago', 'mobbex') then datos ->> 'proveedor' else proveedor end,
    api_key = coalesce(nullif(btrim(datos ->> 'api_key'), ''), api_key),
    access_token = coalesce(nullif(btrim(datos ->> 'access_token'), ''), access_token),
    mp_access_token = coalesce(nullif(btrim(datos ->> 'mp_access_token'), ''), mp_access_token),
    prueba = coalesce((datos ->> 'prueba')::boolean, prueba),
    activa = coalesce((datos ->> 'activa')::boolean, activa),
    actualizado = now()
  where id = 1;
  return public.pasarela_panel();
end;
$$;
revoke all on function public.guardar_pasarela(jsonb) from public;
grant execute on function public.guardar_pasarela(jsonb) to authenticated;

-- Página pública del pedido: solo con su código, y solo lo que el cliente necesita ver.
create or replace function public.ver_pedido(codigo uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'numero', p.numero, 'creado', p.creado, 'estado', p.estado, 'pago', p.pago,
    'medio_pago', p.medio_pago, 'entrega', p.entrega, 'nombre', split_part(p.nombre, ' ', 1),
    'subtotal', p.subtotal, 'costo_envio', p.costo_envio, 'descuento', p.descuento, 'total', p.total,
    'envio_empresa', p.envio_empresa, 'envio_codigo', p.envio_codigo, 'envio_link', p.envio_link,
    'despachado', p.despachado,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('nombre', i.nombre, 'variante', i.variante, 'precio', i.precio,
                                          'cantidad', i.cantidad, 'foto', i.foto) order by i.orden)
      from public.pedido_items i where i.pedido_id = p.id), '[]'::jsonb))
  from public.pedidos p
  where p.seguimiento = codigo;
$$;
revoke all on function public.ver_pedido(uuid) from public;
grant execute on function public.ver_pedido(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Dueños, registro cerrado y botón de arrepentimiento (22/12/2026)
-- ---------------------------------------------------------------------
-- Dueños del panel: los únicos que suman o quitan gente.
alter table public.panel_usuarios add column duenio boolean not null default false;

create or replace function privado.es_duenio()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users a
    join public.panel_usuarios u on u.email = lower(a.email)
    where a.id = (select auth.uid())
      and a.email_confirmed_at is not null
      and u.duenio
  );
$$;
revoke all on function privado.es_duenio() from public;
grant execute on function privado.es_duenio() to authenticated;

-- Los accesos nuevos los da la función "accesos" del servidor: desde el navegador solo se lee y se quita.
drop policy "solo panel" on public.panel_usuarios;
create policy "panel ve usuarios" on public.panel_usuarios
  for select to authenticated using ((select privado.es_admin()));
create policy "duenios quitan usuarios" on public.panel_usuarios
  for delete to authenticated using ((select privado.es_duenio()) and not duenio);
revoke insert, update on public.panel_usuarios from authenticated;

-- Registro cerrado: solo se crean cuentas para los mails ya cargados en panel_usuarios.
create or replace function privado.solo_mails_habilitados()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.panel_usuarios u where u.email = lower(coalesce(new.email, ''))) then
    raise exception 'registro_cerrado' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function privado.solo_mails_habilitados() from public, anon, authenticated;
grant usage on schema privado to supabase_auth_admin;
grant execute on function privado.solo_mails_habilitados() to supabase_auth_admin;
create trigger registro_cerrado before insert on auth.users
  for each row execute function privado.solo_mails_habilitados();

-- Botón de arrepentimiento (Disposición 954/2025): cada pedido deja un código y lo ve el panel.
create table public.arrepentimientos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  email text not null,
  telefono text not null default '',
  pedido text not null default '',
  motivo text not null default '',
  resuelto boolean not null default false,
  creado timestamptz not null default now()
);
alter table public.arrepentimientos enable row level security;
revoke all on public.arrepentimientos from anon, authenticated;
grant select, update on public.arrepentimientos to authenticated;
create policy "panel ve arrepentimientos" on public.arrepentimientos
  for select to authenticated using ((select privado.es_admin()));
create policy "panel resuelve arrepentimientos" on public.arrepentimientos
  for update to authenticated
  using ((select privado.es_admin())) with check ((select privado.es_admin()));

create or replace function public.pedir_arrepentimiento(datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre text := left(btrim(coalesce(datos ->> 'nombre', '')), 80);
  v_email text := left(lower(btrim(coalesce(datos ->> 'email', ''))), 120);
  v_codigo text := 'AR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
begin
  if char_length(v_nombre) < 2 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'datos_invalidos' using errcode = 'P0001';
  end if;
  -- Freno contra envíos automáticos en masa.
  if (select count(*) from public.arrepentimientos where creado > now() - interval '1 hour') >= 40 then
    raise exception 'demasiados_pedidos' using errcode = 'P0001';
  end if;
  insert into public.arrepentimientos (codigo, nombre, email, telefono, pedido, motivo)
  values (v_codigo, v_nombre, v_email,
          left(btrim(coalesce(datos ->> 'telefono', '')), 40),
          left(btrim(coalesce(datos ->> 'pedido', '')), 40),
          left(btrim(coalesce(datos ->> 'motivo', '')), 600));
  return jsonb_build_object('codigo', v_codigo);
end;
$$;
revoke all on function public.pedir_arrepentimiento(jsonb) from public;
grant execute on function public.pedir_arrepentimiento(jsonb) to anon, authenticated;

-- Aviso al celular, igual que con los pedidos nuevos.
create or replace function privado.avisar_arrepentimiento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_config public.panel_avisos_config;
begin
  select * into v_config from public.panel_avisos_config where id = 1;
  if v_config.url_funcion is null or not exists (select 1 from public.panel_avisos) then
    return new;
  end if;
  perform net.http_post(
    url := v_config.url_funcion,
    body := jsonb_build_object('accion', 'arrepentimiento', 'id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', v_config.secreto),
    timeout_milliseconds := 8000
  );
  return new;
exception when others then
  -- Si el aviso falla, el pedido de arrepentimiento queda guardado igual.
  return new;
end;
$$;
revoke all on function privado.avisar_arrepentimiento() from public, anon, authenticated;
create trigger arrepentimientos_avisar after insert on public.arrepentimientos
  for each row execute function privado.avisar_arrepentimiento();

-- La configuración de la pasarela solo la puede pedir alguien con sesión (adentro ya se revisa el permiso).
revoke execute on function public.pasarela_panel() from anon;
revoke execute on function public.guardar_pasarela(jsonb) from anon;

-- ---------------------------------------------------------------------
-- Después de correr esto: cargar los mails que entran al panel.
--   insert into public.panel_usuarios (email, nombre, duenio) values ('mail@ejemplo.com', 'Nombre', true);
-- ---------------------------------------------------------------------
