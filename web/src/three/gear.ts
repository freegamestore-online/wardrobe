// Hats, bags and jewellery. Each is built around the head or body of the moment, so it fits everyone.
import { type Bone, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DataTexture, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Object3D, Quaternion, RepeatWrapping, RGBAFormat, type SkinnedMesh, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from "three";
import type { ColorId, KindId } from "../rules/data";
import { COLORS } from "../rules/data";

type P3 = readonly [number, number, number];
const V = (x: number, y: number, z: number) => new Vector3(x, y, z), TAU = Math.PI * 2;

// ---- surfaces ----

/** A sheet of points, `nu` round and `nv` up. A closed one meets itself without a seam in its light. */
export function grid(nu: number, nv: number, closed: boolean, f: (u: number, v: number) => P3, tile: [number, number] = [1, 1]) {
  const pos: number[] = [], uv: number[] = [], ix: number[] = [], w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push((i / nu) * tile[0], (j / nv) * tile[1]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; ix.push(a, b, d, a, d, c); }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); g.computeVertexNormals();
  if (closed) { const n = g.attributes.normal as BufferAttribute; for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu, t = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, t.x, t.y, t.z); n.setXYZ(b, t.x, t.y, t.z); } }
  return g;
}
/** A strap: flat, a little thick, lying on what is below it. `out` says which way that is. */
function strap(path: Vector3[], wide: number, thick: number, out: (p: Vector3, i: number) => Vector3, closed = false) {
  const n = path.length, at: Vector3[][] = path.map((p, i) => {
    const t = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!.clone().sub(path[closed ? (i + n - 1) % n : Math.max(0, i - 1)]!).normalize(), o = out(p, i), s = t.clone().cross(o).normalize(), up = s.clone().cross(t).normalize();
    return [[-1, 0], [-0.94, 1], [0.94, 1], [1, 0], [-1, 0]].map(([a, b]) => p.clone().addScaledVector(s, a! * wide * 0.5).addScaledVector(up, b! * thick));
  });
  if (closed) at.push(at[0]!);
  const L = at.length - 1, g = grid(4, L, false, (u, v) => { const q = at[Math.round(v * L)]![Math.round(u * 4)]!; return [q.x, q.y, q.z]; }, [1, L / 3]);
  return g;
}
const sweep = (path: Vector3[], r: number, closed = false, seg = path.length * 2) => new TubeGeometry(new CatmullRomCurve3(path, closed), seg, r, 10, closed);
/** A soft box: a bag that is full. Its front bulges, its bottom sits flat. */
function pouch(w: number, h: number, d: number, round = 0.35, sag = 0) {
  const e = (a: number, p: number) => Math.sign(a) * Math.abs(a) ** p;
  return grid(48, 28, true, (u, v) => { const a = -u * TAU, b = (v - 0.5) * Math.PI, c = Math.cos(b) ** 0.28, y = e(Math.sin(b), round); return [0.5 * w * e(Math.cos(a), round) * c * (1 + sag * (0.5 - v)), 0.5 * h * y, 0.5 * d * e(Math.sin(a), round) * c * (1 + sag * (0.5 - v))]; }, [6, 6]);
}

// ---- what they are made of ----

type Pattern = "canvas" | "knit" | "straw" | "leather" | "rib";
const made = new Map<Pattern, DataTexture>();
function pattern(p: Pattern) {
  const known = made.get(p);
  if (known) return known;
  const N = 128, d = new Uint8Array(N * N * 4), rnd = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let h = 0.5;
    if (p === "canvas") { const a = Math.sin(u * TAU * 16) * Math.sin(v * TAU * 16); h = 0.6 + a * 0.3 + rnd(x, y) * 0.1; }
    if (p === "rib") h = 0.35 + 0.6 * Math.abs(Math.sin(u * Math.PI * 8)) + rnd(x, y) * 0.06;
    if (p === "knit") { const q = u * 8, f = q - Math.floor(q), t = v * 10 + Math.abs(f - 0.5) * 1.1, g = t - Math.floor(t); h = (1 - Math.abs(f - 0.5) * 0.9 - (f < 0.08 || f > 0.92 ? 0.4 : 0)) * (0.45 + 0.55 * Math.sin(g * Math.PI)) + rnd(x, y) * 0.08; }
    if (p === "straw") { const o = (Math.floor(u * 8) + Math.floor(v * 16)) % 2, a = o ? u * 8 : v * 16, f = a - Math.floor(a); h = 0.45 + 0.5 * Math.sin(f * Math.PI) - rnd(Math.floor(u * 32), Math.floor(v * 32)) * 0.15; }
    if (p === "leather") { let best = 9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const cx = Math.floor(u * 24) + i, cy = Math.floor(v * 24) + j, mx = (cx + 24) % 24, my = (cy + 24) % 24; best = Math.min(best, Math.hypot(cx + rnd(mx, my) - u * 24, cy + rnd(my, mx + 9) - v * 24)); } h = 1 - best * 0.75; }
    const c = Math.max(0, Math.min(255, h * 255)); d.set([c, c, c, 255], (y * N + x) * 4);
  }
  const t = new DataTexture(d, N, N, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  made.set(p, t);
  return t;
}
const cloth = (color: string, p: Pattern, rough = 0.9, scale = 1.4) => new MeshStandardMaterial({ color, map: pattern(p), bumpMap: pattern(p), bumpScale: scale, roughness: rough, side: DoubleSide });
/** The pattern darkens a cloth, so its colour is lifted to come out right. */
const lift = (c: string, by = 1.45) => `#${new Color(c).multiplyScalar(by).getHexString()}`;
const metal = (color = "#e2c178") => new MeshStandardMaterial({ color, metalness: 1, roughness: 0.22 });
const smooth = (color: string, rough = 0.3) => new MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.2 });

