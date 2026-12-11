import { execSync } from "node:child_process";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { resetTestDatabase } from "../support/reset-test-db";
import { db } from "@/server/db";
import { storage } from "@/server/storage";
import { rateLimit } from "@/server/security/rate-limit";
import { createCategory, deleteCategory } from "@/server/categories/service";
import { createGallery, deleteGallery } from "@/server/galleries/service";
import { createUploads, deleteImages, reorderImages, altFromFilename, moveImages } from "@/server/images/service";
import { processUploadedImage } from "@/server/images/processing";
import { derivedKey } from "@/lib/images";

beforeAll(() => {
  execSync("npx prisma migrate deploy", { env: process.env, stdio: "ignore" });
});

beforeEach(async () => {
  await resetTestDatabase(process.env.DATABASE_URL!);
});

async function newGallery(slug = "g") {
  const cat = await createCategory({ name: "Cat " + slug, slug: "cat-" + slug, description: null, published: true, seoTitle: null, seoDescription: null });
  const gal = await createGallery({ categoryId: cat!.id, title: "Gal", slug, description: null, published: true, seoTitle: null, seoDescription: null });
  return { categoryId: cat!.id, galleryId: gal!.id };
}

/** Simula la subida directa del navegador escribiendo en el almacenamiento local. */
async function simulateBrowserUpload(key: string, body: Buffer) {
  await storage().putObject("originals", key, body, "image/jpeg");
}

const jpeg = (w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: 120, g: 100, b: 90 } } }).jpeg().toBuffer();

describe("rate limit", () => {
  it("bloquea al superar el límite dentro de la ventana", async () => {
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit("test:ip", 3, 60));
    expect(results.map((r) => r.ok)).toEqual([true, true, true, false]);
    expect(results[3].retryAfterSeconds).toBeGreaterThan(0);
  });
  it("las claves son independientes", async () => {
    await rateLimit("a", 1, 60);
    expect((await rateLimit("b", 1, 60)).ok).toBe(true);
  });
});

describe("subida y procesado", () => {
  it("procesa una foto: derivados AVIF/WebP, sin ampliar, placeholder y estado READY", async () => {
    const { galleryId } = await newGallery();
    const body = await jpeg(1200, 800);
    const [u] = await createUploads(galleryId, [{ name: "foto.jpg", type: "image/jpeg", size: body.length }]);
    expect(u.upload.url).toContain("/api/dev-storage/upload");

    const img = await db.image.findUniqueOrThrow({ where: { id: u.id } });
    expect(img.status).toBe("UPLOADING");
    await simulateBrowserUpload(img.originalKey, body);

    expect(await processUploadedImage(u.id)).toEqual({ status: "READY" });
    const done = await db.image.findUniqueOrThrow({ where: { id: u.id } });
    expect(done).toMatchObject({ status: "READY", width: 1200, height: 800, widths: [480, 960, 1200] });
    expect(done.blurDataUrl).toMatch(/^data:image\/webp;base64,/);
    for (const w of done.widths) {
      expect(await storage().head("public", derivedKey(u.id, 1, w, "avif"))).not.toBeNull();
      expect(await storage().head("public", derivedKey(u.id, 1, w, "webp"))).not.toBeNull();
    }
    // El original se conserva intacto
    expect((await storage().head("originals", img.originalKey))?.size).toBe(body.length);
    // Una segunda llamada no reprocesa
    expect(await processUploadedImage(u.id)).toEqual({ status: "READY" });
  });

  it("aplica la orientación EXIF a las dimensiones", async () => {
    const { galleryId } = await newGallery();
    const body = await sharp(await jpeg(1000, 600)).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const [u] = await createUploads(galleryId, [{ name: "girada.jpg", type: "image/jpeg", size: body.length }]);
    const img = await db.image.findUniqueOrThrow({ where: { id: u.id } });
    await simulateBrowserUpload(img.originalKey, body);
    await processUploadedImage(u.id);
    expect(await db.image.findUniqueOrThrow({ where: { id: u.id } })).toMatchObject({ width: 600, height: 1000 });
  });

  it("rechaza un archivo que no es imagen aunque se declare JPEG", async () => {
    const { galleryId } = await newGallery();
    const body = Buffer.from("<script>alert(1)</script>");
    const [u] = await createUploads(galleryId, [{ name: "x.jpg", type: "image/jpeg", size: body.length }]);
    const img = await db.image.findUniqueOrThrow({ where: { id: u.id } });
    await simulateBrowserUpload(img.originalKey, body);
    const r = await processUploadedImage(u.id);
    expect(r.status).toBe("FAILED");
    expect(r.error).toMatch(/no es una imagen válida/);
  });

  it("rechaza una subida cuyo tamaño no coincide con el declarado", async () => {
    const { galleryId } = await newGallery();
    const body = await jpeg(500, 500);
    const [u] = await createUploads(galleryId, [{ name: "x.jpg", type: "image/jpeg", size: body.length + 10 }]);
    const img = await db.image.findUniqueOrThrow({ where: { id: u.id } });
    await simulateBrowserUpload(img.originalKey, body);
    expect((await processUploadedImage(u.id)).error).toMatch(/tamaño/);
  });

  it("falla con un mensaje claro si el archivo nunca llegó", async () => {
    const { galleryId } = await newGallery();
    const [u] = await createUploads(galleryId, [{ name: "x.jpg", type: "image/jpeg", size: 100 }]);
    expect((await processUploadedImage(u.id)).error).toMatch(/no llegó a subirse/);
  });
});

