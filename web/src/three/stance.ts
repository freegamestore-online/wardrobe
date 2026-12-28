// How somebody stands and what their face does. Numbers are small on purpose: a real person leans, turns and never mirrors themselves.
import { MOODS, type MoodId, POSES, type PoseId } from "../rules/data";
import type { Bones, Dir } from "./bones";

export type Hold = "loose" | "open" | "peace" | "fist" | "grip";
/** Which way the upper arm, the forearm and the hand point, from the body outwards. */
export interface Arm { upper: Dir; bend: Dir; hand: Dir; roll?: number; wrist?: number; hold?: Hold; lift?: number }
export interface Leg { thigh: Dir; shin: Dir; foot: Dir; roll?: number }
export interface Stance { lean?: number; head?: Dir; arms?: [left: Arm | null, right: Arm | null]; legs?: [left: Leg, right: Leg]; turn?: number }

const LOOSE: [Arm, Arm] = [
  { upper: [0.17, -1, -0.1], bend: [0.03, -1, 0.34], hand: [-0.12, -1, 0.3] },
  { upper: [0.22, -1, -0.1], bend: [-0.03, -1, 0.2], hand: [-0.12, -1, 0.3] },
];
// How far each finger bends, from the first finger to the little one, and the thumb.
const FINGERS: Record<Hold, (f: number, j: number) => number> = {
  loose: (f, j) => 0.12 + f * 0.05 + j * 0.06,
  open: (f, j) => 0.02 + f * 0.015 + j * 0.03,
  peace: (f, j) => (f <= 3 ? 0.02 : j === 1 ? 1.35 : 1.5),
  fist: (_, j) => (j === 1 ? 1.3 : 1.45),
  grip: (f, j) => (j === 1 ? 0.5 + f * 0.05 : 0.75),
};

const HIP: Arm = { upper: [0.78, -1, -0.42], bend: [-0.72, -0.66, 0.42], hand: [-0.8, -0.35, 0.35], roll: -0.2, wrist: 0.5, hold: "loose" };
export const STANCE: Record<PoseId | "selfie" | "plain", Stance> = {
  plain: {},
  easy: {},
  hip: { lean: 1.5, arms: [null, HIP], head: [0.02, 0.1, 0.06] },
  wave: { arms: [null, { upper: [0.9, -0.42, 0.28], bend: [0.3, 1, 0.22], hand: [0.12, 1, 0.12], roll: 0, wrist: 1.5, hold: "open", lift: 0.12 }], head: [0, -0.05, -0.07] },
  peace: { lean: 1.2, arms: [null, { upper: [0.62, -0.95, 0.42], bend: [0.05, 1, 0.42], hand: [0.05, 1, 0.1], roll: 0, wrist: 1.5, hold: "peace", lift: 0.05 }], head: [0, -0.08, -0.12] },
  cheer: { lean: 0.6, arms: [{ upper: [0.75, 0.8, 0.1], bend: [0.25, 1, 0.12], hand: [0.1, 1, 0.05], roll: 0, wrist: 1.4, hold: "open", lift: 0.3 }, { upper: [0.7, 0.86, 0.12], bend: [0.2, 1, 0.1], hand: [0.12, 1, 0.05], roll: 0, wrist: 1.4, hold: "open", lift: 0.3 }], head: [-0.08, 0.04, 0.03] },
  walk: {
    lean: 0.5, turn: 0.45, arms: [{ upper: [0.14, -1, -0.42], bend: [0.02, -1, -0.08], hand: [-0.05, -1, 0.05] }, { upper: [0.14, -1, 0.32], bend: [-0.05, -1, 0.72], hand: [-0.1, -1, 0.7] }],
    legs: [{ thigh: [0.02, -1, 0.34], shin: [0, -1, 0.1], foot: [0.1, -0.35, 1] }, { thigh: [0.01, -1, -0.2], shin: [0, -1, -0.52], foot: [0.1, -1.1, 0.75] }],
  },
  // One arm holds the phone out, so it runs past the edge of the picture.
  selfie: { lean: 0.9, arms: [null, { upper: [0.5, -0.12, 1], bend: [0.16, 0.24, 1], hand: [0, 0.4, 1], roll: 0, wrist: 0, hold: "grip", lift: 0.12 }], head: [-0.02, -0.1, -0.1] },
};

