# Subir REMLAB a Hostinger

La tienda es una app Node.js (Next.js). Hostinger instala las dependencias, la compila y la levanta sola. Hay dos formas de subirla: con un ZIP o desde GitHub.

## Requisitos

- Plan Business (o Cloud) de Hostinger, que admite apps Node.js.

## Opción A: subir un ZIP

### 1. Armar el ZIP

Desde la carpeta del proyecto:

```bash
git archive --format=zip -o ../remlab-hostinger.zip HEAD
```

Queda `remlab-hostinger.zip` al lado de la carpeta `remlab`. Incluye solo lo que hace falta: sin `node_modules`, sin las fotos originales y sin archivos de prueba. Lleva lo último que esté guardado con commit.

No lo armes con "Enviar a → Carpeta comprimida" de Windows sobre la carpeta `remlab`: mete `node_modules` (cientos de MB) y deja todo adentro de una subcarpeta, y Hostinger necesita `package.json` en la raíz del ZIP.

### 2. Subirlo en hPanel

1. **Websites → Add Website → Node.js web app**.
2. Elegí **Upload your files** y subí `remlab-hostinger.zip`.
3. Hostinger detecta Next.js y completa la configuración. Revisá que quede así:

   | Campo | Valor |
   |---|---|
   | Framework / tipo de app | Next.js (`next`) |
   | Versión de Node.js | **22** |
   | Comando de build | `build` (o `npm run build`) |
   | Carpeta de salida | `.next` |
   | Archivo de entrada | vacío (no se usa con Next.js) |
   | Variables de entorno | ninguna |

4. **Deploy**. La primera vez tarda unos minutos.
5. En **Dominios**, apuntá `remlab3d.com` a esta app y activá el certificado SSL (HTTPS). El botón de realidad aumentada solo funciona con HTTPS.

### 3. Actualizar la tienda más adelante

Volvé a armar el ZIP (paso 1) y, en la app de Hostinger, elegí **Upload new files** y después **Redeploy**.

## Opción B: desde GitHub

1. **Websites → Add Website → Node.js web app**.
2. Conectá tu cuenta de GitHub y elegí el repo `remlab`, rama `main`.
3. Los mismos valores de la tabla de arriba.
4. **Deploy**.

Con esta opción, cada vez que subas cambios a `main` Hostinger vuelve a compilar y publicar solo.

## Si algo falla

- **El build falla por la versión de Node**: la tienda necesita Node 20.9 o superior. Elegí 22.
- **El build falla al descargar las tipografías**: Next baja Archivo y Martian Mono de Google Fonts durante la compilación. Volvé a lanzar el deploy.
- **El build queda en verde pero la app no responde**: revisá que el tipo de app sea Next.js y que la carpeta de salida sea `.next`.
- **La página carga pero sin fotos o sin el 3D**: revisá que el ZIP tenga la carpeta `public` (con `fotos`, `models`, `posters`, `marca` y `draco`).

## Probar en tu compu

```bash
npm install
npm run dev
```

Abrí http://localhost:3000. Para probar la versión final:

```bash
npm run build
npm start
```
