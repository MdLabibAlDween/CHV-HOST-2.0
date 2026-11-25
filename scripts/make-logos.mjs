// Builds trimmed logo variants from public/logo.png.
//   public/brand/logo.png       original colours, transparent margins trimmed (for light backgrounds)
//   public/brand/logo-dark.png  navy parts turned white, blues kept (for dark backgrounds)
// Run: node scripts/make-logos.mjs
import sharp from "sharp";
import fs from "node:fs/promises";

const SRC = "public/logo.png";
await fs.mkdir("public/brand", { recursive: true });

const trimmed = await sharp(SRC).trim({ threshold: 10 }).png().toBuffer();
await sharp(trimmed).toFile("public/brand/logo.png");

const { data, info } = await sharp(trimmed).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
  const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
  if (a === 0) continue;
  // remove near-white background halo pixels
  if (r > 225 && g > 225 && b > 225) {
    data[i + 3] = 0;
    continue;
  }
  // navy (dark, low saturation towards blue) -> white
  const max = Math.max(r, g, b);
  if (max < 90 && b - r < 70) {
    data[i] = data[i + 1] = data[i + 2] = 255;
  }
}
await sharp(data, { raw: info }).png().toFile("public/brand/logo-dark.png");

// favicon: full logo centred on a square transparent canvas
await sharp(trimmed)
  .resize(460, 460, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .extend({ top: 26, bottom: 26, left: 26, right: 26, background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toFile("src/app/icon.png");

for (const f of ["logo.png", "logo-dark.png"]) {
  const m = await sharp(`public/brand/${f}`).metadata();
  console.log(f, m.width, "x", m.height);
}