export function stand(b: Bones, o: Stance = {}) {
  b.rest();
  const k = o.lean ?? 1, turn = (n: string, x: number, y: number, z: number) => b.turn(n, x, y, z);
  // Weight on one leg: the hip on that side rises, the chest leans back over it, the shoulders tilt the other way.
  turn("root", 0, -0.06 * k, 0.045 * k);
  turn("spine05", 0.01, 0, -0.03 * k); turn("spine03", -0.02, 0.03 * k, -0.035 * k); turn("spine01", 0.015, 0.03 * k, -0.03 * k);
  const [hx, hy, hz] = o.head ?? [0.03, 0.06, 0.035];
  turn("neck01", hx * 0.4, hy * 0.4, hz * 0.4); turn("head", hx * 0.6, hy * 0.6, hz * 0.6);
  (["L", "R"] as const).forEach((s, i) => {
    const x = i ? -1 : 1, a = o.arms?.[i] ?? LOOSE[i]!, mine = (d: Dir): Dir => [x * d[0], d[1], d[2]], bend = FINGERS[a.hold ?? "loose"];
    b.aim(`clavicle.${s}`, [x * 0.97, 0.1 - 0.05 * k * x + (a.lift ?? 0), -0.2]);
    b.aim(`upperarm01.${s}`, mine(a.upper), 0, `upperarm02.${s}`);
    b.aim(`lowerarm01.${s}`, mine(a.bend), x * (a.roll ?? -0.32), `lowerarm02.${s}`);
    b.aim(`wrist.${s}`, mine(a.hand), x * (a.wrist ?? -0.55));
    for (let f = 2; f <= 5; f++) for (let j = 1; j <= 3; j++) b.curl(`finger${f}-${j}.${s}`, bend(f, j), x);
    if (a.hold === "peace" || a.hold === "fist") for (let j = 1; j <= 3; j++) b.curl(`finger1-${j}.${s}`, j === 1 ? 0.5 : 0.6, x);
    // The free leg steps out a little and bends at the knee.
    const free = x * k < 0, l: Leg = o.legs?.[i] ?? (free ? { thigh: [0.035, -1, 0.13], shin: [0.02, -1, -0.1], foot: [0.3, -0.62, 1], roll: 0.18 } : { thigh: [-0.035, -1, 0.01], shin: [-0.02, -1, -0.04], foot: [0.14, -0.62, 1], roll: 0 });
    b.aim(`upperleg01.${s}`, mine(l.thigh), x * (l.roll ?? 0), `upperleg02.${s}`);
    b.aim(`lowerleg01.${s}`, mine(l.shin), x * (l.roll ?? 0.05), `lowerleg02.${s}`);
    b.aim(`foot.${s}`, mine(l.foot));
  });
}

/** Shut eyelids by a share: 0 open, 1 shut. */
export function lids(b: Bones, left: number, right: number) {
  (["L", "R"] as const).forEach((s, i) => { const v = i ? right : left; b.by[`orbicularis03.${s}`]!.rotation.x = v * 0.5; b.by[`orbicularis04.${s}`]!.rotation.x = v * -0.1; });
}
/** Call after `stand`. The corners of the mouth pull up and out, the cheeks follow, the lids narrow. */
export function feel(b: Bones, m: MoodId) {
  const smile = { calm: 0.25, smile: 1.1, beam: 1.6, wink: 1.25, pout: -0.1 }[m], brow = { calm: 0, smile: 0.015, beam: 0.05, wink: 0.02, pout: 0.05 }[m];
  for (const [s, x] of [["L", 1], ["R", -1]] as const) {
    b.nudge(`levator05.${s}`, x * 0.07 * smile, 0.085 * smile, -0.035 * smile);
    b.nudge(`oris07.${s}`, x * 0.05 * smile, 0.035 * smile, -0.02 * smile);
    b.nudge(`oris03.${s}`, x * 0.04 * smile, 0.025 * smile, -0.02 * smile);
    b.nudge(`risorius03.${s}`, x * 0.03 * smile, 0.06 * smile, 0.03 * smile);
    b.nudge(`oculi01.${s}`, 0, brow, 0);
  }
  if (m === "pout") {
    for (const [s, x] of [["L", 1], ["R", -1]] as const) for (const [n, k] of [["levator05", 1], ["oris07", 0.8], ["oris03", 0.6]] as const) b.nudge(`${n}.${s}`, x * -0.07 * k, 0, 0.05 * k);
    b.nudge("oris05", 0, 0.01, 0.07); b.nudge("oris01", 0, 0, 0.07);
  }
  const l = { calm: -0.08, smile: 0.02, beam: 0.1, wink: 0, pout: -0.12 }[m];
  lids(b, l, m === "wink" ? 1 : l);
  return l;
}
export { MOODS, POSES };
export type { MoodId, PoseId };
