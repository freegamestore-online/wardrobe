// Clothes: which part of which mesh a thing is cut from, its colour and cloth, and what it does to the skin under it.
import { Color, DoubleSide, MeshStandardMaterial, Vector3 } from "three";
import { Cloth, resting, type Rig } from "./cloth";
import { airy } from "./look";
import type { Pack } from "./pack";
import type { Source } from "./person";

export type Look = "plain" | "knit" | "rib" | "leather" | "gloss" | "silk" | "denim" | "quilt" | "straw";
export interface Layer {
  /** The mesh, without its extension. "body" means the skin itself, puffed out: socks, shafts of boots, hats. */
  mesh: string;
  /** Upper or lower half of an outfit, or single pieces by the number of one of their points. */
  part?: "top" | "bottom" | number[];
  /** Pieces to leave out, numbered the same way. */
  but?: number[];
  /** Kept between these heights on the plain body, which stands from -8.2 to 8.4. */
  low?: number; high?: number;
  /** Where a sleeve ends: 0 at the shoulder, 1 at the wrist. */
  sleeve?: number;
  /** Sleeveless: how far out the shoulder reaches. */
  hole?: number;
  /** A round neckline: its height, half its width, its depth. */
  neck?: [y: number, wide: number, deep: number];
  puff?: number;
  /** Room at the hem, so a shirt falls over the trousers and not into them. */
  over?: number;
  /** Colour on its own picture, the chosen colour, or a fixed one. */
  dye?: "own" | "pick" | string;
  /** Which picture carries the detail when dyed: with its pattern, or nearly plain. */
  map?: "dye" | "solid" | "diffuse" | null;
  look?: Look;
  stripes?: [every: number, share: number, color: string];
  /** A line down the outside of leg or arm. */
  side?: string;
  zip?: boolean;
  /** Keeps what has no colour of its own in the picture, such as white trims. */
  trim?: boolean;
  /** A picture made for any colour: light, how much takes the colour, and what stays. */
  paint?: string;
  /** Average brightness of the picture, for pictures without a grey version. */
  avg?: number;
  /** Slopes a cut: how much lower it sits at the back than in front. */
  slope?: number;
}
/** tuck: goes into the trousers. thin: goes into a skirt. waist: how high a skirt sits. wide: falls over a boot. bare: worn without socks unless a trouser leg hides the ankle. */
export interface Recipe { layers: Layer[]; tuck?: boolean; thin?: boolean; waist?: number; wide?: boolean; bare?: boolean; lid?: boolean }

const ROUGH: Record<Look, number> = { plain: 0.88, knit: 0.95, rib: 0.92, leather: 0.42, gloss: 0.24, silk: 0.6, denim: 0.9, quilt: 0.5, straw: 0.85 };
const NUMBER: Record<Look, number> = { plain: 0, knit: 1, rib: 2, leather: 3, gloss: 4, silk: 5, denim: 6, quilt: 7, straw: 8 };
const S = new Vector3(1.68, 5.25, 0.15), AX = new Vector3(4.31, 2.45, 1.76).sub(S), LEN = AX.length(); AX.divideScalar(LEN);
/** How far down the arm a point sits, or below zero when it is not on an arm. */
export const along = (x: number, y: number, z: number) => {
  if (Math.abs(x) < 1.62) return -1;
  const dx = Math.abs(x) - S.x, dy = y - S.y, dz = z - S.z, t = dx * AX.x + dy * AX.y + dz * AX.z;
  return t < 0 || dx * dx + dy * dy + dz * dz - t * t > 1.1 ? -1 : t / LEN;
};

function pieces(pack: Pack) {
  const known = pack.meta.pieces as Int32Array | undefined;
  if (known) return known;
  const { refs, faceVerts, faceSizes } = pack.a, n = refs!.length / 3, up = new Int32Array(n).map((_, i) => i);
  const find = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; };
  for (let at = 0, q = 0; at < faceVerts!.length; q++) { const s = faceSizes ? faceSizes[q]! : 4; for (let k = 1; k < s; k++) up[find(faceVerts![at + k]!)] = find(faceVerts![at]!); at += s; }
  return (pack.meta.pieces = up.map((_, i) => find(i)));
}

