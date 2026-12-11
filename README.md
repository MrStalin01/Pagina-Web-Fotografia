# Fot.drew

Portafolio fotográfico personal de Fot.drew: web pública + panel privado para gestionar fotos, galerías y textos.

- **Next.js 16** (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS v4
- **PostgreSQL** + **Prisma 7** (migraciones en `prisma/migrations`)
- **Better Auth**: un único administrador, sin registro público
- **Cloudflare R2** para originales (privado) y derivados (público, CDN) · **Sharp** para generar AVIF/WebP
- Despliegue en **Vercel**

## Cómo funcionan las subidas (por qué la web no se satura)

1. El panel pide al servidor URLs firmadas (10 min, tipo y tamaño firmados) en lotes de 10.
2. El navegador sube **directamente a R2** (3 a la vez, con progreso, reintentos y cancelación). El servidor no recibe los bytes.
3. Por cada foto subida, el panel llama a `/api/uploads/{id}/process`: una función aislada comprueba el archivo, genera 480–3200 px en AVIF y WebP (sin ampliar nunca), un placeholder borroso, y borra los metadatos GPS. Se procesan 2 a la vez.
4. La foto pasa a `READY` y la web pública se regenera (`revalidateTag`). El original se conserva.
5. Un cron diario borra subidas abandonadas.

Las galerías públicas cargan 24 fotos y piden más al hacer scroll (paginación por cursor), con `loading="lazy"` y `srcset`.

## Estructura

```
prisma/              esquema, migraciones y seed (4 categorías vacías)
scripts/             create-admin.ts (única forma de crear la cuenta)
src/app/(public)/    web pública: inicio, portafolio, sobre mí, contacto
src/app/admin/       login y panel privado
src/app/api/         auth, firmas de subida, procesado, cron, almacenamiento local (solo dev)
src/components/      public/ · admin/ · ui/
src/server/          lógica por dominio: auth, images, categories, galleries, settings, contact, storage, security
src/lib/             validaciones Zod y utilidades compartidas
tests/               unit/ · integration/ (Vitest) · e2e/ (Playwright)
```

## Desarrollo local

Requisitos: Node 22+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env          # rellena BETTER_AUTH_SECRET, IP_HASH_SALT y CRON_SECRET (openssl rand …)
createdb fotdrew              # o la base de datos que pongas en DATABASE_URL
npm run db:migrate            # aplica las migraciones
npm run db:seed               # ajustes iniciales y las 4 categorías
npm run admin:create          # crea tu cuenta (te pide email y contraseña)
npm run dev                   # http://localhost:3000  ·  panel: /admin
```

En local las fotos se guardan en `./.storage` (`STORAGE_DRIVER="local"`), imitando las URLs firmadas de R2. Ese modo está bloqueado en producción.

## Pruebas

```bash
npm run typecheck
npm run lint
npm test              # unitarias + integración (usa DATABASE_URL_TEST, una base *_test local que se vacía)
npm run test:e2e      # Playwright: arranca un servidor en :3100 con su propia base de datos
```

`DATABASE_URL_TEST` debe apuntar a una base de datos local cuyo nombre termine en `_test`; las pruebas se niegan a vaciar cualquier otra. Para usar el Chrome instalado en lugar del Chromium de Playwright: `CHROME_PATH=/ruta/a/chrome npm run test:e2e`.

## Despliegue en producción

Ver [docs/despliegue.md](docs/despliegue.md).
