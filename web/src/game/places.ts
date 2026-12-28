// The places to go out to, what people hold there, and how a picture is put together.
import { type G, MOODS, type Person, POSES, person, type Prop, star } from "./art";
import { COLOR_IDS, KIND_IDS, kind, type PlaceId, type Slot } from "./data";
import { type Photo, type Setup, suits } from "./sim";
import type { R } from "./ui";

/** A brush that works in shares of the picture (x, y) and in `q`, a hundredth of its shorter side. */
class Brush {
  q: number;
  constructor(public g: G, public r: R, public t: number) { this.q = Math.min(r.w, r.h) / 100; }
  X = (n: number) => this.r.x + this.r.w * n;
  Y = (n: number) => this.r.y + this.r.h * n;
  band(a: number, b: number, c: string, c2 = c) { const s = this.g.createLinearGradient(0, this.Y(a), 0, this.Y(b)); s.addColorStop(0, c); s.addColorStop(1, c2); this.g.fillStyle = s; this.g.fillRect(this.r.x - 1, this.Y(a), this.r.w + 2, this.Y(b) - this.Y(a) + 1); }
  /** A box that stands on y, centred on x, with its size in q. */
  box(x: number, y: number, w: number, h: number, c: string, o?: string, rad = 1) { const { g, q } = this; g.beginPath(); g.roundRect(this.X(x) - (w * q) / 2, this.Y(y) - h * q, w * q, h * q, rad * q); g.fillStyle = c; g.fill(); if (o) this.edge(o); }
  dot(x: number, y: number, dx: number, dy: number, rx: number, c: string, o?: string, ry = rx) { const { g, q } = this; g.beginPath(); g.ellipse(this.X(x) + dx * q, this.Y(y) + dy * q, rx * q, ry * q, 0, 0, 7); g.fillStyle = c; g.fill(); if (o) this.edge(o); }
  /** A shape from points in q around x, y. */
  poly(x: number, y: number, p: number[], c: string, o?: string) { const { g, q } = this; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(this.X(x) + p[i]! * q, this.Y(y) + p[i + 1]! * q); g.closePath(); g.fillStyle = c; g.fill(); if (o) this.edge(o); }
  edge(o: string, w = 0.5) { this.g.strokeStyle = o; this.g.lineWidth = Math.max(1, w * this.q); this.g.stroke(); }
  line(a: number, b: number, c: number, d: number, color: string, w = 0.6) { this.g.beginPath(); this.g.moveTo(this.X(a), this.Y(b)); this.g.lineTo(this.X(c), this.Y(d)); this.edge(color, w); }
  tree(x: number, y: number, s: number, c: string) { this.box(x, y, 3 * s, 14 * s, "#8a5a36"); this.dot(x, y, -6 * s, -16 * s, 8 * s, c); this.dot(x, y, 6 * s, -17 * s, 8 * s, c); this.dot(x, y, 0, -24 * s, 9 * s, c); }
  /** Bits that drift down for ever: rain, snow or confetti. */
  fall(n: number, speed: number, f: (x: number, y: number, i: number) => void) { for (let i = 0; i < n; i++) f((((i * 61.8) % 100) / 100 + Math.sin(this.t + i) * 0.006 + 1) % 1, (((i * 37.3) % 100) / 100 + this.t * speed * (1 + (i % 3) * 0.2)) % 1, i); }
}

