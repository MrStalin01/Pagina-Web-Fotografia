import "server-only";
import { z } from "zod";

/**
 * Variables de entorno del servidor, validadas al arrancar.
 * Si falta algo obligatorio, la app falla pronto con un mensaje claro
 * (sin mostrar los valores).
 */
const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    NEXT_PUBLIC_SITE_URL: z.url(),
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET debe tener al menos 32 caracteres"),
    BETTER_AUTH_URL: z.url(),
    IP_HASH_SALT: z.string().min(16),
    STORAGE_DRIVER: z.enum(["local", "r2"]).default("local"),
    NEXT_PUBLIC_IMAGES_URL: z.url(),
    R2_ACCOUNT_ID: z.string().optional(),
    R2_ACCESS_KEY_ID: z.string().optional(),
    R2_SECRET_ACCESS_KEY: z.string().optional(),
    R2_ORIGINALS_BUCKET: z.string().default("fotdrew-originals"),
    R2_PUBLIC_BUCKET: z.string().default("fotdrew-public"),
    UPLOAD_MAX_FILE_MB: z.coerce.number().int().min(1).max(500).default(60),
    UPLOAD_MAX_FILES_PER_BATCH: z.coerce.number().int().min(1).max(500).default(100),
    RESEND_API_KEY: z.string().optional(),
    CONTACT_NOTIFY_EMAIL: z.string().optional(),
    CONTACT_FROM_EMAIL: z.string().optional(),
    CRON_SECRET: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER === "r2") {
      for (const key of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const) {
        if (!env[key]) ctx.addIssue({ code: "custom", path: [key], message: "Obligatoria con STORAGE_DRIVER=r2" });
      }
    }
    if (env.NODE_ENV === "production" && env.STORAGE_DRIVER === "local") {
      ctx.addIssue({ code: "custom", path: ["STORAGE_DRIVER"], message: "El almacenamiento local no se puede usar en producción" });
    }
  });

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Configuración inválida en las variables de entorno:\n${problems}`);
  }
  cached = parsed.data;
  return cached;
}
