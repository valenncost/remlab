"use client";

// Ajustes → Cobrar con tarjeta (Mobbex). La clave y el token se guardan en el servidor
// (pasarela_config) y nunca vuelven al navegador: acá solo se ve si están cargados.
import { useEffect, useState } from "react";
import { base, mensajeDeError } from "@/lib/panel/base";
import { Campo, Interruptor, Tarjeta, campo, useInterfaz } from "./ui";

interface EstadoPasarela {
  activa: boolean;
  prueba: boolean;
  conectada: boolean;
  termina: string;
}

export function PagosConTarjeta() {
  const { avisar, avisarError } = useInterfaz();
  const [estado, setEstado] = useState<EstadoPasarela | null>(null);
  const [error, setError] = useState("");
  const [activa, setActiva] = useState(false);
  const [prueba, setPrueba] = useState(true);
  const [apiKey, setApiKey] = useState("");
  const [token, setToken] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [falta, setFalta] = useState("");

  useEffect(() => {
    let vigente = true;
    base()
      .rpc("pasarela_panel")
      .then(({ data, error: e }) => {
        if (!vigente) return;
        if (e || !data) return setError(e ? mensajeDeError(e) : "No se pudo leer la configuración.");
        const d = data as EstadoPasarela;
        setEstado(d);
        setActiva(d.activa);
        setPrueba(d.prueba);
      });
    return () => {
      vigente = false;
    };
  }, []);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const conClaves = estado?.conectada || (apiKey.trim() && token.trim());
    if ((apiKey.trim() && !token.trim()) || (!apiKey.trim() && token.trim())) {
      return setFalta("Pegá las dos: la API key y el access token.");
    }
    if (activa && !prueba && !conClaves) {
      return setFalta("Para cobrar de verdad hacen falta la API key y el access token de la cuenta de Mobbex de REMLAB.");
    }
    setFalta("");
    setGuardando(true);
    const { data, error: e2 } = await base().rpc("guardar_pasarela", {
      datos: { activa, prueba, api_key: apiKey.trim(), access_token: token.trim() },
    });
    setGuardando(false);
    if (e2 || !data) return avisarError(e2 ? mensajeDeError(e2) : "No se pudo guardar.");
    setEstado(data as EstadoPasarela);
    setApiKey("");
    setToken("");
    avisar(
      !activa
        ? "Pago con tarjeta apagado."
        : prueba
          ? "Guardado. En modo prueba, la tarjeta aparece solo entrando con ?demo."
          : "Listo: la tienda ya cobra con tarjeta.",
    );
  };

  return (
    <div id="tarjeta" className="scroll-mt-20">
      <Tarjeta titulo="Cobrar con tarjeta (Mobbex)">
        {error ? (
          <p role="alert" className="text-rojo-vivo">
            {error}
          </p>
        ) : !estado ? (
          <div aria-busy="true" className="h-40 animate-pulse rounded-xl bg-white/4" />
        ) : (
          <form onSubmit={guardar} className="flex flex-col gap-5">
            <p className="text-[0.9375rem] text-tinta-2">
              El cliente elige “Tarjeta de crédito o débito” en el carrito, paga en Mobbex y vuelve a la tienda. El pedido
              queda marcado como cobrado solo y te llega un aviso.
            </p>

            <p
              className={`rounded-lg px-3.5 py-3 text-[0.9375rem] ${
                estado.conectada ? "bg-ok/12 text-ok" : "bg-aviso/12 text-aviso"
              }`}
            >
              {estado.conectada
                ? `Cuenta de Mobbex conectada (clave terminada en ${estado.termina}).`
                : "Todavía sin la cuenta de Mobbex de REMLAB: solo funciona el modo prueba."}
            </p>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold">Cobrar con tarjeta en la tienda</p>
                <p className="mt-0.5 text-[0.9375rem] text-tinta-2">Suma la opción de pagar con tarjeta en el carrito.</p>
              </div>
              <Interruptor activo={activa} alCambiar={setActiva} etiqueta="Cobrar con tarjeta en la tienda" />
            </div>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold">Modo prueba</p>
                <p className="mt-0.5 text-[0.9375rem] text-tinta-2">
                  Se paga con las tarjetas de prueba de Mobbex y no se cobra nada. La opción aparece solo entrando con{" "}
                  <span className="dato text-tinta">remlab3d.com/carrito?demo</span>, así ningún cliente la ve.
                </p>
              </div>
              <Interruptor activo={prueba} alCambiar={setPrueba} etiqueta="Modo prueba" />
            </div>

            <div className="grid gap-4 border-t border-linea pt-5 sm:grid-cols-2">
              <Campo etiqueta={estado.conectada ? "Cambiar la API key" : "API key"} opcional={estado.conectada}>
                <input
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Pegala desde Mobbex"
                  className={campo}
                />
              </Campo>
              <Campo etiqueta={estado.conectada ? "Cambiar el access token" : "Access token"} opcional={estado.conectada}>
                <input
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Pegalo desde Mobbex"
                  className={campo}
                />
              </Campo>
              <p className="text-[0.875rem] text-tinta-2 sm:col-span-2">
                Están en la cuenta de Mobbex de REMLAB, en las credenciales para desarrolladores. Se guardan en el servidor y
                no se vuelven a mostrar.
              </p>
            </div>

            {falta && (
              <p role="alert" className="text-[0.9375rem] text-rojo-vivo">
                {falta}
              </p>
            )}
            <button type="submit" disabled={guardando} className="boton boton-rojo boton-chico self-start">
              {guardando ? "Guardando…" : "Guardar"}
            </button>
          </form>
        )}
      </Tarjeta>
    </div>
  );
}
