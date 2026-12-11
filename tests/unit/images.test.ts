import { describe, expect, it } from "vitest";
import { derivedKey, pickWidth, srcSet, widthsFor } from "@/lib/images";

describe("widthsFor", () => {
  it("no amplía nunca una foto pequeña", () => {
    expect(widthsFor(800)).toEqual([480, 800]);
    expect(widthsFor(300)).toEqual([300]);
  });
  it("limita el tamaño máximo a 3200 px", () => {
    expect(widthsFor(8000)).toEqual([480, 960, 1600, 2400, 3200]);
  });
  it("incluye el ancho original cuando es intermedio", () => {
    expect(widthsFor(2000)).toEqual([480, 960, 1600, 2000]);
  });
});

describe("claves y srcset", () => {
  it("genera claves versionadas", () => {
    expect(derivedKey("abc", 3, 960, "avif")).toBe("derived/abc/v3/960.avif");
  });
  it("ordena el srcset por ancho", () => {
    process.env.NEXT_PUBLIC_IMAGES_URL = "https://img.example.com/";
    expect(srcSet({ id: "a", version: 1, widths: [960, 480] }, "webp")).toBe(
      "https://img.example.com/derived/a/v1/480.webp 480w, https://img.example.com/derived/a/v1/960.webp 960w",
    );
  });
  it("elige el ancho adecuado", () => {
    expect(pickWidth([480, 960, 1600], 1000)).toBe(960);
    expect(pickWidth([480, 960, 1600], 100)).toBe(480);
  });
});
