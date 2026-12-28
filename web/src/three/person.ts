// Puts a person together: skin, eyes, hair, underclothes and whatever they wear.
import { AdditiveBlending, Box3, BufferAttribute, Color, DoubleSide, FrontSide, Group, type Mesh, Vector3, type Material, MeshPhysicalMaterial, MeshStandardMaterial, SkinnedMesh, type Texture } from "three";
import { Bones } from "./bones";
import { Cloth } from "./cloth";
import type { KindId } from "../rules/data";
import { COLORS, kind, type ColorId } from "../rules/data";
import { drop, learn, onBody, onHead, torso, type Lid } from "./gear";
import { along, sew, type Layer, type Piece, type Recipe } from "./garment";
import * as look from "./look";
import { posed } from "./shade";
import type { Pack } from "./pack";
import { RECIPES, UNDER } from "./recipes";
import type { Figure, Shape } from "./shape";

export interface Source { pack(name: string): Promise<Pack>; picture(name: string, color: boolean): Promise<Texture>; about(mesh: string): { diffuse?: string; dye?: string; solid?: string; normal?: string; color?: string; alpha?: string } }

export interface Looks extends Figure {
  skin: string; tone: number; eyes: string; brows: string; hair: string; hairColor: string; lips: string | null;
}

function neighbours(body: Pack) {
  const f = body.a.faceVerts as Uint32Array, out: number[][] = [];
  for (let i = 0; i < f.length; i += 4) for (let k = 0; k < 4; k++) { const a = f[i + k]!, b = f[i + ((k + 1) % 4)]!; (out[a] ??= []).push(b); (out[b] ??= []).push(a); }
  return out;
}

export class Person {
  readonly group = new Group();
  readonly bones: Bones;
  private parts = new Map<string, { cloth: Cloth; meshes: SkinnedMesh[]; puff?: number | Float32Array }>();
  private points: Float32Array;
  private near?: number[][];
  /** Hats, bags and jewellery, which hang on a bone. */
  private gear: Group[] = [];
  private held: { kind: KindId; color: ColorId }[] = [];
  private strands?: Uint32Array | Uint16Array;

  constructor(readonly src: Source, readonly shape: Shape) {
    this.bones = new Bones(shape.body);
    this.group.add(this.bones.root);
    this.points = shape.out;
    learn(shape.base);
  }

  put(key: string, cloth: Cloth, ...mats: Material[]) {
    this.take(key);
    const meshes = mats.map((m, i) => {
      const x = new SkinnedMesh(cloth.geometry, m);
      x.bind(this.bones.skeleton, this.group.matrixWorld.clone().identity());
      x.frustumCulled = false; x.castShadow = i === 0; x.receiveShadow = true; x.renderOrder = i;
      this.group.add(x);
      return x;
    });
    this.parts.set(key, { cloth, meshes });
  }
  take(key: string) {
    const p = this.parts.get(key);
    if (!p) return;
    for (const m of p.meshes) this.group.remove(m);
    p.cloth.geometry.dispose();
    this.parts.delete(key);
  }

