import type { Metadata } from "next";
import { datosDelVendedor, PaginaLegal, Punto } from "@/components/legal/PaginaLegal";
import { obtenerTienda } from "@/lib/tienda";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: "Qué datos pedimos, para qué los usamos y cómo pedir que los borremos.",
  alternates: { canonical: "/privacidad" },
};

export default async function Privacidad() {
  const { negocio } = await obtenerTienda();
  return (
    <PaginaLegal titulo="Política de privacidad" bajada="Pedimos lo justo para hacer tu pedido y entregarlo.">
      <Punto titulo="Quién guarda tus datos">
        <p>{datosDelVendedor(negocio)}.</p>
      </Punto>
      <Punto titulo="Qué datos pedimos">
        <p>
          Nombre, teléfono y mail. Si pedís envío, también DNI y dirección. El carrito se guarda solo en tu navegador.
        </p>
      </Punto>
      <Punto titulo="Para qué los usamos">
        <p>Para preparar el pedido, cobrarlo, entregarlo y avisarte cómo va. No los vendemos ni los usamos para publicidad.</p>
      </Punto>
      <Punto titulo="Con quién se comparten">
        <p>
          Con {negocio.envios.empresa} lo necesario para el envío, y con Mercado Pago si pagás por ahí: los datos de la
          tarjeta los cargás en su página y nosotros nunca los vemos. La tienda y sus datos están guardados en servidores
          de Hostinger y Supabase.
        </p>
      </Punto>
      <Punto titulo="Tus derechos">
        <p>
          Podés pedir ver, corregir o borrar tus datos escribiendo a <a href={`mailto:${negocio.mail}`}>{negocio.mail}</a>{" "}
          (Ley 25.326). La autoridad de control es la Agencia de Acceso a la Información Pública.
        </p>
      </Punto>
    </PaginaLegal>
  );
}