/** Which points a layer takes from its mesh. */
function chosen(pack: Pack, base: Float32Array, l: Layer) {
  const who = pieces(pack), at = resting(pack, base), span = new Map<number, [number, number]>();
  who.forEach((r, v) => { const y = at[v * 3 + 1]!, s = span.get(r); if (!s) span.set(r, [y, y]); else { s[0] = Math.min(s[0], y); s[1] = Math.max(s[1], y); } });
  const lower = (r: number) => { const [a, b] = span.get(r)!; return b <= 2.45 && a < 0.95; };
  const roots = Array.isArray(l.part) ? new Set(l.part.map((v) => who[v]!)) : null, two = [...span.keys()].some(lower);
  const not = new Set(l.but?.map((v) => who[v]!));
  const mine = (v: number) => !not.has(who[v]!) && (roots ? roots.has(who[v]!) : !l.part || !two || lower(who[v]!) === (l.part === "bottom"));
  return { at, mine };
}

/** Skin that has cloth right above it. */
function under(body: Pack, pack: Pack, at: Float32Array, mine: (v: number) => boolean) {
  const b = body.a.positions as Float32Array, n = ups(body), f = pack.a.faceVerts!, sizes = pack.a.faceSizes, cells = new Map<number, number[]>(), tris: number[] = [], out: number[] = [], N = 0.6;
  const key = (i: number, j: number, k: number) => (i + 40) * 10000 + (j + 40) * 100 + k + 40, cell = (x: number) => Math.floor(x / N);
  for (let q = 0, o = 0; o < f.length; q++) {
    const m = sizes ? sizes[q]! : 4;
    if (mine(f[o]!)) for (let k = 2; k < m; k++) {
      const t = [f[o]! * 3, f[o + k - 1]! * 3, f[o + k]! * 3], id = tris.length; tris.push(...t);
      const lo = [0, 1, 2].map((c) => cell(Math.min(...t.map((v) => at[v + c]!)))), hi = [0, 1, 2].map((c) => cell(Math.max(...t.map((v) => at[v + c]!))));
      for (let i = lo[0]!; i <= hi[0]!; i++) for (let j = lo[1]!; j <= hi[1]!; j++) for (let h = lo[2]!; h <= hi[2]!; h++) { const c = key(i, j, h), l = cells.get(c); if (l) l.push(id); else cells.set(c, [id]); }
    }
    o += m;
  }
  for (let v = 0; v < 13380; v++) {
    const x = b[v * 3]!, y = b[v * 3 + 1]!, z = b[v * 3 + 2]!, nx = n[v * 3]!, ny = n[v * 3 + 1]!, nz = n[v * 3 + 2]!, seen = new Set<number>();
    for (const s of [0, 0.35]) for (const id of cells.get(key(cell(x + nx * s), cell(y + ny * s), cell(z + nz * s))) ?? []) seen.add(id);
    for (const id of seen) {
      const a = tris[id]!, c = tris[id + 1]!, d = tris[id + 2]!;
      const ex = at[c]! - at[a]!, ey = at[c + 1]! - at[a + 1]!, ez = at[c + 2]! - at[a + 2]!, gx = at[d]! - at[a]!, gy = at[d + 1]! - at[a + 1]!, gz = at[d + 2]! - at[a + 2]!;
      const px = ny * gz - nz * gy, py = nz * gx - nx * gz, pz = nx * gy - ny * gx, det = ex * px + ey * py + ez * pz;
      if (Math.abs(det) < 1e-7) continue;
      const tx = x - at[a]!, ty = y - at[a + 1]!, tz = z - at[a + 2]!, u = (tx * px + ty * py + tz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, w = (nx * qx + ny * qy + nz * qz) / det;
      if (w < 0 || u + w > 1) continue;
      const far = (gx * qx + gy * qy + gz * qz) / det;
      if (far > -0.12 && far < 0.5) { out.push(v); break; }
    }
  }
  return out;
}
/** Which way is out, for every point of the plain body. */
function ups(body: Pack) {
  const known = body.meta.ups as Float32Array | undefined;
  if (known) return known;
  const p = body.a.positions as Float32Array, f = body.a.faceVerts!, n = new Float32Array(p.length);
  for (let i = 0; i < f.length; i += 4) {
    const a = f[i]! * 3, b = f[i + 1]! * 3, c = f[i + 2]! * 3, d = f[i + 3]! * 3, ux = p[c]! - p[a]!, uy = p[c + 1]! - p[a + 1]!, uz = p[c + 2]! - p[a + 2]!, vx = p[d]! - p[b]!, vy = p[d + 1]! - p[b + 1]!, vz = p[d + 2]! - p[b + 2]!;
    for (const v of [a, b, c, d]) { n[v]! += uy * vz - uz * vy; n[v + 1]! += uz * vx - ux * vz; n[v + 2]! += ux * vy - uy * vx; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1; n[i]! /= l; n[i + 1]! /= l; n[i + 2]! /= l; }
  return (body.meta.ups = n);
}

/** Distance inside an armhole and a neckline; below zero it is cut away. */
const holed = (l: Layer, x: number, y: number, z: number) => {
  let e = 99;
  if (l.hole) { const d = Math.max(0, 4.25 - y); e = l.hole + d * d * 1.3 - Math.abs(x); }
  if (l.neck && y > 2) { const [ny, w, deep] = l.neck; e = Math.min(e, (Math.hypot(x / w, (Math.min(y, ny) - ny) / (z > 0.3 ? deep : deep * 0.45)) - 1) * w); }
  return e;
};
const inside = (l: Layer, x: number, y: number, z: number, slack: number) => {
  const h = y + z * (l.slope ?? 0);
  if (l.hole || l.neck) { if (holed(l, x, y, z) < -slack) return false; }
  return h > (l.low ?? -99) - slack && h < (l.high ?? 99) + slack && !(l.sleeve !== undefined && along(x, y, z) > l.sleeve + slack / 4);
};

export interface Piece { cloth: Cloth; material: MeshStandardMaterial; puff: Float32Array | number; covers: Set<number> }

export async function sew(src: Source, body: Pack, rig: Rig, l: Layer, color: string, native: boolean, pictures: { diffuse?: string; dye?: string; solid?: string; normal?: string; color?: string; alpha?: string } = {}, cut: Partial<Layer> = {}): Promise<Piece> {
  l = { ...l, ...cut };
  const base = body.a.positions as Float32Array, skin = l.mesh === "body", pack = skin ? null : await src.pack(l.mesh), covers = new Set<number>();
  let keep: (v: number) => boolean;
  if (!pack) keep = (v) => v < 13380 && !(Math.abs(base[v * 3]!) > 2.35 && base[v * 3 + 1]! > -4 && base[v * 3 + 1]! < 4.2) && inside(l, base[v * 3]!, base[v * 3 + 1]!, base[v * 3 + 2]!, 0.3);
  else {
    const { at, mine } = chosen(pack, base, l), near: number[] = [];
    keep = (v) => mine(v) && inside(l, at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!, 0.3);
    for (let v = 0; v < at.length / 3; v++) near.push(v);
    // The mesh lists the skin it covers. A piece only covers what lies closest to it, and nothing past its cut.
    const cells = new Map<number, number[]>(), key = (x: number, y: number, z: number) => (Math.round(x) + 50) * 10000 + (Math.round(y) + 50) * 100 + Math.round(z) + 50;
    for (const v of near) { const k = key(at[v * 3]!, at[v * 3 + 1]!, at[v * 3 + 2]!), c = cells.get(k); if (c) c.push(v); else cells.set(k, [v]); }
    for (const b of (pack.a.deleteVerts as Uint32Array | undefined) ?? []) {
      const x = base[b * 3]!, y = base[b * 3 + 1]!, z = base[b * 3 + 2]!;
      let best = 9e9, hit = -1;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (const v of cells.get(key(x + i, y + j, z + k)) ?? []) { const d = (at[v * 3]! - x) ** 2 + (at[v * 3 + 1]! - y) ** 2 + (at[v * 3 + 2]! - z) ** 2; if (d < best) { best = d; hit = v; } }
      if (hit >= 0 && mine(hit) && inside(l, x, y, z, -0.12)) covers.add(b);
    }
    for (const b of under(body, pack, at, mine)) if (inside(l, base[b * 3]!, base[b * 3 + 1]!, base[b * 3 + 2]!, -0.12)) covers.add(b);
  }
  const heavy = !!pack && pack.a.refs!.length / 3 > 5200, cloth = new Cloth(body, rig, pack, { keep, rest: true, plain: heavy }), rest = cloth.rest!, drawn = cloth.geometry.attributes.rest!.array as Float32Array;
  // What the cut takes away goes for good, so it casts no shade. The fine edge itself is drawn by the shader.
  const g = cloth.geometry, ix = g.index!, gone = new Uint8Array(drawn.length / 3), left: number[] = [];
  for (let i = 0; i < gone.length; i++) gone[i] = inside(l, drawn[i * 3]!, drawn[i * 3 + 1]!, drawn[i * 3 + 2]!, 0.01) ? 0 : 1;
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(gone[a] && gone[b] && gone[c])) left.push(a, b, c); }
  g.setIndex(left);
  let puff: Float32Array | number = l.puff ?? 0;
  if (l.over || l.part === "bottom" || l.look === "quilt" || (skin && l.puff)) {
    puff = new Float32Array(rest.length / 3);
    let lowest = 99;
    for (let i = 0; i < drawn.length; i += 3) if (along(drawn[i]!, drawn[i + 1]!, drawn[i + 2]!) < 0) lowest = Math.min(lowest, drawn[i + 1]!);
    for (let i = 0; i < puff.length; i++) {
      const y = rest[i * 3 + 1]!, arm = along(rest[i * 3]!, y, rest[i * 3 + 2]!) >= 0;
      let p = l.puff ?? 0;
      if (l.over && !arm) p += l.over * Math.min(1, Math.max(0, 1 - (y - Math.max(lowest, l.low ?? -99)) / 2.2));
      if (l.look === "quilt") { const t = arm ? along(rest[i * 3]!, y, rest[i * 3 + 2]!) * LEN : y; p *= 0.55 + 0.45 * Math.sqrt(Math.abs(Math.sin((t * Math.PI) / 0.95))); }
      if (l.part === "bottom" && y > 0.2) p += 0.07 * Math.min(1, (y - 0.2) * 2);
      puff[i] = p;
    }
  }
  const fixed = l.dye && l.dye !== "own" && l.dye !== "pick" ? l.dye : null, own = l.dye === "own" || !l.paint &&  (native && !fixed && !skin && l.map !== null), tint = fixed ?? color, look = l.look ?? "plain";
  const name = skin || l.map === null ? undefined : l.paint ? `kit:shoe/${l.paint}.webp` : own ? pictures.diffuse : pictures[l.map ?? "dye"] ?? pictures.diffuse;
  const alpha = pictures.alpha === "mask";
  const m = new MeshStandardMaterial({
    map: name ? await src.picture(name, !l.paint) : null, normalMap: pictures.normal && !skin && l.map !== null ? await src.picture(pictures.normal, false) : null,
    color: own ? pictures.color ?? "#fff" : tint, roughness: ROUGH[look], side: DoubleSide, alphaTest: alpha ? 0.5 : 0,
  });
  const grey = !own && name === pictures.diffuse && !!name;
  weave(m, l, look, l.paint ? -1 : grey ? l.avg ?? 0.4 : 0, !own && !grey && !!name && !l.paint);
  return { cloth, material: m, puff, covers };
}

