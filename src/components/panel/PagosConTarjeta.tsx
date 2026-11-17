"use client";

// Ajustes → Cobrar con tarjeta: Mercado Pago o Mobbex. Las claves se guardan en el
// servidor (pasarela_config) y nunca vuelven al navegador: acá solo se ve si están cargadas.
import { useEffect, useState } from "react";
import { base, mensajeDeError } from "@/lib/panel/base";
import { Campo, Interruptor, Tarjeta, campo, useInterfaz } from "./ui";

type Proveedor = "mercadopago" | "mobbex";

interface EstadoPasarela {
  proveedor: Proveedor;
  activa: boolean;
  prueba: boolean;
  mobbex: { conectada: boolean; termina: string };
  mercadopago: { conectada: boolean; termina: string; deprueba: boolean };
}

const PROVEEDORES: { id: Proveedor; nombre: string; detalle: string }[] = [
  {
    id: "mercadopago",
    nombre: "Mercado Pago",
    detalle: "La más conocida. Tarjetas, cuotas, Rapipago, Pago Fácil y dinero en cuenta.",
  },
  {
    id: "mobbex",
    nombre: "Mobbex",
    detalle: "Suele cobrar menos comisión. Tarjetas, cuotas, efectivo y QR.",
  },
];

export function PagosConTarjeta() {
  const { avisar, avisarError } = useInterfaz();
  const [estado, setEstado] = useState<EstadoPasarela | null>(null);
  const [error, setError] = useState("");
  const [proveedor, setProveedor] = useState<Proveedor>("mercadopago");
  const [activa, setActiva] = useState(false);
  const [prueba, setPrueba] = useState(true);
  const [apiKey, setApiKey] = useState("");
  const [token, setToken] = useState("");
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
        setProveedor(d.proveedor);
        setActiva(d.activa);
        setPrueba(d.prueba);
      });
    return () => {
      vigente = false;
    };
  }, []);

  const conectada =
    proveedor === "mercadopago"
      ? Boolean(estado?.mercadopago.conectada || tokenMp.trim())
      : Boolean(estado?.mobbex.conectada || (apiKey.trim() && token.trim()));

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (proveedor === "mobbex" && Boolean(apiKey.trim()) !== Boolean(token.trim())) {
      return setFalta("Pegá las dos: la API key y el access token de Mobbex.");
    }
    if (proveedor === "mercadopago" && tokenMp.trim() && !/^(APP_USR|TEST)-/.test(tokenMp.trim())) {
      return setFalta("El access token de Mercado Pago empieza con APP_USR- (o TEST- el de prueba).");
    }
    // Mobbex tiene cuenta de prueba pública; Mercado Pago necesita sus propias credenciales, aunque sean de prueba.
    if (activa && !conectada && (proveedor === "mercadopago" || !prueba)) {
      return setFalta(
        proveedor === "mercadopago"
          ? "Para cobrar con Mercado Pago hace falta el access token de la cuenta de REMLAB (o uno de prueba)."
          : "Para cobrar de verdad hacen falta la API key y el access token de la cuenta de Mobbex de REMLAB.",
      );
    }
    setFalta("");
    setGuardando(true);
    const { data, error: e2 } = await base().rpc("guardar_pasarela", {
      datos: { proveedor, activa, prueba, api_key: apiKey.trim(), access_token: token.trim(), mp_access_token: tokenMp.trim() },
    });
    setGuardando(false);
    if (e2 || !data) return avisarError(e2 ? mensajeDeError(e2) : "No se pudo guardar.");
    setEstado(data as EstadoPasarela);
    setApiKey("");
    setToken("");
    setTokenMp("");
    avisar(
      !activa
        ? "Pago en línea apagado."
        : prueba
          ? "Guardado. En modo prueba, el pago aparece solo entrando con ?demo."
          : "Listo: la tienda ya cobra en línea.",
    );
  };

  const info = estado ? (proveedor === "mercadopago" ? estado.mercadopago : estado.mobbex) : null;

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

            <fieldset>
              <legend className="mb-2 font-semibold">Pasarela</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {PROVEEDORES.map((p) => (
                  <label
                    key={p.id}
                    className="flex cursor-pointer flex-col gap-1 rounded-xl p-4 shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-shadow duration-150 has-checked:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-tinta"
                  >
                    <input
                      type="radio"
                      name="proveedor"
                      value={p.id}
                      checked={proveedor === p.id}
                      onChange={() => {
                        setProveedor(p.id);
                        setFalta("");
                      }}
                      className="sr-only"
                    />
                    <span className="font-semibold">
                      {p.nombre}
                      {p.id === "mercadopago" && <span className="font-normal text-tinta-2"> · recomendada</span>}
                    </span>
                    <span className="text-[0.875rem] text-tinta-2">{p.detalle}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <p
              className={`rounded-lg px-3.5 py-3 text-[0.9375rem] ${
                info.conectada ? "bg-ok/12 text-ok" : "bg-aviso/12 text-aviso"
              }`}
            >
              {info.conectada
                ? `Cuenta conectada (clave terminada en ${info.termina})${
                    proveedor === "mercadopago" && estado.mercadopago.deprueba ? ", de prueba" : ""
                  }.`
                : proveedor === "mercadopago"
                  ? "Falta el access token de Mercado Pago de REMLAB."
                  : "Todavía sin la cuenta de Mobbex de REMLAB: solo funciona el modo prueba."}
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
              {proveedor === "mercadopago" ? (
                <>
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
                </>
              ) : (
                <>
                  <Campo etiqueta={info.conectada ? "Cambiar la API key" : "API key"} opcional={info.conectada}>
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
                  <Campo etiqueta={info.conectada ? "Cambiar el access token" : "Access token"} opcional={info.conectada}>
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
                    Están en la cuenta de Mobbex de REMLAB, en las credenciales para desarrolladores. Se guardan en el
                    servidor y no se vuelven a mostrar.
                  </p>
                </>
              )}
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