describe("organización", () => {
  it("reordena las fotos de una galería", async () => {
    const { galleryId } = await newGallery();
    const ups = await createUploads(galleryId, [1, 2, 3].map((i) => ({ name: `${i}.jpg`, type: "image/jpeg" as const, size: 10 })));
    const ids = ups.map((u) => u.id).reverse();
    await reorderImages(galleryId, ids);
    const rows = await db.image.findMany({ where: { galleryId }, orderBy: { position: "asc" }, select: { id: true } });
    expect(rows.map((r) => r.id)).toEqual(ids);
  });

  it("rechaza un orden que no coincide con las fotos actuales", async () => {
    const { galleryId } = await newGallery();
    const ups = await createUploads(galleryId, [{ name: "1.jpg", type: "image/jpeg", size: 10 }]);
    await expect(reorderImages(galleryId, [ups[0].id, "otro"])).rejects.toThrow(/no coincide/);
  });

  it("mueve fotos entre galerías y quita la portada de origen", async () => {
    const a = await newGallery("a");
    const b = await newGallery("b");
    const [u] = await createUploads(a.galleryId, [{ name: "1.jpg", type: "image/jpeg", size: 10 }]);
    await db.gallery.update({ where: { id: a.galleryId }, data: { coverImageId: u.id } });
    await moveImages([u.id], b.galleryId);
    expect((await db.image.findUniqueOrThrow({ where: { id: u.id } })).galleryId).toBe(b.galleryId);
    expect((await db.gallery.findUniqueOrThrow({ where: { id: a.galleryId } })).coverImageId).toBeNull();
  });

  it("no permite borrar categorías ni galerías con contenido", async () => {
    const { categoryId, galleryId } = await newGallery();
    await expect(deleteCategory(categoryId)).rejects.toThrow(/galería/);
    const [u] = await createUploads(galleryId, [{ name: "1.jpg", type: "image/jpeg", size: 10 }]);
    await expect(deleteGallery(galleryId)).rejects.toThrow(/foto/);
    await deleteImages([u.id]);
    await deleteGallery(galleryId);
    await deleteCategory(categoryId);
    expect(await db.category.count({ where: { id: categoryId } })).toBe(0);
  });

  it("borrar una foto elimina también sus archivos", async () => {
    const { galleryId } = await newGallery();
    const body = await jpeg(600, 400);
    const [u] = await createUploads(galleryId, [{ name: "f.jpg", type: "image/jpeg", size: body.length }]);
    const img = await db.image.findUniqueOrThrow({ where: { id: u.id } });
    await simulateBrowserUpload(img.originalKey, body);
    await processUploadedImage(u.id);
    await deleteImages([u.id]);
    expect(await storage().head("originals", img.originalKey)).toBeNull();
    expect(await storage().head("public", derivedKey(u.id, 1, 480, "webp"))).toBeNull();
  });
});

describe("texto alternativo inicial", () => {
  it("usa el nombre del archivo salvo nombres genéricos de cámara", () => {
    expect(altFromFilename("retrato-ana_estudio.jpg")).toBe("retrato ana estudio");
    expect(altFromFilename("IMG_1234.JPG")).toBe("");
    expect(altFromFilename("DSC01234.jpg")).toBe("");
  });
});
