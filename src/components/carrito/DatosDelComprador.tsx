"use client";

// Datos del comprador en el carrito: contacto (mail, nombre, apellido, teléfono con
// prefijo, DNI) y dirección de envío completa. Los campos no se controlan: se leen del
// formulario al enviar con `leerComprador`, que valida y arma lo que se guarda.
import type { Entrega } from "@/lib/whatsapp";

export const PROVINCIAS = [
  "Buenos Aires",
  "Ciudad Autónoma de Buenos Aires",
  "Catamarca",
  "Chaco",
  "Chubut",
  "Córdoba",
  "Corrientes",
  "Entre Ríos",
  "Formosa",
  "Jujuy",
  "La Pampa",
  "La Rioja",
  "Mendoza",
  "Misiones",
  "Neuquén",
  "Río Negro",
  "Salta",
  "San Juan",
  "San Luis",
  "Santa Cruz",
  "Santa Fe",
  "Santiago del Estero",
  "Tierra del Fuego",
  "Tucumán",
];

const PAISES = [
  { codigo: "54", nombre: "Argentina" },
  { codigo: "598", nombre: "Uruguay" },
  { codigo: "56", nombre: "Chile" },
  { codigo: "595", nombre: "Paraguay" },
  { codigo: "591", nombre: "Bolivia" },
  { codigo: "55", nombre: "Brasil" },
  { codigo: "51", nombre: "Perú" },
  { codigo: "57", nombre: "Colombia" },
  { codigo: "52", nombre: "México" },
  { codigo: "34", nombre: "España" },
  { codigo: "1", nombre: "Estados Unidos" },
];

export type CampoComprador =
  | "email"
  | "nombre"
  | "apellido"
  | "area"
  | "numero"
  | "dni"
  | "calle"
  | "altura"
  | "cp"
  | "ciudad"
  | "provincia";

export type ErroresComprador = Partial<Record<CampoComprador, string>>;

/** Orden en que se revisan los campos: el primero con error recibe el foco. */
export const ORDEN_CAMPOS: CampoComprador[] = [
  "email",
  "nombre",
  "apellido",
  "area",
  "numero",
  "dni",
  "calle",
  "altura",
  "cp",
  "ciudad",
  "provincia",
];

export interface Comprador {
  email: string;
  /** Nombre y apellido juntos. */
  nombre: string;
  /** Con prefijo internacional, por ejemplo "+54 9 291 4712174". */
  telefono: string;
  dni: string;
  /** Una línea: "Rivadavia 100, Piso 2 B, Punta Alta (CP 8109), Buenos Aires". Vacía si retira. */
  direccion: string;
}

const soloDigitos = (texto: string) => texto.replace(/\D/g, "");