const SCENES: Record<PlaceId, (b: Brush) => void> = {
  promenade(b) {
    b.band(0, 0.48, "#8fd3f5", "#ffeccf");
    b.dot(0.78, 0.16, 0, 0, 8, "#ffd75e"); b.dot(0.78, 0.16, 0, 0, 11, "rgba(255,215,94,.3)");
    for (const [x, y] of [[0.16, 0.12], [0.5, 0.22]] as const) { b.dot(x, y, 0, 0, 6, "#fffdf8", undefined, 4); b.dot(x, y, 7, 1, 5, "#fffdf8", undefined, 3); b.dot(x, y, -6, 1, 4, "#fffdf8", undefined, 3); }
    b.band(0.46, 0.68, "#3ea6cf", "#7fd0dd");
    for (let i = 0; i < 9; i++) { const x = ((i * 0.13 + b.t * 0.01) % 1.1) - 0.05, y = 0.49 + (i % 5) * 0.036; b.line(x, y, x + 0.06, y, "rgba(255,255,255,.7)", 0.7); }
    b.poly(0.3, 0.5, [-9, 0, 9, 0, 6, 4, -6, 4], "#e2483d", "#7d1c20"); b.poly(0.3, 0.5, [0, -17, 0, -1, 9, -1], "#fffaf3", "#7d6167"); b.poly(0.3, 0.5, [-1, -13, -1, -1, -7, -1], "#f9c63c", "#8f5a0c");
    b.band(0.68, 1, "#e8c495", "#d6a874");
    for (let i = 0; i < 7; i++) b.line(0, 0.71 + i * i * 0.0065, 1, 0.71 + i * i * 0.0065, "#bf8f5c", 0.5);
    for (let i = 0; i < 9; i++) b.box(i * 0.125, 0.71, 1.6, 15, "#fffaf3", "#b9a99c", 0.6);
    b.line(0, 0.71, 1, 0.71, "#fffaf3", 1); for (const d of [14, 8]) b.g.fillStyle = "#fffaf3", b.g.fillRect(b.r.x, b.Y(0.71) - d * b.q, b.r.w, 1.6 * b.q);
    b.box(0.1, 0.75, 2.4, 52, "#4c5a68"); b.dot(0.1, 0.75, 0, -54, 4.6, "#fff3b8", "#4c5a68");
    b.box(0.88, 0.79, 24, 17, "#ffc3d6", "#9c3a60", 2); b.box(0.88, 0.79, 1.4, 38, "#fffaf3", "#9c3a60"); b.poly(0.88, 0.79, [-17, -34, 0, -45, 17, -34], "#ef7d95", "#9c3a60"); b.poly(0.88, 0.79, [-6, -34, 0, -45, 6, -34], "#fffaf3");
    b.dot(0.88, 0.79, -6, 0, 4, "#4c5a68", "#2e2b36"); b.dot(0.88, 0.79, 6, 0, 4, "#4c5a68", "#2e2b36");
    b.poly(0.88, 0.79, [-3, -9, 3, -9, 0, -2], "#e0a45a", "#8a5630"); b.dot(0.88, 0.79, 0, -10, 3.4, "#fffaf3", "#9c3a60");
  },
  court(b) {
    b.band(0, 0.5, "#9fdcf8", "#eaf8e4");
    for (let i = 0; i < 7; i++) b.tree(i * 0.165, 0.52, 1 + (i % 3) * 0.2, i % 2 ? "#58b368" : "#46a05a");
    b.band(0.49, 0.56, "#2f7a4d");
    for (let i = 0; i < 26; i++) b.line(i / 25, 0.36, i / 25, 0.56, "rgba(255,255,255,.35)", 0.35);
    b.line(0, 0.36, 1, 0.36, "#fffaf3", 0.9);
    b.band(0.56, 1, "#3f86c4", "#5aa0d8");
    b.line(0.2, 0.6, 0.8, 0.6, "#ffffff", 0.9); b.line(0.2, 0.6, -0.06, 1, "#ffffff", 1.2); b.line(0.8, 0.6, 1.06, 1, "#ffffff", 1.2); b.line(0.5, 0.6, 0.5, 0.75, "#ffffff", 0.9);
    const top = b.Y(0.75) - 16 * b.q; b.g.fillStyle = "rgba(30,50,70,.28)"; b.g.fillRect(b.r.x, top, b.r.w, 16 * b.q);
    for (let i = 0; i < 40; i++) b.line(i / 39, 0.75, i / 39 + 0.0001, 0.75 - (16 * b.q) / b.r.h, "rgba(255,255,255,.4)", 0.3);
    b.g.fillStyle = "#fffaf3"; b.g.fillRect(b.r.x, top, b.r.w, 2.4 * b.q);
    b.box(0.05, 0.76, 2, 19, "#4c5a68"); b.box(0.95, 0.76, 2, 19, "#4c5a68");
    b.dot(0.82, 0.92, 0, 0, 2.4, "#d8ee4a", "#7f9420"); b.dot(0.2, 0.3 + Math.abs(Math.sin(b.t * 1.4)) * 0.1, 0, 0, 2.2, "#d8ee4a", "#7f9420");
  },
  gym(b) {
    b.band(0, 0.72, "#f3efe6", "#e4ebea");
    for (let i = 0; i < 4; i++) { const x = b.X(0.04 + i * 0.235), w = b.r.w * 0.22; b.g.fillStyle = "#c9e6ee"; b.g.beginPath(); b.g.roundRect(x, b.Y(0.1), w, b.Y(0.6) - b.Y(0.1), b.q); b.g.fill(); b.edge("#7fa6b2", 0.8); b.g.fillStyle = "rgba(255,255,255,.55)"; b.g.beginPath(); b.g.moveTo(x + w * 0.2, b.Y(0.58)); b.g.lineTo(x + w * 0.65, b.Y(0.12)); b.g.lineTo(x + w * 0.85, b.Y(0.12)); b.g.lineTo(x + w * 0.4, b.Y(0.58)); b.g.fill(); }
    b.band(0.72, 1, "#7a6b93", "#94839f"); b.band(0.7, 0.72, "#fffaf3");
    b.box(0.17, 0.79, 34, 3, "#4c5a68"); b.box(0.17, 0.72, 34, 3, "#4c5a68");
    for (const [y, c] of [[0.76, "#e2483d"], [0.69, "#4a90d9"]] as const) for (const d of [-10, 0, 10]) { b.dot(0.17, y, d - 2.6, 0, 2.4, c, "#2e2b36", 3.2); b.dot(0.17, y, d + 2.6, 0, 2.4, c, "#2e2b36", 3.2); }
    b.dot(0.87, 0.78, 0, -4, 12, "#f48fb1", "#9c3a60"); b.dot(0.87, 0.78, -4, -9, 3, "rgba(255,255,255,.6)");
    b.dot(0.5, 0.94, 0, 0, 40, "#58b368", "#1f5733", 5); b.dot(0.5, 0.94, 0, 0, 36, "#7cc98a", undefined, 3.6);
    b.dot(0.5, 0.05, 0, 0, 5, "#fffaf3", "#4c5a68"); b.line(0.5, 0.05, 0.5, 0.02, "#4c5a68", 0.8); b.line(0.5, 0.05, 0.53, 0.05, "#4c5a68", 0.8);
  },
  cafe(b) {
    b.band(0, 0.74, "#fbe3c6", "#f7d3b0");
    const w = { x: b.X(0.06), y: b.Y(0.16), w: b.r.w * 0.36, h: b.r.h * 0.34 };
    b.g.beginPath(); b.g.roundRect(w.x, w.y, w.w, w.h, 2 * b.q); b.g.fillStyle = "#a5defa"; b.g.fill(); b.g.save(); b.g.clip(); b.tree(0.14, 0.5, 1, "#58b368"); b.tree(0.34, 0.5, 1.3, "#7cc98a"); b.g.restore(); b.g.beginPath(); b.g.roundRect(w.x, w.y, w.w, w.h, 2 * b.q); b.edge("#fffaf3", 2); b.line(0.24, 0.16, 0.24, 0.5, "#fffaf3", 1.4);
    b.box(0.76, 0.27, 40, 2, "#a8693c", "#7a4a28"); b.box(0.76, 0.42, 40, 2, "#a8693c", "#7a4a28");
    ([["#ef7d95", -14], ["#fffaf3", -5], ["#4a90d9", 5], ["#f9c63c", 14]] as const).forEach(([c, d], i) => { b.dot(0.76, 0.27, d, -5, 3, c, "#7a4a28", 3); b.dot(0.76, 0.42, d * 0.9, -5.4, i % 2 ? 2.6 : 3.4, i % 2 ? "#7a4a28" : "#a0dba3", "#5a3825", 3.4); });
    for (const x of [0.3, 0.56, 0.9]) { b.line(x, 0, x, 0.09, "#7a4a28", 0.6); b.poly(x, 0.09, [-6, 6, -3, 0, 3, 0, 6, 6], "#e2483d", "#7d1c20"); b.dot(x, 0.09, 0, 7, 2.4, "#fff3b8"); }
    b.band(0.74, 1, "#c98f62", "#b67c50"); for (let i = 0; i < 5; i++) b.line(0, 0.77 + i * 0.05, 1, 0.77 + i * 0.05, "#a56e45", 0.4);
    b.box(0.8, 0.78, 46, 26, "#a8693c", "#7a4a28", 2); b.box(0.8, 0.78 - (26 * b.q) / b.r.h, 50, 4, "#fffaf3", "#7a4a28"); b.dot(0.74, 0.78, 0, -34, 6, "#ffc3d6", "#9c3a60", 4); b.dot(0.74, 0.78, 0, -39, 1.6, "#e2483d"); b.box(0.9, 0.78 - (30 * b.q) / b.r.h, 10, 12, "#b9c4c9", "#4c5a68", 1.6);
    b.box(0.14, 0.86, 2.4, 19, "#7a4a28"); b.dot(0.14, 0.86, 0, -20, 14, "#fffaf3", "#7a4a28", 3.4); b.dot(0.14, 0.86, 0, 0, 7, "#7a4a28", undefined, 2); b.box(0.14, 0.86 - (20 * b.q) / b.r.h, 6, 5, "#ef7d95", "#9c3a60", 1.4);
  },
  rain(b) {
    b.band(0, 0.7, "#8ea6bf", "#c6d3dc");
    for (const [x, c, h] of [[0.08, "#d98a7a", 44], [0.31, "#e9c983", 36], [0.55, "#8fb7a5", 48], [0.79, "#b79bc9", 38], [1, "#d98a7a", 46]] as const) {
      b.box(x, 0.72, 25, h, c, "rgba(60,40,60,.35)"); b.poly(x, 0.72, [-15, -h, 0, -h - 11, 15, -h], "#6d5a6e");
      for (const [dx, dy] of [[-6, 26], [6, 26], [-6, 14]] as const) b.dot(x, 0.72, dx, -dy, 3.2, "#fff0b0", "rgba(60,40,60,.4)", 4); b.box(x, 0.72, 0, 0, c);
    }
    b.band(0.72, 1, "#7f8d9b", "#94a3ae"); b.band(0.72, 0.75, "#aab5bd");
    for (const [x, y, w] of [[0.2, 0.84, 15], [0.8, 0.87, 18], [0.5, 0.96, 24]] as const) { b.dot(x, y, 0, 0, w, "#b9dcec", undefined, w * 0.22); const k = (b.t * 0.7 + x) % 1; b.g.globalAlpha = 1 - k; b.dot(x, y, 0, 0, w * k * 0.8, "rgba(0,0,0,0)", "#ffffff", w * k * 0.17); b.g.globalAlpha = 1; }
    b.fall(46, 0.9, (x, y) => b.line(x, y, x - 0.008, y + 0.035, "rgba(240,250,255,.75)", 0.5));
  },
  concert(b) {
    b.band(0, 1, "#2c1b4d", "#6b2f7a");
    b.box(0.5, 0.66, 200, 4, "#1c1230"); b.band(0.66, 0.74, "#3b2560");
    (["#ff7eb3", "#6fd3ff", "#ffe06b", "#9dff9a"] as const).forEach((c, i) => { const x = 0.14 + i * 0.24, d = Math.sin(b.t * 0.9 + i * 1.7) * 16; b.g.globalAlpha = 0.3; b.poly(x, 0.04, [-2, 0, 2, 0, 16 + d, 70, -16 + d, 70], c); b.g.globalAlpha = 1; b.dot(x, 0.04, 0, 0, 4, c, "#120a22"); });
    b.line(0, 0.04, 1, 0.04, "#120a22", 1.4);
    for (const x of [0.09, 0.91]) for (const y of [0.66, 0.48]) { b.box(x, y, 17, 18, "#1c1230", "#9a72d0", 1.4); b.dot(x, y, 0, -7, 5, "#463264", "#9a72d0"); b.dot(x, y, 0, -14.4, 2, "#463264", "#9a72d0"); }
    b.box(0.5, 0.64, 26, 9, "#e2483d", "#120a22", 1.4); for (let i = 0; i < 8; i++) b.box(0.5 + ((i - 3.5) * 2.9 * b.q) / b.r.w, 0.64, 2.3, 4, "#fffaf3");
    star(b.g, b.X(0.5), b.Y(0.28), 13 * b.q, "#ffe06b", "#a3700f", b.q);
    for (let i = 0; i < 13; i++) { const up = Math.abs(Math.sin(b.t * 3 + i)) * 3; b.dot(i / 12, 0.84, 0, -up, 6.4, "#170d2a"); b.box(i / 12, 0.9, 15, 9, "#170d2a", undefined, 4); if (i % 3 === 0) { b.box(i / 12, 0.84 - ((8 + up) * b.q) / b.r.h, 1.8, 10, i % 2 ? "#6fd3ff" : "#ff7eb3"); } }
    b.band(0.88, 1, "#170d2a", "#33204f");
  },
  snow(b) {
    b.band(0, 0.62, "#a9d8f2", "#eef6fb");
    for (const [x, w, h] of [[0.2, 46, 44], [0.62, 56, 56], [0.98, 40, 38]] as const) { b.poly(x, 0.62, [-w, 0, 0, -h, w, 0], "#8aa9c6"); b.poly(x, 0.62, [-w * 0.32, -h * 0.68, 0, -h, w * 0.32, -h * 0.68, w * 0.14, -h * 0.6, 0, -h * 0.7, -w * 0.16, -h * 0.58], "#ffffff"); }
    b.band(0.6, 1, "#ffffff", "#dcebf5");
    for (const [x, y, s] of [[0.06, 0.7, 1.3], [0.22, 0.66, 0.9], [0.93, 0.72, 1.4]] as const) { b.box(x, y, 3 * s, 6 * s, "#8a5a36"); for (const [w, h] of [[13, 5], [10, 14], [7, 23]] as const) { b.poly(x, y, [-w * s, -h * s, 0, (-h - 14) * s, w * s, -h * s], "#36894c"); b.poly(x, y, [-w * s * 0.5, (-h - 7) * s, 0, (-h - 14) * s, w * s * 0.5, (-h - 7) * s], "#ffffff"); } }
    b.dot(0.77, 0.86, 0, -6, 10, "#ffffff", "#9db9cf"); b.dot(0.77, 0.86, 0, -21, 7.4, "#ffffff", "#9db9cf"); b.dot(0.77, 0.86, 0, -32, 5.6, "#ffffff", "#9db9cf");
    b.dot(0.77, 0.86, -2, -33, 0.8, "#2e2b36"); b.dot(0.77, 0.86, 2, -33, 0.8, "#2e2b36"); b.poly(0.77, 0.86, [0, -32, 0, -30, -6, -30.6], "#f08a3c"); b.poly(0.77, 0.86, [-6, -28, 6, -28, 5, -25, -5, -25], "#e2483d"); b.dot(0.77, 0.86, 0, -21, 0.9, "#2e2b36"); b.dot(0.77, 0.86, 0, -17, 0.9, "#2e2b36");
    b.fall(40, 0.07, (x, y, i) => b.dot(x, y, 0, 0, 0.8 + (i % 3) * 0.4, "#ffffff"));
  },
  gala(b) {
    b.band(0, 0.7, "#5b2b57", "#8d4270");
    for (let i = 0; i < 3; i++) { const x = b.X(0.17 + i * 0.33), w = b.r.w * 0.17; b.g.beginPath(); b.g.roundRect(x - w / 2, b.Y(0.18), w, b.Y(0.64) - b.Y(0.18), [w / 2, w / 2, 0, 0]); b.g.fillStyle = "#2b2450"; b.g.fill(); b.edge("#f6c445", 1.2); for (let j = 0; j < 6; j++) b.dot(0.17 + i * 0.33, 0.3 + j * 0.05, ((j * 7) % 11) - 5, 0, 0.6, "#fff3b8"); }
    for (const x of [0.005, 0.335, 0.665, 0.995]) { b.box(x, 0.7, 7, 200, "#f7e6cf", "#c79a4a"); b.box(x, 0.7, 11, 5, "#f6c445", "#a3700f"); }
    b.band(0, 0.045, "#f6c445", "#dda53a");
    b.band(0.7, 1, "#f3dcc4", "#e3bd98");
    for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2) { const a = 0.7 + y * y * 0.012 + y * 0.012, c = 0.7 + (y + 1) ** 2 * 0.012 + (y + 1) * 0.012; b.g.fillStyle = "rgba(141,66,112,.28)"; b.g.fillRect(b.X(x / 9), b.Y(a), b.r.w / 9, b.Y(Math.min(1, c)) - b.Y(a)); }
    b.line(0.5, 0.04, 0.5, 0.12, "#f6c445", 1); b.dot(0.5, 0.15, 0, 4, 20, "rgba(0,0,0,0)", "#f6c445", 4);
    for (let i = 0; i < 7; i++) { const d = (i - 3) * 6.4, y = 4 - Math.abs(i - 3) * -0.5; b.box(0.5 + (d * b.q) / b.r.w, 0.15 + (y * b.q) / b.r.h, 1.8, 6, "#fffaf3"); b.dot(0.5, 0.15, d, y - 7.4, 1.8 + Math.sin(b.t * 5 + i) * 0.2, "#ffdc6e"); b.dot(0.5, 0.15, d, y + 5, 1.3, "#d7effb", "#7fa6b2"); }
    b.fall(18, 0.04, (x, y, i) => star(b.g, b.X(x), b.Y(y), (1 + (i % 2) * 0.6) * b.q, i % 2 ? "#ffe48a" : "#ffc3d6"));
  },
};

