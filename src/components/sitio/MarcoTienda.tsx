import { obtenerTienda } from "@/lib/tienda";
import { linkWhatsApp } from "@/lib/whatsapp";
import { FondoVivo } from "./FondoVivo";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { ProveedorTienda } from "./ProveedorTienda";
import { ViajeEstelar } from "./ViajeEstelar";

/**
 * Todo lo que rodea a una página de la tienda pública: datos de la marca para Google,
 * fondo animado, header y pie. También deja los datos de la tienda al alcance de los
 * componentes del navegador (carrito, catálogo, ficha).
 */
export async function MarcoTienda({ children }: { children: React.ReactNode }) {
  const tienda = await obtenerTienda();
  const { negocio } = tienda;

  // Datos de la marca para Google. Solo lo que la tienda ya muestra: sin dirección (el retiro
  // es un dato privado), sin reseñas ni cifras.
  const datosDeLaMarca = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `https://${negocio.dominio}/#organizacion`,
        name: negocio.nombre,
        url: `https://${negocio.dominio}/`,
        logo: `https://${negocio.dominio}/icon.png`,
        description: negocio.descripcion,
        email: negocio.mail,
        sameAs: [`https://www.instagram.com/${negocio.instagram}/`],
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer service",
          telephone: negocio.whatsappVisible,
          availableLanguage: "es",
          url: linkWhatsApp(negocio),
        },
      },
      {
        "@type": "WebSite",
        "@id": `https://${negocio.dominio}/#sitio`,
        url: `https://${negocio.dominio}/`,
        name: negocio.nombre,
        inLanguage: "es-AR",
        publisher: { "@id": `https://${negocio.dominio}/#organizacion` },
      },
    ],
  };

  return (
    <ProveedorTienda tienda={tienda}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datosDeLaMarca).replace(/</g, "\\u003c") }}
      />
      <FondoVivo />
      <ViajeEstelar />
      <Header whatsapp={linkWhatsApp(negocio)} />
      <main id="contenido" className="flex-1">
        {children}
      </main>
      <Footer negocio={negocio} />
    </ProveedorTienda>
  );
}