/** Valida el formulario y arma los datos del comprador. Si hay errores, `comprador` es null. */
export function leerComprador(
  datos: FormData,
  { entrega, pideDni }: { entrega: Entrega; pideDni: boolean },
): { comprador: Comprador | null; errores: ErroresComprador } {
  const leer = (campo: string) => String(datos.get(campo) ?? "").trim().replace(/\s+/g, " ");
  const errores: ErroresComprador = {};

  const email = leer("email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errores.email = "Escribí un mail válido, por ejemplo nombre@gmail.com.";

  const nombre = leer("nombre");
  const apellido = leer("apellido");
  if (nombre.length < 2) errores.nombre = "Escribí tu nombre.";
  if (apellido.length < 2) errores.apellido = "Escribí tu apellido.";

  // Teléfono: en Argentina, código de área sin 0 y número sin 15 (10 dígitos en total).
  const pais = leer("pais") || "54";
  let area = soloDigitos(leer("area")).replace(/^0+/, "");
  let numero = soloDigitos(leer("numero"));
  let telefono = "";
  if (pais === "54") {
    if (numero.startsWith("15") && area.length + numero.length === 12) numero = numero.slice(2);
    if (area.length < 2 || area.length > 4) errores.area = "Código de área sin el 0, por ejemplo 11 o 291.";
    else if (area.length + numero.length !== 10) {
      errores.numero = "Revisá el número: sin el 15, y entre el código de área y el número tienen que ser 10 dígitos.";
    }
    telefono = `+54 9 ${area} ${numero}`;
  } else {
    numero = soloDigitos(`${area}${numero}`);
    area = "";
    if (numero.length < 6 || numero.length > 13) errores.numero = "Revisá el número de teléfono.";
    telefono = `+${pais} ${numero}`;
  }

  const dni = soloDigitos(leer("dni"));
  const conDni = pideDni || entrega === "envio";
  if (conDni && (dni.length < 7 || dni.length > 11)) errores.dni = "Escribí tu DNI, sin puntos.";

  let direccion = "";
  if (entrega === "envio") {
    const calle = leer("calle");
    const altura = leer("altura");
    const piso = leer("piso");
    const cp = leer("cp").toUpperCase();
    const ciudad = leer("ciudad");
    const provincia = leer("provincia");
    if (calle.length < 2) errores.calle = "Escribí la calle.";
    if (!altura) errores.altura = "Escribí el número (o S/N).";
    // 8000, X5000 o el código completo B8000ABC.
    if (!/^[A-Z]?\d{4}([A-Z]{3})?$/.test(cp.replace(/\s/g, ""))) errores.cp = "Código postal de 4 números, por ejemplo 8000.";
    if (ciudad.length < 2) errores.ciudad = "Escribí la ciudad o localidad.";
    if (!PROVINCIAS.includes(provincia)) errores.provincia = "Elegí la provincia.";
    direccion = `${calle} ${altura}${piso ? `, ${piso}` : ""}, ${ciudad} (CP ${cp.replace(/\s/g, "")}), ${provincia}`;
  }

  if (Object.keys(errores).length) return { comprador: null, errores };
  return {
    comprador: { email, nombre: `${nombre} ${apellido}`, telefono, dni: conDni ? dni : "", direccion },
    errores,
  };
}

/* ------------------------------------------------------------------ */

const campo =
  "mt-1.5 block min-h-12 w-full appearance-none rounded-lg bg-fondo px-3.5 py-3 text-base text-tinta shadow-[inset_0_0_0_1.5px_var(--color-linea)] transition-shadow duration-200 placeholder:text-tinta-2/70 hover:shadow-[inset_0_0_0_1.5px_var(--color-tinta-2)] focus:shadow-[inset_0_0_0_1.5px_var(--color-tinta)] focus:outline-none aria-invalid:shadow-[inset_0_0_0_1.5px_var(--color-rojo-vivo)]";
const etiqueta = "block text-[0.9375rem] font-medium";

function Campo({
  id,
  nombre,
  titulo,
  error,
  ayuda,
  opcional,
  className,
  limpiar,
  children,
}: {
  id: string;
  nombre: CampoComprador | "piso" | "pais";
  titulo: string;
  error?: string;
  ayuda?: string;
  opcional?: boolean;
  className?: string;
  limpiar: (campo: CampoComprador) => void;
  children: (props: {
    id: string;
    name: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
    onChange: () => void;
    className: string;
  }) => React.ReactNode;
}) {
  const idCampo = `${id}-${nombre}`;
  const descripcion = error ? `${idCampo}-error` : ayuda ? `${idCampo}-ayuda` : undefined;
  return (
    <div className={className}>
      <label htmlFor={idCampo} className={etiqueta}>
        {titulo}
        {opcional && <span className="font-normal text-tinta-2"> (opcional)</span>}
      </label>
      {children({
        id: idCampo,
        name: nombre,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": descripcion,
        onChange: () => error && limpiar(nombre as CampoComprador),
        className: campo,
      })}
      {error ? (
        <p id={`${idCampo}-error`} role="alert" className="mt-1.5 text-[0.875rem] text-rojo-vivo">
          {error}
        </p>
      ) : (
        ayuda && (
          <p id={`${idCampo}-ayuda`} className="mt-1.5 text-[0.875rem] text-tinta-2">
            {ayuda}
          </p>
        )
      )}
    </div>
  );
}

export function DatosDelComprador({
  id,
  entrega,
  pideDni,
  errores,
  limpiar,
}: {
  id: string;
  entrega: Entrega;
  pideDni: boolean;
  errores: ErroresComprador;
  limpiar: (campo: CampoComprador) => void;
}) {
  const conDni = pideDni || entrega === "envio";
  const comun = { id, limpiar };

  return (
    <>
      <fieldset className="mt-6 border-t border-linea pt-5">
        <legend className="text-[0.9375rem] font-semibold">Tus datos</legend>
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4">
          <Campo {...comun} nombre="email" titulo="Mail" error={errores.email} className="col-span-2">
            {(p) => <input {...p} type="email" inputMode="email" autoComplete="email" maxLength={120} />}
          </Campo>
          <Campo {...comun} nombre="nombre" titulo="Nombre" error={errores.nombre}>
            {(p) => <input {...p} type="text" autoComplete="given-name" maxLength={40} />}
          </Campo>
          <Campo {...comun} nombre="apellido" titulo="Apellido" error={errores.apellido}>
            {(p) => <input {...p} type="text" autoComplete="family-name" maxLength={40} />}
          </Campo>

          <div className="col-span-2">
            <p className={etiqueta} id={`${id}-telefono-titulo`}>
              Teléfono (WhatsApp)
            </p>
            <div className="grid grid-cols-[6.75rem_5.5rem_minmax(0,1fr)] gap-2" role="group" aria-labelledby={`${id}-telefono-titulo`}>
              <div>
                <label htmlFor={`${id}-pais`} className="sr-only">
                  País
                </label>
                <select id={`${id}-pais`} name="pais" defaultValue="54" autoComplete="tel-country-code" className={`${campo} desplegable pr-8`}>
                  {PAISES.map((p) => (
                    <option key={p.codigo} value={p.codigo}>
                      {p.nombre === "Argentina" ? "🇦🇷 +54" : `+${p.codigo} ${p.nombre}`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`${id}-area`} className="sr-only">
                  Código de área
                </label>
                <input
                  id={`${id}-area`}
                  name="area"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-area-code"
                  maxLength={5}
                  placeholder="291"
                  aria-invalid={errores.area ? true : undefined}
                  aria-describedby={`${id}-telefono-ayuda`}
                  onChange={() => errores.area && limpiar("area")}
                  className={campo}
                />
              </div>
              <div>
                <label htmlFor={`${id}-numero`} className="sr-only">
                  Número de teléfono
                </label>
                <input
                  id={`${id}-numero`}
                  name="numero"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-local"
                  maxLength={12}
                  placeholder="4712174"
                  aria-invalid={errores.numero ? true : undefined}
                  aria-describedby={`${id}-telefono-ayuda`}
                  onChange={() => errores.numero && limpiar("numero")}
                  className={campo}
                />
              </div>
            </div>
            {errores.area || errores.numero ? (
              <p id={`${id}-telefono-ayuda`} role="alert" className="mt-1.5 text-[0.875rem] text-rojo-vivo">
                {errores.area ?? errores.numero}
              </p>
            ) : (
              <p id={`${id}-telefono-ayuda`} className="mt-1.5 text-[0.875rem] text-tinta-2">
                Código de área sin el 0 y número sin el 15.
              </p>
            )}
          </div>

          {conDni && (
            <Campo
              {...comun}
              nombre="dni"
              titulo="DNI"
              error={errores.dni}
              ayuda={entrega === "envio" ? "Para despachar el envío a tu nombre." : "Lo pide el banco para pagar con tarjeta."}
              className="col-span-2"
            >
              {(p) => <input {...p} type="text" inputMode="numeric" autoComplete="off" maxLength={13} placeholder="30123456" />}
            </Campo>
          )}
        </div>
      </fieldset>

      {entrega === "envio" && (
        <fieldset className="mt-6 border-t border-linea pt-5">
          <legend className="text-[0.9375rem] font-semibold">Dirección de envío</legend>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_6.5rem] gap-x-3 gap-y-4">
            <Campo {...comun} nombre="calle" titulo="Calle" error={errores.calle}>
              {(p) => <input {...p} type="text" autoComplete="address-line1" maxLength={80} />}
            </Campo>
            <Campo {...comun} nombre="altura" titulo="Número" error={errores.altura}>
              {(p) => <input {...p} type="text" inputMode="numeric" maxLength={10} />}
            </Campo>
            <Campo {...comun} nombre="piso" titulo="Piso / depto" opcional className="col-span-2">
              {(p) => <input {...p} type="text" autoComplete="address-line2" maxLength={30} placeholder="2° B" />}
            </Campo>
            <Campo {...comun} nombre="ciudad" titulo="Ciudad o localidad" error={errores.ciudad}>
              {(p) => <input {...p} type="text" autoComplete="address-level2" maxLength={60} />}
            </Campo>
            <Campo {...comun} nombre="cp" titulo="Cód. postal" error={errores.cp}>
              {(p) => <input {...p} type="text" inputMode="numeric" autoComplete="postal-code" maxLength={8} placeholder="8000" />}
            </Campo>
            <Campo {...comun} nombre="provincia" titulo="Provincia" error={errores.provincia} className="col-span-2">
              {(p) => (
                <select {...p} defaultValue="" autoComplete="address-level1" className={`${p.className} desplegable cursor-pointer pr-10`}>
                  <option value="" disabled>
                    Elegí la provincia
                  </option>
                  {PROVINCIAS.map((provincia) => (
                    <option key={provincia}>{provincia}</option>
                  ))}
                </select>
              )}
            </Campo>
          </div>
        </fieldset>
      )}
    </>
  );
}
