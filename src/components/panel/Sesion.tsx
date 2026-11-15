"use client";

// Quién está usando el panel. Decide si se muestra el ingreso o el panel.
import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { hayConexion } from "@/data/conexion";
import { base } from "@/lib/panel/base";

export type Fase =
  | { fase: "cargando" }
  /** Falta completar src/data/conexion.ts. */
  | { fase: "sin-conexion" }
  | { fase: "afuera" }
  /** Llegó desde el mail de "olvidé mi contraseña": tiene que elegir una nueva. */
  | { fase: "nueva-clave"; email: string }
  /** Inició sesión, pero su mail no está entre los usuarios del panel. */
  | { fase: "sin-permiso"; email: string }
  | { fase: "adentro"; email: string; nombre: string }
  | { fase: "error"; mensaje: string };

const Contexto = createContext<{ estado: Fase; salir: () => Promise<void>; reintentar: () => void } | null>(null);

export function useSesion() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useSesion se usó fuera del panel.");
  return contexto;
}

/** Datos de quien está adentro. Solo se puede usar en pantallas del panel ya abiertas. */
export function useUsuario(): { email: string; nombre: string } {
  const { estado } = useSesion();
  if (estado.fase !== "adentro") throw new Error("No hay una sesión abierta.");
  return estado;
}

export function ProveedorSesion({ children }: { children: React.ReactNode }) {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  const [recuperando, setRecuperando] = useState(false);
  const [permiso, setPermiso] = useState<
    { de: string; vuelta: number; nombre: string | null; error?: string } | undefined
  >(undefined);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    if (!hayConexion) return;
    const { data } = base().auth.onAuthStateChange((evento, nueva) => {
      setSesion(nueva);
      if (evento === "PASSWORD_RECOVERY") setRecuperando(true);
      if (evento === "USER_UPDATED" || evento === "SIGNED_OUT") setRecuperando(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const idUsuario = sesion?.user.id;
  const email = sesion?.user.email?.toLowerCase() ?? "";

  // Con sesión abierta, se fija si ese mail es un usuario del panel.
  useEffect(() => {
    if (!idUsuario || !email) return;
    let vigente = true;
    base()
      .from("panel_usuarios")
      .select("email,nombre")
      .eq("email", email)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!vigente) return;
        setPermiso({
          de: idUsuario,
          vuelta,
          nombre: data ? String(data.nombre ?? "") : null,
          error: error?.message,
        });
      });
    return () => {
      vigente = false;
    };
  }, [idUsuario, email, vuelta]);

  const salir = useCallback(async () => {
    await base().auth.signOut();
  }, []);
  const reintentar = useCallback(() => setVuelta((v) => v + 1), []);

  let estado: Fase;
  if (!hayConexion) estado = { fase: "sin-conexion" };
  else if (sesion === undefined) estado = { fase: "cargando" };
  else if (!sesion || !idUsuario) estado = { fase: "afuera" };
  else if (recuperando) estado = { fase: "nueva-clave", email };
  else if (!permiso || permiso.de !== idUsuario || permiso.vuelta !== vuelta) estado = { fase: "cargando" };
  else if (permiso.error) estado = { fase: "error", mensaje: permiso.error };
  else if (permiso.nombre === null) estado = { fase: "sin-permiso", email };
  else estado = { fase: "adentro", email, nombre: permiso.nombre };

  return <Contexto.Provider value={{ estado, salir, reintentar }}>{children}</Contexto.Provider>;
}
