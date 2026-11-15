"use client";

// Pantallas de ingreso al panel: entrar, crear el acceso, recuperar y cambiar la contraseña.
import { useState } from "react";
import { Logo } from "@/components/sitio/Logo";
import { base } from "@/lib/panel/base";
import { Campo, campo } from "./ui";
import { useSesion } from "./Sesion";

type Modo = "entrar" | "crear" | "recuperar";

const TITULOS: Record<Modo, string> = {
  entrar: "Entrar al panel",
  crear: "Crear mi acceso",
  recuperar: "Recuperar la contraseña",
};

function Marco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh place-items-center px-5 py-10">
      <div className="w-full max-w-[25rem]">
        <Logo className="h-8" />
        <h1 className="mt-8 text-[1.75rem] leading-tight font-bold [font-stretch:112%]">{titulo}</h1>
        {children}
      </div>
    </div>
  );
}

function traducir(mensaje: string): string {
  if (/Invalid login credentials/i.test(mensaje)) return "El mail o la contraseña no coinciden.";
  if (/Email not confirmed/i.test(mensaje)) {
    return "Todavía no confirmaste tu mail. Abrí el mail que te mandamos y tocá el botón de confirmar.";
  }
  if (/rate limit|too many|only request this after/i.test(mensaje)) {
    return "Se hicieron muchos intentos seguidos. Esperá unos minutos y probá de nuevo.";
  }
  if (/at least|should be/i.test(mensaje) && /password/i.test(mensaje)) {
    return "La contraseña es muy corta o muy simple. Usá al menos 8 caracteres.";
  }
  if (/not authorized|sending .*email/i.test(mensaje)) {
    return "No se pudo mandar el mail a esa dirección. Avisale a quien administra el panel.";
  }
  if (/Failed to fetch|NetworkError/i.test(mensaje)) return "No hay conexión. Revisá internet y probá de nuevo.";
  return mensaje;
}

export function Acceso() {
  const [modo, setModo] = useState<Modo>("entrar");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cambiarModo = (nuevo: Modo) => {
    setModo(nuevo);
    setError("");
    setAviso("");
  };

  const alEnviar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const email = String(datos.get("email") ?? "").trim().toLowerCase();
    const clave = String(datos.get("clave") ?? "");
    setError("");
    setAviso("");

    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Escribí tu mail completo, por ejemplo nombre@gmail.com.");
    if (modo !== "recuperar" && clave.length < 8) {
      return setError("La contraseña tiene que tener al menos 8 caracteres.");
    }

    setOcupado(true);
    const vuelta = `${window.location.origin}/panel`;
    try {
      if (modo === "entrar") {
        const { error: falla } = await base().auth.signInWithPassword({ email, password: clave });
        if (falla) setError(traducir(falla.message));
      } else if (modo === "crear") {
        const { data, error: falla } = await base().auth.signUp({
          email,
          password: clave,
          options: { emailRedirectTo: vuelta },
        });
        if (falla) setError(traducir(falla.message));
        else if (!data.session) {
          setAviso(
            "Te mandamos un mail para confirmar la cuenta. Abrilo, tocá el botón y después entrá acá con tu mail y tu contraseña.",
          );
          setModo("entrar");
        }
      } else {
        const { error: falla } = await base().auth.resetPasswordForEmail(email, { redirectTo: vuelta });
        if (falla) setError(traducir(falla.message));
        else setAviso("Si ese mail tiene acceso, le llega un mensaje con el link para elegir una contraseña nueva.");
      }
    } catch (falla) {
      setError(traducir(falla instanceof Error ? falla.message : String(falla)));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Marco titulo={TITULOS[modo]}>
      <p className="mt-2 text-tinta-2">
        {modo === "entrar" && "Pedidos, productos y datos de la tienda."}
        {modo === "crear" && "Solo para los mails habilitados por quien administra la tienda."}
        {modo === "recuperar" && "Te mandamos un link para elegir una contraseña nueva."}
      </p>

      <form onSubmit={alEnviar} noValidate className="mt-7 flex flex-col gap-4">
        <Campo etiqueta="Mail">
          <input
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            className={campo}
          />
        </Campo>
        {modo !== "recuperar" && (
          <Campo etiqueta="Contraseña" ayuda={modo === "crear" ? "Al menos 8 caracteres." : undefined}>
            <input
              name="clave"
              type="password"
              autoComplete={modo === "crear" ? "new-password" : "current-password"}
              required
              className={campo}
            />
          </Campo>
        )}

        {error && (
          <p role="alert" className="text-[0.9375rem] text-rojo-vivo">
            {error}
          </p>
        )}
        {aviso && (
          <p role="status" className="rounded-lg bg-panel p-3.5 text-[0.9375rem]">
            {aviso}
          </p>
        )}

        <button type="submit" disabled={ocupado} className="boton boton-rojo mt-1 w-full">
          {ocupado
            ? "Un momento…"
            : modo === "entrar"
              ? "Entrar"
              : modo === "crear"
                ? "Crear mi acceso"
                : "Mandarme el link"}
        </button>
      </form>

      <div className="mt-6 flex flex-col items-start gap-1 text-[0.9375rem]">
        {modo !== "entrar" && (
          <button type="button" onClick={() => cambiarModo("entrar")} className="enlace min-h-11 text-tinta-2 hover:text-tinta">
            Ya tengo acceso: entrar
          </button>
        )}
        {modo !== "crear" && (
          <button type="button" onClick={() => cambiarModo("crear")} className="enlace min-h-11 text-tinta-2 hover:text-tinta">
            Es mi primera vez: crear mi acceso
          </button>
        )}
        {modo !== "recuperar" && (
          <button type="button" onClick={() => cambiarModo("recuperar")} className="enlace min-h-11 text-tinta-2 hover:text-tinta">
            Olvidé mi contraseña
          </button>
        )}
      </div>
    </Marco>
  );
}