// ---- fitting ----

/** How far the head reaches in any direction from its middle, hair included. */
class Skull {
  readonly c = V(0, 7.45, 0.42);
  private pts: Vector3[] = []; private hair: Vector3[] = [];
  constructor(body: Float32Array, hair: Float32Array | null, readonly joint: Vector3) {
    this.c.copy(joint).add(V(0, 0.52, 0.3));
    for (let i = 0; i < 13380 * 3; i += 3) { const p = V(body[i]!, body[i + 1]!, body[i + 2]!).sub(this.c); if (p.y > -0.9 && p.length() < 2) this.pts.push(p); }
    if (hair) for (let i = 0; i < hair.length; i += 9) { const p = V(hair[i]!, hair[i + 1]!, hair[i + 2]!).sub(this.c); if (p.y > -0.5 && p.length() < 2) this.hair.push(p); }
  }
  private near(list: Vector3[], d: Vector3, sharp: number) { let s = 0, w = 0; for (const p of list) { const l = p.length(), c = p.dot(d) / l; if (c < 0.9) continue; const e = Math.exp((c - 1) * sharp); s += l * e; w += e; } return w > 0.05 ? s / w : 0; }
  /** The surface to sit on. Loose hair is pressed down to `press` above the skin. */
  at(d: Vector3, press = 0.2) { const r = this.near(this.pts, d, 90) || 1.1, h = this.near(this.hair, d, 160); return r + Math.min(press, Math.max(0.03, h + 0.05 - r)); }
}
/** Height of a hat's rim, as an angle from level, for each way round: higher over the brow than at the back. */
const rim = (a: number, front: number, back: number) => { const f = (Math.cos(a) + 1) / 2; return back + (front - back) * f; };
const way = (a: number, up: number) => V(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up));

/** Points of what is worn and of the skin, as they stand now, without the arms. */
export function torso(meshes: SkinnedMesh[], posed: (m: SkinnedMesh) => { P: Float32Array }) {
  const out: Vector3[] = [];
  for (const m of meshes) {
    const { P } = posed(m), si = m.geometry.attributes.skinIndex!, sw = m.geometry.attributes.skinWeight!, arm = m.skeleton.bones.map((b) => /upperarm|lowerarm|wrist|finger|metacarpal|hand/.test(b.name)), used = new Set<number>(m.geometry.index!.array);
    for (const i of used) { let a = 0; for (let k = 0; k < 4; k++) if (arm[si.getComponent(i, k)]) a += sw.getComponent(i, k); if (a < 0.4) out.push(V(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!)); }
  }
  return out;
}
/** A loop drawn tight round the points that lie near a plane, like a belt. */
function belt(pts: Vector3[], o: Vector3, n: Vector3, near: number, gap: number, count = 72, only?: (p: Vector3) => boolean) {
  const u = Math.abs(n.y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0).cross(n).normalize(); u.addScaledVector(n, -u.dot(n)).normalize();
  const v = n.clone().cross(u), q: [number, number][] = [];
  for (const p of pts) { if (only && !only(p)) continue; const d = p.clone().sub(o); if (Math.abs(d.dot(n)) < near) q.push([d.dot(u), d.dot(v)]); }
  if (q.length < 8) return null;
  q.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: [number, number][]) => { const h: [number, number][] = []; for (const p of list) { while (h.length > 1) { const a = h[h.length - 2]!, b = h[h.length - 1]!; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) h.pop(); else break; } h.push(p); } h.pop(); return h; };
  const hull = [...half(q), ...half([...q].reverse())], mx = hull.reduce((s, p) => s + p[0], 0) / hull.length, my = hull.reduce((s, p) => s + p[1], 0) / hull.length;
  const len = hull.map((p, i) => { const b = hull[(i + 1) % hull.length]!; return Math.hypot(b[0] - p[0], b[1] - p[1]); }), all = len.reduce((s, x) => s + x, 0), out: { p: Vector3; o: Vector3 }[] = [];
  for (let i = 0, k = 0, done = 0; i < count; i++) {
    const t = (i / count) * all;
    while (done + len[k]! < t) done += len[k++]!;
    const a = hull[k]!, b = hull[(k + 1) % hull.length]!, f = (t - done) / (len[k]! || 1), x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, away = u.clone().multiplyScalar(x - mx).addScaledVector(v, y - my).normalize();
    out.push({ p: o.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(away, gap), o: away });
  }
  for (let pass = 0; pass < 3; pass++) { const w = out.map((x) => x.p.clone()); out.forEach((x, i) => x.p.copy(w[(i + count - 1) % count]!).add(w[(i + 1) % count]!).multiplyScalar(0.25).addScaledVector(w[i]!, 0.5)); }
  return out;
}

