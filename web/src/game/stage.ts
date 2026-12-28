// Every screen, what a tap does on it, and the little animations. The rules live in sim.ts.
import { coin, type G, goods, HAIRS, heart, MOODS, type Mood, type Person, person, POSES, SKINS, star, type Thing, TINTS } from "./art";
import { COLORS, kind, LEVELS, PLACE_IDS, PLACES, type PlaceId, SHOP_IDS, SHOPS, type ShopId, type Slot, STYLES } from "./data";
import { photoShot, scene, shot } from "./places";
import { front, inside, sky } from "./scene";
import * as sim from "./sim";
import { box, inset, type R, Ui } from "./ui";
import { fullName, goalText, type Lang, say, type Word, wishText, word } from "./words";

export type Sound = "tap" | "coin" | "no" | "level" | "win" | "put";
export interface Hooks { sound: (s: Sound) => void; change: (s: sim.Save) => void; live: (text: string) => void }
type View = "street" | "wardrobe" | "out" | "album" | ShopId;
type Sheet =
  | { is: "day" } | { is: "offer"; o: sim.Offer; from: number | null; said: Word | null } | { is: "got"; id: number } | { is: "look" } | { is: "outfit"; at: number }
  | { is: "plan"; p: PlaceId } | { is: "level"; n: number } | { is: "photo"; id: number; fresh: boolean; sure: boolean };
/** Being somewhere. `pals` are the friends who might join the picture. */
interface Trip { p: PlaceId; since: number; stars: number; hearts: number; up: number | null; how: sim.Setup; pals: number[]; pal: number; flash: number }
interface Bit { x: number; y: number; vx: number; vy: number; born: number; is: "coin" | "heart" | "star" }

const TABS: Slot[] = ["top", "bottom", "dress", "shoes", "hat", "bag", "extra"];
const TAB_ART: Record<Slot, Thing> = {
  top: { kind: "tee", color: "blue" }, bottom: { kind: "shorts", color: "green" }, dress: { kind: "sun", color: "pink" }, shoes: { kind: "sneakers", color: "red" },
  hat: { kind: "cap", color: "yellow" }, bag: { kind: "tote", color: "purple" }, extra: { kind: "beads", color: "pink" },
};
const GOLD = "#f6c445", GOLD_EDGE = "#a3700f";

export class Game {
  ui = new Ui();
  view: View = "street";
  sheets: Sheet[] = [];
  trip: Trip | null = null;
  bits: Bit[] = [];
  toast = { text: "", until: 0 };
  tab: Slot | "outfits" = "top";
  /** Where the player is getting dressed for, if they said. */
  plan: PlaceId | null = null;
  page: Record<string, number> = {};
  /** No flying stars for people who ask for less motion. */
  still = false;
  /** Little pictures that never change are drawn once and kept. */
  private pics = new Map<string, HTMLCanvasElement>();
  /** True while something on screen is really moving. */
  get lively() { return this.bits.length > 0 || (this.trip !== null && this.ui.t - Math.max(this.trip.since, this.trip.flash) < 2) || this.sheets.at(-1)?.is === "offer"; }
  constructor(public s: sim.Save, public l: Lang, private hooks: Hooks) { if (s.news) this.sheets.push({ is: "day" }); }

  private wd = (k: Word, n?: string | number) => word(this.l, k, n);
  private say(text: string, secs = 2.2) { this.toast = { text, until: this.ui.t + secs }; this.hooks.live(text); }
  private keep(sound?: Sound) { if (sound) this.hooks.sound(sound); this.hooks.change(this.s); }
  private go(v: View) { this.view = v; this.ui.focus = null; this.hooks.sound("tap"); }
  private open(x: Sheet) { this.sheets.push(x); this.ui.focus = null; this.hooks.sound("tap"); }
  private shut() { this.sheets.pop(); this.ui.focus = null; }
  private burst(is: Bit["is"], n: number, x: number, y: number) {
    if (this.still) return;
    const u = this.ui.u;
    for (let i = 0; i < n; i++) this.bits.push({ x, y, is, vx: (Math.random() - 0.5) * 260 * u, vy: -(120 + Math.random() * 200) * u, born: this.ui.t + i * 0.03 });
  }
  me(extra?: Thing, w: sim.Worn = this.s.worn): Person {
    const worn: Person["worn"] = {};
    for (const [k, id] of Object.entries(w)) { const i = sim.item(this.s, id); if (i) worn[k as Slot] = i; }
    if (extra) { const sl = kind(extra.kind).slot; if (sl === "dress") { delete worn.top; delete worn.bottom; } if (sl === "top" || sl === "bottom") delete worn.dress; worn[sl] = extra; }
    return { ...this.s.look, worn };
  }

  speak(l: Lang) { this.l = l; }

  /* Input */
  down(x: number, y: number) { this.ui.focus = null; this.ui.held = this.ui.at(x, y)?.id ?? null; }
  up(x: number, y: number) { const h = this.ui.at(x, y), was = this.ui.held; this.ui.held = null; if (h && h.id === was) h.go(); }
  key(k: string): boolean {
    const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[k];
    if (d) this.ui.move(...d);
    else if (k === "Enter" || k === " ") this.ui.press();
    else if (k === "Escape") { const h = this.ui.hits.find((x) => x.id === "close" || x.id === "back" || x.id === "home"); h?.go(); }
    else return false;
    return true;
  }

  /* One frame */
  draw(g: G, w: number, h: number, t: number) {
    const ui = this.ui, dt = Math.min(0.05, Math.max(0, t - ui.t));
    ui.begin(g, w, h, t);
    if (this.trip) this.drawTrip(this.trip, box(0, 0, w, h));
    else {
      const r = this.nav();
      if (this.view === "street") this.drawStreet(r);
      else if (this.view === "wardrobe") this.drawWardrobe(r);
      else if (this.view === "out") this.drawOut(r);
      else if (this.view === "album") this.drawAlbum(r);
      else this.drawShop(r, this.view);
      // Goals pay out by themselves, one at a time, when nothing else is on screen.
      if (!this.sheets.length && t > this.toast.until) { const c = sim.claim(this.s); if (c) { this.say(`${goalText(this.l, c)}  ${this.wd("got", c.prize)}`, 2.6); this.burst("star", 14, w / 2, h * 0.3); this.keep("win"); } }
    }
    const top = this.sheets.at(-1);
    if (top) this.drawSheet(top);
    this.bits = this.bits.filter((b) => t - b.born < 1.1);
    for (const b of this.bits) {
      if (t < b.born) continue;
      b.vy += 620 * ui.u * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      g.globalAlpha = Math.min(1, (1.1 - (t - b.born)) * 2.5);
      if (b.is === "coin") coin(g, b.x, b.y, 9 * ui.u); else if (b.is === "heart") heart(g, b.x, b.y, 9 * ui.u, "#ef6f8b"); else star(g, b.x, b.y, 10 * ui.u, "#f6c445", "#a3700f");
      g.globalAlpha = 1;
    }
    if (t < this.toast.until) {
      const mw = Math.min(w - 24, 400 * ui.u), ls = ui.lines(this.toast.text, mw - 28 * ui.u, 15).length, r = box((w - mw) / 2, 8 * ui.u, mw, (22 + ls * 20) * ui.u);
      ui.round(r, 16 * ui.u, "#43292f", "#fffaf3", 2);
      ui.para(this.toast.text, w / 2, r.y + r.h / 2, mw - 28 * ui.u, 15, { color: "#fffaf3" });
    }
  }