/** Cuts, stitching, stripes, ribs and quilting are all worked out from where a point sits on the plain body. */
export function weave(m: MeshStandardMaterial, l: Layer, look: Look, grey: number, dyed: boolean) {
  airy(m, "cloth");
  const first = m.onBeforeCompile, [every, share, second] = l.stripes ?? [0, 0, "#fff"];
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    Object.assign(s.uniforms, {
      cut: { value: [l.low ?? -99, l.high ?? 99, l.sleeve ?? 9, l.slope ?? 0] }, stripe: { value: [every, share] }, second: { value: new Color(second) }, sideline: { value: new Color(l.side ?? "#fff") },
      kind: { value: NUMBER[look] }, grey: { value: grey }, hole: { value: l.hole ?? 0 }, neck: { value: l.neck ?? [0, 0, 1] }, extra: { value: [l.side ? 1 : 0, l.zip ? 1 : 0, l.trim ? 1 : 0, dyed ? 1.16 : 1] },
    });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 rest; varying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = rest;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vRest; uniform vec4 cut; uniform vec2 stripe; uniform vec3 second; uniform vec3 sideline; uniform float kind; uniform float grey; uniform vec4 extra; uniform float hole; uniform vec3 neck;
      const vec3 armS = vec3(${S.x}, ${S.y}, ${S.z}), armD = vec3(${AX.x.toFixed(4)}, ${AX.y.toFixed(4)}, ${AX.z.toFixed(4)});
      float armAt(vec3 p){ vec3 d = vec3(abs(p.x), p.yz) - armS; float t = dot(d, armD); return abs(p.x) < 1.62 || t < 0.0 || dot(d, d) - t*t > 1.1 ? -1.0 : t; }
      float weft(vec3 p, out float along){ float a = armAt(p); along = a > 0.0 ? a : p.y; return a > 0.0 ? p.z*1.2 + p.y*0.6 : (abs(p.z) > abs(p.x)*0.8 ? p.x : p.z); }
      float edgeOf(vec3 p){ float a = armAt(p), h = p.y + p.z*cut.w, e = min(min(h - cut.x, cut.y - h), cut.z > 5.0 ? 9.0 : cut.z*${LEN.toFixed(4)} - a);
        if (hole > 0.0) { float d = max(0.0, 4.25 - p.y); e = min(e, hole + d*d*1.3 - abs(p.x)); }
        if (neck.y > 0.0 && p.y > 2.0) e = min(e, (length(vec2(p.x/neck.y, (min(p.y, neck.x) - neck.x)/(p.z > 0.3 ? neck.z : neck.z*0.45))) - 1.0)*neck.y);
        return e; }
      float bump(vec3 p){ float t, w = weft(p, t);
        if (kind < 0.5 || kind > 7.5) return 0.0;
        if (kind < 1.5) { vec2 q = vec2(w, t)*vec2(9.0, 11.0); q.y += abs(fract(q.x) - 0.5)*0.9; vec2 f = abs(fract(q) - 0.5); return (1.0 - f.x*1.6)*(1.0 - f.y*1.2)*0.03; }
        if (kind < 2.5) return abs(sin(w*16.0))*0.03;
        if (kind > 6.5) return sqrt(abs(sin(t*3.3)))*0.16;
        return 0.0; }`)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nfloat edge = edgeOf(vRest); if (edge < 0.0) discard;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        #ifdef USE_MAP
        if (grey < 0.0) { vec3 raw = diffuseColor.rgb / max(diffuse, vec3(0.002)); diffuseColor.rgb = mix(vec3(pow(raw.b, 2.2)), diffuse*pow(raw.r*2.0, 1.5), raw.g); }
        if (grey > 0.0) { vec3 raw = diffuseColor.rgb / max(diffuse, vec3(0.002)); float li = dot(raw, vec3(0.3, 0.55, 0.15)), sat = max(raw.r, max(raw.g, raw.b)) - min(raw.r, min(raw.g, raw.b));
          vec3 dy = diffuse * clamp(pow(li/grey, 0.75), 0.12, 2.2); diffuseColor.rgb = extra.z > 0.5 ? mix(raw, dy, smoothstep(0.05, 0.16, sat)) : dy; }
        #endif
        diffuseColor.rgb *= extra.w;
        { float t, w = weft(vRest, t);
          if (stripe.x > 0.0) { float f = fract(t/stripe.x), e = fwidth(t/stripe.x); diffuseColor.rgb = mix(diffuseColor.rgb, second, smoothstep(0.0, e, f)*(1.0 - smoothstep(stripe.y - e, stripe.y, f))); }
          if (extra.x > 0.5) { 
            if (vRest.y < 1.4 && abs(vRest.x) > 1.5 && abs(vRest.z - 0.1) < 0.13) diffuseColor.rgb = sideline; }
          if (extra.y > 0.5 && vRest.z > 0.3 && abs(vRest.x) < 0.07) { float tooth = step(0.5, fract(vRest.y*9.0)); diffuseColor.rgb = mix(vec3(0.05), vec3(0.42), tooth*step(abs(vRest.x), 0.035)); }
          // Stitching along a cut hem, and the shade of the fold.
          if (edge < 0.4) { float line = smoothstep(0.022, 0.0, abs(edge - 0.2))*step(0.4, fract((abs(w)+t)*5.0)); diffuseColor.rgb *= 1.0 - 0.28*line - 0.25*smoothstep(0.05, 0.0, edge); } }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if ((kind > 0.5 && kind < 2.5) || (kind > 6.5 && kind < 7.5)) { bool big = kind > 6.5; float fw = max(fwidth(vRest.x), fwidth(vRest.y)), near = big ? 1.0 : clamp(1.4 - fw*26.0, 0.0, 1.0);
          if (near > 0.0) { float h = bump(vRest)*near; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
            normal = normalize(abs(det)*normal - sign(det)*(dFdx(h)*r1 + dFdy(h)*r2)); if (big) diffuseColor.rgb *= 0.55 + 0.45*smoothstep(0.0, 0.07, h); else diffuseColor.rgb *= 0.82 + bump(vRest)*8.0*near; } }`);
  };
  m.customProgramCacheKey = () => "sewn";
  return m;
}