const add = (g: Group, geo: BufferGeometry, m: MeshStandardMaterial, at?: Vector3) => { const x = new Mesh(geo, m); if (at) x.position.copy(at); x.castShadow = x.receiveShadow = true; g.add(x); return x; };
/** Many small round things on a path. */
function row(g: Group, path: { p: Vector3; r: number }[], m: MeshStandardMaterial, detail = 14) {
  const x = new InstancedMesh(new SphereGeometry(1, detail, detail - 4), m, path.length), t = new Matrix4();
  path.forEach(({ p, r }, i) => x.setMatrixAt(i, t.makeScale(r, r, r).setPosition(p)));
  x.castShadow = x.receiveShadow = true; x.frustumCulled = false; g.add(x);
}

export interface Wearer { body: Float32Array; hair: Float32Array | null; joint: Vector3; base: Float32Array }
/** Above this plane the hair is under a hat and is left out. */
export interface Lid { n: Vector3; d: number }

/** Things on the head, in the pose-free space of the body. */
export function onHead(id: KindId, color: ColorId, w: Wearer): { g: Group; lid?: Lid } | null {
  const g = new Group(), main = COLORS[color].main, S = new Skull(w.body, w.hair, w.joint), c = S.c;
  const point = (d: Vector3, off: number, press?: number) => { const r = S.at(d, press) + off; return [c.x + d.x * r, c.y + d.y * r, c.z + d.z * r] as const; };
  const lidAt = (front: number, back: number, up = 0.12): Lid => { const a = V(...point(way(0, front), 0)), b = V(...point(way(Math.PI, back), 0)), n = V(0, a.z - b.z, b.y - a.y).normalize(); return { n, d: n.dot(a) + up }; };
  const dome = (front: number, back: number, off: (a: number, v: number) => number, tile: [number, number], nu = 72, nv = 24, press = 0.12) => grid(nu, nv, true, (u, v) => { const a = u * TAU, lo = rim(a, front, back), e = lo + (Math.PI / 2 - 0.001 - lo) * v; return point(way(a, e), off(a, v), press); }, tile);
  if (id === "beanie") {
    const f = 0.42, b = -0.12, yarn = cloth(lift(main, 1.75), "knit", 0.97, 5);
    add(g, dome(f, b, (_, v) => 0.1 + 0.22 * Math.sin(v * Math.PI * 0.5) ** 3, [9, 3]), yarn);
    // The turned-up cuff, as a soft roll.
    add(g, grid(96, 12, true, (u, v) => { const a = u * TAU, t = v * TAU, lo = rim(a, f, b) + 0.17; return point(way(a, lo - Math.cos(t) * 0.21), 0.13 + Math.sin(t) * 0.075, 0.12); }, [10, 1.4]), cloth(lift(main, 1.75), "rib", 0.97, 6));
    const top = V(...point(way(0, Math.PI / 2 - 0.05), 0.5, 0.12)), hairs = new InstancedMesh(new CylinderGeometry(0.008, 0.018, 0.4, 4, 1), new MeshStandardMaterial({ color: lift(main, 1.2), roughness: 1 }), 900), q = new Quaternion(), m = new Matrix4();
    for (let i = 0; i < 900; i++) { const y = 1 - (2 * i + 1) / 900, r = Math.sqrt(1 - y * y), t = i * 2.39996, d = V(Math.cos(t) * r, y, Math.sin(t) * r).add(V(Math.sin(i * 7.1), Math.sin(i * 3.3), Math.sin(i * 5.7)).multiplyScalar(0.16)).normalize(); m.compose(top.clone().addScaledVector(d, 0.2 + 0.04 * Math.sin(i * 1.7)), q.setFromUnitVectors(V(0, 1, 0), d), V(1, 1, 1)); hairs.setMatrixAt(i, m); }
    hairs.castShadow = hairs.receiveShadow = true; hairs.frustumCulled = false; g.add(hairs);
    return { g, lid: lidAt(f, b, 0.1) };
  }
  if (id === "headband") {
    const f = 0.36, b = 0.02;
    add(g, grid(96, 10, true, (u, v) => { const a = u * TAU, t = v * TAU, lo = rim(a, f, b); return point(way(a, lo - Math.cos(t) * 0.17), 0.03 + Math.sin(t) * 0.035, 0.09); }, [12, 1]), cloth(lift(main, 1.5), "rib", 0.9, 3));
    return { g };
  }
  if (id === "cap") {
    const f = 0.4, b = 0.06, cotton = cloth(lift(main, 1.35), "canvas", 0.86, 1);
    add(g, dome(f, b, (_, v) => 0.08 + 0.1 * Math.sin(v * Math.PI), [30, 8]), cotton);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + Math.PI / 6; add(g, sweep(Array.from({ length: 12 }, (_, i) => { const v = i / 11, lo = rim(a, f, b); return V(...point(way(a, lo + (Math.PI / 2 - lo) * v), 0.085 + 0.1 * Math.sin(v * Math.PI), 0.12)); }), 0.012), cotton); }
    add(g, new SphereGeometry(0.075, 12, 8).scale(1, 0.5, 1), cotton, V(...point(way(0, Math.PI / 2 - 0.02), 0.09, 0.12)));
    const peak = (off: number) => grid(40, 10, false, (u, v) => { const a = (u - 0.5) * 2.1, s = Math.cos((u - 0.5) * Math.PI) ** 0.55, base = point(way(a, rim(a, f, b)), 0.07, 0.12), out = v * 1.25 * s; return [base[0] * (1 + out * 0.1), base[1] + off - out * 0.13 - (base[0] * base[0]) * 0.16 * v - 0.03 * v * v, base[2] + out * (1 - 0.05 * v)]; }, [14, 6]);
    add(g, peak(0.025), cotton); add(g, peak(-0.025), cotton);
    return { g, lid: lidAt(f, b, -0.04) };
  }
  if (id === "sunhat" || id === "fedora") {
    const felt = id === "fedora", f = felt ? 0.44 : 0.5, b = felt ? 0.14 : 0.2, straw = felt ? cloth(lift(main, 1.35), "leather", 0.97, 0.35) : cloth(color === "yellow" ? "#f0d9a4" : lift(main, 1.5), "straw", 0.85, 3), R = felt ? 0.75 : 1.55;
    const up = c.y + S.at(V(0, 1, 0), 0.14) + (felt ? 0.32 : 0.3);
    const ring = (a: number, r: number, y: number): P3 => { const e = point(way(a, rim(a, f, b)), 0.12, 0.14); return [c.x + (e[0] - c.x) * r, e[1] + (up - e[1]) * y, c.z + (e[2] - c.z) * r]; };
    add(g, grid(80, 26, true, (u, v) => { const a = u * TAU; if (v < 0.62) { const t = v / 0.62, q = ring(a, 1 - 0.13 * t * t, t * 0.93); if (!felt) return q; const pinch = 0.2 * t * t * Math.exp(-(((Math.abs(((a + Math.PI) % TAU) - Math.PI) - 0.62) / 0.35) ** 2)); return [q[0] - Math.sin(a) * pinch, q[1], q[2] - Math.cos(a) * pinch]; } const t = (v - 0.62) / 0.38; const k = Math.cos(t * Math.PI / 2), q = ring(a, 0.87 * k + 0.0001, 0.93 + 0.07 * Math.sin(t * Math.PI / 2)), dx = q[0] - c.x, dz = q[2] - c.z; return felt ? [q[0] * 1, q[1] - 0.34 * Math.exp(-((dx / 0.2) ** 2)) * (dz > 0 ? 1 : 0.75) * Math.min(1, t * 2.5) + 0.05 * Math.min(1, t * 2), q[2]] : q; }, felt ? [10, 6] : [14, 8]), straw);
    add(g, grid(120, 14, true, (u, v) => { const a = u * TAU, e = ring(a, 1, 0), r = v * R, wave = felt ? 0.2 * v * v * (Math.sin(a) ** 2 - 0.35 * Math.max(0, Math.cos(a))) : 0.09 * v * v * (Math.sin(a * 3 + 0.6) + 0.6 * Math.sin(a * 5 + 2)); return [e[0] + Math.sin(a) * r, e[1] + 0.02 - (felt ? 0 : 0.12 * v * v) + wave, e[2] + Math.cos(a) * r]; }, felt ? [14, 3] : [22, 7]), straw);
    add(g, grid(80, 4, true, (u, v) => ring(u * TAU, 1.025 - 0.02 * v, 0.02 + v * 0.27), [30, 2]), cloth(felt ? (color === "black" ? "#8d8478" : "#2c2724") : color === "yellow" ? "#4a3a30" : "#f3ecdf", "rib", 0.6, 0.6));
    return { g, lid: lidAt(f, b, 0.14) };
  }
  if (id === "tiara") {
    const gold = metal(color === "white" ? "#e8e6e1" : "#e2c178"), gem = new MeshPhysicalMaterial({ color: color === "white" ? "#eaf4ff" : lift(main, 1.5), roughness: 0.02, metalness: 0.75, clearcoat: 1, flatShading: true });
    const N = 60, arc = (u: number, h: number, off = 0.05) => { const a = (u - 0.5) * 3.2, e = point(way(a, 0.62 - 0.1 * (1 - Math.cos(a))), off, 0.18); return V(e[0], e[1] + h, e[2] - h * 0.18); };
    add(g, sweep(Array.from({ length: N }, (_, i) => arc(i / (N - 1), 0)), 0.026), gold);
    const crest = (u: number) => 0.52 * Math.cos((u - 0.5) * Math.PI) ** 2 + 0.06, stones: { p: Vector3; r: number }[] = [];
    for (let i = 0; i < 9; i++) { const a = 0.1 + i * 0.089, b = a + 0.089, m = (a + b) / 2, h = crest(m); add(g, sweep(Array.from({ length: 9 }, (_, k) => { const t = k / 8; return arc(a + (b - a) * t, Math.sin(t * Math.PI) ** 0.8 * h); }), 0.016), gold); stones.push({ p: arc(m, h + 0.02), r: 0.026 + h * 0.035 }, { p: arc(m, h * 0.4), r: 0.022 + h * 0.035 }); }
    for (let i = 0; i < 40; i++) stones.push({ p: arc(0.03 + (i / 39) * 0.94, 0.0, 0.085), r: 0.016 });
    row(g, stones, gem, 7);
    return { g };
  }
  if (id === "shades") {
    // Sized by the eyes: middle of each at a fixed point of the mesh.
    const e = eyes(w.body), y = e.y + 0.02, x = e.x, face = (px: number, py: number) => frontOf(w.body, px, py), frame = smooth(color === "black" ? "#141416" : main, 0.25), glass = new MeshPhysicalMaterial({ color: "#0c0d10", roughness: 0.04, transparent: true, opacity: 0.9, clearcoat: 1, side: DoubleSide });
    const mid = x + 0.075, nose = face(0, y - 0.1), z0 = Math.max(nose + 0.06, face(x, y + 0.27) + 0.08), HW = 0.31, HH = 0.255;
    for (const s of [-1, 1]) {
      const form = (t: number, k: number) => { const a = t * TAU, ca = Math.cos(a), sa = Math.sin(a), px = Math.sign(ca) * Math.abs(ca) ** 0.62 * HW * k, py = Math.sign(sa) * Math.abs(sa) ** 0.66 * HH * k * (1 + 0.16 * (px / HW) * (sa > 0 ? 1 : 0)); const wx = s * (mid + px); return V(wx, y - 0.03 + py, z0 - 0.2 * wx * wx * 0.55 - py * 0.04); };
      add(g, sweep(Array.from({ length: 48 }, (_, i) => form(i / 48, 1)), 0.027, true, 96), frame);
      add(g, grid(48, 6, true, (u, v) => { const q = form(u, 1 - v * 0.999); return [q.x, q.y, q.z + 0.012]; }), glass);
      const hinge = form(0.045, 1), ear = V(s * (S.at(way(s * Math.PI / 2, -0.15), 0.02) - 0.02) + c.x, y + 0.02, c.z - 0.1);
      add(g, strap([hinge, hinge.clone().lerp(ear, 0.12).add(V(s * 0.05, 0, 0)), hinge.clone().lerp(ear, 0.5).add(V(s * 0.03, 0, 0)), ear, ear.clone().add(V(-s * 0.05, -0.12, -0.28)), ear.clone().add(V(-s * 0.09, -0.34, -0.45))], 0.075, 0.03, () => V(s, 0, 0)), frame);
    }
    const l = -(mid - HW); add(g, sweep([V(l, y + 0.1, z0 - 0.0), V(l * 0.5, y + 0.15, z0 + 0.02), V(0, y + 0.16, z0 + 0.03), V(-l * 0.5, y + 0.15, z0 + 0.02), V(-l, y + 0.1, z0 - 0.0)], 0.024), frame);
    return { g };
  }
  if (id === "earrings") {
    const gold = metal(), stone = smooth(lift(main, 1.2), 0.12);
    for (const s of [-1, 1]) { const p = lobe(w, s); add(g, new SphereGeometry(0.045, 14, 10), gold, p.clone().add(V(s * 0.02, 0, 0.02))); const h = add(g, new TorusGeometry(0.12, 0.013, 10, 40), gold, p.clone().add(V(s * 0.03, -0.14, 0.01))); h.rotation.y = s * 0.9; add(g, new IcosahedronGeometry(0.055, 2), stone, p.clone().add(V(s * 0.03, -0.31, 0.01))); }
    return { g };
  }
  return null;
}
/** Middle of the left eye, from the lids around it. */
function eyes(b: Float32Array) { const lo = V(9, 9, 9), hi = V(-9, -9, -9); for (const v of LIDS(b)) { const p = V(b[v * 3]!, b[v * 3 + 1]!, b[v * 3 + 2]!); lo.min(p); hi.max(p); } return lo.add(hi).multiplyScalar(0.5); }
let lids: number[] | null = null, homes: Float32Array | null = null;
export const learn = (base: Float32Array) => { homes = base; };
const LIDS = (b: Float32Array) => { const h = homes ?? b; return (lids ??= Array.from({ length: 13380 }, (_, v) => v).filter((v) => { const x = h[v * 3]! - 0.308, y = h[v * 3 + 1]! - 7.284, z = h[v * 3 + 2]!; return z > 1.1 && (x / 0.24) ** 2 + (y / 0.16) ** 2 < 1; })); };
/** How far the face comes forward at a spot. */
function frontOf(b: Float32Array, x: number, y: number) { let z = -9; for (let i = 0; i < 13380 * 3; i += 3) if (Math.abs(b[i]! - x) < 0.1 && Math.abs(b[i + 1]! - y) < 0.09) z = Math.max(z, b[i + 2]!); return z; }
/** The lowest point of an ear. */
let ears: number[] | null = null;
function lobe(w: Wearer, s: number) {
  const h = w.base;
  ears ??= [1, -1].map((k) => { let best = 9, at = 0; for (let v = 0; v < 13380; v++) { const x = h[v * 3]! * k, y = h[v * 3 + 1]!, z = h[v * 3 + 2]!; if (x > 0.79 && z > -0.1 && z < 0.55 && y > 6.6 && y < best) { best = y; at = v; } } return at; });
  const v = ears[s > 0 ? 0 : 1]! * 3;
  return V(w.body[v]!, w.body[v + 1]!, w.body[v + 2]!);
}

