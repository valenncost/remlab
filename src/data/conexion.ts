/**
 * CONEXIÓN CON LA BASE DE DATOS (Supabase)
 *
 * Son los dos datos que la tienda y el panel usan para hablar con la base:
 *   url    Project URL            (Supabase → Project Settings → API)
 *   clave  Publishable / anon key (misma pantalla)
 *
 * Los dos son públicos por diseño: viajan al navegador de cualquier visitante.
 * Lo que protege los datos son los permisos de la base (supabase/esquema.sql),
 * no esta clave. Nunca pegues acá la clave "service_role" ni la "secret".
 *
 * Para mudar la tienda a otra cuenta de Supabase alcanza con cambiar estos dos valores.
 * Con los dos vacíos, la tienda muestra los datos de src/data/tienda.ts y el panel
 * avisa que falta conectar la base.
 *
 * Las variables de entorno son opcionales y solo sirven para probar contra otra base
 * sin tocar este archivo (se leen al compilar).
 */
export const conexion = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hzqerpxlahbztwyxvppi.supabase.co",
  clave: process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_Ki0Fqq0Ye8GPNtw0kAG7nA_VHkUYhdl",
};

export const hayConexion = Boolean(conexion.url && conexion.clave);
