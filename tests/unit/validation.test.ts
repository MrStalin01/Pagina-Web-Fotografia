import { describe, expect, it } from "vitest";
import { categoryInput, contactSettingsInput } from "@/lib/validation/content";
import { contactMessageInput } from "@/lib/validation/contact";
import { signRequestSchema } from "@/lib/validation/upload";

describe("categoryInput", () => {
  it("acepta una categoría válida y normaliza campos vacíos", () => {
    const r = categoryInput.parse({ name: " Bodas ", slug: "bodas", description: "", published: "on", seoTitle: "", seoDescription: "" });
    expect(r).toMatchObject({ name: "Bodas", slug: "bodas", description: null, published: true, seoTitle: null });
  });
  it("rechaza slugs reservados o con caracteres no permitidos", () => {
    expect(categoryInput.safeParse({ name: "x", slug: "admin" }).success).toBe(false);
    expect(categoryInput.safeParse({ name: "x", slug: "con espacios" }).success).toBe(false);
    expect(categoryInput.safeParse({ name: "x", slug: "<script>" }).success).toBe(false);
  });
  it("elimina caracteres de control", () => {
    const r = categoryInput.parse({ name: "Es\u0000tudio", slug: "estudio" });
    expect(r.name).toBe("Estudio");
  });
});

describe("contactSettingsInput", () => {
  it("solo acepta enlaces http(s)", () => {
    const base = { contactIntro: "", contactEmail: "", contactPhone: "", location: "" };
    expect(contactSettingsInput.safeParse({ ...base, socialLinks: [{ label: "IG", url: "https://instagram.com/x" }] }).success).toBe(true);
    expect(contactSettingsInput.safeParse({ ...base, socialLinks: [{ label: "IG", url: "javascript:alert(1)" }] }).success).toBe(false);
  });
});

describe("contactMessageInput", () => {
  it("valida email y longitud mínima del mensaje", () => {
    expect(contactMessageInput.safeParse({ name: "Ana", email: "no-es-email", message: "Hola, me interesa una sesión" }).success).toBe(false);
    expect(contactMessageInput.safeParse({ name: "Ana", email: "ana@example.com", message: "corto" }).success).toBe(false);
    expect(contactMessageInput.safeParse({ name: "Ana", email: "ana@example.com", message: "Hola, me interesa una sesión" }).success).toBe(true);
  });
});

describe("signRequestSchema", () => {
  const schema = signRequestSchema(60 * 1024 * 1024);
  it("rechaza formatos no admitidos y archivos demasiado grandes", () => {
    expect(schema.safeParse({ galleryId: "abc", files: [{ name: "a.gif", type: "image/gif", size: 10 }] }).success).toBe(false);
    expect(schema.safeParse({ galleryId: "abc", files: [{ name: "a.jpg", type: "image/jpeg", size: 61 * 1024 * 1024 }] }).success).toBe(false);
    expect(schema.safeParse({ galleryId: "abc", files: [{ name: "a.jpg", type: "image/jpeg", size: 5_000_000 }] }).success).toBe(true);
  });
  it("limita el número de archivos por petición", () => {
    const files = Array.from({ length: 11 }, (_, i) => ({ name: `${i}.jpg`, type: "image/jpeg", size: 1000 }));
    expect(schema.safeParse({ galleryId: "abc", files }).success).toBe(false);
  });
});