/** Things on neck, shoulders and hand, built round the body as it stands. */
export function onBody(id: KindId, color: ColorId, pts: Vector3[], at: (bone: string, tail?: boolean) => Vector3): { g: Group; bone: string } | null {
  const g = new Group(), main = COLORS[color].main, neck = at("neck01"), chest = at("spine01"), hip = at("root");

  if (id === "beads" || id === "pearls") {
    const pearl = id === "pearls", drop = pearl ? 0.62 : 1.5, wide = 0.66, y0 = neck.y - 0.02, near = pts.filter((p) => Math.abs(p.x - neck.x) < 1.1 && p.y > y0 - drop - 0.4 && p.y < y0 + 0.9);
    const front = (x: number, y: number) => { let z = -9; for (const p of near) if (Math.abs(p.x - x) < 0.11 && Math.abs(p.y - y) < 0.11) z = Math.max(z, p.z); return z; };
    // Down the front it hangs in a curve and lies on what is there; behind, it goes round the neck.
    const loop: { p: Vector3 }[] = [], F = 150, B = 90;
    for (let i = 0; i <= F; i++) { const t = (i / F) * 2 - 1, x = neck.x + wide * Math.sin(t * Math.PI / 2), y = y0 + 0.12 - (drop + 0.12) * (1 - Math.abs(Math.sin(t * Math.PI / 2)) ** (pearl ? 2.2 : 1.7)); loop.push({ p: V(x, y, front(x, y)) }); }
    let last = neck.z; for (const q of loop) if (q.p.z < -5) q.p.z = last; else last = q.p.z;
    for (let pass = 0; pass < 14; pass++) for (let i = 1; i < F; i++) loop[i]!.p.z = Math.max(loop[i]!.p.z, (loop[i - 1]!.p.z + loop[i + 1]!.p.z) / 2);
    for (let pass = 0; pass < 6; pass++) { const z = loop.map((q) => q.p.z); for (let i = 1; i < F; i++) loop[i]!.p.z = z[i - 1]! * 0.25 + z[i]! * 0.5 + z[i + 1]! * 0.25; }
    for (const q of loop) q.p.z += pearl ? 0.05 : 0.08;
    const from = loop[F]!.p.clone(), to = loop[0]!.p.clone(), nape = near.reduce((m, p) => (Math.abs(p.x - neck.x) < 0.2 && Math.abs(p.y - y0 - 0.45) < 0.15 ? Math.min(m, p.z) : m), 9) - 0.05;
    for (let i = 1; i < B; i++) { const t = i / B, a = t * Math.PI; loop.push({ p: V(neck.x + wide * Math.cos(a), y0 + 0.12 + 0.33 * Math.sin(a), (from.z + (to.z - from.z) * t) * (1 - Math.sin(a)) + nape * Math.sin(a)) }); }
    const total = loop.reduce((s, x, i) => s + x.p.distanceTo(loop[(i + 1) % loop.length]!.p), 0), beads: { p: Vector3; r: number }[] = [];
    for (let i = 0, d = 0, next = 0; i < loop.length; i++) { const a = loop[i]!.p, b = loop[(i + 1) % loop.length]!.p, l = a.distanceTo(b); while (next < d + l && next < total - 0.02) { const p = a.clone().lerp(b, (next - d) / l), f = Math.max(0, Math.min(1, (y0 + 0.2 - p.y) / drop)), r = pearl ? 0.058 + 0.02 * f : 0.07 + 0.05 * f; beads.push({ p, r }); next += r * 2.02; } d += l; }
    row(g, beads, pearl ? new MeshPhysicalMaterial({ color: color === "white" ? "#f1e9dd" : lift(main, 1.4), roughness: 0.22, clearcoat: 0.8, sheen: 0.5, sheenColor: new Color("#ffd9e2") }) : smooth(lift(main, 1.15), 0.18), 18);
    return { g, bone: "spine01" };
  }
  if (id === "scarf") {
    const yarn = cloth(lift(main, 1.7), "knit", 0.98, 5), mid = neck.clone().add(V(0, 0.06, 0.2));
    const loop = belt(pts, mid, V(0, 1, 0.28).normalize(), 0.35, 0.12, 64, (p) => Math.abs(p.x) < 0.72);
    if (!loop) return null;
    const wrap = (lift_: number, out: number, thick: number, seed: number) => grid(96, 18, true, (u, v) => {
      const k = u * 64, i = Math.floor(k) % 64, f = k - Math.floor(k), a = loop[i]!, b = loop[(i + 1) % 64]!, p = a.p.clone().lerp(b.p, f), o = a.o.clone().lerp(b.o, f).normalize(), t = v * TAU, w = u * TAU;
      const fold = 1 + 0.13 * Math.sin(t * 5 + w * 2 + seed) + 0.1 * Math.sin(w * 5 + seed * 2 + t), r = thick * fold;
      p.addScaledVector(o, out + Math.cos(t) * r * 0.85); p.y += lift_ + Math.sin(t) * r * 1.5 + 0.07 * Math.sin(w + seed); return [p.x, p.y, p.z];
    }, [16, 2]);
    add(g, wrap(-0.12, 0.2, 0.22, 0.4), yarn); add(g, wrap(0.2, 0.13, 0.17, 2.1), yarn);
    // One end hangs down the front, lying on the chest.
    const X = mid.x + 0.42, top = mid.y - 0.15, len = 3.1, z = (y: number) => { let m = -9; for (const p of pts) if (Math.abs(p.x - X) < 0.35 && Math.abs(p.y - y) < 0.25) m = Math.max(m, p.z); return m; }, zs: number[] = [];
    for (let i = 0; i <= 12; i++) zs.push(z(top - (i / 12) * len));
    for (let i = 1; i <= 12; i++) zs[i] = Math.max(zs[i]!, zs[i - 1]! - 0.1);
    const Z = (v: number) => { const k = v * 12, i = Math.min(11, Math.floor(k)); return zs[i]! + (zs[i + 1]! - zs[i]!) * (k - i); };
    add(g, grid(20, 40, true, (u, v) => { const t = u * TAU, wide = 0.36 + 0.16 * Math.min(1, v * 2), cx = Math.cos(t), sx = Math.sin(t), px = Math.sign(cx) * Math.abs(cx) ** 0.5 * wide; return [X + px + 0.1 * v, top + 0.15 - v * len, Math.max(Z(v), v < 0.12 ? mid.z + 1.0 : -9) + 0.12 + sx * 0.06 + 0.05 * Math.cos(px * 9 + v * 3) * (1 - v * 0.5)]; }, [2.2, 9]), yarn);
    const tassel = new InstancedMesh(new CylinderGeometry(0.022, 0.016, 0.36, 5), yarn, 16), m = new Matrix4();
    for (let i = 0; i < 16; i++) tassel.setMatrixAt(i, m.makeTranslation(X + 0.1 - 0.48 + (i / 15) * 0.96, top + 0.15 - len - 0.17, Z(1) + 0.12)); tassel.castShadow = true; tassel.frustumCulled = false; g.add(tassel);
    return { g, bone: "spine01" };
  }
  if (id === "satchel") {
    const hide = cloth(lift(main, 1.2), "leather", 0.45, 0.4), brass = metal("#c9a45c"), a = at("clavicle.R", true).lerp(neck, 0.38), b = hip.clone().add(V(1.75, -0.1, 0.1)), run = b.clone().sub(a).normalize(), n = run.clone().cross(V(0, 0, 1)).normalize();
    const loop = belt(pts, a.clone().add(b).multiplyScalar(0.5), n, 0.16, 0.035, 90, (p) => p.y > hip.y - 0.9);
    if (!loop) return null;
    const low = loop.reduce((s, x) => (x.p.x - x.p.y * 0.35 > s.p.x - s.p.y * 0.35 ? x : s));
    add(g, strap(loop.map((x) => x.p), 0.2, 0.05, (_, i) => loop[i]!.o, true), hide);
    const bag = new Group(); bag.position.copy(low.p).add(V(0.42, -0.75, 0.12)); bag.rotation.y = Math.PI / 2 - 0.12; bag.rotation.z = 0.0; g.add(bag);
    add(bag, pouch(2.1, 1.5, 0.72, 0.3), hide);
    add(bag, grid(30, 20, false, (u, v) => { const x = (u - 0.5) * 2.12 * (1 - 0.06 * Math.max(0, v - 0.6)), t = v * 1.75; const y = t < 0.55 ? 0.76 - 0.01 * t : 0.76 - (t - 0.55), z = t < 0.55 ? -0.2 + t * 1.12 : 0.415 - 0.02 * (t - 0.55); const e = Math.max(0, Math.abs(u - 0.5) * 2 - 0.82) / 0.18; return [x, y + (v > 0.85 ? e * e * 0.22 : 0), z]; }, [5, 5]), hide);
    add(bag, new CylinderGeometry(0.1, 0.1, 0.05, 20).rotateX(Math.PI / 2), brass, V(0, -0.28, 0.43));
    for (const s of [-1, 1]) add(bag, new TorusGeometry(0.1, 0.022, 8, 24), brass, V(s * 1.0, 0.72, 0));
    // Two short pieces join strap and bag.
    for (const s of [-1, 1]) { const from = V(s * 1.0, 0.76, 0).applyEuler(bag.rotation).add(bag.position), near = loop.filter((x) => Math.sign(x.p.z - low.p.z) === (from.z > low.p.z ? 1 : -1)).sort((p, q) => p.p.distanceTo(from) - q.p.distanceTo(from))[0]; if (near) add(g, strap([from, from.clone().lerp(near.p, 0.5).add(V(0.1, 0, 0)), near.p.clone()], 0.2, 0.05, () => V(1, 0, 0)), hide); }
    return { g, bone: "spine05" };
  }
  if (id === "backpack") {
    const nylon = cloth(lift(main, 1.4), "canvas", 0.75, 0.8), dark = cloth("#4a4a50", "canvas", 0.7, 0.8), zip = metal("#b8b8bc");
    let back = 9; const cy = (chest.y + hip.y) / 2 + 0.55;
    for (const p of pts) if (Math.abs(p.x) < 0.8 && Math.abs(p.y - cy) < 1.4) back = Math.min(back, p.z);
    const bag = new Group(); bag.position.set(chest.x * 0.5 + hip.x * 0.5, cy, back - 0.62); g.add(bag);
    add(bag, pouch(2.5, 3.5, 1.25, 0.42, 0.1), nylon); add(bag, pouch(2.0, 1.55, 0.55, 0.4), nylon, V(0, -0.75, -0.62));
    for (const [y, w, z] of [[0.75, 2.2, -0.62], [-0.12, 1.7, -0.86]] as const) { const line = Array.from({ length: 17 }, (_, i) => { const t = i / 16 - 0.5; return V(t * w, y - t * t * 0.8, z + Math.abs(t) ** 3 * 1.6); }); add(bag, strap(line, 0.1, 0.02, () => V(0, 0, -1)), dark); add(bag, sweep(line.map((p) => p.clone().add(V(0, 0, -0.02))), 0.018), zip); }
    add(bag, sweep([V(-0.25, 1.7, 0.2), V(-0.2, 2.0, 0.2), V(0.2, 2.0, 0.2), V(0.25, 1.7, 0.2)], 0.05), dark);
    for (const s of [-1, 1]) {
      const x = neck.x + s * 0.98, loop = belt(pts, V(x, cy, 0), V(1, 0, 0), 0.16, 0.03, 80, (p) => p.y > cy - 1.7 && p.y < neck.y + 0.15);
      if (!loop) continue;
      // From the top of the bag over the shoulder, down the front and back under the arm.
      const keep = loop.filter((q) => q.p.z > back + 0.25 && q.p.y > cy - 1.5).sort((p, q) => Math.atan2(p.p.z - 0.3, p.p.y - cy) - Math.atan2(q.p.z - 0.3, q.p.y - cy));
      if (keep.length > 6) add(g, strap([V(x * 0.8, cy + 1.55, back - 0.2), ...keep.map((q) => q.p), V(x * 1.1, cy - 1.45, back - 0.25)], 0.36, 0.07, (_, i) => keep[Math.max(0, Math.min(keep.length - 1, i - 1))]!.o), dark);
    }
    return { g, bone: "spine02" };
  }
  if (id === "tote") {
    const linen = cloth(lift(main, 1.3), "canvas", 0.92, 1.2), hand = at("finger3-1.L").lerp(at("finger2-2.L"), 0.4), bag = new Group();
    bag.position.copy(hand).add(V(0.16, -2.55, 0)); bag.rotation.y = Math.PI / 2 - 0.1; g.add(bag);
    add(bag, grid(64, 26, true, (u, v) => { const a = -u * TAU, e = (x: number, p: number) => Math.sign(x) * Math.abs(x) ** p, deep = (0.42 - 0.2 * v) * (v < 0.04 ? 0.2 + v * 20 : 1), fold = 0.05 * Math.sin(u * TAU * 4 + v * 5) * (1 - v) + 0.03 * Math.sin(u * TAU * 9); return [e(Math.cos(a), 0.3) * (1.0 + 0.06 * v), -1.15 + v * 2.3, e(Math.sin(a), 0.6) * (deep + fold)]; }, [9, 7]), linen);
    for (const s of [-1, 1]) add(bag, strap(Array.from({ length: 19 }, (_, i) => { const t = i / 18, a = t * Math.PI; return V(-Math.cos(a) * 0.5, 0.9 + 1.62 * Math.sin(a) ** 0.72, s * 0.22 * (1 - Math.sin(a) * 0.9)); }), 0.17, 0.03, () => V(0, 0, s)), linen);
    return { g, bone: "wrist.L" };
  }
  return null;
}

export function drop(o: Object3D) { o.traverse((x) => { const m = x as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as MeshStandardMaterial).dispose(); } }); o.removeFromParent(); }
export type { Bone };
