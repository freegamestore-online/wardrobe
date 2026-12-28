// A small toolkit for drawing buttons, cards and text on the canvas and knowing what was tapped.
import type { G } from "./art";

export interface R { x: number; y: number; w: number; h: number }
interface Hit extends R { id: string; go: () => void }
export type Tone = "main" | "plain" | "quiet" | "good";
interface TextOpts { color?: string; align?: "left" | "center" | "right"; bold?: number; max?: number; title?: boolean }

const BODY = 'Manrope, "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const TITLE = 'Fraunces, "Songti SC", "Noto Serif SC", "PingFang SC", "Microsoft YaHei", serif';

export const box = (x: number, y: number, w: number, h: number): R => ({ x, y, w, h });
export const inset = (r: R, a: number, b = a): R => box(r.x + a, r.y + b, r.w - a * 2, r.h - b * 2);

export class Ui {
  g!: G;
  w = 0; h = 0; u = 1; t = 0;
  wide = false;
  dark = false;
  hits: Hit[] = [];
  held: string | null = null;
  focus: string | null = null;

  get ink() { return this.dark ? "#f8edea" : "#43292f"; }
  get muted() { return this.dark ? "#cbb8bd" : "#7d6167"; }
  get paper() { return this.dark ? "#362b38" : "#fffaf3"; }
  get panel() { return this.dark ? "#463848" : "#ffeee4"; }
  get edge() { return this.dark ? "#64505f" : "#ecc9b8"; }

  /** What goods stand on: always light. */
  get tile() { return this.dark ? "#eadfd8" : "#fff3ea"; }

  begin(g: G, w: number, h: number, t: number) {
    this.g = g; this.w = w; this.h = h; this.t = t;
    this.wide = w > h * 1.05;
    const fit = this.wide ? Math.min(w / 720, h / 330) : Math.min(w / 375, h / 600);
    this.u = Math.max(0.8, Math.min(1.8, fit));
    this.hits = [];
    g.lineCap = "round"; g.lineJoin = "round";
  }

