import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/server/db";

const isProd = process.env.NODE_ENV === "production";
const siteUrl = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/**
 * Autenticación de un único administrador.
 * - Registro público desactivado: el admin se crea con `npm run admin:create`.
 * - Contraseñas con hash scrypt (por defecto en Better Auth).
 * - Sesiones en base de datos (revocables), cookies HttpOnly + Secure + SameSite=Lax.
 * - Protección CSRF por comprobación de Origin (trustedOrigins).
 * - Rate limiting del endpoint de login guardado en PostgreSQL.
 */
export const auth = betterAuth({
  appName: "Fot.drew",
  baseURL: siteUrl,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [siteUrl],
  database: prismaAdapter(db, { provider: "postgresql" }),
  user: { modelName: "admin" },
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    autoSignIn: false,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 días
    updateAge: 60 * 60 * 24, // se renueva una vez al día si hay actividad
    freshAge: 60 * 15,
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 15 * 60, max: 5 },
    },
  },
  advanced: {
    useSecureCookies: isProd,
    cookiePrefix: "fotdrew",
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: isProd },
    ipAddress: { ipAddressHeaders: ["x-forwarded-for", "x-real-ip"] },
  },
  telemetry: { enabled: false },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
