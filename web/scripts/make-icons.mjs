// Draws the PNG icons from public/icon.svg, so there is one picture to keep.
// It reads only what that file uses: rect and path (M, L, Z) with a plain fill.
import { readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const dir = new URL("../public/", import.meta.url);
const shapes = [...readFileSync(new URL("icon.svg", dir), "utf8").matchAll(/<(rect|path)\s([^>]*?)\/>/g)].map(([, tag, attrs]) => {
  const a = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const rgb = [1, 3, 5].map((i) => parseInt(a.fill.slice(i, i + 2), 16));
  const [x, y, w, h] = [a.x ?? 0, a.y ?? 0, a.width, a.height].map(Number);
  const pts = tag === "rect" ? [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] : [...a.d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  return { rgb, pts };
});
const inside = (pts, x, y) => pts.reduce((on, [xi, yi], i) => {
  const [xj, yj] = pts.at(i - 1);
  return yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi ? !on : on;
}, false);
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]), size = Buffer.alloc(4), sum = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, sum]);
};

for (const size of [192, 512]) {
  const fine = 3, raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let s = 0; s < fine * fine; s++) {
      const px = ((x + ((s % fine) + 0.5) / fine) / size) * 512, py = ((y + (Math.floor(s / fine) + 0.5) / fine) / size) * 512;
      const { rgb } = shapes.findLast((q) => inside(q.pts, px, py));
      rgb.forEach((v, i) => { sum[i] += v; });
    }
    sum.forEach((v, i) => { raw[y * (size * 3 + 1) + 1 + x * 3 + i] = Math.round(v / (fine * fine)); });
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  writeFileSync(new URL(`icon-${size}.png`, dir), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]));
}