  private now: Partial<Looks> = {};
  /** Makes the person look as asked. Only what changed since the last time is made anew, so a slider can call it as it moves. */
  async build(l: Looks) {
    const { src, shape, bones, now } = this, B = shape.body, strand = new Color(l.hairColor), man = l.gender > 0.5;
    const get = <K extends keyof Looks>(k: K, f: () => Promise<Texture>) => (now[k] === l[k] ? null : f());
    const lash = man ? "eyelashes01" : "eyelashes02", again = now.gender === undefined || man !== now.gender > 0.5;
    const thin = async (name: string, c: Color, opacity = 1) => new MeshStandardMaterial({ map: await src.picture(name, true), color: c, opacity, transparent: true, depthWrite: false, side: DoubleSide, roughness: 0.8 });
    // Everything is fetched first and swapped in one go, so nobody is ever seen half made.
    const [skin, iris, brows, browLook, lashes, lashLook, hair, hairLook] = await Promise.all([
      get("skin", () => src.picture(`skin_${l.skin}_bare.jpg`, true)), get("eyes", () => src.picture(`eyes_${l.eyes}.png`, true)),
      now.brows === l.brows ? null : src.pack(`eyebrows_${l.brows}`), now.brows === l.brows ? null : thin(`eyebrows_${l.brows}.png`, strand),
      again ? src.pack(`eyelashes_${lash}`) : null, again ? thin(`eyelashes_${lash}.png`, new Color("#120c0a"), man ? 0.45 : 0.8) : null,
      now.hair === l.hair ? null : src.pack(`hair_${l.hair}`), get("hair", () => src.picture(`kit:hair/${l.hair}.png`, true)),
      this.parts.has("eyes") ? null : src.pack("eyes_high-poly"),
    ]);
    this.points = shape.build(l);
    if (!this.parts.has("skin")) this.put("skin", new Cloth(B, bones.rig, null), look.skin(skin!, l.tone));
    else if (skin) (this.material("skin") as MeshStandardMaterial).map = skin;
    (this.material("skin") as MeshStandardMaterial).color = look.tan(l.tone);
    if (!this.parts.has("eyes")) {
      // The clear front of the eye is part of the same mesh, so it is drawn on its own as a wet shine.
      const eye = look.eye(new MeshStandardMaterial({ map: iris!, color: "#cbbfba", roughness: 0.4, alphaTest: 0.5 }));
      this.put("eyes", new Cloth(B, bones.rig, await src.pack("eyes_high-poly")), eye, look.wet(new MeshPhysicalMaterial({ color: "#000", roughness: 0.06, transparent: true, depthWrite: false, blending: AdditiveBlending })));
    } else if (iris) (this.material("eyes") as MeshStandardMaterial).map = iris;
    if (brows) this.put("brows", new Cloth(B, bones.rig, brows), browLook!);
    (this.material("brows") as MeshStandardMaterial).color = strand.clone().multiplyScalar(0.7);
    if (lashes) this.put("lashes", new Cloth(B, bones.rig, lashes), lashLook!);
    if (hair) { this.put("hair", new Cloth(B, bones.rig, hair, { strands: true }), look.hair(hairLook!, strand, { alphaTest: 0.55 }), look.hair(hairLook!, strand, { transparent: true, depthWrite: false, alphaTest: 0.02 })); this.strands = undefined; }
    for (const m of this.parts.get("hair")!.meshes) (m.material as MeshStandardMaterial).color = strand;
    this.now = { ...l };
    this.refit();
  }
  /** A bare stand for showing goods on: nothing but a body that is never drawn. */
  dummy() { this.put("skin", new Cloth(this.shape.body, this.bones.rig, null), new MeshStandardMaterial()); this.refit(); }
  /** Shows only the goods of one kind, for a picture on a shelf. */
  only(slot: string | null) { for (const [k, p] of this.parts) for (const m of p.meshes) m.visible = slot === null || k.startsWith(slot); }

