// The body: which shape targets a look asks for, and the points that come out. Knows nothing about pictures.
import type { Pack } from "./pack";

/** Everything about a person that can be changed. Sliders run from 0 to 1 or from -1 to 1. */
export interface Figure {
  /** 0 woman, 1 man, and anything between. */
  gender: number;
  /** 0 young adult, 1 old. */
  age: number;
  weight: number; muscle: number; height: number; shape: number; chest: number;
  /** How much of each family of features. They are shared out to add up to one. */
  mix: [african: number, asian: number, caucasian: number];
  /** Fine sliders, by id. */
  fine: Record<string, number>;
}

type Targets = Record<string, [start: number, count: number, scale: number]>;

const three = (v: number): [min: number, avg: number, max: number] => {
  const lo = Math.max(0, 1 - 2 * v), hi = Math.max(0, 2 * v - 1);
  return [lo, 1 - lo - hi, hi];
};
const LOHI = ["min", "average", "max"] as const;

export interface Fine { id: string; pairs: [string | null, string | null][] }

export class Shape {
  readonly count: number;
  readonly base: Float32Array;
  readonly out: Float32Array;
  private targets: Targets;
  private idx: Uint16Array;
  private d: Int16Array[];

  constructor(readonly body: Pack, shapes: Pack, readonly fines: Record<string, Fine>) {
    this.base = body.a.positions as Float32Array;
    this.out = new Float32Array(this.base);
    this.count = this.base.length / 3;
    this.targets = shapes.meta.targets as Targets;
    const done = Shape.read.get(shapes) ?? Shape.decode(shapes, this.targets);
    Shape.read.set(shapes, done);
    [this.idx, this.d] = done;
  }
  /** Two people share one set of shapes. */
  private static read = new WeakMap<Pack, [Uint16Array, Int16Array[]]>();
  private static decode(shapes: Pack, targets: Targets): [Uint16Array, Int16Array[]] {
    const { idx, xlo, xhi, ylo, yhi, zlo, zhi } = shapes.a as Record<string, Uint8Array>;
    const join = (lo: Uint8Array, hi: Uint8Array) => { const o = new Int16Array(lo.length); for (let i = 0; i < o.length; i++) o[i] = lo[i]! | (hi[i]! << 8); return o; };
    const d = [join(xlo!, xhi!), join(ylo!, yhi!), join(zlo!, zhi!)], at = new Uint16Array(idx!);
    // Everything is stored as steps from the entry before, which packs smaller.
    for (const [s, n] of Object.values(targets)) for (const list of [at, ...d]) { let v = 0; for (let i = s; i < s + n; i++) { v += list[i]!; list[i] = v; } }
    return [at, d];
  }

  has(name: string) { return name in this.targets; }

  add(name: string, w: number, out = this.out) {
    const t = this.targets[name];
    if (!t || Math.abs(w) < 0.004) return;
    const [s, n, scale] = t, [x, y, z] = this.d as [Int16Array, Int16Array, Int16Array], k = w * scale, idx = this.idx;
    for (let i = s; i < s + n; i++) { const v = idx[i]! * 3; out[v]! += x[i]! * k; out[v + 1]! += y[i]! * k; out[v + 2]! += z[i]! * k; }
  }

  /** The big sliders are blends of whole-body shapes, one for each mix of sex, age, muscle and weight. */
  build(f: Figure): Float32Array {
    const out = this.out;
    out.set(this.base);
    const sexes = [["female", 1 - f.gender], ["male", f.gender]] as const, ages = [["young", 1 - f.age], ["old", f.age]] as const;
    const total = f.mix[0] + f.mix[1] + f.mix[2] || 1, races = [["african", f.mix[0] / total], ["asian", f.mix[1] / total], ["caucasian", f.mix[2] / total]] as const;
    const muscle = three(f.muscle), weight = three(f.weight), cup = three(f.chest);
    for (const [sex, ws] of sexes) for (const [age, wa] of ages) {
      const sa = ws * wa;
      if (sa < 0.004) continue;
      for (const [race, wr] of races) this.add(`macrodetails/${race}-${sex}-${age}`, sa * wr);
      muscle.forEach((wm, m) => weight.forEach((ww, w) => {
        const all = sa * wm * ww, who = `${sex}-${age}-${LOHI[m]}muscle-${LOHI[w]}weight`;
        if (all < 0.004) return;
        this.add(`macrodetails/universal-${who}`, all);
        this.add(`macrodetails/height/${who}-${f.height > 0.5 ? "max" : "min"}height`, all * Math.abs(f.height * 2 - 1));
        this.add(`macrodetails/proportions/${who}-${f.shape > 0.5 ? "ideal" : "uncommon"}proportions`, all * Math.abs(f.shape * 2 - 1));
        if (sex === "female") cup.forEach((wc, c) => this.add(`breast/${who}-${LOHI[c]}cup-averagefirmness`, all * wc));
      }));
    }
    for (const [id, v] of Object.entries(f.fine)) this.fine(id, v);
    return out;
  }

  fine(id: string, v: number, out = this.out) {
    for (const [lo, hi] of this.fines[id]?.pairs ?? []) { const t = v < 0 ? lo : hi; if (t) this.add(t, Math.abs(v), out); }
  }
}
