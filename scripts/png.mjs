// A tiny PNG reader for the town checks (8-bit RGB or RGBA, not interlaced), so no extra package is needed.
import zlib from 'node:zlib';
export function decode(buf) { // minimal PNG decoder (8-bit RGB/RGBA, no interlace)
  let p = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (p < buf.length) { const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), d = buf.subarray(p + 8, p + 8 + len); if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } if (type === 'IDAT') idat.push(d); p += 12 + len; }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), out = Buffer.alloc(w * h * bpp), stride = w * bpp;
  for (let y = 0; y < h; y++) { const f = raw[y * (stride + 1)]; for (let x = 0; x < stride; x++) { const v = raw[y * (stride + 1) + 1 + x], a = x >= bpp ? out[y * stride + x - bpp] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= bpp && y ? out[(y - 1) * stride + x - bpp] : 0;
    out[y * stride + x] = (f === 0 ? v : f === 1 ? v + a : f === 2 ? v + b : f === 3 ? v + ((a + b) >> 1) : v + (() => { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; })()) & 255; } }
  return { w, h, bpp, data: out };
}
/** Counts the teal pixels of the rider's jacket inside a box (x, y, w, h) of a PNG screenshot. Chip sits over the backpack, the jacket stays in sight beside it. */
export function countRider(png, box) { const im = decode(png); let n = 0; for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) { const i = (y * im.w + x) * im.bpp, r = im.data[i], g = im.data[i + 1], b = im.data[i + 2]; if (r < 70 && g >= 85 && g <= 150 && b >= 95 && b <= 170 && b >= r + 40 && Math.abs(g - b) <= 30) n++; } return n; }