/** What the left hand can hold. Drawn around the hand, in the person's own size. */
const stick = (g: G, d: string, c: string, w: number) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); };
const shape = (g: G, d: string, c: string, o: string, w = 2.4) => { const p = new Path2D(d); g.fillStyle = c; g.fill(p); g.strokeStyle = o; g.lineWidth = w; g.stroke(p); };
export const PROPS: Record<PlaceId, Prop> = {
  promenade(g) { shape(g, "M-11,-22 L11,-22 L0,16 Z", "#e0a45a", "#8a5630"); shape(g, "M-13,-22 A13,13 0 0 1 13,-22 Z", "#ffc3d6", "#9c3a60"); shape(g, "M-9,-34 A9,9 0 1 1 9,-34 Z", "#fffaf3", "#9c3a60"); },
  court(g) { stick(g, "M0,8 L0,-30", "#7d1c20", 7); shape(g, "M0,-30 C-24,-36 -28,-84 0,-88 C28,-84 24,-36 0,-30 Z", "rgba(255,255,255,.7)", "#e2483d", 5); stick(g, "M-9,-40 L-9,-80 M0,-34 L0,-86 M9,-40 L9,-80 M-18,-52 L18,-52 M-19,-66 L19,-66", "#c9b7b0", 1.6); },
  gym(g) { stick(g, "M-20,0 L20,0", "#4c5a68", 7); for (const x of [-26, 26]) shape(g, `M${x - 7},-15 h14 v30 h-14 Z`, "#4a90d9", "#1d4170"); },
  cafe(g) { shape(g, "M-13,-24 L13,-24 L9,10 L-9,10 Z", "#fffaf3", "#7a4a28"); shape(g, "M-11.5,-14 L11.5,-14 L10,0 L-10,0 Z", "#ef7d95", "#9c3a60", 1.6); shape(g, "M-15,-30 L15,-30 L15,-23 L-15,-23 Z", "#7a4a28", "#5a3825", 1.6); },
  rain(g) { stick(g, "M0,14 L0,-84", "#5a3825", 5); shape(g, "M-78,-70 C-70,-140 70,-140 78,-70 Q64,-84 52,-70 Q38,-86 26,-70 Q13,-86 0,-70 Q-13,-86 -26,-70 Q-38,-86 -52,-70 Q-64,-84 -78,-70 Z", "#f9c63c", "#8f5a0c", 3); stick(g, "M0,-122 Q-22,-104 -26,-72 M0,-122 Q22,-104 26,-72", "#dd9a1c", 2); },
  concert(g) { stick(g, "M0,6 L0,-46", "rgba(111,211,255,.35)", 18); stick(g, "M0,-6 L0,-44", "#6fd3ff", 9); stick(g, "M0,-10 L0,-40", "#ffffff", 3); },
  snow(g) { shape(g, "M-15,-14 A15,15 0 1 1 15,-14 A15,15 0 1 1 -15,-14 Z", "#ffffff", "#9db9cf"); },
  gala(g) { stick(g, "M0,14 L0,-26", "#36894c", 4); shape(g, "M0,-6 Q14,-16 16,-4 Q8,2 0,-4 Z", "#58b368", "#1f5733", 1.6); shape(g, "M-13,-34 C-13,-52 13,-52 13,-34 C13,-20 -13,-20 -13,-34 Z", "#e2483d", "#7d1c20"); stick(g, "M-6,-38 Q0,-46 6,-38 Q2,-30 -4,-34", "#7d1c20", 2); },
};

