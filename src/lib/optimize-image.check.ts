// Self-check del optimizador de fotos. Run: npm run check
import assert from "node:assert";
import sharp from "sharp";
import { MAX_SIDE, optimizeImage } from "./optimize-image.ts";

const noise = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: 30 } } });

// orientation 6 = foto de celular en vertical guardada acostada.
const jpg = await noise(2000, 1000).withMetadata({ orientation: 6 }).jpeg({ quality: 95 }).toBuffer();
const out = await optimizeImage(jpg);
assert.ok(out && out.length < jpg.length, "pesa menos");
const meta = await sharp(out).metadata();
assert.strictEqual(meta.format, "webp", "sale en WebP");
assert.deepStrictEqual([meta.width, meta.height], [MAX_SIDE / 2, MAX_SIDE], "rotada y achicada");
assert.strictEqual(meta.exif, undefined, "sin metadatos");
assert.strictEqual(await optimizeImage(out), null, "no recomprime lo ya optimizado");
await assert.rejects(optimizeImage(Buffer.from("no es una imagen")), "archivo inválido lanza");

console.log("optimize-image.check.ts OK");
