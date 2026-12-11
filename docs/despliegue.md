# Despliegue de Fot.drew

Tiempo estimado: 30–45 minutos. Necesitas cuentas de GitHub, Vercel, Neon (o cualquier PostgreSQL) y Cloudflare, y acceso al DNS de `fotdrew.es`.

## 1. Base de datos (Neon)

1. En Vercel → *Storage* → *Neon* (o en neon.tech) crea una base de datos en la región de Fráncfort o París.
2. Copia la cadena **con pooling** (`...-pooler...?sslmode=require`) para `DATABASE_URL`.

## 2. Cloudflare R2

1. En Cloudflare → R2, crea dos buckets:
   - `fotdrew-originals` (privado, sin acceso público).
   - `fotdrew-public` (derivados).
2. En `fotdrew-public` → *Settings* → *Custom Domains*, conecta `img.fotdrew.es`. Así las fotos se sirven por el CDN de Cloudflare.
3. En `fotdrew-originals` → *Settings* → *CORS policy*, pega el contenido de [`r2-cors.json`](r2-cors.json) (permite el `PUT` directo desde tu web).
4. En R2 → *Manage API tokens*, crea un token con permiso **Object Read & Write** limitado a esos dos buckets. Guarda el *Access Key ID*, el *Secret Access Key* y tu *Account ID*.

## 3. Vercel

1. Importa el repositorio de GitHub en Vercel (framework: Next.js).
2. Añade las variables de entorno de `.env.example` en *Settings → Environment Variables* (Production):

| Variable | Valor |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://fotdrew.es` |
| `BETTER_AUTH_URL` | `https://fotdrew.es` |
| `DATABASE_URL` | cadena de Neon con pooling |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
| `IP_HASH_SALT` | `openssl rand -hex 16` |
| `CRON_SECRET` | `openssl rand -hex 32` |
| `STORAGE_DRIVER` | `r2` |
| `NEXT_PUBLIC_IMAGES_URL` | `https://img.fotdrew.es` |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | del paso 2 |
| `R2_ORIGINALS_BUCKET`, `R2_PUBLIC_BUCKET` | `fotdrew-originals`, `fotdrew-public` |
| `RESEND_API_KEY`, `CONTACT_NOTIFY_EMAIL` (opcional) | para recibir un email por cada mensaje |

3. Despliega. El comando de build (`vercel.json`) aplica las migraciones antes de compilar.
4. Desde tu ordenador, con `DATABASE_URL` de producción en un `.env` temporal:
   ```bash
   npm run db:seed
   npm run admin:create
   ```
   Borra ese `.env` temporal después.

## 4. Dominio

1. En Vercel → *Domains*, añade `fotdrew.es` y `www.fotdrew.es` (redirige www → raíz).
2. Cambia los registros DNS donde indique Vercel. `img.fotdrew.es` ya apunta a R2 (paso 2).

## Migración desde Netlify (web antigua)

La web antigua se publica en Netlify desde `master`. Para que no se caiga en ningún momento:

1. En Vercel → *Settings → Git*, pon **Production Branch** = `nueva-web` mientras pruebas.
2. Prueba primero en la dirección `*.vercel.app`: usa esa URL en `NEXT_PUBLIC_SITE_URL` y `BETTER_AUTH_URL`, y añádela a `AllowedOrigins` en la política CORS de R2.
3. Cuando todo funcione, cambia las dos variables a `https://fotdrew.es`, vuelve a desplegar y haz el paso 4 (dominio y DNS).
4. Con el dominio ya en Vercel, en Netlify → *Site configuration → Build & deploy* desconecta el repositorio (o borra el sitio).
5. Fusiona el pull request en `master` y vuelve a poner **Production Branch** = `master` en Vercel.

## 5. Comprobaciones tras el lanzamiento

- [ ] `https://fotdrew.es/admin` pide login y entras con tu cuenta.
- [ ] Subes 2–3 fotos a una galería y pasan a «Lista».
- [ ] La galería se ve en la web y las imágenes vienen de `img.fotdrew.es`.
- [ ] El formulario de contacto envía y el mensaje aparece en *Mensajes*.
- [ ] `https://fotdrew.es/sitemap.xml` y `/robots.txt` responden.
- [ ] Da de alta el sitemap en Google Search Console.
- [ ] En Vercel → *Cron Jobs* aparece la limpieza diaria.

## Límites y costes de referencia

- Vercel Hobby: funciones de hasta 2 GB y 300 s; el procesado de una foto tarda unos segundos.
- R2: 10 GB gratis, luego ~0,0185 $/GB-mes, salida de datos gratis.
- Tamaño máximo por foto: `UPLOAD_MAX_FILE_MB` (60 MB por defecto).
