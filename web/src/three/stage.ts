// The 3D stage: a person in a place, what they wear, how they stand, and the camera. The page says what it wants,
// and the stage gets there in the fewest steps. When wishes come faster than it can work, only the last one counts.
import { Color, CustomToneMapping, DirectionalLight, type Group, PerspectiveCamera, Quaternion, Scene, type Texture, Vector3, VSMShadowMap, type WebGLRenderer } from "three";
import { type ColorId, type KindId, kind, TURN } from "../rules/data";
import { type Looks, Person, type Source } from "./person";
import { airing } from "./shade";
import { type Fine, Shape } from "./shape";
import { feel, lids, MOODS, type MoodId, POSES, type PoseId, stand, STANCE } from "./stance";
import { Surround } from "./surround";

export interface Thing { kind: KindId; color: ColorId }
export type View = "full" | "upper" | "face" | "legs" | "feet" | "selfie";
export interface Friend { id: string; look: Looks; worn: Thing[] }
export interface Wish { at: string; look: Looks; worn: Thing[]; pose: PoseId | "selfie"; mood: MoodId; friend: Friend | null; view: View }
export interface Supply extends Source { rooms: Record<string, { dir: number[]; sun: number[] }>; room(name: string): Promise<Texture>; light(name: string): Promise<Float32Array> }
export interface Parts { gl: WebGLRenderer; src: Supply; fines: Record<string, Fine>; shadow?: number }

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/** One person on the stage, and what has been done for them so far. */
class Actor {
  look: Looks | null = null; worn: Thing[] | null = null; stance = ""; lid = 0; fresh = true;
  calm = new Map<string, Quaternion>();
  constructor(readonly p: Person) { p.group.visible = false; }
}
const BREATH = ["spine01", "head", "clavicle.L", "clavicle.R", "root"];
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);

export class Stage {
  readonly scene = new Scene();
  readonly cam = new PerspectiveCamera(24, 1, 1, 200);
  private room: Surround;
  private me: Actor | null = null;
  private pal: Actor | null = null;
  private palId = "";
  private have: { at: string } = { at: "" };
  private want: Wish | null = null;
  private running = false;
  /** While something is being swapped, the last picture stays on the screen. */
  private hold = true;
  private dirty = true;
  private air: { it: Generator<void>; of: Actor } | null = null;
  private due: Actor[] = [];
  private w = 1; private h = 1; private ratio = 1;
  private pos = new Vector3(); private to = new Vector3(0, 8, 0); private tall = 19;
  private goal = { pos: new Vector3(), to: new Vector3(), tall: 19 };
  private moved = true;
  /** How far the player has turned the person. */
  spin = 0; private spinTo = 0;
  still = false;
  private last = 0; private lastTouch = 0; private blinkAt = 3000;
  /** Told when work starts and ends, and when something could not be fetched. */
  onbusy: (busy: boolean) => void = () => undefined;
  ontrouble: (e: unknown) => void = () => undefined;
  private jobs: { run: () => Promise<void>; fail: () => void }[] = [];

  constructor(readonly o: Parts) {
    const { gl } = o;
    gl.shadowMap.enabled = true; gl.shadowMap.type = VSMShadowMap; gl.toneMapping = CustomToneMapping; gl.toneMappingExposure = 1.15;
    this.room = new Surround(gl, this.scene, o.shadow ?? 1024);
  }

  size(w: number, h: number, ratio: number) {
    if (w < 1 || h < 1 || (w === this.w && h === this.h && ratio === this.ratio)) return;
    this.w = w; this.h = h; this.ratio = ratio;
    this.o.gl.setPixelRatio(ratio); this.o.gl.setSize(w, h, false);
    this.aim(true); this.dirty = true;
    if (!this.hold) this.draw();
  }

  wish(w: Wish) {
    if (this.want && w.view !== this.want.view && (w.view === "selfie" || this.want.view === "selfie")) this.spin = this.spinTo = 0;
    this.want = w; this.moved = true;
    void this.work();
  }
  touch() { this.lastTouch = this.last; }
  turn(by: number) { this.spinTo += by; this.touch(); }
  face() { this.spinTo = Math.round(this.spin / (2 * Math.PI)) * 2 * Math.PI; }

  /** Everything asked for is on the stage. */
  get ready() { return !this.running && !this.hold; }
  async settled() { while (this.running) await new Promise((ok) => setTimeout(ok, 30)); }