  /* Shared pieces */
  /** A light patch behind goods, so black clothes show in the evening colours too. */
  private plate(r: R, all = false) { const w = all ? r.w : Math.min(r.w - 20, r.h * 1.3); this.ui.round(box(r.x + (r.w - w) / 2, r.y, w, r.h), 20 * this.ui.u, this.ui.tile); }
  private price(n: number, x: number, y: number, size: number, was?: number, color?: string) {
    const { ui } = this, { g, u } = ui, px = Math.max(12, size * u);
    g.font = `800 ${px}px Manrope, sans-serif`;
    const tw = g.measureText(String(n)).width, r = px * 0.52, ww = was ? g.measureText(String(was)).width * 0.8 + 6 * u : 0, x0 = x - (tw + r * 2 + 4 * u + ww) / 2;
    coin(g, x0 + r, y, r);
    ui.text(String(n), x0 + r * 2 + 4 * u, y, size, { align: "left", bold: 800, color: was ? "#c8304f" : color });
    if (was) { const xx = x0 + r * 2 + 10 * u + tw; ui.text(String(was), xx, y + 1, size * 0.8, { align: "left", color: ui.muted }); g.strokeStyle = ui.muted; g.lineWidth = 1.6; g.beginPath(); g.moveTo(xx - 1, y); g.lineTo(xx + ww - 5 * u, y); g.stroke(); }
  }
  /** A gold star for what is in fashion, a heart for what suits the place the player is dressing for. */
  private tag(r: R, i: Thing) {
    const { g, u } = this.ui, p = this.plan;
    if (sim.trendy(this.s, i)) star(g, r.x + 13 * u, r.y + 13 * u, 8.5 * u, GOLD, GOLD_EDGE, 1.6);
    if (p && (sim.suits(p, i.kind) || PLACES[p].must.includes(i.kind))) heart(g, r.x + r.w - 13 * u, r.y + 13 * u, 7.5 * u, "#ef6f8b", "#a82a48", 1.6);
  }
  private stars(n: number, x: number, y: number, r: number, gap = 2.3) { for (let i = 0; i < 3; i++) star(this.ui.g, x + (i - 1) * r * gap, y, r, i < n ? GOLD : "#e6d8d0", i < n ? GOLD_EDGE : "#a08c86", 1.6); }
  private arrow = (d: number) => (x: number, y: number, z: number) => { const { g, ink } = this.ui; g.strokeStyle = ink; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x - d * z * 0.16, y - z * 0.32); g.lineTo(x + d * z * 0.18, y); g.lineTo(x - d * z * 0.16, y + z * 0.32); g.stroke(); };
  private pic(key: string, r: R, draw: (g: G, r: R) => void) {
    const { g } = this.ui, k = g.getTransform().a, w = Math.round(r.w * k), h = Math.round(r.h * k), id = `${key} ${w} ${h}`;
    let c = this.pics.get(id);
    if (!c) {
      c = document.createElement("canvas"); c.width = w; c.height = h;
      const on = c.getContext("2d");
      if (!on) { draw(g, r); return; }
      on.scale(w / r.w, h / r.h); draw(on, box(0, 0, r.w, r.h));
      if (this.pics.size > 40) this.pics.clear();
      this.pics.set(id, c);
    }
    g.drawImage(c, r.x, r.y, r.w, r.h);
  }
  /** A picture with round corners. */
  private window(key: string, r: R, rad: number, draw: (g: G, r: R) => void) { const { g } = this.ui; g.save(); g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, rad); g.clip(); this.pic(key, r, draw); g.restore(); }
  private label(text: string, r: R, color = "#43292f") {
    const { ui } = this, b = box(r.x + r.w * 0.12, r.y + r.h * 0.4, r.w * 0.76, 22 * ui.u);
    ui.round(b, 11 * ui.u, color); ui.text(text, b.x + b.w / 2, b.y + b.h / 2, 12, { color: "#fffaf3", max: b.w - 8 });
  }

  private nav(): R {
    const { ui } = this, { g, u, w, h } = ui, big = Math.max(54, 60 * u);
    const bar = ui.wide ? box(0, 0, Math.max(62, 74 * u), h) : box(0, h - big, w, big);
    const tabs: [View, Word][] = [["street", "street"], ["wardrobe", "wardrobe"], ["out", "out"], ["album", "album"]];
    const inShop = SHOP_IDS.includes(this.view as ShopId);
    tabs.forEach(([v, k], i) => {
      const r = ui.wide ? box(bar.x, bar.y + (bar.h * i) / 4, bar.w, bar.h / 4) : box(bar.x + (bar.w * i) / 4, bar.y, bar.w / 4, bar.h);
      const on = this.view === v || (v === "street" && inShop);
      g.fillStyle = on ? (ui.dark ? "#5b3a4b" : "#ffd9d9") : ui.paper; g.fillRect(r.x, r.y, r.w, r.h);
      const s = Math.min(r.h * 0.56, 34 * u), cx = r.x + r.w / 2, cy = r.y + r.h * 0.38;
      if (v === "album") { ui.round(box(cx - s * 0.46, cy - s * 0.42, s * 0.92, s * 0.84), 4, "#fffaf3", "#8a5630", 1.6); ui.round(box(cx - s * 0.35, cy - s * 0.31, s * 0.7, s * 0.5), 2, "#8fd3f0"); heart(g, cx, cy - s * 0.05, s * 0.17, "#ef6f8b", "#a82a48", 1.2); }
      else goods(g, v === "street" ? TAB_ART.bag : v === "wardrobe" ? TAB_ART.dress : TAB_ART.shoes, cx, cy, s);
      ui.text(this.wd(k), cx, r.y + r.h * 0.83, 12, { bold: on ? 800 : 700, color: on ? (ui.dark ? "#ffd0da" : "#a82a48") : ui.muted, max: r.w - 4 });
      ui.ring(`tab-${v}`, inset(r, 4), 8);
      ui.hit(`tab-${v}`, r, () => this.go(v));
    });
    g.fillStyle = ui.edge; if (ui.wide) g.fillRect(bar.w - 1.5, 0, 1.5, h); else g.fillRect(0, bar.y, w, 1.5);
    return ui.wide ? box(bar.w, 0, w - bar.w, h) : box(0, 0, w, h - big);
  }

  /** What is in fashion, the goal and the way to tomorrow. Returns the room left under it. */
  private header(r: R, next = true): R {
    const { ui, s } = this, { g, u } = ui, p = 8 * u, rh = Math.max(44, 42 * u), one = ui.wide;
    const nw = next ? Math.max(102, 96 * u) : 0, inner = r.w - p * 2;
    const tr = box(r.x + p, r.y + p, one ? (inner - nw) * 0.42 - p : inner - nw - (next ? p : 0), rh);
    const go = one ? box(tr.x + tr.w + p, tr.y, inner - nw - tr.w - p - (next ? p : 0), rh) : box(tr.x, tr.y + rh + p * 0.7, inner, 36 * u);
    ui.round(tr, 14 * u, ui.paper, ui.edge, 1.6);
    star(g, tr.x + 19 * u, tr.y + rh / 2, 11 * u, "#f6c445", "#a3700f");
    const c = COLORS[s.trend.color], what = `${this.wd("today")}  ${say(this.l, c.name)} · ${say(this.l, STYLES[s.trend.style])}`;
    ui.text(what, tr.x + 36 * u, tr.y + rh / 2, 14, { align: "left", max: tr.w - 72 * u });
    g.beginPath(); g.arc(tr.x + tr.w - 19 * u, tr.y + rh / 2, 10 * u, 0, 7); g.fillStyle = c.main; g.fill(); g.strokeStyle = c.deep; g.lineWidth = 2; g.stroke();
    const q = sim.goal(s), have = Math.min(q.n, q.have(s));
    ui.round(go, 14 * u, ui.dark ? "#4b3a2c" : "#fff0c2", ui.dark ? "#8b6a35" : "#e3bd58", 1.6);
    if (q.n > 1) ui.bar(box(go.x + 10 * u, go.y + go.h - 7 * u, go.w - 20 * u, 3.5 * u), have / q.n, "#d98e16");
    ui.text(`${this.wd("goal")}  ${goalText(this.l, q)}`, go.x + 12 * u, go.y + go.h / 2 - (q.n > 1 ? 2 * u : 0), 14, { align: "left", max: go.w - 84 * u });
    ui.text(q.n > 1 ? `${have}/${q.n}` : `+${q.prize}`, go.x + go.w - 12 * u, go.y + go.h / 2 - (q.n > 1 ? 2 * u : 0), 13, { align: "right", color: ui.dark ? "#ffd98a" : "#7a5208", bold: 800 });
    if (next) this.nextButton(box(r.x + r.w - p - nw, tr.y, nw, rh + 3 * u));
    const b = go.y + go.h + p;
    return box(r.x + p, b, inner, r.y + r.h - b - p);
  }
  private nextButton(r: R) {
    const { ui } = this, { g } = ui;
    ui.button("next", r, this.wd("sleep"), () => { sim.nextDay(this.s); this.sheets.push({ is: "day" }); this.keep("level"); }, "plain", false, (x, y, z) => { g.beginPath(); g.arc(x, y, z * 0.4, 0.6, 5); g.arc(x + z * 0.2, y - z * 0.05, z * 0.32, 4.9, 0.9, true); g.closePath(); g.fillStyle = ui.dark ? "#ffe592" : "#7b5cc0"; g.fill(); });
  }
  private title(r: R, text: string, back: () => void): R {
    const { ui } = this, { u } = ui, p = 8 * u, h = Math.max(44, 42 * u);
    ui.button("back", box(r.x + p, r.y + p, h + 6, h), "", back, "quiet", false, this.arrow(-1));
    const mw = 88 * u, m = box(r.x + r.w - p - mw, r.y + p, mw, h), tw = Math.min(r.w - h - mw - p * 5, 240 * u), b = box(r.x + h + p * 2 + 6, r.y + p, tw, h);
    ui.round(b, 14 * u, ui.paper, ui.edge, 1.6);
    ui.text(text, b.x + b.w / 2, b.y + b.h / 2, 18, { title: true, bold: 800, max: b.w - 16 * u });
    ui.round(m, 14 * u, ui.paper, ui.edge, 1.6); this.price(this.s.money, m.x + m.w / 2, m.y + m.h / 2, 15);
    return box(r.x + p, r.y + h + p * 2, r.w - p * 2, r.h - h - p * 3);
  }

  /* The street */
  private drawStreet(r: R) {
    const { ui, s } = this, u = ui.u;
    sky(ui, r);
    const a = this.header(r), cols = ui.wide && a.w > a.h * 2.3 ? 4 : 2, rows = 4 / cols, gap = 12 * u;
    const ww = Math.min((a.w - gap * (cols - 1)) / cols, 360 * u), hh = Math.min((a.h - gap * (rows - 1) - 8 * u) / rows, ww * 1.2), x0 = a.x + (a.w - ww * cols - gap * (cols - 1)) / 2, y0 = a.y + 4 * u + (a.h - hh * rows - gap * (rows - 1)) / 2;
    SHOP_IDS.forEach((id, i) => { const d = SHOPS[id]; front(ui, `shop-${id}`, box(x0 + (i % cols) * (ww + gap), y0 + Math.floor(i / cols) * (hh + gap), ww, hh), say(this.l, d.name), d.hue, d.hue2, s.stock[id].filter((o) => !o.sold).slice(0, 2), () => this.go(id)); });
  }

  /* A shop */
  private drawShop(r: R, id: ShopId) {
    const { ui, s } = this, { g, u } = ui, d = SHOPS[id];
    inside(ui, r, d.hue, d.hue2, ui.wide ? 0.86 : 0.93);
    const a = this.title(r, say(this.l, d.name), () => this.go("street"));
    const keeper: Person = { skin: SHOP_IDS.indexOf(id) + 1, hair: [2, 0, 5, 4][SHOP_IDS.indexOf(id)]!, tint: [0, 1, 0, 2][SHOP_IDS.indexOf(id)]!, worn: { top: { kind: id === "sport" ? "track" : "shirt", color: (["pink", "blue", "purple", "green"] as const)[SHOP_IDS.indexOf(id)]! }, bottom: { kind: "jeans", color: "black" }, shoes: { kind: id === "sport" ? "sneakers" : "flats", color: "black" } } };
    let list: R;
    const pose = { t: ui.t, mood: "happy" as Mood, wave: ui.t % 6 < 2 };
    if (ui.wide) {
      const kw = a.w * 0.27, bh = Math.min(a.h * 0.3, 76 * u);
      ui.bubble(say(this.l, d.hello), box(a.x, a.y, kw, bh), "down", 13);
      person(g, keeper, a.x + kw / 2, a.y + a.h - 4 * u, a.h - bh - 16 * u, pose);
      list = box(a.x + kw + 10 * u, a.y - 44 * u, a.w - kw - 10 * u, a.h + 44 * u);
      list = box(list.x, a.y, list.w, a.h);
    } else {
      const kh = Math.min(a.h * 0.27, 170 * u), kw = kh * 0.5;
      person(g, keeper, a.x + kw * 0.75, a.y + kh, kh, pose);
      ui.bubble(say(this.l, d.hello), box(a.x + kw * 1.5, a.y + kh * 0.18, a.w - kw * 1.5, kh * 0.6), "left", 15);
      list = box(a.x, a.y + kh + 8 * u, a.w, a.h - kh - 8 * u);
    }
    ui.grid(6, list, 9 * u, 0.86).forEach((c, i) => {
      const o = s.stock[id][i]!;
      ui.card(c);
      const ps = 24 * u;
      goods(g, o, c.x + c.w / 2, c.y + (c.h - ps) / 2 + 3 * u, Math.min(c.w, c.h - ps) * 0.8);
      this.price(o.price, c.x + c.w / 2, c.y + c.h - ps / 2 - 4 * u, 16, o.price < o.was ? o.was : undefined, "#43292f");
      this.tag(c, o);
      if (o.sold) { g.globalAlpha = 0.6; ui.round(c, 16 * u, ui.tile); g.globalAlpha = 1; this.label(this.wd("soldOut"), c); return; }
      ui.ring(`offer-${i}`, c, 16 * u);
      ui.hit(`offer-${i}`, c, () => this.open({ is: "offer", o, from: null, said: null }));
    });
  }

  /** Cards in rows, with pages when there are too many. `cell` draws one. */
  private paged(id: string, n: number, r: R, want: number, ratio: number, cell: (i: number, c: R) => void) {
    const { ui } = this, { u } = ui, gap = 7 * u, cols = Math.max(2, Math.floor((r.w + gap) / (want + gap)));
    const cw = (r.w - gap * (cols - 1)) / cols, fit = (h: number) => Math.max(1, Math.floor((h + gap) / (Math.min(cw, want * 1.05) * ratio * 0.88 + gap)));
    const many = n > cols * fit(r.h), bs = Math.max(44, 40 * u), ah = many ? bs + 3 : 0, rows = fit(r.h - ah), per = cols * rows, pages = Math.max(1, Math.ceil(n / per));
    const at = Math.min(this.page[id] ?? 0, pages - 1), ch = Math.min(cw * ratio, (r.h - ah - gap * (rows - 1)) / rows);
    for (let i = at * per; i < Math.min(n, at * per + per); i++) { const k = i - at * per; cell(i, box(r.x + (k % cols) * (cw + gap), r.y + Math.floor(k / cols) * (ch + gap), cw, ch)); }
    if (!many) return;
    const y = r.y + r.h - bs, turn = (d: number) => () => { this.page[id] = (at + d + pages) % pages; this.hooks.sound("tap"); };
    ui.button(`${id}-prev`, box(r.x, y, bs * 1.35, bs), "", turn(-1), "plain", false, this.arrow(-1));
    ui.round(box(r.x + r.w / 2 - 34 * u, y + bs / 2 - 13 * u, 68 * u, 26 * u), 13 * u, ui.paper); ui.text(`${at + 1} / ${pages}`, r.x + r.w / 2, y + bs / 2, 14);
    ui.button(`${id}-next`, box(r.x + r.w - bs * 1.35, y, bs * 1.35, bs), "", turn(1), "plain", false, this.arrow(1));
  }
  private note(text: string, r: R) { const { ui } = this, u = ui.u, e = box(r.x, r.y, r.w, Math.min(r.h, 74 * u)); ui.round(e, 14 * u, ui.paper, ui.edge, 1.4); ui.para(text, e.x + e.w / 2, e.y + e.h / 2, e.w - 24 * u, 15, { color: ui.muted }); }

  /* The wardrobe */
  private drawWardrobe(r: R) {
    const { ui, s } = this, { g, u, t } = ui, p = 8 * u, bh = Math.max(44, 46 * u), wide = ui.wide;
    inside(ui, r, "#c9839b", "#fff0f2", wide ? 0.88 : 0.47);
    const a = this.header(r, false);
    const me = wide ? box(a.x, a.y, a.w * 0.34, a.h) : box(a.x, a.y, a.w, a.h * 0.45), rest = wide ? box(a.x + me.w + p, a.y, a.w - me.w - p, a.h) : box(a.x, a.y + me.h + p, a.w, a.h - me.h - p);
    const mw = Math.min(me.h * 0.62, me.w * 0.94), cx = wide ? me.x + me.w / 2 : me.x + me.w * 0.32, n = this.plan ? sim.stars(s, this.plan) : 0;
    // The open closet behind a tall mirror.
    ui.round(box(cx - mw / 2, me.y, mw, me.h), mw / 2, ui.dark ? "#6b5670" : "#d9eef5", "#c79a4a", 5 * u);
    person(g, this.me(), cx, me.y + me.h - 8 * u, me.h * 0.9, { t, mood: n === 3 ? "love" : "happy", wave: t % 7 < 1.6 });
    if (this.plan) { ui.round(box(cx - 38 * u, me.y + me.h - 20 * u, 76 * u, 24 * u), 12 * u, ui.paper, "#c79a4a", 2); this.stars(n, cx, me.y + me.h - 8 * u, 8.5 * u); }
    const ib = Math.max(44, 44 * u);
    ui.button("look", box(me.x, me.y, ib, ib), "", () => this.open({ is: "look" }), "quiet", false, (x, y, z) => { g.save(); g.beginPath(); g.arc(x, y, z * 0.62, 0, 7); g.clip(); person(g, { ...s.look, worn: {} }, x, y + z * 3.1, z * 4.1); g.restore(); });
    const bw = wide ? (rest.w - p * 2) / 3 : me.w * 0.4, at = (i: number) => wide ? box(rest.x + (bw + p) * i, rest.y + rest.h - bh, bw, bh) : box(me.x + me.w - bw, me.y + me.h - (bh + p) * (3 - i) + p, bw, bh);
    ui.button("surprise", at(0), this.wd("surprise"), () => { sim.surprise(s); this.burst("star", 10, cx, me.y + me.h * 0.4); this.keep("put"); }, "quiet");
    const fits = this.tab === "outfits";
    ui.button("outfits", at(1), this.wd("outfits"), () => { this.tab = fits ? "top" : "outfits"; this.page.ward = 0; this.hooks.sound("tap"); }, fits ? "good" : "plain");
    ui.button("out", at(2), this.plan ? say(this.l, PLACES[this.plan].name) : this.wd("out"), () => { if (this.plan) this.open({ is: "plan", p: this.plan }); else this.go("out"); }, "main");
    const body = wide ? box(rest.x, rest.y, rest.w, rest.h - bh - p) : rest, tw = body.w / TABS.length, th = Math.max(44, 46 * u);
    TABS.forEach((sl, i) => {
      const c = box(body.x + tw * i, body.y, tw, th), on = this.tab === sl;
      ui.round(inset(c, 1.5), 12 * u, on ? (ui.dark ? "#8a4560" : "#ffc6cf") : ui.paper, on ? "#e8506f" : ui.edge, on ? 2.6 : 1.4);
      goods(g, TAB_ART[sl], c.x + c.w / 2, c.y + c.h / 2, Math.min(c.w, c.h) * 0.66);
      ui.ring(`slot-${sl}`, c, 12 * u);
      ui.hit(`slot-${sl}`, c, () => { this.tab = sl; this.page.ward = 0; this.hooks.sound("tap"); });
    });
    const lr = box(body.x, body.y + th + p, body.w, body.h - th - p);
    if (this.tab === "outfits") { this.drawOutfits(lr); return; }
    const list = s.items.filter((i) => kind(i.kind).slot === this.tab).reverse();
    if (!list.length) this.note(this.wd("nothing"), lr);
    this.paged("ward", list.length, lr, 80 * u, 1.1, (n, c) => {
      const it = list[n]!;
      ui.card(c, Object.values(s.worn).includes(it.id));
      goods(g, it, c.x + c.w / 2, c.y + c.h / 2, Math.min(c.w, c.h) * 0.76);
      this.tag(c, it);
      ui.ring(`ward-${it.id}`, c, 16 * u);
      ui.hit(`ward-${it.id}`, c, () => { sim.wear(s, it.id); this.keep("put"); });
    });
  }
  private drawOutfits(r: R) {
    const { ui, s } = this, { g, u } = ui;
    ui.grid(s.outfits.length, r, 7 * u, 0.8).forEach((c, i) => {
      const o = s.outfits[i];
      ui.card(c);
      if (o) this.pic(`fit ${JSON.stringify([o, s.look])}`, inset(c, 4 * u), (q, b) => person(q, this.me(undefined, o), b.w / 2 + b.x, b.y + b.h - 2 * u, Math.min(b.h * 0.93, b.w * 2), { mood: "happy" }));
      else { const x = c.x + c.w / 2, y = c.y + c.h * 0.36, z = Math.min(c.w, c.h) * 0.13; g.strokeStyle = "#c8304f"; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(x - z, y); g.lineTo(x + z, y); g.moveTo(x, y - z); g.lineTo(x, y + z); g.stroke(); ui.para(this.wd("saveOutfit"), x, c.y + c.h * 0.74, c.w - 10 * u, 12, { color: "#7d6167" }); }
      ui.ring(`fit-${i}`, c, 16 * u);
      ui.hit(`fit-${i}`, c, () => { if (o) this.open({ is: "outfit", at: i }); else { sim.keepOutfit(s, i); this.say(this.wd("savedOutfit")); this.keep("win"); } });
    });
  }

  /* Places to go */
  private drawOut(r: R) {
    const { ui, s } = this, { g, u } = ui, p = 8 * u, h = Math.max(48, 48 * u), nw = Math.max(102, 96 * u), lv = sim.level(s), next = LEVELS[lv];
    sky(ui, r);
    const b = box(r.x + p, r.y + p, r.w - p * 3 - nw, h);
    ui.round(b, 14 * u, ui.paper, ui.edge, 1.6);
    heart(g, b.x + 20 * u, b.y + h * 0.4, 9 * u, "#ef6f8b", "#a82a48");
    ui.text(this.wd("level", lv), b.x + 36 * u, b.y + h * 0.36, 15, { align: "left", bold: 800, max: b.w * 0.54 - 40 * u });
    ui.text(next === undefined ? this.wd("maxLevel") : this.wd("hearts", next - s.hearts), b.x + b.w - 12 * u, b.y + h * 0.36, 12.5, { align: "right", color: ui.muted, max: b.w * 0.46 - 12 * u });
    ui.bar(box(b.x + 12 * u, b.y + h * 0.7, b.w - 24 * u, 7 * u), next === undefined ? 1 : (s.hearts - LEVELS[lv - 1]!) / (next - LEVELS[lv - 1]!));
    this.nextButton(box(r.x + r.w - p - nw, b.y, nw, h + 3 * u));
    ui.grid(PLACE_IDS.length, box(r.x + p, b.y + h + p * 1.5, r.w - p * 2, r.h - h - p * 3.5), 9 * u, 1.1).forEach((c, i) => {
      const id = PLACE_IDS[i]!, d = PLACES[id], open = sim.isOpen(s, id), lh = 26 * u, w = inset(c, 5 * u);
      ui.card(c);
      this.window(`place ${id}`, w, 12 * u, (q, x) => scene(q, id, x, 1));
      if (!open) { ui.round(w, 12 * u, "rgba(40,16,28,.6)"); this.lock(w.x + w.w / 2, w.y + (w.h - lh) * 0.42, 13 * u); ui.text(this.wd("opensAt", d.from), w.x + w.w / 2, w.y + (w.h - lh) * 0.42 + 27 * u, 13, { color: "#fffaf3", max: w.w - 8 }); }
      const nb = box(w.x, w.y + w.h - lh, w.w, lh);
      ui.round(nb, 10 * u, "#fffaf3"); ui.text(say(this.l, d.name), nb.x + nb.w / 2, nb.y + lh / 2, 14, { color: "#43292f", bold: 800, max: nb.w - 10 });
      if (open) { const y = w.y + 13 * u; ui.round(box(w.x + w.w / 2 - 31 * u, y - 10 * u, 62 * u, 20 * u), 10 * u, "rgba(255,250,243,.88)"); this.stars(s.today[id] ?? 0, w.x + w.w / 2, y, 7.5 * u); }
      ui.ring(`go-${id}`, c, 16 * u);
      ui.hit(`go-${id}`, c, () => { if (open) { this.plan = id; this.open({ is: "plan", p: id }); } else { this.say(`${this.wd("opensAt", d.from)}. ${next === undefined ? "" : this.wd("hearts", LEVELS[d.from - 1]! - s.hearts)}`); this.hooks.sound("no"); } });
    });
  }
  private lock(x: number, y: number, z: number) { const { g } = this.ui; g.strokeStyle = "#fffaf3"; g.lineWidth = z * 0.28; g.beginPath(); g.arc(x, y - z * 0.3, z * 0.48, Math.PI, 0); g.lineTo(x + z * 0.48, y); g.moveTo(x - z * 0.48, y - z * 0.3); g.lineTo(x - z * 0.48, y); g.stroke(); this.ui.round(box(x - z * 0.8, y - z * 0.1, z * 1.6, z * 1.2), z * 0.25, GOLD, GOLD_EDGE, 1.6); }
  private depart(p: PlaceId) {
    const got = sim.visit(this.s, p);
    this.trip = { p, since: this.ui.t, ...got, how: { selfie: false, pose: 0, mood: 0, friend: 0 }, pals: [1, 2, 3].map(() => 1 + Math.floor(Math.random() * 9999)), pal: 0, flash: -9 };
    this.sheets = []; this.plan = null; this.ui.focus = null;
    this.hooks.live(this.wd(`star${got.stars as 0 | 1 | 2 | 3}`));
    this.burst("heart", got.hearts * 5, this.ui.w / 2, this.ui.h * 0.3);
    this.keep(got.stars === 3 ? "win" : "put");
  }
  private drawTrip(v: Trip, r: R) {
    const { ui, s } = this, { g, u, t, wide } = ui, p = 8 * u, bh = Math.max(44, 46 * u), side = 176 * u, on = t - v.since;
    const pic = wide ? box(0, 0, r.w - side, r.h) : box(0, 0, r.w, r.h - bh * 2.2 - p * 3), c = wide ? box(pic.w, 0, side, r.h) : box(0, pic.h, r.w, r.h - pic.h);
    const walk = this.still ? 1 : Math.min(1, on / 1.3);
    shot(g, v.p, pic, this.me(), walk < 1 ? { ...v.how, selfie: false, pose: 0 } : v.how, t, 1 - (1 - walk) ** 2);
    g.fillStyle = ui.paper; g.fillRect(c.x, c.y, c.w, c.h);
    if (on > 1 && on < 5.5 && v.flash < 0) {
      const w = Math.min(pic.w - p * 2, 330 * u), h = 76 * u, b = box(pic.x + (pic.w - w) / 2, pic.y + p, w, h);
      ui.round(b, 18 * u, ui.paper, ui.edge, 2);
      this.stars(v.stars, b.x + b.w / 2 - (v.hearts ? 52 * u : 0), b.y + 20 * u, 11 * u);
      if (v.hearts) ui.text(this.wd("gotHearts", v.hearts), b.x + b.w / 2 + 48 * u, b.y + 20 * u, 14, { bold: 800, color: ui.dark ? "#ffd0da" : "#a82a48", max: w / 2 - 30 * u });
      ui.para(this.wd(`star${v.stars as 0 | 1 | 2 | 3}`), b.x + b.w / 2, b.y + 51 * u, w - 20 * u, 15);
    } else {
      const w = 128 * u, b = box(pic.x + p, pic.y + p, w, 28 * u);
      ui.round(b, 14 * u, "rgba(255,250,243,.9)"); ui.text(say(this.l, PLACES[v.p].name), b.x + 10 * u, b.y + b.h / 2, 13, { align: "left", color: "#43292f", bold: 800, max: w - 68 * u }); this.stars(v.stars, b.x + w - 28 * u, b.y + b.h / 2, 7 * u);
    }
    const fl = t - v.flash;
    if (fl >= 0 && fl < 0.35 && !this.still) { g.fillStyle = `rgba(255,255,255,${0.9 * (1 - fl / 0.35)})`; g.fillRect(pic.x, pic.y, pic.w, pic.h); }
    const cols = wide ? 2 : 4, gap = 7 * u, sw = (c.w - p * 2 - gap * (cols - 1)) / cols, rows = wide ? 4 : 2.2, rh = wide ? Math.min(64 * u, (c.h - p * 2 - gap * 3) / rows) : bh;
    const top = wide ? c.y + (c.h - rh * 4 - gap * 3) / 2 : c.y + p, cell = (i: number) => box(c.x + p + (i % cols) * (sw + gap), top + Math.floor(i / cols) * (rh + gap), sw, rh);
    const set = (f: () => void) => () => { f(); this.hooks.sound("tap"); };
    ui.button("pose", cell(0), this.wd("pose"), set(() => { v.how.pose = (v.how.pose + 1) % POSES.length; v.how.selfie = false; }), "plain");
    ui.button("face", cell(1), this.wd("face"), set(() => { v.how.mood = (v.how.mood + 1) % MOODS.length; }), "plain");
    ui.button("friend", cell(2), this.wd("friend"), set(() => { v.pal = (v.pal + 1) % 4; v.how.friend = v.pal ? v.pals[v.pal - 1]! : 0; }), v.pal ? "good" : "plain");
    ui.button("selfie", cell(3), this.wd(v.how.selfie ? "full" : "selfie"), set(() => { v.how.selfie = !v.how.selfie; }), "plain");
    const y2 = top + (rh + gap) * (wide ? 2 : 1), hw = (c.w - p * 2 - gap) * 0.34;
    const camera = (x: number, y: number, z: number) => { ui.round(box(x - z * 0.5, y - z * 0.3, z, z * 0.72), z * 0.14, "#ffffff"); ui.round(box(x - z * 0.2, y - z * 0.44, z * 0.4, z * 0.2), z * 0.06, "#ffffff"); g.beginPath(); g.arc(x, y + z * 0.06, z * 0.21, 0, 7); g.fillStyle = "#e8506f"; g.fill(); };
    ui.button("home", wide ? box(c.x + p, y2 + rh + gap, c.w - p * 2, rh) : box(c.x + p, y2, hw, bh * 1.2), this.wd("home"), () => { this.trip = null; this.go("out"); if (v.up) { this.sheets.push({ is: "level", n: v.up }); this.burst("star", 24, ui.w / 2, ui.h * 0.35); this.hooks.sound("level"); } }, "quiet");
    ui.button("snap", wide ? box(c.x + p, y2, c.w - p * 2, rh) : box(c.x + p + hw + gap, y2, c.w - p * 2 - hw - gap, bh * 1.2), this.wd("snap"), () => {
      const x = sim.snap(s, v.p, v.how);
      if (!x) { this.say(this.wd("albumFull"), 3); this.hooks.sound("no"); return; }
      v.flash = t; this.sheets.push({ is: "photo", id: x.id, fresh: true, sure: false }); this.hooks.live(this.wd("kept")); this.keep("win");
    }, "main", false, camera);
  }

  /* The album */
  /** One picture in a white frame, with where and when it was. */
  private print(x: sim.Photo, c: R) {
    const { ui } = this, { u } = ui, big = c.w > 200 * u, cap = Math.max(big ? 40 * u : 24 * u, c.h * 0.13), e = Math.max(5 * u, c.w * 0.045);
    ui.round(box(c.x + 1, c.y + 3 * u, c.w, c.h), 6 * u, "rgba(40,16,28,.25)"); ui.round(c, 6 * u, "#fffdf8", "#dfcfc4", 1.2);
    this.window(`photo ${x.id}`, box(c.x + e, c.y + e, c.w - e * 2, c.h - cap - e), 3 * u, (q, b) => photoShot(q, x, b));
    const y = c.y + c.h - cap / 2, l = c.x + e + 2 * u;
    if (big) { ui.text(say(this.l, PLACES[x.place].name), l, y, 17, { align: "left", color: "#43292f", title: true, bold: 800, max: c.w * 0.4 }); ui.text(this.wd("day", x.day), c.x + c.w - e - 2 * u, y, 13, { align: "right", color: "#7d6167" }); this.stars(x.stars, c.x + c.w * 0.62, y, 7 * u); }
    else ui.text(say(this.l, PLACES[x.place].name), c.x + c.w / 2, y, 12, { color: "#43292f", max: c.w - 8 });
  }
  private drawAlbum(r: R) {
    const { ui, s } = this, { u } = ui, p = 10 * u, h = Math.max(44, 42 * u), n = s.photos.length;
    inside(ui, r, "#c98a4a", "#fff4e2", 1);
    const b = box(r.x + p, r.y + p, Math.min(r.w - p * 2, 230 * u), h);
    ui.round(b, 14 * u, ui.paper, ui.edge, 1.6);
    ui.text(n ? `${this.wd("album")}  ${n}` : this.wd("album"), b.x + b.w / 2, b.y + h / 2, 18, { title: true, bold: 800 });
    const a = box(r.x + p, b.y + h + p, r.w - p * 2, r.h - h - p * 3);
    if (!n) { this.note(this.wd("albumEmpty"), a); ui.button("out", box(a.x + a.w / 2 - 90 * u, a.y + 90 * u, 180 * u, Math.max(46, 48 * u)), this.wd("out"), () => this.go("out")); return; }
    this.paged("album", n, a, 132 * u, 1.24, (i, c) => { const x = s.photos[n - 1 - i]!; this.print(x, c); ui.ring(`photo-${x.id}`, c, 6 * u); ui.hit(`photo-${x.id}`, c, () => this.open({ is: "photo", id: x.id, fresh: false, sure: false })); });
  }

  private drawSheet(x: Sheet) {
    const { ui, s } = this, { g, u, t } = ui, wide = ui.wide, p = 14 * u, bh = Math.max(46, 48 * u);
    const row = (r: R, n: number, i: number) => { const w = (r.w - p * 2 - 10 * u * (n - 1)) / n; return box(r.x + p + i * (w + 10 * u), r.y + r.h - bh - p * 0.8, w, bh); };
    const head = (r: R, text: string, size = 22) => ui.text(text, r.x + r.w / 2, r.y + 30 * u, size, { title: true, bold: 800, max: r.w - 100 });
    if (x.is === "offer") {
      const o = x.o, k = kind(o.kind), r = ui.sheet(wide ? 520 : 350, wide ? 305 : 430);
      const fig = box(r.x + p, r.y + p, r.w * 0.44, r.h - bh - p * 2.6);
      ui.round(fig, 18 * u, ui.tile);
      person(g, this.me(o), fig.x + fig.w / 2, fig.y + fig.h - 8 * u, Math.min(fig.h * 0.94, fig.w * 2.2), { t, mood: x.said === "deal2" || x.said === "deal1" ? "love" : "happy" });
      const c = box(fig.x + fig.w + p, fig.y + 40 * u, r.x + r.w - fig.x - fig.w - p * 2, fig.h - 40 * u), mx = c.x + c.w / 2;
      const nh = ui.para(fullName(this.l, o), mx, c.y + 22 * u, c.w, 19, { bold: 800, title: true });
      let y = c.y + 22 * u + nh / 2 + 14 * u;
      ui.text(k.styles.map((q) => say(this.l, STYLES[q])).join(" · "), mx, y, 14, { color: ui.muted, max: c.w });
      if (sim.trendy(s, o)) { y += 24 * u; star(g, mx - 40 * u, y, 8 * u, "#f6c445", "#a3700f", 1.6); ui.text(this.wd("today"), mx + 8 * u, y, 13, { color: ui.dark ? "#ffd98a" : "#7a5208", max: c.w - 30 * u }); }
      y += 34 * u;
      this.price(o.price, mx, y, 25, o.price < o.was ? o.was : undefined);
      const left = c.y + c.h - y - 20 * u;
      if (x.from !== null) {
        const at = 0.5 - 0.5 * Math.cos((t - x.from) * 3.4), br = box(c.x, y + 20 * u + left * 0.55, c.w, 22 * u);
        ui.para(this.wd("haggleHow"), mx, y + 20 * u + left * 0.24, c.w, 13, { color: ui.muted });
        ui.round(br, 11 * u, "#f3b7a8"); ui.round(box(br.x + br.w * 0.3, br.y, br.w * 0.4, br.h), 4, "#f9d977"); ui.round(box(br.x + br.w * 0.43, br.y, br.w * 0.14, br.h), 4, "#58b368"); ui.round(br, 11 * u, undefined, "#8a5630", 2);
        const px = br.x + br.w * at; ui.round(box(px - 4 * u, br.y - 6 * u, 8 * u, br.h + 12 * u), 4 * u, "#43292f", "#fffaf3", 2);
        ui.button("stop", row(r, 1, 0), this.wd("stop"), () => {
          const how = sim.haggle(s, o, at); x.from = null; x.said = (["deal0", "deal1", "deal2"] as const)[how];
          this.hooks.live(this.wd(x.said)); if (how) this.burst("star", 12, mx, y); this.keep(how ? "win" : "no");
        });
      } else {
        if (x.said) ui.para(this.wd(x.said), mx, y + 20 * u + left / 2, c.w, 15, { bold: 800, color: ui.dark ? "#ffd0da" : "#a82a48" });
        else if (s.money < o.price) ui.para(this.wd("poor"), mx, y + 20 * u + left / 2, c.w, 13, { color: ui.muted });
        ui.button("haggle", row(r, 2, 0), this.wd("haggle"), () => { x.from = t; this.ui.focus = null; this.hooks.sound("tap"); }, "plain", o.tried);
        ui.button("buy", row(r, 2, 1), this.wd("buy"), () => {
          const i = sim.buy(s, o);
          if (!i) { this.say(this.wd("poor")); this.hooks.sound("no"); return; }
          this.shut(); this.open({ is: "got", id: i.id }); this.burst("star", 18, ui.w / 2, ui.h * 0.4); this.keep("coin");
        }, "main", s.money < o.price);
        // A greyed button must not keep its action.
        if (o.tried) ui.hits = ui.hits.filter((h) => h.id !== "haggle");
      }
      ui.closeButton(r, () => this.shut());
    } else if (x.is === "got") {
      const i = sim.item(s, x.id)!, r = ui.sheet(320, wide ? 280 : 340);
      head(r, this.wd("bought"), 24);
      const a = box(r.x, r.y + 52 * u, r.w, r.h - 52 * u - bh - 44 * u);
      this.plate(a);
      goods(g, i, a.x + a.w / 2, a.y + a.h / 2 + Math.sin(t * 3) * 3 * u, Math.min(a.w, a.h) * 0.84);
      ui.text(fullName(this.l, i), a.x + a.w / 2, a.y + a.h + 14 * u, 16, { max: r.w - 24 * u });
      ui.button("close", row(r, 2, 0), this.wd("keep"), () => this.shut(), "plain");
      ui.button("use", row(r, 2, 1), this.wd("wearNow"), () => { this.shut(); if (s.worn[kind(i.kind).slot] !== i.id) sim.wear(s, i.id); this.keep("put"); });
    } else if (x.is === "day") {
      const r = ui.sheet(wide ? 470 : 340, wide ? 290 : 420), first = s.day === 1, fig = wide ? box(r.x + p, r.y + p, r.w * 0.34, r.h - p * 2) : box(r.x + r.w * 0.3, r.y + 58 * u, r.w * 0.4, r.h * 0.36);
      ui.round(fig, 18 * u, ui.tile);
      person(g, this.me(), fig.x + fig.w / 2, fig.y + fig.h - 8 * u, Math.min(fig.h * 0.94, fig.w * 2), { t, mood: "happy", as: first ? POSES[6]! : POSES[1]! });
      const c = wide ? box(fig.x + fig.w + p, r.y + p, r.w - fig.w - p * 3, r.h - p * 2 - bh) : box(r.x + p, r.y + p, r.w - p * 2, r.h - p * 2 - bh), cx = c.x + c.w / 2;
      const th = ui.para(this.wd(first ? "welcome" : "morning"), cx, c.y + (wide ? 34 : 16) * u, c.w, wide || !first ? 23 : 20, { title: true, bold: 800 });
      const y0 = wide ? c.y + 34 * u + th / 2 : fig.y + fig.h, left = c.y + c.h - y0, c0 = COLORS[s.trend.color];
      const lines = first ? [this.wd("welcomeSub")] : [`${this.wd("day", s.day)}   ${this.wd("pocket", sim.pocket(s))}`, this.wd("newStock")];
      lines.push(`${this.wd("today")}  ${say(this.l, c0.name)} · ${say(this.l, STYLES[s.trend.style])}`);
      lines.forEach((w, i) => { const y = y0 + (left * (i + (first && !i ? 0.62 : first ? 0.68 : 0.5))) / lines.length; if (i === lines.length - 1) { ui.text(w, cx + 10 * u, y, 14, { max: c.w - 44 * u }); star(g, cx - 6 * u - g.measureText(w).width / 2, y, 9 * u, GOLD, GOLD_EDGE, 1.6); } else ui.para(w, cx, y, c.w, 15, { bold: i || first ? 700 : 800, color: i || first ? ui.muted : ui.ink }); });
      const shut = (v?: View) => { s.news = false; this.shut(); if (v) this.view = v; this.keep("tap"); }, foot = wide ? box(c.x - p, r.y, c.w + p * 2, r.h) : r;
      if (first) ui.button("ok", row(foot, 1, 0), this.wd("toShops"), () => shut("street"));
      else { ui.button("close", row(foot, 2, 0), this.wd("done"), () => shut(), "plain"); ui.button("ok", row(foot, 2, 1), this.wd("toShops"), () => shut("street")); }
    } else if (x.is === "outfit") {
      const o = s.outfits[x.at];
      if (!o) { this.shut(); return; }
      const r = ui.sheet(300, wide ? 300 : 410), a = box(r.x + p, r.y + 52 * u, r.w - p * 2, r.h - 52 * u - bh - p * 1.8);
      head(r, this.wd("myOutfit", x.at + 1));
      ui.round(a, 18 * u, ui.tile);
      person(g, this.me(undefined, o), a.x + a.w / 2, a.y + a.h - 8 * u, Math.min(a.h * 0.93, a.w * 2), { t, mood: "happy" });
      ui.button("drop", row(r, 2, 0), this.wd("dropOutfit"), () => { s.outfits[x.at] = null; this.shut(); this.keep("put"); }, "plain");
      ui.button("use", row(r, 2, 1), this.wd("wearOutfit"), () => { sim.wearOutfit(s, x.at); this.shut(); this.keep("put"); });
      ui.closeButton(r, () => this.shut());
    } else if (x.is === "plan") {
      const d = PLACES[x.p], r = ui.sheet(wide ? 560 : 350, wide ? 300 : 500), top = Math.max(50, 50 * u), list = sim.wishes(s, x.p);
      const a = wide ? box(r.x + p, r.y + p, r.w * 0.42, r.h - p * 2) : box(r.x + p, r.y + top, r.w - p * 2, (r.h - top - bh - p * 2) * 0.52);
      g.save(); g.beginPath(); g.roundRect(a.x, a.y, a.w, a.h, 16 * u); g.clip(); shot(g, x.p, a, this.me(), { selfie: false, pose: 0, mood: 0, friend: 0 }, t); g.restore();
      const c = wide ? box(a.x + a.w + p, r.y + top, r.w - a.w - p * 3, r.h - top - bh - p * 1.4) : box(r.x + p, a.y + a.h + 4 * u, r.w - p * 2, r.y + r.h - bh - p * 1.3 - a.y - a.h - 4 * u);
      ui.text(say(this.l, d.name), wide ? c.x : r.x + p, r.y + 28 * u, 22, { title: true, bold: 800, align: "left", max: (wide ? c.w : r.w - p) - 50 * u });
      list.forEach((q, i) => { const y = c.y + (c.h * (i + 0.5)) / 3; star(g, c.x + 14 * u, y, 12 * u, q.done ? GOLD : "#e6d8d0", q.done ? GOLD_EDGE : "#a08c86", 1.8); const tx = c.x + 34 * u, tw = c.w - 36 * u, ls = ui.lines(wishText(this.l, x.p, i) + (i || q.done ? "" : ` (${q.have}/${sim.NEED})`), tw, 14.5), st = 18 * u; ls.forEach((w, k) => ui.text(w, tx, y + (k - (ls.length - 1) / 2) * st, 14.5, { align: "left", max: tw, color: q.done ? (ui.dark ? "#a8e6bd" : "#1d6a40") : ui.ink })); });
      const foot = wide ? box(c.x - p, r.y, c.w + p * 2, r.h) : r;
      ui.button("change", row(foot, 2, 0), this.wd("change"), () => { this.sheets = []; this.go("wardrobe"); }, "plain");
      ui.button("go", row(foot, 2, 1), this.wd("go"), () => this.depart(x.p));
      ui.closeButton(r, () => { this.plan = null; this.shut(); });
    } else if (x.is === "photo") {
      const f = s.photos.find((q) => q.id === x.id);
      if (!f) { this.shut(); return; }
      const r = ui.sheet(wide ? 470 : 340, wide ? 310 : 480);
      const mh = wide ? r.h - p * 2 : r.h - bh - p * 3.4 - 30 * u, mw = wide ? r.w * 0.5 : r.w - 80 * u, ph = Math.min(mh, mw * 1.24), pw = ph / 1.24;
      const a = wide ? box(r.x + p, r.y + (r.h - ph) / 2, pw, ph) : box(r.x + (r.w - pw) / 2, r.y + 44 * u + (mh - ph) / 2, pw, ph);
      this.print(f, a);
      const c = wide ? box(a.x + a.w, r.y, r.x + r.w - a.x - a.w, r.h) : r, b = (i: number) => wide ? box(c.x + p, c.y + c.h - p - (bh + 8 * u) * (2 - i), c.w - p * 2, bh) : row(r, 2, i);
      const title = this.wd(x.sure ? "binSure" : x.fresh ? "kept" : "album");
      if (wide) ui.para(title, c.x + c.w / 2, c.y + Math.max(80 * u, 74), c.w - p * 2, 19, { title: true, bold: 800 }); else ui.text(title, r.x + p, r.y + 26 * u, 20, { title: true, bold: 800, align: "left", max: r.w - 80 });
      if (x.fresh) {
        ui.button("album", b(0), this.wd("toAlbum"), () => { const up = this.trip?.up; this.trip = null; this.sheets = up ? [{ is: "level", n: up }] : []; this.go("album"); }, "plain");
        ui.button("again", b(1), this.wd("again"), () => this.shut());
        ui.closeButton(r, () => this.shut());
      } else {
        ui.button("bin", b(0), this.wd("bin"), () => { if (!x.sure) { x.sure = true; this.hooks.sound("no"); return; } s.photos = s.photos.filter((q) => q !== f); this.shut(); this.keep("put"); }, x.sure ? "main" : "plain");
        if (x.sure) ui.button("keep", b(1), this.wd("keepIt"), () => { x.sure = false; this.hooks.sound("tap"); }, "plain");
        else ui.button("wear", b(1), this.wd("wearAgain"), () => { sim.wearPhoto(s, f); this.shut(); this.view = "wardrobe"; this.keep("put"); });
        ui.closeButton(r, () => this.shut());
      }
    } else if (x.is === "level") {
      const r = ui.sheet(340, 300);
      ui.text(this.wd("lvUp", x.n), r.x + r.w / 2, r.y + 36 * u, 26, { title: true, bold: 800, color: ui.dark ? "#ffd0da" : "#a82a48", max: r.w - 30 * u });
      const news = [this.wd("lvPocket", sim.pocket(s)), ...PLACE_IDS.filter((q) => PLACES[q].from === x.n).map((q) => this.wd("lvPlace", say(this.l, PLACES[q].name)))];
      if (x.n <= 3) news.push(this.wd("lvTier"));
      const st = (r.h - 70 * u - bh - p) / 3;
      news.forEach((w, i) => { const y = r.y + 66 * u + st * (i + 0.5); star(g, r.x + 30 * u, y, 10 * u, GOLD, GOLD_EDGE); ui.text(w, r.x + 48 * u, y, 15, { align: "left", max: r.w - 62 * u }); });
      ui.button("close", row(r, 1, 0), this.wd("done"), () => this.shut());
    } else {
      const r = ui.sheet(wide ? 500 : 350, wide ? 300 : 440), fig = wide ? box(r.x + p, r.y + p, r.w * 0.36, r.h - p * 2) : box(r.x + r.w * 0.22, r.y + p, r.w * 0.5, r.h * 0.44);
      ui.round(fig, 18 * u, ui.tile);
      person(g, this.me(), fig.x + fig.w / 2, fig.y + fig.h - 8 * u, Math.min(fig.h * 0.94, fig.w * 2), { t, mood: "happy", wave: true });
      const c = wide ? box(fig.x + fig.w + p, r.y + Math.max(54, 50 * u), r.w - fig.w - p * 3, r.h - Math.max(54, 50 * u) - 8 * u) : box(r.x + p, fig.y + fig.h + 10 * u, r.w - p * 2, r.y + r.h - fig.y - fig.h - 20 * u);
      ([["skin", SKINS.length], ["hair", HAIRS], ["tint", TINTS.length]] as const).forEach(([k, n], i) => {
        const y = c.y + (c.h / 3) * i, h = Math.max(44, Math.min(c.h / 3 - 4 * u, 52 * u)), bw = 64 * u;
        const turn = (d: number) => () => { s.look[k] = (s.look[k] + d + n) % n; this.keep("tap"); };
        ui.button(`${k}-prev`, box(c.x, y, bw, h), "", turn(-1), "plain", false, this.arrow(-1));
        ui.text(`${this.wd(k)}  ${s.look[k] + 1}/${n}`, c.x + c.w / 2, y + h / 2, 16, { max: c.w - bw * 2 - 10 });
        ui.button(`${k}-next`, box(c.x + c.w - bw, y, bw, h), "", turn(1), "plain", false, this.arrow(1));
      });
      ui.closeButton(r, () => this.shut());
    }
  }
}
