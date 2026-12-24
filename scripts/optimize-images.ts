// Escaneo de fotos: optimiza las que no lo estén y apunta el producto a la nueva.
// Los originales NO se borran (quedan en el bucket como respaldo).
//   SB_URL=... SB_KEY=... node --experimental-strip-types scripts/optimize-images.ts [--apply]
// Sin --apply solo reporta, y basta la publishable key. Con --apply SB_KEY debe ser una
// secret key: vive solo en los secretos de GitHub Actions, nunca en la app.
import { createClient } from "@supabase/supabase-js";
import { optimizeImage } from "../src/lib/optimize-image.ts";

const { SB_URL, SB_KEY } = process.env;
if (!SB_URL || !SB_KEY) throw new Error("Faltan SB_URL y SB_KEY (en GitHub: secreto SUPABASE_SECRET_KEY).");
const apply = process.argv.includes("--apply");
const BUCKET = "product-images";
const MARK = `/storage/v1/object/public/${BUCKET}/`;

const supabase = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
const { data: products, error } = await supabase.from("products").select("id, image_urls").order("id");
if (error) throw new Error(error.message);

const kb = (n: number) => `${Math.round(n / 1000)} KB`;
let before = 0, after = 0, optimized = 0, failed = 0, total = 0;

for (const p of products as { id: string; image_urls: string[] | null }[]) {
  const current = p.image_urls ?? [];
  const next = [...current];
  for (const [i, url] of current.entries()) {
    const path = url.startsWith(SB_URL + MARK) ? decodeURIComponent(url.split(MARK)[1]) : null;
    if (!path) continue; // foto externa: no es nuestra
    total++;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const input = new Uint8Array(await res.arrayBuffer());
      const out = await optimizeImage(input);
      before += input.length;
      if (out && apply) {
        const newPath = `opt/${path.replace(/\.\w+$/, "")}.webp`;
        const { error: upErr } = await supabase.storage.from(BUCKET).upload(newPath, out, {
          contentType: "image/webp",
          cacheControl: "31536000",
          upsert: true, // reintentar tras un corte no debe fallar
        });
        if (upErr) throw new Error(upErr.message);
        next[i] = supabase.storage.from(BUCKET).getPublicUrl(newPath).data.publicUrl;
      }
      after += out?.length ?? input.length;
      if (out) {
        optimized++;
        console.log(`${p.id}: ${kb(input.length)} → ${kb(out.length)}  ${path}`);
      }
    } catch (e) {
      failed++;
      console.error(`✗ ${p.id}: ${path}: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (next.some((u, i) => u !== current[i])) {
    // Solo si nadie editó las fotos mientras tanto; si no, queda para el próximo escaneo.
    const { data, error: dbErr } = await supabase
      .from("products")
      .update({ image_urls: next })
      .eq("id", p.id)
      .eq("image_urls", `{${current.map((u) => JSON.stringify(u)).join(",")}}`)
      .select("id");
    if (dbErr || !data?.length) {
      failed++;
      console.error(`✗ ${p.id}: producto no actualizado (${dbErr?.message ?? "cambió durante el escaneo o la key no puede escribir"})`);
    }
  }
}

console.log(
  `\n${apply ? "Aplicado" : "Simulación"}: ${total} fotos, ${optimized} por optimizar, ${failed} fallos. ` +
    `${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB`,
);
if (failed) process.exit(1);