  private async work() {
    if (this.running) return;
    this.running = true;
    let told = false;
    const slow = setTimeout(() => { told = true; this.onbusy(true); }, 120);
    try { while (await this.step()); } catch (e) { this.ontrouble(e); }
    clearTimeout(slow);
    this.running = false;
    if (told) this.onbusy(false);
  }
  /** Tries again after a file could not be fetched. */
  again() { void this.work(); }

  private async step(): Promise<boolean> {
    const w = this.want;
    if (!w) return false;
    const { src, gl } = this.o;
    if (this.have.at !== w.at) {
      const [pic, light] = await Promise.all([src.room(w.at), src.light(w.at)]);
      if (this.want!.at !== w.at) return true;
      const r = src.rooms[w.at]!;
      this.hold = true;
      this.room.set(pic, light, { dir: r.dir, sun: r.sun, yaw: ((TURN[w.at] ?? 0) * Math.PI) / 180 });
      this.have.at = w.at;
      // The people are drawn anew in the light of the new place, with a picture that is whole.
      this.due = [this.me, this.pal].filter((x) => x !== null);
      this.dirty = true;
      return true;
    }
    if (!this.me) { this.me = await this.actor(); return true; }
    if (await this.act(this.me, w.look, w.worn, w.pose, w.mood, 0)) return true;
    if (w.friend) {
      if (!this.pal) { this.pal = await this.actor(); return true; }
      if (this.palId !== w.friend.id) { this.pal.p.group.visible = false; this.dirty = true; }
      if (await this.act(this.pal, w.friend.look, w.friend.worn, w.pose === "peace" ? "wave" : "easy", "smile", w.pose === "selfie" ? 2 : 1)) return true;
      this.palId = w.friend.id;
    }
    const seen = !!w.friend;
    if (this.pal && this.pal.p.group.visible !== seen) { this.pal.p.group.visible = seen; this.dirty = true; }
    this.me.p.group.visible = true;
    // New clothes get a first rough shading before anyone sees them. The fine one follows quietly.
    for (const a of [this.me, seen ? this.pal : null]) if (a?.fresh) {
      this.air = null;
      for (const _ of airing(gl, this.scene, a.p.meshes, a.p.solid, a.p.bones.by.head!, 7)) void _;
      a.fresh = false;
      if (!this.due.includes(a)) this.due.push(a);
    }
    this.aim();
    this.hold = false; this.dirty = true;
    return false;
  }

  private async actor() {
    const { src, fines } = this.o, [body, shapes] = await Promise.all([src.pack("body"), src.pack("shapes")]);
    const a = new Actor(new Person(src, new Shape(body, shapes, fines)));
    this.scene.add(a.p.group);
    return a;
  }

  /** Takes one step for one person. Says whether there was anything to do. */
  private async act(a: Actor, look: Looks, worn: Thing[], pose: Wish["pose"], mood: MoodId, side: 0 | 1 | 2): Promise<boolean> {
    const { p } = a;
    if (!same(a.look, look)) {
      const swap = !a.look || a.look.hair !== look.hair || a.look.brows !== look.brows || a.look.gender > 0.5 !== look.gender > 0.5;
      if (swap) { a.fresh = true; this.hold = true; }
      await p.build(look);
      a.look = look; a.stance = "";
      this.moved = true;
      return true;
    }
    if (!same(a.worn, worn)) {
      this.hold = true;
      await p.dress(worn);
      a.worn = worn; a.stance = ""; a.fresh = true;
      return true;
    }
    const stance = `${pose} ${mood} ${side}`;
    if (a.stance !== stance) {
      const g = p.group, s = STANCE[pose];
      stand(p.bones, s); a.lid = feel(p.bones, mood);
      for (const n of BREATH) a.calm.set(n, p.bones.by[n]!.quaternion.clone());
      // One person stands in the middle. With a friend both step aside and turn to each other a little.
      // In a selfie the friend is on the side away from the arm that holds the phone.
      const two = !!this.want?.friend, close = pose === "selfie" || side === 2, x = close ? (side ? 1.95 : two ? -1.75 : 0) : side ? -2.75 : two ? 2.55 : 0;
      a.p.group.userData = { turn: (s.turn ?? 0) + (two ? (side ? 0.22 : -0.18) * (close ? -1 : 1) : 0) };
      g.position.set(x, 0, side ? -0.7 : 0);
      g.rotation.y = 0; g.updateMatrixWorld(true); g.position.y = -p.floor;
      p.adorn(a.worn!.filter((t) => ["hat", "bag", "extra"].includes(kind(t.kind).slot)));
      a.stance = stance; this.moved = true; this.dirty = true;
      this.place(a);
      if (!this.due.includes(a)) this.due.push(a);
      this.air = null;
      return true;
    }
    // The friend coming or going moves the player too.
    const two = !!this.want?.friend;
    if (side === 0 && two !== (p.group.position.x !== 0)) { a.stance = ""; return true; }
    return false;
  }
  private place(a: Actor) { const g: Group = a.p.group; g.rotation.y = this.spin + ((g.userData.turn as number | undefined) ?? 0); g.updateMatrixWorld(true); }

