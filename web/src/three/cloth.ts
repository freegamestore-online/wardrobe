// A mesh that follows the body: skin itself, hair, clothes, eyes. Each point is tied to three body points.
import { BufferAttribute, BufferGeometry } from "three";
import type { Pack } from "./pack";

export interface Rig { bones: number; wOff: Uint32Array; wBone: Uint8Array; wVal: Float32Array }

/** Joins faces to triangles and gives a point one copy for each place it has on the picture. */
function weave(faceVerts: Uint32Array, faceUVs: Uint32Array, sizes: Uint8Array | null, uvs: Float32Array, drop?: (v: number) => boolean) {
  const from: number[] = [], uv: number[] = [], index: number[] = [], seen = new Map<number, number>();
  const put = (v: number, t: number) => {
    const key = v * 131072 + t;
    let i = seen.get(key);
    if (i === undefined) { i = from.length; seen.set(key, i); from.push(v); uv.push(uvs[t * 2]!, uvs[t * 2 + 1]!); }
    return i;
  };
  for (let f = 0, at = 0; at < faceVerts.length; f++) {
    const n = sizes ? sizes[f]! : 4;
    if (!drop || !Array.from(faceVerts.subarray(at, at + n)).every(drop)) {
      const p = Array.from({ length: n }, (_, k) => put(faceVerts[at + k]!, faceUVs[at + k]!));
      for (let k = 2; k < n; k++) index.push(p[0]!, p[k - 1]!, p[k]!);
    }
    at += n;
  }
  return { from: new Uint32Array(from), uv: new Float32Array(uv), index: new Uint32Array(index) };
}

/**
 * Cuts every triangle in four. New points sit on the middle of an edge, bulged out to follow the curve of the surface,
 * or, on an open edge such as a neckline, to follow the curve of that edge.
 */
function finer(w: { from: Uint32Array; uv: Float32Array; index: Uint32Array }, n: number) {
  const edges = new Map<number, number>(), ends: number[] = [], uses: number[] = [], corners = new Map<number, number>();
  const from = Array.from(w.from), uv = Array.from(w.uv), index = new Uint32Array(w.index.length * 4), big = 4194304;
  const mid = (i: number, j: number) => {
    const a = w.from[i]!, b = w.from[j]!, k = a < b ? a * big + b : b * big + a;
    let e = edges.get(k);
    if (e === undefined) { e = uses.length; edges.set(k, e); ends.push(a, b); uses.push(0); }
    uses[e]!++;
    const c = i < j ? i * big + j : j * big + i;
    let r = corners.get(c);
    if (r === undefined) { r = from.length; corners.set(c, r); from.push(n + e); uv.push((uv[i * 2]! + uv[j * 2]!) / 2, (uv[i * 2 + 1]! + uv[j * 2 + 1]!) / 2); }
    return r;
  };
  for (let t = 0, o = 0; t < w.index.length; t += 3) {
    const a = w.index[t]!, b = w.index[t + 1]!, c = w.index[t + 2]!, x = mid(a, b), y = mid(b, c), z = mid(c, a);
    for (const v of [a, x, z, x, b, y, z, y, c, x, y, z]) index[o++] = v;
  }
  // On open edges, who comes before and after.
  const rim = new Map<number, number[]>();
  uses.forEach((u, e) => { if (u === 1) for (const [a, b] of [[ends[e * 2]!, ends[e * 2 + 1]!], [ends[e * 2 + 1]!, ends[e * 2]!]] as const) rim.set(a, [...(rim.get(a) ?? []), b]); });
  const bend = new Int32Array(uses.length * 2).fill(-1);
  uses.forEach((u, e) => {
    if (u !== 1) return;
    const a = ends[e * 2]!, b = ends[e * 2 + 1]!, A = rim.get(a)!, B = rim.get(b)!;
    bend[e * 2] = A.length === 2 ? A.find((x) => x !== b)! : a; bend[e * 2 + 1] = B.length === 2 ? B.find((x) => x !== a)! : b;
  });
  return { from: new Uint32Array(from), uv: new Float32Array(uv), index, ends: new Uint32Array(ends), bend };
}