  async wear(key: string, name: string, o: { map: string; normal?: string; color?: string; rough?: number; alpha?: boolean; below?: number }) {
    const map = await this.src.picture(o.map, true), normal = o.normal ? await this.src.picture(o.normal, false) : null;
    const pack = await this.src.pack(name);
    this.put(key, new Cloth(this.shape.body, this.bones.rig, pack, { keep: o.below === undefined ? undefined : this.under(pack, o.below) }), look.cloth({ map, normalMap: normal, color: o.color ?? "#fff", roughness: o.rough ?? 0.85, side: o.alpha ? DoubleSide : FrontSide, alphaTest: o.alpha ? 0.5 : 0 }));
    return new Set(pack.a.deleteVerts as Uint32Array);
  }
  /** Puts on a whole outfit. Underclothes fill in wherever nothing else is worn. */
  async dress(worn: { kind: KindId; color: ColorId }[]) {
    const has = (slot: string) => worn.find((w) => kind(w.kind).slot === slot), done: [string, Piece][] = [];
    const add = async (key: string, r: Recipe | undefined, w: { kind: KindId; color: ColorId } | null, cut: (l: Layer) => Partial<Layer> | null = () => ({})) => {
      const made = await Promise.all((r?.layers ?? []).map(async (l, i) => { const c = cut(l); return c && ([`${key}${i}`, await sew(this.src, this.shape.body, this.bones.rig, l, w ? COLORS[w.color].main : UNDER.color, !!w && kind(w.kind).own === w.color, this.src.about(l.mesh), c)] as [string, Piece]); }));
      const ok = made.filter((x) => x !== null); done.push(...ok); return ok;
    };
    const span = (set: [string, Piece][]) => { let lo = 99, hi = -99; for (const [, p] of set) { const r = p.cloth.geometry.attributes.rest!.array; for (let i = 0; i < r.length; i += 3) if (along(r[i]!, r[i + 1]!, r[i + 2]!) < 0) { lo = Math.min(lo, r[i + 1]!); hi = Math.max(hi, r[i + 1]!); } } return [lo, hi] as const; };
    const top = has("top"), low = has("bottom"), one = has("dress"), shoes = has("shoes"), R = top && RECIPES[top.kind], B = low && RECIPES[low.kind];
    const into = !!R?.thin && B?.waist !== undefined;
    let hem = 99, leg = 99;
    if (one) hem = leg = span(await add("dress", RECIPES[one.kind], one))[0];
    else {
      const t = await add("top", R ?? UNDER.top, top ?? null, () => (into ? { low: B!.waist! - 0.4, over: 0 } : {}));
      if (!into && !R?.tuck) hem = Math.max(span(t)[0], R?.layers[0]!.low ?? -99);
      const cut = hem < 1.6 ? hem + (B?.waist !== undefined ? 0.15 : 0.35) : 99, boot = shoes && !B?.wide ? Math.max(...RECIPES[shoes.kind]!.layers.filter((l) => l.puff && l.puff > 0.1 && l.mesh === "body").map((l) => l.high!), -99) : -99;
      const b = await add("bottom", B ?? UNDER.bottom, low ?? null, (l) => ({ high: Math.min(cut, l.high ?? 99), low: Math.max(boot - 0.25, l.low ?? -99) }));
      // Under a top that hangs loose the waistband lies flat, so it never shows through the hem.
      if (hem < 1.6) for (const [, p] of b) if (typeof p.puff !== "number") for (let i = 0; i < p.puff.length; i++) p.puff[i]! -= 0.13 * Math.min(1, Math.max(0, (p.cloth.rest![i * 3 + 1]! - hem + 0.2) * 4));
      leg = boot > -99 ? 99 : Math.max(span(b)[0], B?.layers[0]!.low ?? -99);
      if (!low) leg = 99;
    }
    // Socks and boot shafts end just inside a trouser leg.
    const foot = shoes && RECIPES[shoes.kind], air = foot?.bare && leg > -6.2;
    if (shoes) await add("shoes", foot, shoes, (l) => (air && l.mesh === "body" ? null : l.mesh === "body" && leg < -5 ? (leg + 0.3 > l.low! + 0.1 ? { high: Math.min(l.high!, leg + 0.3) } : null) : {}));
    const covers = new Set<number>(), mat = this.material("skin");
    for (const k of [...this.parts.keys()]) if (/^(top|bottom|dress|shoes)/.test(k)) this.take(k);
    for (const w of worn) if (kind(w.kind).slot === "hat" && RECIPES[w.kind]) await add("topper", RECIPES[w.kind], w);
    this.take("topper0");
    for (const [k, p] of done) { this.put(k, p.cloth, p.material); this.parts.get(k)!.puff = p.puff; for (const v of p.covers) covers.add(v); }
    this.hide(covers, mat);
    this.refit();
  }
  /** The part of a thing that sits lower than a height on the plain body, such as a shoe without its sock. */
  private under(pack: Pack, y: number) { const { refs, weights } = pack.a, b = this.shape.base; return (v: number) => [0, 1, 2].reduce((s, k) => s + b[refs![v * 3 + k]! * 3 + 1]! * weights![v * 3 + k]!, 0) < y; }
  /** Leaves out the skin that clothes cover. Near an edge of the cloth it stays, sunk a little, so no gap ever shows. */
  hide(verts: Set<number>, mat: Material) {
    const near = (this.near ??= neighbours(this.shape.body)), sink = new Map<number, number>(), hide = new Set(verts);
    let edge = [...verts].filter((v) => near[v]?.some((x) => !verts.has(x)));
    for (let ring = 1; ring <= 3; ring++) {
      for (const v of edge) { sink.set(v, ring * 0.075); hide.delete(v); }
      edge = [...new Set(edge.flatMap((v) => near[v]!))].filter((v) => verts.has(v) && !sink.has(v));
    }
    this.put("skin", new Cloth(this.shape.body, this.bones.rig, null, { hide, sink }), mat);
  }
  /** Puts on what sits on head, neck, shoulders and hand. Call it once the pose is set, and again when the pose changes. */
  adorn(worn = this.held) {
    this.held = worn;
    for (const g of this.gear) drop(g);
    this.gear = [];
    this.group.updateMatrixWorld(true);
    const { bones } = this, hair = this.parts.get("hair"), wearer = { body: this.points, hair: hair?.cloth.points ?? null, joint: bones.head.head!, base: this.shape.base };
    const at = (n: string, tail = false) => { const b = bones.by[n]!, v = tail ? new Vector3().subVectors(bones.tail[n]!, bones.head[n]!) : new Vector3(); return b.localToWorld(v); };
    let pts: Vector3[] | null = null, lid: Lid | undefined;
    for (const w of worn) {
      const h = onHead(w.kind, w.color, wearer);
      if (h) { h.g.position.copy(wearer.joint).negate(); bones.by.head!.add(h.g); this.gear.push(h.g); lid ??= h.lid; continue; }
      pts ??= torso([...this.parts].filter(([k]) => /^(top|bottom|dress|skin)/.test(k)).map(([, p]) => p.meshes[0]!), posed);
      const b = onBody(w.kind, w.color, pts, at);
      if (b) { this.group.parent?.add(b.g); b.g.updateMatrixWorld(true); bones.by[b.bone]!.attach(b.g); this.gear.push(b.g); }
    }
    if (RECIPES[worn.find((w) => kind(w.kind).slot === "hat")?.kind ?? "tee"]?.lid) lid = { n: new Vector3(0, 0.97, -0.24).normalize(), d: new Vector3(0, 0.97, -0.24).normalize().dot(wearer.joint) + 1.05 };
    if (hair) this.trim(hair.cloth, lid);
  }
  /** Leaves out the hair that a hat hides. */
  private trim(c: Cloth, lid?: Lid) {
    const g = c.geometry, p = g.attributes.position!.array;
    const all = (this.strands ??= (g.index!.array as Uint16Array).slice());
    if (!lid) { if (g.index!.count !== all.length) g.setIndex(new BufferAttribute(all, 1)); return; }
    const { n, d } = lid, under = (i: number) => p[i * 3]! * n.x + p[i * 3 + 1]! * n.y + p[i * 3 + 2]! * n.z > d, keep: number[] = [];
    for (let i = 0; i < all.length; i += 3) if (!(under(all[i]!) && under(all[i + 1]!) && under(all[i + 2]!))) keep.push(all[i]!, all[i + 1]!, all[i + 2]!);
    g.setIndex(keep);
  }
  material(key: string) { return this.parts.get(key)!.meshes[0]!.material as Material; }