  /** Where the camera should be for the view that is asked for. */
  private aim(now = false) {
    const w = this.want, me = this.me;
    if (!w || !me?.look) return;
    me.p.group.updateMatrixWorld(true);
    const at = new Vector3().setFromMatrixPosition(me.p.bones.by.head!.matrixWorld), pal = w.friend && this.pal?.look ? new Vector3().setFromMatrixPosition(this.pal.p.bones.by.head!.matrixWorld).y : 0, top = Math.max(at.y, pal) + 1.75, wide = this.w / this.h, two = !!w.friend, g = this.goal;
    const set = (pos: [number, number, number], to: [number, number, number], tall: number, across: number) => { g.pos.set(...pos); g.to.set(...to); g.tall = Math.max(tall, across / wide); };
    const mid = two ? 0 : at.x;
    if (w.view === "full") set([mid - 7, top * 0.64, 50], [mid, top * 0.485, 0], top * 1.17, two ? 14 : 7.5);
    else if (w.view === "upper") set([mid - 5, top * 0.82, 40], [mid, top * 0.745, 0], top * 0.62, 6.5);
    else if (w.view === "legs") set([mid - 5, top * 0.45, 40], [mid, top * 0.3, 0], top * 0.66, 6.5);
    else if (w.view === "feet") set([mid + 6, 7.5, 24], [mid, 1.75, 0.4], 5.4, 5.6);
    else if (w.view === "face") set([at.x - 3.4, at.y + 0.7, at.z + 17], [at.x, at.y + 0.42, at.z], 4.5, 3.9);
    else set([at.x - (two ? 0.9 : 1.9), at.y + 1.5, at.z + 9.5], [two ? 0.15 : at.x + 0.1, (two ? Math.max(at.y, pal) : at.y) - (two ? 0.8 : 0.55), at.z], two ? 7.4 : 5.6, two ? 7.2 : 4.4);
    if (now || this.still || !this.pos.lengthSq()) { this.pos.copy(g.pos); this.to.copy(g.to); this.tall = g.tall; }
    this.moved = false; this.dirty = true;
  }

  private camera(aspect: number, tall = this.tall) {
    const { cam } = this;
    cam.position.copy(this.pos); cam.lookAt(this.to);
    cam.aspect = aspect; cam.fov = (Math.atan(tall / 2 / this.pos.distanceTo(this.to)) * 360) / Math.PI;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }
  private draw(aspect = this.w / this.h, tall = this.tall) {
    this.camera(aspect, tall);
    const foot = (a: Actor, s: string) => new Vector3().setFromMatrixPosition(a.p.bones.by[`foot.${s}`]!.matrixWorld).add(new Vector3(0, 0, 0.5).applyAxisAngle(new Vector3(0, 1, 0), a.p.group.rotation.y));
    if (!this.me) return;
    const L = foot(this.me, "L"), R = foot(this.me, "R"), pal = this.pal?.p.group.visible ? this.pal : null;
    this.room.frame(this.cam, L, R, pal ? foot(pal, "L") : undefined, pal ? foot(pal, "R") : undefined);
    this.o.gl.render(this.scene, this.cam);
  }

