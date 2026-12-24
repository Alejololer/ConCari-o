import sharp from "sharp";

// La ficha muestra la foto a ~520px (≈1040px en pantallas 2x): 1200px alcanza.
export const MAX_SIDE = 1200;
const QUALITY = 80;

// Convierte a WebP, lado mayor ≤ MAX_SIDE, aplica la rotación EXIF y quita metadatos (GPS incluido).
// Devuelve null si no hace falta tocarla (ya optimizada, animada, o no se ganaría peso).
// Lanza si sharp no puede decodificarla (p. ej. HEIC).
export async function optimizeImage(input: Uint8Array): Promise<Buffer | null> {
  const meta = await sharp(input).metadata();
  if ((meta.pages ?? 1) > 1) return null;
  if (meta.format === "webp" && Math.max(meta.width, meta.height) <= MAX_SIDE) return null;
  const out = await sharp(input)
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toBuffer();
  return out.length < input.length ? out : null;
}