/** Where the points of a thing sit on the plain body. */
export function resting(pack: Pack, b: Float32Array) {
  const { refs, weights, offsets } = pack.a, p = new Float32Array(refs!.length);
  for (let v = 0; v < p.length; v += 3) for (let k = 0; k < 3; k++) p[v + k] = b[refs![v]! * 3 + k]! * weights![v]! + b[refs![v + 1]! * 3 + k]! * weights![v + 1]! + b[refs![v + 2]! * 3 + k]! * weights![v + 2]! + offsets![v + k]!;
  return p;
}

export class Cloth {
  readonly geometry = new BufferGeometry();
  /** Points in the shape of today, before the pose. */
  readonly points: Float32Array;
  readonly from: Uint32Array;
  private pos: Float32Array;
  private nor: Float32Array;
  private soft: Float32Array;
  private tris: Uint32Array;
  /** For hair: which way the strands run, so a shine lies across them. */
  private flow?: Float32Array;
  private tan?: Float32Array;
  private uvs?: Float32Array;
  private corners?: Uint32Array;
  private readonly tied: Pack | null;
  /** Points of the coarse shape; those after are middles of edges. */
  private readonly n: number;
  private ends: Uint32Array;
  private bend: Int32Array;
  private sink?: Map<number, number>;
  private step: number;

  /** With `pack` null this is the body itself. */
  constructor(readonly body: Pack, rig: Rig, pack: Pack | null, o: { hide?: Set<number>; keep?: (v: number) => boolean; strands?: boolean; sink?: Map<number, number>; plain?: boolean; rest?: boolean } = {}) {
    this.tied = pack;
    const a = (pack ?? body).a, n = pack ? a.refs!.length / 3 : a.positions!.length / 3;
    const { hide, keep } = o, drop = hide ? (v: number) => hide.has(v) : keep ? (v: number) => !keep(v) : undefined;
    const raw = weave(a.faceVerts as Uint32Array, a.faceUVs as Uint32Array, (a.faceSizes as Uint8Array) ?? null, a.uvs as Float32Array, drop), w = o.plain ? { ...raw, ends: new Uint32Array(0), bend: new Int32Array(0) } : finer(raw, n);
    this.step = o.plain ? 3 : 12;
    this.points = new Float32Array((n + w.ends.length / 2) * 3);
    this.soft = new Float32Array(this.points.length);
    this.n = n; this.ends = w.ends; this.bend = w.bend; this.sink = o.sink;
    this.from = w.from;
    this.pos = new Float32Array(w.from.length * 3);
    this.nor = new Float32Array(w.from.length * 3);
    this.tris = w.index.map((i) => w.from[i]!);
    const g = this.geometry;
    g.setAttribute("position", new BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new BufferAttribute(w.uv, 2));
    if (o.strands) { this.flow = new Float32Array(this.points.length); this.tan = new Float32Array(w.from.length * 4); this.uvs = w.uv; this.corners = w.index; g.setAttribute("strand", new BufferAttribute(this.tan, 4)); }
    g.setAttribute("air", new BufferAttribute(new Float32Array(w.from.length).fill(1), 1));
    g.setIndex(new BufferAttribute(w.from.length > 65535 ? w.index : new Uint16Array(w.index), 1));
    this.weigh(rig, n);
    if (o.rest) {
      const at = this.home(body.a.positions as Float32Array), out = new Float32Array(w.from.length * 3);
      this.rest = at;
      w.from.forEach((v, i) => { for (let k = 0; k < 3; k++) out[i * 3 + k] = at[v * 3 + k]!; });
      g.setAttribute("rest", new BufferAttribute(out, 3));
    }
  }
  /** Where each point sits on the plain body. Cuts and patterns go by this, so they never slide. */
  rest?: Float32Array;
  private home(b: Float32Array) {
    const { n, ends } = this, p = new Float32Array(this.points.length);
    p.set(this.tied ? resting(this.tied, b) : b.subarray(0, n * 3));
    for (let e = 0; e < ends.length; e += 2) for (let k = 0; k < 3; k++) p[n * 3 + (e / 2) * 3 + k] = (p[ends[e]! * 3 + k]! + p[ends[e + 1]! * 3 + k]!) / 2;
    return p;
  }

