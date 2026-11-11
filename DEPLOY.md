# Subir REMLAB a Hostinger

La tienda es una app Node.js estándar (Next.js). Hostinger la compila y la levanta sola desde GitHub.

## Requisitos

- Plan Business (o Cloud) de Hostinger, que admite apps Node.js.
- El proyecto subido a un repositorio de GitHub.

## Pasos en hPanel

1. **Websites → Add Website → Node.js web app**.
2. Elegí **Import Git repository**, conectá tu cuenta de GitHub y seleccioná el repo `remlab`.
3. Hostinger detecta Next.js y completa la configuración. Revisá que quede así:

   | Campo | Valor |
   |---|---|
   | Framework | Next.js |
   | Rama | `main` |
   | Versión de Node | **22.x** |
   | Comando de build | `npm run build` |
   | Comando de inicio | `npm start` |
   | Carpeta de salida | `.next` |

4. **Deploy**. La primera compilación tarda unos minutos.
5. En **Dominios**, apuntá `remlab3d.com` a esta app y activá el certificado SSL (HTTPS). El botón de realidad aumentada solo funciona con HTTPS.

Cada vez que subas cambios a la rama `main`, Hostinger vuelve a compilar y publicar.

## Variables de entorno

Ninguna en esta etapa. Cuando se sume Mercado Pago (etapa 2) habrá que cargar sus credenciales acá, nunca en el código.

## Si algo falla

- **El build falla por la versión de Node**: la tienda necesita Node 20.9 o superior. Elegí 22.x.
- **El build falla al descargar las tipografías**: Next baja Archivo y Martian Mono de Google Fonts durante la compilación. Volvé a lanzar el deploy; si el servidor no tiene salida a internet en el build, avisame y las dejamos dentro del proyecto.
- **La página carga pero los modelos 3D no**: revisá que `public/models`, `public/posters` y `public/draco` estén en el repositorio.

## Probar en tu compu

```bash
npm install
npm run dev
```

Abrí http://localhost:3000. Para probar la versión final, tal como corre en Hostinger:

```bash
npm run build
npm start
```
