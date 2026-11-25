// Splits public/brand/logo-dark.png into two layers so the logo can follow the colour theme:
//   public/brand/logo-white.png  the white lettering (drawn as is)
//   public/brand/logo-tint.png   the blue cloud, swoosh, dots and HOST, used as a CSS mask
//                                over the theme gradient
// Run: node scripts/make-logo-layers.mjs
import sharp from "sharp";

const { data, info } = await sharp("public/brand/logo-dark.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const white = Buffer.alloc(data.length);
const tint = Buffer.alloc(data.length);

for (let i = 0; i < data.length; i += 4) {
  const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
  if (a === 0) continue;
  // how "white" the pixel is: 0 for saturated blue, 1 for white; edges blend between the two
  const w = Math.min(1, Math.max(0, (Math.min(r, g, b) - 110) / 110));
  white[i] = white[i + 1] = white[i + 2] = 255;
  white[i + 3] = Math.round(a * w);
  // mask keeps the original shading: brighter blues stay fully opaque, deep blues slightly softer
  const light = (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
  tint[i] = tint[i + 1] = tint[i + 2] = 255;
  tint[i + 3] = Math.round(a * (1 - w) * (0.82 + 0.18 * Math.min(1, light * 1.6)));
}

await sharp(white, { raw: info }).png({ compressionLevel: 9 }).toFile("public/brand/logo-white.png");
await sharp(tint, { raw: info }).png({ compressionLevel: 9 }).toFile("public/brand/logo-tint.png");
console.log("layers", info.width, "x", info.height);
