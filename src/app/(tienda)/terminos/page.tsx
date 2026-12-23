import type { Metadata } from "next";
import Link from "next/link";
import { datosDelVendedor, PaginaLegal, Punto } from "@/components/legal/PaginaLegal";
import { obtenerTienda } from "@/lib/tienda";
import { linkWhatsApp } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: "Cómo comprar, pagar, recibir y devolver una pieza.",
  alternates: { canonical: "/terminos" },
};

export default async function Terminos() {
  const { negocio } = await obtenerTienda();
  const { personalizados, envios, retiro, transferencia } = negocio;
  return (
    <PaginaLegal titulo="Términos y condiciones" bajada="Las reglas para comprar en la tienda, sin vueltas.">
      <Punto titulo="Quién vende">
        <p>{datosDelVendedor(negocio)}.</p>
        <p>
          Consultas y reclamos: <a href={linkWhatsApp(negocio)}>WhatsApp {negocio.whatsappVisible}</a> o{" "}
          <a href={`mailto:${negocio.mail}`}>{negocio.mail}</a>. {negocio.atencion}.
        </p>
      </Punto>
      <Punto titulo="Productos y precios">
        <p>
          Las piezas se imprimen en 3D. Pueden tener marcas finas de las capas y pequeñas diferencias de color con las
          fotos. Los precios están en pesos argentinos y no incluyen el envío.
        </p>
        <p>Las piezas a pedido se empiezan a imprimir cuando se confirma el pago. La demora figura en cada producto.</p>
      </Punto>
      <Punto titulo="Pagos">
        <p>
          Medios de pago: {negocio.mediosDePago.map((m) => (m.nota ? `${m.nombre} (${m.nota})` : m.nombre)).join(", ")}.
          {transferencia.descuento > 0 && ` Por transferencia hay ${transferencia.descuento}% de descuento sobre las piezas.`}
        </p>
      </Punto>
      <Punto titulo="Envío y retiro">
        <p>
          Envío por {envios.empresa}: {envios.costo.toLowerCase()}. {envios.alcance}
        </p>
        <p>
          {retiro.publico.trim()}: {retiro.costo.toLowerCase()}. Te pasamos la dirección y el horario cuando el pedido
          está listo.
        </p>
      </Punto>
      <Punto titulo="Si te arrepentís de la compra">
        <p>
          Tenés 10 días corridos desde que recibís la pieza para devolverla, sin explicar el motivo y sin costo. Se pide
          desde el <Link href="/arrepentimiento">botón de arrepentimiento</Link>. Te devolvemos lo que pagaste.
        </p>
        <p>
          No aplica a las piezas hechas a tu medida o personalizadas, ni a las que ya fueron usadas.
        </p>
      </Punto>
      <Punto titulo="Si la pieza llega dañada o con una falla">
        <p>{negocio.cambios} Mandanos una foto por WhatsApp apenas la recibas.</p>
        <p>Además, los productos nuevos tienen la garantía legal de 6 meses.</p>
      </Punto>
      <Punto titulo="Piezas a medida">
        <p>
          Se cotizan antes de empezar y se entregan en {personalizados.entrega}. Si nos mandás un diseño, tenés que
          tener permiso para usarlo.
        </p>
      </Punto>
      <Punto titulo="Tus datos">
        <p>
          Los usamos solo para tu pedido. El detalle está en la <Link href="/privacidad">política de privacidad</Link>.
        </p>
      </Punto>
      <Punto titulo="Defensa del consumidor">
        <p>
          Si no pudimos resolverlo juntos, podés hacer el reclamo en la{" "}
          <a href="https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario" target="_blank" rel="noopener noreferrer">
            ventanilla de Defensa del Consumidor
          </a>
          .
        </p>
      </Punto>
    </PaginaLegal>
  );
}