  /** Call for every screen refresh. Draws only when something changed or moves. */
  tick(ms: number) {
    if (ms - this.last < 30 && this.last) return;
    const dt = Math.min(0.1, (ms - this.last) / 1000);
    this.last = ms;
    if (this.hold || !this.me) return;
    if (this.moved && !this.running) this.aim();
    const k = this.still ? 1 : 1 - Math.exp(-dt * 7), g = this.goal;
    if (this.pos.distanceToSquared(g.pos) + this.to.distanceToSquared(g.to) + Math.abs(this.tall - g.tall) > 0.002) { this.pos.lerp(g.pos, k); this.to.lerp(g.to, k); this.tall += (g.tall - this.tall) * k; this.dirty = true; }
    if (Math.abs(this.spinTo - this.spin) > 0.002) { this.spin += (this.spinTo - this.spin) * (this.still ? 1 : 1 - Math.exp(-dt * 14)); for (const a of [this.me, this.pal]) if (a) this.place(a); this.dirty = true; }
    const quiet = this.running || this.air;
    if (!this.still && !quiet) this.live(ms);
    if (this.dirty) { this.dirty = false; this.draw(); }
    if (!this.running) this.quietly();
  }
  /** Breathing and blinking. After a while of nobody touching the screen only the blinking stays, which spares the battery. */
  private live(ms: number) {
    const blink = ms - this.blinkAt, shut = blink > 0 && blink < 210 ? Math.sin((blink / 210) * Math.PI) : 0, move = ms - this.lastTouch < 25000;
    if (blink > 260) this.blinkAt = ms + 2200 + ((ms * 7919) % 3600);
    if (!move && blink <= 0) return;
    for (const a of [this.me, this.pal]) {
      if (!a?.stance || !a.p.group.visible) continue;
      const b = a.p.bones.by, t = ms / 1000 + (a === this.pal ? 1.7 : 0), in_ = Math.sin(t * 1.5);
      if (move) {
        const add = (n: string, axis: Vector3, by: number) => { const c = a.calm.get(n); if (c) b[n]!.quaternion.copy(c).multiply(new Quaternion().setFromAxisAngle(axis, by)); };
        add("spine01", X, in_ * -0.007); add("head", X, in_ * 0.005 + Math.sin(t * 0.43) * 0.012); add("root", Z, Math.sin(t * 0.55) * 0.0035); add("clavicle.L", Z, in_ * 0.006); add("clavicle.R", Z, in_ * -0.006);
        a.p.group.updateMatrixWorld(true);
      }
      if (blink > 0) { const wink = this.want?.mood === "wink" && a === this.me; lids(a.p.bones, a.lid + (1 - a.lid) * shut, wink ? 1 : a.lid + (1 - a.lid) * shut); }
    }
    this.dirty = true;
  }

  /** Fine shading and shelf pictures, a bite at a time, while nothing else is going on. */
  private quietly() {
    if (this.air) {
      const end = performance.now() + 9;
      do { if (this.air.it.next().done) { this.air = null; this.dirty = true; return; } } while (performance.now() < end);
      return;
    }
    const a = this.due.shift();
    if (a) { if (a.p.group.visible) this.air = { of: a, it: airing(this.o.gl, this.scene, a.p.meshes, a.p.solid, a.p.bones.by.head!, 22) }; return; }
    const j = this.jobs.shift();
    if (j) { this.running = true; void j.run().catch(j.fail).finally(() => { this.running = false; void this.work(); }); }
  }

  /** The picture as it is now, in the shape and size of a photo. */
  async photo(w: number, h: number, type = "image/jpeg"): Promise<Blob | null> {
    await this.settled();
    while (this.air) for (let i = 0; i < 4 && this.air; i++) if (this.air.it.next().done) this.air = null;
    this.aim(true);
    // The photo is taken a little wider or narrower than the screen, so the person always fits.
    const g = this.goal, tall = this.tallFor(w / h);
    this.pos.copy(g.pos); this.to.copy(g.to);
    return this.shoot(w, h, type, () => this.draw(w / h, tall));
  }
  private tallFor(aspect: number) { const { w, h } = this; this.w = aspect; this.h = 1; this.aim(true); const t = this.goal.tall; this.w = w; this.h = h; this.aim(true); return t; }
  private shoot(w: number, h: number, type: string, draw: () => void): Promise<Blob | null> {
    const { gl } = this.o, c = gl.domElement;
    gl.setPixelRatio(1); gl.setSize(w, h, false);
    draw();
    const copy = document.createElement("canvas");
    copy.width = w; copy.height = h;
    copy.getContext("2d")!.drawImage(c, 0, 0);
    gl.setPixelRatio(this.ratio); gl.setSize(this.w, this.h, false);
    if (this.me && !this.hold) this.draw();
    return new Promise((ok) => copy.toBlob(ok, type, 0.9));
  }

