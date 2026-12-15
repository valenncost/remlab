"use client";

// Ajustes → Cobrar en línea con Mercado Pago. Las claves se guardan en el
// servidor (pasarela_config) y nunca vuelven al navegador: acá solo se ve si están cargadas.
import { useEffect, useState } from "react";
import { base, mensajeDeError } from "@/lib/panel/base";
import { Campo, Interruptor, Tarjeta, campo, useInterfaz } from "./ui";

interface EstadoPasarela {
  proveedor: string;
  activa: boolean;
  prueba: boolean;
  mercadopago: { conectada: boolean; termina: string; deprueba: boolean };
}

export function PagosConTarjeta() {
  const { avisar, avisarError } = useInterfaz();
  const [estado, setEstado] = useState<EstadoPasarela | null>(null);
  const [error, setError] = useState("");
  const [activa, setActiva] = useState(false);
  const [prueba, setPrueba] = useState(true);
  const [tokenMp, setTokenMp] = useState("");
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

  const conectada = Boolean(estado?.mercadopago.conectada || tokenMp.trim());

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tokenMp.trim() && !/^(APP_USR|TEST)-/.test(tokenMp.trim())) {
      return setFalta("El access token de Mercado Pago empieza con APP_USR- (o TEST- el de prueba).");
    }
    if (activa && !conectada) {
      return setFalta("Para cobrar con Mercado Pago hace falta el access token de la cuenta de REMLAB (o uno de prueba).");
    }
    setFalta("");
    setGuardando(true);
    const { data, error: e2 } = await base().rpc("guardar_pasarela", {
      datos: { proveedor: "mercadopago", activa, prueba, mp_access_token: tokenMp.trim() },
    });
    setGuardando(false);
    if (e2 || !data) return avisarError(e2 ? mensajeDeError(e2) : "No se pudo guardar.");
    setEstado(data as EstadoPasarela);
    setTokenMp("");
    avisar(
      !activa
        ? "Pago en línea apagado."
        : prueba
          ? "Guardado. En modo prueba, el pago aparece solo entrando con ?demo."
          : "Listo: la tienda ya cobra en línea.",
    );
  };

  const info = estado?.mercadopago ?? null;

  return (
    <div id="tarjeta" className="scroll-mt-20">
      <Tarjeta titulo="Cobrar en línea">
        {error ? (
          <p role="alert" className="text-rojo-vivo">
            {error}
          </p>
        ) : !estado || !info ? (
          <div aria-busy="true" className="h-40 animate-pulse rounded-xl bg-white/4" />
        ) : (
          <form onSubmit={guardar} className="flex flex-col gap-5">
            <p className="text-[0.9375rem] text-tinta-2">
              El cliente elige pagar en línea en el carrito, paga en la página de la pasarela y vuelve a la tienda. El
              pedido queda marcado como cobrado solo y te llega un aviso.
            </p>

            <p
              className={`rounded-lg px-3.5 py-3 text-[0.9375rem] ${
                info.conectada ? "bg-ok/12 text-ok" : "bg-aviso/12 text-aviso"
              }`}
            >
              {info.conectada
                ? `Cuenta conectada (clave terminada en ${info.termina})${
                    info.deprueba ? ", de prueba" : ""
                  }.`
                : "Falta el access token de Mercado Pago de REMLAB."}
            </p>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold">Cobrar en línea en la tienda</p>
                <p className="mt-0.5 text-[0.9375rem] text-tinta-2">Suma la opción de pagar en línea en el carrito.</p>
              </div>
              <Interruptor activo={activa} alCambiar={setActiva} etiqueta="Cobrar en línea en la tienda" />
            </div>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold">Modo prueba</p>
                <p className="mt-0.5 text-[0.9375rem] text-tinta-2">
                  Se paga con tarjetas de prueba y no se cobra nada. La opción aparece solo entrando con{" "}
                  <span className="dato text-tinta">remlab3d.com/carrito?demo</span>, así ningún cliente la ve.
                </p>
              </div>
              <Interruptor activo={prueba} alCambiar={setPrueba} etiqueta="Modo prueba" />
            </div>

            <div className="grid gap-4 border-t border-linea pt-5 sm:grid-cols-2">
              <Campo
                etiqueta={info.conectada ? "Cambiar el access token" : "Access token de Mercado Pago"}
                opcional={info.conectada}
                className="sm:col-span-2"
              >
                <input
                  value={tokenMp}
                  onChange={(e) => setTokenMp(e.target.value)}
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="APP_USR-…"
                  className={campo}
                />
              </Campo>
              <p className="text-[0.875rem] text-tinta-2 sm:col-span-2">
                En mercadopago.com.ar/developers → Tus integraciones → crear una aplicación (Checkout Pro) →
                Credenciales de producción. Para probar, usá las Credenciales de prueba (empiezan con TEST-). Se
                guarda en el servidor y no se vuelve a mostrar.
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
