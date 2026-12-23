// Contact sheet: node tools/check/sheet.mjs <out.jpg> <columns> <cell width> <a.jpg> <b.jpg> ...
import sharp from 'sharp';
const [out, cols, cell, ...files] = process.argv.slice(2);
const w = +cell, h = Math.round((w * 9) / 16), n = +cols;
const tiles = await Promise.all(files.map(async (f, i) => ({ input: await sharp(f).resize(w, h, { fit: 'contain' }).toBuffer(), left: (i % n) * w, top: Math.floor(i / n) * h })));
await sharp({ create: { width: w * n, height: h * Math.ceil(files.length / n), channels: 3, background: '#000' } }).composite(tiles).jpeg({ quality: 84 }).toFile(out);
