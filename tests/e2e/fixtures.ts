import sharp from "sharp";

/**
 * Imágenes de prueba generadas al vuelo (ruido de color liso). Solo existen durante
 * las pruebas: nunca se guardan en el repositorio ni se parecen a fotos reales.
 */
export async function testJpeg(width: number, height: number, tint: { r: number; g: number; b: number }) {
  return sharp({
    create: { width, height, channels: 3, background: tint, noise: { type: "gaussian", mean: 128, sigma: 24 } },
  })
    .jpeg({ quality: 85 })
    .toBuffer();
}
