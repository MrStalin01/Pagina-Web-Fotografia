/**
 * Seed inicial: crea la fila de ajustes y las cuatro categorías base, vacías.
 * No crea fotos ni textos inventados: todo el contenido se añade desde el panel.
 * Es idempotente: puede ejecutarse varias veces sin duplicar nada.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

const CATEGORIES = [
  { slug: "eventos", name: "Eventos" },
  { slug: "paisajes", name: "Paisajes" },
  { slug: "retratos", name: "Retratos" },
  { slug: "deportivas", name: "Deportivas" },
];

async function main() {
  await db.siteSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      siteName: "Fot.drew",
      // Lema de la web actual (fotdrew.es)
      tagline: "Fotografía • Creatividad • Emoción",
      socialLinks: [{ label: "Instagram", url: "https://www.instagram.com/fot.drews/" }],
    },
  });

  for (const [position, c] of CATEGORIES.entries()) {
    await db.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: { ...c, position },
    });
  }

  console.log("Seed completado: ajustes y 4 categorías (vacías).");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