export function scene(g: G, place: PlaceId, r: R, t: number) {
  g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.lineCap = "round"; g.lineJoin = "round";
  SCENES[place](new Brush(g, r, t));
  g.restore();
}

/** Someone to go out with, dressed for the place. The same number always makes the same friend. */
export function friendOf(n: number, place: PlaceId): Person {
  const worn: Person["worn"] = {}, c = (k: number) => COLOR_IDS[(n >> k) % COLOR_IDS.length]!;
  const from = (sl: Slot, k: number) => { const l = KIND_IDS.filter((x) => kind(x).slot === sl && suits(place, x)), all = l.length ? l : KIND_IDS.filter((x) => kind(x).slot === sl); worn[sl] = { kind: all[(n >> k) % all.length]!, color: c(k + 1) }; };
  from("top", 2); from("bottom", 4); from("shoes", 6); if (n % 5 < 3) from("hat", 7);
  return { skin: n % 5, hair: (n >> 3) % 6, tint: (n >> 5) % 5, worn };
}

/** The whole picture: the place, the player and perhaps a friend. */
export function shot(g: G, place: PlaceId, r: R, me: Person, how: Setup, t: number, walk = 1) {
  scene(g, place, r, t);
  g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
  const mood = MOODS[how.mood % MOODS.length]!, as = POSES[how.pose % POSES.length]!, pal = how.friend ? friendOf(how.friend, place) : null;
  if (how.selfie) {
    const head = Math.min(r.w * (pal ? 0.4 : 0.48), r.h * 0.44), h = head * 4.12, top = r.y + Math.max(r.h * 0.24, r.h - head * 2.4), x = r.x + r.w * (pal ? 0.38 : 0.52);
    if (pal) person(g, pal, x + head * 1.02, top + head * 0.12 + h * 0.96, h * 0.95, { t: t + 1, mood: "happy", as: { l: 0, r: 0, lean: -0.07 } });
    person(g, me, x, top + h * 0.96, h, { t, mood, as, reach: true });
  } else {
    const h = Math.min(r.h * 0.64, r.w * 0.95), y = r.y + r.h * 0.95, x = r.x + r.w * (pal ? 0.4 : 0.5);
    if (pal) person(g, pal, r.x + r.w * 0.7, y - r.h * 0.02, h * 0.95, { t: t + 1, mood: "happy", as: how.pose === 0 ? POSES[0]! : { l: 0, r: 2.3 } });
    person(g, me, r.x - h * 0.3 + (x - r.x + h * 0.3) * walk, y, h, { t, mood, as, prop: PROPS[place], walk: walk < 1 ? t * 11 : 0 });
  }
  g.restore();
}
export const photoShot = (g: G, p: Photo, r: R) => shot(g, p.place, r, { ...p.look, worn: p.worn }, p, p.id * 0.37);
