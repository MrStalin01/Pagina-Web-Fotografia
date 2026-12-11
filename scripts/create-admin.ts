/**
 * Crea (o actualiza la contraseña de) la cuenta de administrador.
 * Es la ÚNICA forma de crear una cuenta: la web no tiene registro público.
 *
 * Uso interactivo:   npm run admin:create
 * Uso no interactivo: ADMIN_EMAIL=... ADMIN_NAME=... ADMIN_PASSWORD=... npm run admin:create
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { hashPassword } from "better-auth/crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function ask(question: string, hidden = false): Promise<string> {
  const rl = createInterface({ input: stdin, output: stdout, terminal: true });
  if (hidden) {
    // Oculta lo que se escribe (contraseña)
    const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput;
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
      if (s.includes(question)) write.call(rl, s);
      else write.call(rl, "*".repeat(s.length > 0 ? 1 : 0));
    };
  }
  const answer = await rl.question(question);
  rl.close();
  if (hidden) stdout.write("\n");
  return answer.trim();
}

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? (await ask("Email del administrador: "))).toLowerCase();
  const name = process.env.ADMIN_NAME ?? ((await ask("Nombre (Enter = Andrés): ")) || "Andrés");
  const password = process.env.ADMIN_PASSWORD ?? (await ask("Contraseña (mín. 12 caracteres): ", true));

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email inválido");
  if (password.length < 12 || password.length > 128) throw new Error("La contraseña debe tener entre 12 y 128 caracteres");

  const others = await db.admin.count({ where: { NOT: { email } } });
  if (others > 0) {
    throw new Error("Ya existe otro administrador. Esta web admite una única cuenta.");
  }

  const hash = await hashPassword(password);
  const existing = await db.admin.findUnique({ where: { email } });

  if (existing) {
    await db.account.updateMany({ where: { userId: existing.id, providerId: "credential" }, data: { password: hash } });
    // Cerrar todas las sesiones abiertas al cambiar la contraseña
    await db.session.deleteMany({ where: { userId: existing.id } });
    console.log(`Contraseña actualizada para ${email}. Se han cerrado todas las sesiones.`);
    return;
  }

  const id = randomUUID();
  await db.admin.create({
    data: {
      id,
      email,
      name,
      emailVerified: true,
      accounts: { create: { id: randomUUID(), accountId: id, providerId: "credential", password: hash } },
    },
  });
  console.log(`Administrador creado: ${email}`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
