// Makes public/kit: people, hair, clothes and places for the 3D game, from free (CC0) sources.
// Every download is pinned and checked against its fingerprint. See CREDITS.md.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import sharp from "sharp";
import { surround } from "./surround.mjs";

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = path.join(WEB, "public/kit/1/"), DONE = OUT + "done.txt";
if (fs.existsSync(DONE)) { console.log("kit: already there"); process.exit(0); }
for (const d of ["bg", "tex", "hair", "shoe"]) fs.mkdirSync(OUT + d, { recursive: true });

async function fetched(url, kind, want) {
  for (let go = 1; ; go++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${r.status}`);
      const b = Buffer.from(await r.arrayBuffer());
      if (createHash(kind).update(b).digest(kind === "sha512" ? "base64" : "hex") !== want) throw new Error("fingerprint differs");
      return b;
    } catch (e) { if (go === 4) throw new Error(`${url}: ${e.message}`); await new Promise((ok) => setTimeout(ok, 2000 * go)); }
  }
}
/** Runs a few at a time. */
async function each(list, n, f) { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); }

/* People, hair and clothes */
const NPM = "https://registry.npmjs.org/ara3d-data/-/ara3d-data-1.4.0.tgz";
const tar = zlib.gunzipSync(process.env.KIT_TGZ ? fs.readFileSync(process.env.KIT_TGZ) : await fetched(NPM, "sha512", "qgfC8Y6zxFBqHnEQpLPBw77ork592V7IMYHe+UEmNWWqC7qPsPvtYW8VvFeMNxkH7yOGXRmckuMUQL0u1udtGQ==")), files = new Map();
for (let p = 0; p + 512 <= tar.length && tar[p]; ) {
  const s = (a, n) => tar.toString("latin1", p + a, p + a + n).replace(/\0.*$/s, ""), size = parseInt(s(124, 12), 8) || 0, name = (s(345, 155) ? `${s(345, 155)}/` : "") + s(0, 100);
  if (name.startsWith("package/assets/")) files.set(name.slice(15), tar.subarray(p + 512, p + 512 + size));
  p += 512 + Math.ceil(size / 512) * 512;
}
const KINDS = { Float32Array, Uint32Array, Uint16Array, Int16Array, Uint8Array, Int8Array, Int32Array };
function read(name) {
  const r = zlib.gunzipSync(files.get(name)), b = r.buffer.slice(r.byteOffset, r.byteOffset + r.length), n = new DataView(b).getUint32(4, true), h = JSON.parse(Buffer.from(b, 8, n)), at = (8 + n + 3) & ~3, a = {};
  for (const x of h.arrays) { const T = KINDS[x.type]; a[x.name] = new T(b.slice(at + x.offset, at + x.offset + x.length * T.BYTES_PER_ELEMENT)); }
  return { meta: h.meta, a };
}
function write(name, meta, a) {
  const arrays = [], bufs = [];
  let off = 0;
  for (const [k, v] of Object.entries(a)) {
    while (off % 4) { bufs.push(Buffer.alloc(1)); off++; }
    arrays.push({ name: k, type: v.constructor.name, offset: off, length: v.length }); bufs.push(Buffer.from(v.buffer, v.byteOffset, v.byteLength)); off += v.byteLength;
  }
  const j = Buffer.from(JSON.stringify({ meta, arrays })), head = Buffer.alloc((8 + j.length + 3) & ~3);
  head.write("MHP1"); head.writeUInt32LE(j.length, 4); j.copy(head, 8);
  fs.writeFileSync(`${OUT}${name}.bin`, zlib.gzipSync(Buffer.concat([head, ...bufs]), { level: 9 }));
}
// Of all the shapes a body can take, only grown-ups and what the sliders use.
const t = read("targets.pack"), all = t.meta.targets, keep = Object.keys(all).filter((n) => !/child|baby|stomach-pregnant/.test(n) && !(/^breast\/female.*firmness/.test(n) && !/averagefirmness/.test(n)) && !(n.startsWith("expression") && !/caucasian\/(eye-|eyebrows-|mouth-(corner-puller|open|parling|pursing|elevation|part-later))/.test(n)));
const total = keep.reduce((s, n) => s + all[n][1], 0), a = Object.fromEntries(Object.entries(t.a).map(([k, v]) => [k, new v.constructor(total)])), targets = {};
let at = 0;
for (const n of keep) { const [s, c, k] = all[n]; for (const q in a) a[q].set(t.a[q].subarray(s, s + c), at); targets[n] = [at, c, k]; at += c; }
write("shapes", { targets }, a);
const body = read("base.pack"), book = JSON.parse(files.get("catalog.json")), fines = {}, about = {};
write("body", body.meta, body.a);
for (const g of book.sliders) for (const s of g.sliders) {
  if ((s.id.includes(":") && fines[s.id.split(":")[0]] && /left|right/.test(g.group)) || /pregnant/.test(s.id)) continue;
  fines[s.id.split("/")[1]] = { id: s.id, pairs: s.targets, group: g.group, label: s.label, both: s.bipolar };
}
for (const [list, kind] of [["outfits", "outfit"], ["shoes", "shoes"], ["hats", "hat"]]) for (const { id, material: m } of book[list]) about[`${kind}_${id}`] = { diffuse: m.diffuse, dye: m.dye, solid: m.solid, normal: m.normal, color: m.color, alpha: m.alpha };
fs.writeFileSync(`${OUT}fines.json`, JSON.stringify(fines)); fs.writeFileSync(`${OUT}about.json`, JSON.stringify(about));
for (const [n, b] of files) if (/^proxies\/(eyes|eyebrows|eyelashes|hair|outfit|shoes|hat)_/.test(n) && !/shoes05/.test(n)) fs.writeFileSync(OUT + n.slice(8).replace(/\.pack$/, ".bin"), b);
// Shoes 05 and 06 carry a maker's marks. Neither goes in, and what is made from 06 below has them painted over.
const pictures = [...files.keys()].filter((n) => /^textures\/(skin_.*_bare|eyes_|eyebrows_|eyelashes_|outfit_)/.test(n) && !/shoes0[56]\./.test(n));
await each(pictures, 4, async (n) => {
  const most = n.includes("skin_") ? 2048 : 1024;
  await sharp(files.get(n)).resize(most, most, { fit: "inside", withoutEnlargement: true }).webp({ quality: /_normal/.test(n) ? 90 : 84, alphaQuality: 95 }).toFile(`${OUT}tex/${path.parse(n).name}.webp`);
});

/* Hair without a colour of its own: only how light or dark each strand is, so any colour can go on. */
const N = 1024;
function soften(src, r) {
  let o = src;
  for (let q = 0; q < 2; q++) for (const [step, line] of [[1, N], [N, 1]]) {
    const u = new Float32Array(N * N);
    for (let l = 0; l < N; l++) { let c = 0; for (let x = -r; x < N + r; x++) { if (x + r < N) c += o[l * line + (x + r) * step]; if (x - r - 1 >= 0) c -= o[l * line + (x - r - 1) * step]; if (x >= 0 && x < N) u[l * line + x * step] = c; } }
    o = u;
  }
  return o;
}
for (const f of [...files.keys()].filter((n) => /^textures\/hair_/.test(n) && !/_(dye|normal)\./.test(n))) {
  const n = path.parse(f).name.slice(5), d = await sharp(files.get(f)).ensureAlpha().resize(N, N, { fit: "fill" }).raw().toBuffer(), L = new Float32Array(N * N), al = new Float32Array(N * N), v = new Float32Array(N * N), o = Buffer.alloc(N * N * 4);
  let s = 0, w = 0, c = 0;
  for (let i = 0; i < N * N; i++) { al[i] = d[i * 4 + 3] / 255; L[i] = (0.3 * d[i * 4] + 0.5 * d[i * 4 + 1] + 0.2 * d[i * 4 + 2]) / 255; s += L[i] * al[i]; w += al[i]; }
  const mean = s / w, la = soften(L.map((x, i) => x * al[i]), 18), wa = soften(al, 18);
  for (let i = 0; i < N * N; i++) { const m = la[i] / (wa[i] + 1e-3) + 0.004; v[i] = Math.min(2.6, (L[i] + 0.004) / m) ** 1.15 * Math.min(1.5, Math.max(0.55, (m / mean) ** 0.45)); c += v[i] * al[i]; }
  for (let i = 0; i < N * N; i++) {
    const y = Math.floor(i / N), x = i % N, scrap = (y > N * 0.966 && (x > N * 0.84 || x < N * 0.17) && /^(long|short|afro|bob|braid|pony)/.test(n)) || (n === "afro01" && y < N * 0.03 && x < N * 0.17);
    o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = Math.round(255 * Math.min(1, Math.max(0.04, (v[i] * 0.6 * w) / c)) ** (1.35 / 2.2)); o[i * 4 + 3] = scrap ? 0 : d[i * 4 + 3];
  }
  await sharp(o, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 86, alphaQuality: 95 }).toFile(`${OUT}hair/${n}.webp`);
}

/* Shoes that take any colour: red = light and grain, green = how much takes the colour, blue = what stays. */
async function soft(f, s) {
  const b = Buffer.from(Array.from(f, (x) => Math.min(255, x * 255)));
  return Float32Array.from(await sharp(b, { raw: { width: N, height: N, channels: 1 } }).blur(s).extractChannel(0).raw().toBuffer(), (x) => x / 255);
}
async function shoe(name, from, { mask, eps = 0.03, gain, wide = 26, patch = [] }) {
  const b = await sharp(files.get(`textures/outfit_shoes${from}.jpg`)).resize(N, N).removeAlpha().raw().toBuffer();
  // Plain cloth from beside it goes over each maker's mark, with a soft rim.
  for (const [x0, y0, x1, y1, dx, dy] of patch) {
    const c = Buffer.from(b);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const e = Math.min(1, Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y) / 6); for (let k = 0; k < 3; k++) { const i = (y * N + x) * 3 + k; b[i] = c[i] * (1 - e) + c[((y + dy) * N + x + dx) * 3 + k] * e; } }
  }
  const l = new Float32Array(N * N), on = new Float32Array(N * N), o = Buffer.alloc(N * N * 3);
  for (let i = 0; i < N * N; i++) { l[i] = (0.3 * b[i * 3] + 0.55 * b[i * 3 + 1] + 0.15 * b[i * 3 + 2]) / 255; on[i] = l[i] > 0.02 ? 1 : 0; }
  const w = await soft(l, wide), wo = await soft(on, wide);
  for (let i = 0; i < N * N; i++) {
    o[i * 3] = Math.max(30, Math.min(255, 128 * ((l[i] + eps) / (w[i] / Math.max(0.15, wo[i]) + eps)) ** gain));
    o[i * 3 + 1] = 255 * Math.max(0, Math.min(1, mask(b[i * 3], b[i * 3 + 1], b[i * 3 + 2], i % N, Math.floor(i / N)))); o[i * 3 + 2] = 255 * l[i];
  }
  await sharp(o, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 88 }).toFile(`${OUT}shoe/${name}.webp`);
}
const S = N / 500, px = (...l) => l.map((x) => Math.floor(x * S));
await shoe("trainer", "06", { mask: (r, g, b, x, y) => (y < 142 * S ? 0 : (b - Math.max(r, g * 0.95) - 6) / 22), gain: 0.8, patch: [[...px(224, 398, 254, 418, -34), 4], [...px(222, 192, 290, 232, -76), -8]] });
await shoe("walker", "02", { mask: (r, g, b, x, y) => (y < 142 * S || (y < 250 * S && x > 138 * S && x < 360 * S && Math.max(r, g, b) > 105) ? 0 : 1), gain: 0.75, wide: 18 });
await shoe("derby", "01", { mask: (r, g, b, x, y) => (y < 158 * S ? 0 : (Math.max(r, g, b) - 48) / 40), gain: 0.9 });
await shoe("patent", "03", { mask: () => 1, eps: 0.05, gain: 0.9 });

/* Places: [set, name, exposure, fingerprint] */
const SETS = { interiors: "2c1737764f7480708b4dbc7935a58bb7e360e6f2", "interiors-2": "4cf6cd046e284a081eae24dc47c46a29ccb1baf9", studio: "60c8462667cdfbd03dd63b8600e6ab0c3cf1de90", "streets-and-town": "e225778860600965b7a9cc88425fa4208f8f7046", "parks-and-gardens": "16f0c6318266727cee1a6f89ed49c39f91c6de67", "forest-and-woodland": "452a6c8a9be82a4f4f61591b835a3c6d4cdf7765" };
const PLACES = [
  ["studio", "photo_studio_loft_hall", 3.5011, "2eadabfce70a1f27d958aa18b2572d75883f9964f4656c10e706a44cafe129d0"],
  ["interiors-2", "witsand_woolshop", 1.3482, "edc6b6d1f671293af6d37f7383b0bd8114a20af3edba55da3d7f927871b752cc"],
  ["interiors", "leadenhall_market", 3.9392, "a9eadc2c83ed7297ebc6066c9f9f124c46dfbab73ce84ed9b9f5c25d944ae3d3"],
  ["interiors", "decor_shop", 1.6545, "33d33e21abf6201c7840bb82668cb44f70409ee7873a04f9f482edd8033ee4cf"],
  ["interiors-2", "wooden_lounge", 2.8429, "128a17aa4b184752f8db938d7a6c02269e8521a7a6963f3170cb25d478dc1e9a"],
  ["streets-and-town", "belvedere", 2.9065, "e789fea60977b0219eb562ba79a317646a963171e315761610c5bddd97e00c34"],
  ["parks-and-gardens", "netball_court", 1.4251, "7a6e35afa29cd0fdf1e612a109b9707853ef486c6388ad5142131d8ec3e29a27"],
  ["interiors", "gym_01", 4.0063, "f708583beb4b2daf06786ee6ceef638a01c452ee09d91f83eb201af6b109bf04"],
  ["interiors", "comfy_cafe", 1.4534, "00597d2a2174b7803c10bd2d690922e170bb614bce6c98c9c9b688698f1d234d"],
  ["streets-and-town", "cobblestone_street_night", 1.9799, "e3c95d049ea26dc5d54b24a2904bfdd1929fac65d655e83328dfb958715e779a"],
  ["interiors-2", "theater_01", 1.7774, "886362068d945edb49fe5bc4b4a1adb31b2b9bc23f5d1daf2255b8b98bb81da3"],
  ["forest-and-woodland", "snowy_forest_path_01", 0.5544, "24e8f8da3ac341ddb94a0d9b661fdd127eb72d70b68168183530c6432b3bcd2b"],
  ["interiors", "ballroom", 1.3257, "a0904a3b9c6bdb7415b4e27663dbbf2add24743f15f7320272121fe81de1a100"],
];
const rooms = {};
await each(PLACES, 3, async ([set, name, ex, sum]) => {
  const hdr = process.env.KIT_HDR ? fs.readFileSync(`${process.env.KIT_HDR}/${name}_2k.hdr`) : await fetched(`https://raw.githubusercontent.com/zuujis-cc0/polyhaven-hdris-${set}/${SETS[set]}/${name}/${name}_2k.hdr`, "sha256", sum);
  rooms[name] = await surround(sharp, hdr, `${OUT}bg/${name}`, ex);
});
fs.writeFileSync(`${OUT}rooms.json`, JSON.stringify(rooms));
fs.writeFileSync(DONE, "1\n");
console.log(`kit: ${files.size} files read, ${pictures.length} pictures, ${PLACES.length} places`);
