// The skeleton. Every bone rests without a turn of its own, so a pose is simply where each limb should point.
import { Bone, Matrix4, Quaternion, Skeleton, Vector3 } from "three";
import type { Pack } from "./pack";
import type { Rig } from "./cloth";

interface Raw { name: string; parent: string | null; head: string; tail: string }
export type Dir = readonly [x: number, y: number, z: number];

export class Bones {
  readonly rig: Rig;
  readonly root: Bone;
  readonly skeleton: Skeleton;
  readonly by: Record<string, Bone> = {};
  private raw: Raw[];
  private joints: Record<string, number[]>;
  readonly head: Record<string, Vector3> = {};
  readonly tail: Record<string, Vector3> = {};

  constructor(body: Pack) {
    this.raw = body.meta.bones as Raw[];
    this.joints = body.meta.joints as Record<string, number[]>;
    this.rig = { bones: this.raw.length, wOff: body.a.wOff as Uint32Array, wBone: body.a.wBone as Uint8Array, wVal: body.a.wVal as Float32Array };
    const all = this.raw.map((r) => { const b = new Bone(); b.name = r.name; this.by[r.name] = b; this.head[r.name] = new Vector3(); this.tail[r.name] = new Vector3(); return b; });
    let root = all[0]!;
    this.raw.forEach((r, i) => { const up = r.parent ? this.by[r.parent] : null; if (up) up.add(all[i]!); else root = all[i]!; });
    this.root = root;
    this.skeleton = new Skeleton(all, all.map(() => new Matrix4()));
  }

  /** Moves the joints to where the body of today has them. */
  fit(p: Float32Array) {
    const mid = (name: string, to: Vector3) => {
      const vs = this.joints[name]!;
      to.set(0, 0, 0);
      for (const v of vs) { to.x += p[v * 3]!; to.y += p[v * 3 + 1]!; to.z += p[v * 3 + 2]!; }
      to.divideScalar(vs.length);
    };
    for (const r of this.raw) { mid(r.head, this.head[r.name]!); mid(r.tail, this.tail[r.name]!); }
    this.raw.forEach((r, i) => {
      const h = this.head[r.name]!, up = r.parent ? this.head[r.parent] : undefined;
      this.by[r.name]!.position.copy(h);
      if (up) this.by[r.name]!.position.sub(up);
      (this.home[r.name] ??= new Vector3()).copy(this.by[r.name]!.position);
      this.skeleton.boneInverses[i]!.makeTranslation(-h.x, -h.y, -h.z);
    });
  }

  /** Every joint back to its place and straight. */
  rest() { for (const b of this.skeleton.bones) { b.quaternion.identity(); b.position.copy(this.home[b.name]!); } }
  readonly home: Record<string, Vector3> = {};
  /** Slides a joint a little, as the muscles of a face do. */
  nudge(name: string, x: number, y: number, z: number) { const b = this.by[name]; if (b) b.position.set(b.position.x + x, b.position.y + y, b.position.z + z); }

  /** The turn a bone has in the world, from its own and all above it. */
  private world(b: Bone, q: Quaternion) {
    q.copy(b.quaternion);
    for (let up = b.parent; up instanceof Bone; up = up.parent) q.premultiply(up.quaternion);
    return q;
  }

  /** Points a bone along `dir` in the world, with an extra roll about its own length. */
  aim(name: string, dir: Dir, roll = 0, to = name) {
    const b = this.by[name]!, was = new Vector3().subVectors(this.tail[to]!, this.head[name]!).normalize(), want = new Vector3(...dir).normalize();
    const q = new Quaternion().setFromUnitVectors(was, want);
    if (roll) q.premultiply(new Quaternion().setFromAxisAngle(want, roll));
    const up = new Quaternion();
    if (b.parent instanceof Bone) this.world(b.parent, up);
    b.quaternion.copy(up.invert().multiply(q));
  }

  /** Turns a bone a little on top of its place. */
  turn(name: string, x: number, y: number, z: number) {
    const b = this.by[name];
    if (b) b.quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), x)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), y)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), z));
  }

  /** Bends a finger bone toward the palm, about the line across the knuckles. */
  curl(name: string, by: number, side: number) {
    const s = side > 0 ? "L" : "R", b = this.by[name]!, across = new Vector3().subVectors(this.head[`finger2-1.${s}`]!, this.head[`finger5-1.${s}`]!).normalize();
    b.quaternion.setFromAxisAngle(across, by * side);
  }
}
