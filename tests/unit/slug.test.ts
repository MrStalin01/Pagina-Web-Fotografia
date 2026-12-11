import { describe, expect, it } from "vitest";
import { slugify, SLUG_PATTERN } from "@/lib/slug";

describe("slugify", () => {
  it("quita tildes, eñes y espacios", () => {
    expect(slugify("Retratos de Estudio")).toBe("retratos-de-estudio");
    expect(slugify("Montañas  y   Océano")).toBe("montanas-y-oceano");
  });
  it("elimina símbolos y guiones sobrantes", () => {
    expect(slugify("  ¡Productos! (2026) ")).toBe("productos-2026");
    expect(slugify("---a---b---")).toBe("a-b");
  });
  it("produce siempre slugs válidos", () => {
    for (const s of ["Hola Mundo", "Ñandú", "x".repeat(200), "Café & Té"]) {
      expect(slugify(s)).toMatch(SLUG_PATTERN);
    }
  });
});
