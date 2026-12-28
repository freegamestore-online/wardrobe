// Turns a photographed surrounding into a soft backdrop picture, a small light map, and the main light on its own.
import fs from "node:fs";

function readHdr(b) {
  let p = 0;
  const line = () => { let s = ""; while (b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s; };
  while (line() !== "") { /* the header */ }
  const [, H, , W] = line().split(" ").map(Number), d = new Float32Array(W * H * 3), row = new Uint8Array(W * 4);
  for (let y = 0; y < H; y++) {
    if (b[p] !== 2 || b[p + 1] !== 2) throw new Error("flat hdr");
    p += 4;
    for (let c = 0; c < 4; c++) for (let x = 0; x < W; ) { let n = b[p++]; if (n > 128) { n -= 128; const v = b[p++]; while (n--) row[c * W + x++] = v; } else while (n--) row[c * W + x++] = b[p++]; }
    for (let x = 0; x < W; x++) { const e = row[3 * W + x]; if (e) for (let c = 0; c < 3; c++) d[(y * W + x) * 3 + c] = (row[c * W + x] + 0.5) * 2 ** (e - 136); }
  }
  return { W, H, d };
}
function shrink({ W, H, d }, w, h) {
  const o = new Float32Array(w * h * 3), k = W / w, m = H / h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < m; j++) for (let i = 0; i < k; i++) s += d[((y * m + j) * W + x * k + i) * 3 + c]; o[(y * w + x) * 3 + c] = s / k / m; }
  return { W: w, H: h, d: o };
}

export async function surround(sharp, file, out, ex) {
  const { W, H, d } = readHdr(file), s = shrink({ W, H, d }, 256, 128), L = [], om = [];
  for (let y = 0; y < 128; y++) { const a = Math.sin(((y + 0.5) / 128) * Math.PI) * ((2 * Math.PI) / 256) * (Math.PI / 128); for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 3; L.push(0.2126 * s.d[i] + 0.7152 * s.d[i + 1] + 0.0722 * s.d[i + 2]); om.push(a); } }
  // The strongest spot becomes a lamp of its own. What is left lights from all around.
  let best = 0, most = 0;
  for (let y = 2; y < 70; y++) for (let x = 0; x < 256; x++) { let v = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) v += Math.min(L[(y + j) * 256 + ((x + i + 256) % 256)], 1e5); if (v > most) { most = v; best = y * 256 + x; } }
  const cap = 2.2 / ex, sun = [0, 0, 0], dir = [0, 0, 0], way = (x, y) => { const t = ((y + 0.5) / 128) * Math.PI, p = ((x + 0.5) / 256) * 2 * Math.PI; return [-Math.sin(t) * Math.cos(p), Math.cos(t), -Math.sin(t) * Math.sin(p)]; }, d0 = way(best % 256, Math.floor(best / 256));
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    const i = y * 256 + x;
    if (L[i] <= cap) continue;
    const v = way(x, y), near = v[0] * d0[0] + v[1] * d0[1] + v[2] * d0[2] > 0.8;
    for (let c = 0; c < 3; c++) { const e = s.d[i * 3 + c] * (1 - cap / L[i]); s.d[i * 3 + c] -= e; if (near) { sun[c] += e * om[i]; dir[c] += v[c] * L[i] * om[i]; } }
  }
  const q = shrink(s, 128, 64), f = new Float32Array(128 * 64 * 4).fill(1);
  for (let i = 0; i < 128 * 64; i++) for (let c = 0; c < 3; c++) f[i * 4 + c] = q.d[i * 3 + c] * ex;
  fs.writeFileSync(`${out}.light`, Buffer.from(f.buffer));
  // Lens blur in real light, so lamps turn into soft discs. Less under the feet than far away.
  const R = 5, im = Buffer.alloc(W * H * 3), pts = [], top = 14 / ex, tone = (x) => Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R + 1) pts.push([i / R, j / R]);
  for (let y = 0; y < H; y++) {
    const v = y / H, r = v < 0.56 ? R : Math.max(1.2, R * (1 - (v - 0.56) / 0.16)), wide = Math.min(6, 1 / Math.max(0.12, Math.sin(((y + 0.5) / H) * Math.PI))), step = r < 2.5 ? 3 : 1;
    for (let x = 0; x < W; x++) {
      const sum = [0, 0, 0]; let n = 0;
      for (let k = 0; k < pts.length; k += step) { const X = (((x + Math.round(pts[k][0] * r * wide)) % W) + W) % W, Y = Math.min(H - 1, Math.max(0, y + Math.round(pts[k][1] * r))), i = (Y * W + X) * 3; for (let c = 0; c < 3; c++) sum[c] += Math.min(top, d[i + c]); n++; }
      for (let c = 0; c < 3; c++) im[(y * W + x) * 3 + c] = Math.round(255 * tone((sum[c] / n) * ex * 0.8) ** (1 / 2.2));
    }
  }
  const picture = sharp(im, { raw: { width: W, height: H, channels: 3 } });
  await picture.clone().jpeg({ quality: 82, mozjpeg: true }).toFile(`${out}.jpg`);
  // A small one for the cards. The camera looks at the middle of the picture.
  await picture.clone().extract({ left: Math.round(W * 0.36), top: Math.round(H * 0.24), width: Math.round(W * 0.28), height: Math.round(H * 0.42) }).resize(300).jpeg({ quality: 78, mozjpeg: true }).toFile(`${out}.s.jpg`);
  const n = Math.hypot(...dir) || 1;
  return { dir: dir.map((x) => +(x / n).toFixed(3)), sun: sun.map((x) => +(x * ex).toFixed(3)) };
}