  /** How much room everything that shows takes up. */
  bounds() {
    const box = new Box3(), v = new Vector3();
    this.group.updateMatrixWorld(true);
    for (const p of this.parts.values()) if (p.meshes[0]!.visible) { const { P } = posed(p.meshes[0]!); const used = p.cloth.geometry.index!.array; for (let i = 0; i < used.length; i += 3) box.expandByPoint(v.fromArray(P, used[i]! * 3)); }
    for (const g of this.gear) box.expandByObject(g);
    return box;
  }

  get meshes() { return [...this.parts.values()].flatMap((p) => p.meshes); }
  /** What stands in the way of light: all but the see-through layers. */
  get solid() { return [...this.parts].filter(([k]) => k !== "brows" && k !== "lashes").map(([, p]) => p.meshes[0]! as Mesh).concat(this.gear.flatMap((g) => { const m: Mesh[] = []; g.traverse((x) => { if ((x as Mesh).isMesh) m.push(x as Mesh); }); return m; })); }

  refit() { this.bones.fit(this.points); for (const { cloth, puff } of this.parts.values()) cloth.fit(this.points, puff); }

  /** Feet on the ground: how far below zero the lowest point is. */
  get floor() { let y = 9; for (let i = 1; i < 13380 * 3; i += 3) y = Math.min(y, this.points[i]!); return y; }
}