/** Después de tocar el link de "olvidé mi contraseña". */
export function NuevaClave() {
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const alEnviar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const clave = String(new FormData(evento.currentTarget).get("clave") ?? "");
    if (clave.length < 8) return setError("La contraseña tiene que tener al menos 8 caracteres.");
    setOcupado(true);
    const { error: falla } = await base().auth.updateUser({ password: clave });
    setOcupado(false);
    if (falla) setError(traducir(falla.message));
  };

  return (
    <Marco titulo="Elegí una contraseña nueva">
      <form onSubmit={alEnviar} noValidate className="mt-7 flex flex-col gap-4">
        <Campo etiqueta="Contraseña nueva" ayuda="Al menos 8 caracteres." error={error || undefined}>
          <input name="clave" type="password" autoComplete="new-password" required className={campo} />
        </Campo>
        <button type="submit" disabled={ocupado} className="boton boton-rojo w-full">
          {ocupado ? "Guardando…" : "Guardar y entrar"}
        </button>
      </form>
    </Marco>
  );
}

export function SinPermiso({ email }: { email: string }) {
  const { salir } = useSesion();
  return (
    <Marco titulo="Este mail no tiene acceso">
      <p className="mt-3 text-tinta-2">
        Entraste con <span className="break-all text-tinta">{email}</span>, que no está entre los usuarios del
        panel. Pedile a quien administra la tienda que lo sume en Ajustes → Usuarios.
      </p>
      <button type="button" onClick={salir} className="boton boton-linea mt-7">
        Salir y entrar con otro mail
      </button>
    </Marco>
  );
}

export function SinConexion() {
  return (
    <Marco titulo="Falta conectar la base de datos">
      <p className="mt-3 text-tinta-2">
        El panel guarda los productos y los pedidos en una base de datos (Supabase), y todavía no está
        conectada. Los pasos están en el archivo PANEL.md del proyecto.
      </p>
      <p className="mt-3 text-tinta-2">Mientras tanto, la tienda sigue funcionando con los datos de siempre.</p>
    </Marco>
  );
}

export function ErrorDeSesion({ mensaje }: { mensaje: string }) {
  const { reintentar, salir } = useSesion();
  return (
    <Marco titulo="No se pudo abrir el panel">
      <p className="mt-3 text-tinta-2">La base de datos no respondió bien: {mensaje}</p>
      <div className="mt-7 flex flex-col gap-3 xs:flex-row">
        <button type="button" onClick={reintentar} className="boton boton-rojo">
          Probar de nuevo
        </button>
        <button type="button" onClick={salir} className="boton boton-linea">
          Salir
        </button>
      </div>
    </Marco>
  );
}