  private weigh(rig: Rig, n: number) {
    const si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), refs = this.tied?.a.refs, weights = this.tied?.a.weights, sum = new Map<number, number>();
    for (let v = 0; v < n; v++) {
      sum.clear();
      for (let k = 0; k < (refs ? 3 : 1); k++) {
        const b = refs ? refs[v * 3 + k]! : v, w = refs ? Math.max(0, weights![v * 3 + k]!) : 1;
        if (w < 0.001) continue;
        for (let i = rig.wOff[b]!; i < rig.wOff[b + 1]!; i++) sum.set(rig.wBone[i]!, (sum.get(rig.wBone[i]!) ?? 0) + rig.wVal[i]! * w);
      }
      const top = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), all = top.reduce((s, x) => s + x[1], 0) || 1;
      top.forEach(([bone, w], k) => { si[v * 4 + k] = bone; sw[v * 4 + k] = w / all; });
      if (!top.length) sw[v * 4] = 1;
    }
    const E = this.ends.length / 2, fi = new Uint8Array((n + E) * 4), fw = new Float32Array((n + E) * 4);
    fi.set(si); fw.set(sw);
    for (let e = 0; e < E; e++) {
      sum.clear();
      for (const v of [this.ends[e * 2]!, this.ends[e * 2 + 1]!]) for (let k = 0; k < 4; k++) if (sw[v * 4 + k]!) sum.set(si[v * 4 + k]!, (sum.get(si[v * 4 + k]!) ?? 0) + sw[v * 4 + k]!);
      const top = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), all = top.reduce((s, x) => s + x[1], 0) || 1;
      top.forEach(([bone, w], k) => { fi[(n + e) * 4 + k] = bone; fw[(n + e) * 4 + k] = w / all; });
    }
    const m = this.from.length, gi = new Uint8Array(m * 4), gw = new Float32Array(m * 4);
    this.from.forEach((v, i) => { for (let k = 0; k < 4; k++) { gi[i * 4 + k] = fi[v * 4 + k]!; gw[i * 4 + k] = fw[v * 4 + k]!; } });
    this.geometry.setAttribute("skinIndex", new BufferAttribute(gi, 4));
    this.geometry.setAttribute("skinWeight", new BufferAttribute(gw, 4));
  }

  /** Moves every point to where the body of today puts it. */
  fit(b: Float32Array, puff: number | Float32Array = 0) {
    const p = this.points, t = this.tied;
    if (!t) p.set(b.subarray(0, this.n * 3));
    else {
      const refs = t.a.refs!, w = t.a.weights!, o = t.a.offsets!, sc = t.meta.scale as ([number, number, number] | null)[];
      const s = [0, 1, 2].map((k) => { const x = sc[k]; return x ? Math.abs(b[x[0] * 3 + k]! - b[x[1] * 3 + k]!) / x[2] : 1; });
      for (let v = 0; v < this.n * 3; v += 3) {
        const r0 = refs[v]! * 3, r1 = refs[v + 1]! * 3, r2 = refs[v + 2]! * 3, w0 = w[v]!, w1 = w[v + 1]!, w2 = w[v + 2]!;
        for (let k = 0; k < 3; k++) p[v + k] = b[r0 + k]! * w0 + b[r1 + k]! * w1 + b[r2 + k]! * w2 + o[v + k]! * s[k]!;
      }
    }
    this.round();
    this.shade();
    if (this.sink) for (const [v, by] of this.sink) for (let k = v * 3; k < v * 3 + 3; k++) p[k]! -= this.soft[k]! * by;
    if (puff) for (let i = 0; i < p.length; i++) p[i]! += this.soft[i]! * (typeof puff === "number" ? puff : puff[(i / 3) | 0]!);
    this.spread();
  }

  /** Puts the middles of edges where the curve of the surface runs. */
  private round() {
    const { points: p, soft: q, ends, bend, n } = this;
    // Directions of the coarse shape first: its own triangles are every fourth group of corners.
    q.fill(0);
    const t = this.tris;
    if (this.step === 3) return;
    for (let i = 0; i < t.length; i += 12) {
      const a = t[i]! * 3, b = t[i + 4]! * 3, c = t[i + 8]! * 3;
      const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const o of [a, b, c]) { q[o]! += x; q[o + 1]! += y; q[o + 2]! += z; }
    }
    for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(q[i]!, q[i + 1]!, q[i + 2]!) || 1; q[i]! /= l; q[i + 1]! /= l; q[i + 2]! /= l; }
    for (let e = 0; e < ends.length; e += 2) {
      const a = ends[e]! * 3, b = ends[e + 1]! * 3, o = n * 3 + e / 2 * 3, c = bend[e]! * 3;
      if (c >= 0) { const d = bend[e + 1]! * 3; for (let k = 0; k < 3; k++) p[o + k] = (9 * (p[a + k]! + p[b + k]!) - p[c + k]! - p[d + k]!) / 16; continue; }
      const dx = p[b]! - p[a]!, dy = p[b + 1]! - p[a + 1]!, dz = p[b + 2]! - p[a + 2]!;
      // How far the middle of the straight edge lies under the plane at each end.
      let ha = (dx * q[a]! + dy * q[a + 1]! + dz * q[a + 2]!) / 2, hb = -(dx * q[b]! + dy * q[b + 1]! + dz * q[b + 2]!) / 2;
      const lim = Math.hypot(dx, dy, dz) * 0.3; ha = Math.max(-lim, Math.min(lim, ha)); hb = Math.max(-lim, Math.min(lim, hb));
      for (let k = 0; k < 3; k++) p[o + k] = (p[a + k]! + p[b + k]!) / 2 - (ha * q[a + k]! + hb * q[b + k]!) * 0.25;
    }
  }

  /** One soft direction for each point, so seams in the picture never show as creases. */
  private shade() {
    const p = this.points, n = this.soft, t = this.tris;
    n.fill(0);
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i]! * 3, b = t[i + 1]! * 3, c = t[i + 2]! * 3;
      const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const q of [a, b, c]) { n[q]! += x; n[q + 1]! += y; n[q + 2]! += z; }
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1; n[i]! /= l; n[i + 1]! /= l; n[i + 2]! /= l; }
  }

  private spread() {
    const { points: p, soft: n, pos, nor, from } = this;
    for (let i = 0; i < from.length; i++) { const v = from[i]! * 3, o = i * 3; pos[o] = p[v]!; pos[o + 1] = p[v + 1]!; pos[o + 2] = p[v + 2]!; nor[o] = n[v]!; nor[o + 1] = n[v + 1]!; nor[o + 2] = n[v + 2]!; }
    if (this.flow) this.comb();
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.normal!.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }

  /** Strands run down the picture, so the way "down the picture" lies on the head is the way the hair runs. */
  private comb() {
    const { points: p, soft: n, tris: t, from } = this, f = this.flow!, uv = this.uvs!, c = this.corners!, out = this.tan!;
    f.fill(0);
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i]! * 3, b = t[i + 1]! * 3, d = t[i + 2]! * 3, ua = c[i]! * 2, ub = c[i + 1]! * 2, ud = c[i + 2]! * 2;
      const du1 = uv[ub]! - uv[ua]!, dv1 = uv[ub + 1]! - uv[ua + 1]!, du2 = uv[ud]! - uv[ua]!, dv2 = uv[ud + 1]! - uv[ua + 1]!, det = du1 * dv2 - du2 * dv1;
      if (Math.abs(det) < 1e-12) continue;
      const s = Math.sign(det);
      for (let k = 0; k < 3; k++) { const x = ((p[d + k]! - p[a + k]!) * du1 - (p[b + k]! - p[a + k]!) * du2) * s; f[a + k]! += x; f[b + k]! += x; f[d + k]! += x; }
    }
    for (let i = 0; i < from.length; i++) {
      const v = from[i]! * 3, o = i * 4, dot = f[v]! * n[v]! + f[v + 1]! * n[v + 1]! + f[v + 2]! * n[v + 2]!;
      const x = f[v]! - n[v]! * dot, y = f[v + 1]! - n[v + 1]! * dot, z = f[v + 2]! - n[v + 2]! * dot, l = Math.hypot(x, y, z) || 1;
      out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l; out[o + 3] = 1;
    }
    this.geometry.attributes.strand!.needsUpdate = true;
  }
}