  private shelf: { scene: Scene; cam: PerspectiveCamera; p: Person } | null = null;
  /** A picture of one thing on its own, for a shelf or a wardrobe. */
  goods(t: Thing, done: (b: Blob | null) => void) {
    const { src, fines, gl } = this.o;
    this.jobs.push({ fail: () => done(null), run: async () => {
      if (!this.shelf) {
        const [body, shapes] = await Promise.all([src.pack("body"), src.pack("shapes")]), scene = new Scene(), p = new Person(src, new Shape(body, shapes, fines));
        p.shape.build(DUMMY); p.dummy(); scene.add(p.group);
        scene.add(...lamps());
        this.shelf = { scene, p, cam: new PerspectiveCamera(20, 1, 1, 200) };
      }
      const { scene, cam, p } = this.shelf, slot = kind(t.kind).slot;
      scene.environment = this.scene.environment; scene.environmentIntensity = 0.9;
      await p.dress([t]);
      stand(p.bones); p.group.position.y = 0; p.group.updateMatrixWorld(true); p.group.position.y = -p.floor; p.group.updateMatrixWorld(true);
      p.adorn(["hat", "bag", "extra"].includes(slot) ? [t] : []);
      p.only(["top", "bottom", "dress", "shoes"].includes(slot) ? slot : "topper");
      const box = p.bounds();
      const mid = box.getCenter(new Vector3()), sz = box.getSize(new Vector3()), far = 46, up = slot === "shoes" || slot === "bag" ? 0.32 : 0.06, across = slot === "shoes" ? 0.62 : 0.16;
      cam.position.set(mid.x + Math.sin(across) * far, mid.y + Math.sin(up) * far, mid.z + Math.cos(across) * far); cam.lookAt(mid);
      cam.fov = (Math.atan((Math.max(sz.y, sz.x * 1.02, sz.z * 0.8) * 1.12) / 2 / far) * 360) / Math.PI; cam.updateProjectionMatrix();
      done(await this.shoot(220, 220, "image/webp", () => { gl.setClearColor(new Color(0), 0); gl.shadowMap.enabled = false; gl.render(scene, cam); gl.shadowMap.enabled = true; }));
    } });
  }
  private sitter: { scene: Scene; cam: PerspectiveCamera; p: Person } | null = null;
  /** A picture of somebody's head and shoulders, to choose a face or a hairstyle by. */
  portrait(look: Looks, done: (b: Blob | null) => void) {
    const { src, fines, gl } = this.o;
    this.jobs.push({ fail: () => done(null), run: async () => {
      if (!this.sitter) {
        const [body, shapes] = await Promise.all([src.pack("body"), src.pack("shapes")]), scene = new Scene(), p = new Person(src, new Shape(body, shapes, fines));
        scene.add(p.group, ...lamps(0.72));
        this.sitter = { scene, p, cam: new PerspectiveCamera(20, 1, 1, 200) };
      }
      const { scene, cam, p } = this.sitter;
      scene.environment = this.scene.environment; scene.environmentIntensity = 0.75;
      await p.build(look); await p.dress([{ kind: "tee", color: "white" }]);
      stand(p.bones); feel(p.bones, "smile"); p.group.updateMatrixWorld(true);
      for (const _ of airing(gl, scene, p.meshes, p.solid, p.bones.by.head!, 5)) void _;
      const at = new Vector3().setFromMatrixPosition(p.bones.by.head!.matrixWorld);
      cam.position.set(at.x - 2.6, at.y + 0.6, at.z + 22); cam.lookAt(at.x, at.y + 0.3, at.z); cam.fov = (Math.atan(4 / 2 / 22.2) * 360) / Math.PI; cam.updateProjectionMatrix();
      done(await this.shoot(220, 220, "image/webp", () => { gl.setClearColor(new Color(0), 0); gl.shadowMap.enabled = false; gl.render(scene, cam); gl.shadowMap.enabled = true; }));
    } });
  }
  forget() { this.jobs = []; }
  /** After the graphics chip was taken away and given back, the light has to be made again. */
  restore() { this.have.at = ""; void this.work(); }
}
function lamps(much = 1) {
  const key = new DirectionalLight("#fff6ec", 2.6 * much), side = new DirectionalLight("#dfe8ff", 1.3 * much);
  key.position.set(-9, 14, 16); side.position.set(12, 6, 6);
  return [key, side, key.target, side.target];
}
const DUMMY = { gender: 0, age: 0, weight: 0.45, muscle: 0.5, height: 0.5, shape: 0.8, chest: 0.5, mix: [0, 0, 1] as [number, number, number], fine: {} };
export { MOODS, POSES };
export type { Looks, MoodId, PoseId };