  round(r: R, rad: number, fill?: string | CanvasGradient, line?: string, lw = 2) {
    const g = this.g;
    g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, Math.min(rad, r.w / 2, r.h / 2));
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); }
  }
  card(r: R, on = false) {
    this.round(box(r.x, r.y + 3 * this.u, r.w, r.h), 16 * this.u, "rgba(70,30,40,.16)");
    this.round(r, 16 * this.u, this.dark ? "#eadfd8" : "#fffaf3", on ? "#ef6f8b" : this.edge, on ? 3.5 : 1.6);
  }

  private font(size: number, o: TextOpts) { this.g.font = `${o.bold ?? 700} ${size}px ${o.title ? TITLE : BODY}`; }
  /** One line, centred on y. Shrinks to fit `max`, never below 11px. */
  text(s: string, x: number, y: number, size: number, o: TextOpts = {}) {
    const g = this.g;
    let px = Math.max(12, size * this.u);
    this.font(px, o);
    if (o.max) while (px > 11 && g.measureText(s).width > o.max) this.font((px -= 0.5), o);
    if (o.max && g.measureText(s).width > o.max) { while (s.length > 1 && g.measureText(`${s}…`).width > o.max) s = s.slice(0, -1); s += "…"; }
    g.fillStyle = o.color ?? this.ink;
    g.textAlign = o.align ?? "center"; g.textBaseline = "middle";
    g.fillText(s, x, y + px * 0.04);
  }
  /** Breaks text into lines that fit, at spaces in English and anywhere in Chinese. */
  lines(s: string, max: number, size: number, o: TextOpts = {}): string[] {
    this.font(Math.max(12, size * this.u), o);
    const parts = s.match(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+\s*|\s+/g) ?? [];
    const out: string[] = [];
    let now = "";
    for (const p of parts) {
      const stop = /^[，。！？、：…,.!?]/.test(p);
      if (now && !stop && this.g.measureText(now + p.trimEnd()).width > max) { out.push(now.trimEnd()); now = p; } else now += p;
    }
    if (now.trim()) out.push(now.trimEnd());
    return out;
  }
  para(s: string, x: number, y: number, max: number, size: number, o: TextOpts = {}): number {
    const ls = this.lines(s, max, size, o), step = Math.max(12, size * this.u) * 1.32;
    ls.forEach((l, i) => this.text(l, x, y + (i - (ls.length - 1) / 2) * step, size, { ...o, max }));
    return ls.length * step;
  }

  hit(id: string, r: R, go: () => void) { this.hits.push({ ...r, id, go }); }
  ring(id: string, r: R, rad: number) { if (this.focus === id) this.round(inset(r, -3), rad + 3, undefined, this.dark ? "#ffffff" : "#2c5fd0", 3.5); }
  button(id: string, r: R, label: string, go: () => void, tone: Tone = "main", off = false, icon?: (x: number, y: number, s: number) => void) {
    const u = this.u, press = this.held === id && !off;
    const face = off ? (this.dark ? "#5a4d59" : "#e3d5cf") : { main: "#e8506f", good: "#2f8f5b", plain: this.panel, quiet: this.paper }[tone];
    const under = off ? (this.dark ? "#463b46" : "#c9b7b0") : { main: "#b32f4d", good: "#1d6a40", plain: this.edge, quiet: this.edge }[tone];
    const d = 4 * u, b = box(r.x, r.y + (press ? d * 0.7 : 0), r.w, r.h - d);
    this.round(box(r.x, r.y + d, r.w, r.h - d), 14 * u, under);
    this.round(b, 14 * u, face, tone === "plain" || tone === "quiet" ? under : undefined, 1.4);
    const color = off ? (this.dark ? "#c7b9c4" : "#7d6a64") : tone === "main" || tone === "good" ? "#ffffff" : this.ink;
    const s = icon ? Math.min(b.h * 0.62, 26 * u) : 0;
    if (icon && !label) icon(b.x + b.w / 2, b.y + b.h / 2, s);
    else if (icon) { this.font(Math.max(12, 15 * u), {}); const tw = Math.min(this.g.measureText(label).width, b.w - s - 20 * u); icon(b.x + (b.w - tw - 6 * u) / 2, b.y + b.h / 2, s); this.text(label, b.x + b.w / 2 + s / 2 + 3 * u, b.y + b.h / 2, 15, { color, max: b.w - s - 18 * u }); }
    else this.text(label, b.x + b.w / 2, b.y + b.h / 2, 15, { color, max: b.w - 12 * u });
    this.ring(id, r, 14 * u);
    this.hit(id, r, go);
  }
  bar(r: R, part: number, color = "#ef6f8b") {
    this.round(r, r.h / 2, this.dark ? "#2a212c" : "#f3d9cd");
    if (part > 0) this.round(box(r.x, r.y, Math.max(r.h, r.w * Math.min(1, part)), r.h), r.h / 2, color);
  }
  /** A speech bubble whose tail points down or left to the speaker. */
  bubble(s: string, r: R, tail: "down" | "left", size = 15) {
    const g = this.g, u = this.u, face = this.paper;
    this.round(r, 18 * u, face, this.edge, 2);
    g.beginPath();
    if (tail === "down") { const x = r.x + r.w / 2; g.moveTo(x - 9 * u, r.y + r.h - 1.5); g.lineTo(x, r.y + r.h + 11 * u); g.lineTo(x + 9 * u, r.y + r.h - 1.5); }
    else { const y = r.y + r.h * 0.6; g.moveTo(r.x + 1.5, y - 9 * u); g.lineTo(r.x - 11 * u, y); g.lineTo(r.x + 1.5, y + 9 * u); }
    g.fillStyle = face; g.fill(); g.strokeStyle = this.edge; g.lineWidth = 2; g.stroke();
    this.para(s, r.x + r.w / 2, r.y + r.h / 2, r.w - 20 * u, size);
  }
  /** Dims everything under it and switches those buttons off. */
  sheet(w: number, h: number): R {
    const u = this.u, g = this.g;
    this.hits = [];
    g.fillStyle = "rgba(40,16,28,.55)"; g.fillRect(0, 0, this.w, this.h);
    const cw = Math.min(this.w - 16, w * u), ch = Math.min(this.h - 12, h * u);
    const r = box((this.w - cw) / 2, (this.h - ch) / 2, cw, ch);
    this.round(box(r.x, r.y + 5 * u, r.w, r.h), 24 * u, "rgba(0,0,0,.25)");
    this.round(r, 24 * u, this.paper, this.edge, 2);
    return r;
  }
  closeButton(r: R, go: () => void) {
    const s = Math.max(44, 40 * this.u), b = box(r.x + r.w - s - 4, r.y + 4, s, s), g = this.g, a = s * 0.13;
    const x = b.x + s / 2, y = b.y + s / 2;
    this.round(inset(b, s * 0.14), s, this.panel);
    g.strokeStyle = this.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x - a, y - a); g.lineTo(x + a, y + a); g.moveTo(x + a, y - a); g.lineTo(x - a, y + a); g.stroke();
    this.ring("close", b, s / 2);
    this.hit("close", b, go);
  }

  /** The grid that gives n things the biggest cells in r. */
  grid(n: number, r: R, gap: number, ratio = 1): R[] {
    let best = { c: 1, rows: n, s: 0 };
    for (let c = 1; c <= n; c++) {
      const rows = Math.ceil(n / c), cw = (r.w - gap * (c - 1)) / c, ch = (r.h - gap * (rows - 1)) / rows;
      const s = Math.min(cw, ch * ratio);
      if (s > best.s + 0.5) best = { c, rows, s };
    }
    const cw = Math.min((r.w - gap * (best.c - 1)) / best.c, best.s * 1.35), ch = Math.min((r.h - gap * (best.rows - 1)) / best.rows, (best.s / ratio) * 1.25);
    const ox = r.x + (r.w - cw * best.c - gap * (best.c - 1)) / 2, oy = r.y + (r.h - ch * best.rows - gap * (best.rows - 1)) / 2;
    return Array.from({ length: n }, (_, i) => box(ox + (i % best.c) * (cw + gap), oy + Math.floor(i / best.c) * (ch + gap), cw, ch));
  }

  at(x: number, y: number) { return this.hits.findLast((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) ?? null; }
  move(dx: number, dy: number) {
    const now = this.hits.find((h) => h.id === this.focus);
    if (!now) { this.focus = this.hits[0]?.id ?? null; return; }
    const cx = now.x + now.w / 2, cy = now.y + now.h / 2;
    let best: Hit | null = null, score = 1e9;
    for (const h of this.hits) {
      const x = h.x + h.w / 2 - cx, y = h.y + h.h / 2 - cy, along = x * dx + y * dy, side = Math.abs(x * dy) + Math.abs(y * dx);
      if (h.id !== now.id && along > 4 && along + side * 2 < score) { score = along + side * 2; best = h; }
    }
    if (best) this.focus = best.id;
  }
  press() { this.hits.find((h) => h.id === this.focus)?.go(); }
}
