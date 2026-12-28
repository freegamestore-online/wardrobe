// The rules. Nothing here draws or touches the page, so tests can play whole weeks.
import {
  ALBUM, COLOR_IDS, type ColorId, KIND_IDS, type KindId, kind, LEVELS, OUTFITS, PLACE_IDS, PLACES, type PlaceId, POCKET, SHOP_IDS, type ShopId, shopOf,
  type Slot, SLOTS, STYLE_IDS, type StyleId, WAS, MOODS, type MoodId, POSES, type PoseId,
} from "./data";
import { FACES, friend, fromDrawn, type Looks, sound } from "./people";

export interface Item { id: number; kind: KindId; color: ColorId }
export interface Offer { kind: KindId; color: ColorId; price: number; was: number; tried: boolean; sold: boolean }
export type Worn = Partial<Record<Slot, number>>;
/** How a picture is set up. */
export interface Setup { selfie: boolean; pose: PoseId; mood: MoodId; friend: string | null }
/** A picture is kept as what is in it, not as pixels, so it stays small and sharp. */
export interface Photo extends Setup { id: number; place: PlaceId; day: number; stars: number; look: Looks; worn: Partial<Record<Slot, { kind: KindId; color: ColorId }>> }
export interface Counts { bought: number; deals: number; trips: number; snaps: number; perfect: number }
export interface Save {
  v: 2; seed: number; money: number; day: number; next: number; items: Item[]; worn: Worn; outfits: (Worn | null)[];
  stock: Record<ShopId, Offer[]>; trend: { color: ColorId; style: StyleId }; hearts: number;
  /** Stars from each place today, and the best ever. */
  today: Partial<Record<PlaceId, number>>; best: Partial<Record<PlaceId, number>>;
  photos: Photo[]; quest: number; look: Looks; seen: KindId[]; news: boolean; n: Counts;
}

export function rnd(s: { seed: number }): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = <T>(s: { seed: number }, list: readonly T[]): T => list[Math.floor(rnd(s) * list.length)]!;
const between = (s: { seed: number }, a: number, b: number) => a + rnd(s) * (b - a);

export const level = (s: Save) => LEVELS.filter((n) => s.hearts >= n).length;
/** How many hearts the next level still needs, and how far along that is. */
export function nextLevel(s: Save): { left: number; part: number } | null {
  const from = LEVELS[level(s) - 1]!, to = LEVELS[level(s)];
  return to === undefined ? null : { left: to - s.hearts, part: (s.hearts - from) / (to - from) };
}
export const pocket = (s: Save) => POCKET[level(s) - 1]!;
export const isOpen = (s: Save, p: PlaceId) => level(s) >= PLACES[p].from;
export const trendy = (s: Save, i: { kind: KindId; color: ColorId }) => i.color === s.trend.color || kind(i.kind).styles.includes(s.trend.style);
export const item = (s: Save, id: number | null | undefined) => s.items.find((i) => i.id === id);
export const wearing = (s: Save, w: Worn = s.worn) => Object.values(w).flatMap((id) => item(s, id) ?? []);

export function newSave(seed = (Date.now() ^ (Math.random() * 1e9)) | 0): Save {
  const s: Save = {
    v: 2, seed, money: POCKET[0]!, day: 1, next: 1, items: [], worn: {}, outfits: Array(OUTFITS).fill(null), stock: {} as Save["stock"],
    trend: { color: "pink", style: "cute" }, hearts: 0, today: {}, best: {}, photos: [], quest: 0, look: FACES[0]!, seen: [], news: true,
    n: { bought: 0, deals: 0, trips: 0, snaps: 0, perfect: 0 },
  };
  // Everyone needs something to wear on day one.
  s.worn = { top: add(s, "tee", "white").id, bottom: add(s, "shorts", "blue").id, shoes: add(s, "walkers", "white").id };
  restock(s);
  return s;
}

/** Reads a stored game and repairs anything a later version may have changed. */
export function load(text: string | null): Save | null {
  if (!text) return null;
  try {
    const raw = JSON.parse(text) as Omit<Save, "v"> & { v: number }, drawn = raw.v === 1;
    if ((!drawn && raw.v !== 2) || !Array.isArray(raw.items) || typeof raw.money !== "number") return null;
    const s: Save = { ...newSave(raw.seed), ...raw, v: 2 };
    // Things and looks from the drawn version become the nearest real ones.
    const now = <T extends { kind: KindId }>(i: T): T => ({ ...i, kind: WAS[i.kind] ?? i.kind });
    s.items = s.items.map(now);
    s.seen = [...new Set(s.seen.map((x) => WAS[x] ?? x))].filter((x) => KIND_IDS.includes(x));
    s.look = drawn ? fromDrawn(raw.look as object) : sound(raw.look);
    const real = (i: { kind: KindId; color: ColorId } | undefined) => !!i && KIND_IDS.includes(i.kind) && COLOR_IDS.includes(i.color);
    s.items = s.items.filter(real);
    const tidy = (w: Worn | null) => (w ? (Object.fromEntries(Object.entries(w).filter(([, id]) => s.items.some((i) => i.id === id))) as Worn) : null);
    s.worn = slots(s, tidy(s.worn)!);
    s.outfits = Array.from({ length: OUTFITS }, (_, i) => { const o = tidy(s.outfits[i] ?? null); return o && slots(s, o); });
    s.photos = s.photos.map((p) => ({
      ...p, look: sound(p.look), worn: Object.fromEntries(Object.values(p.worn).map((t) => { const x = now(t); return [real(x) ? kind(x.kind).slot : "", x]; })),
      pose: POSES.includes(p.pose) ? p.pose : "easy" as const, mood: MOODS.includes(p.mood) ? p.mood : "smile" as const, friend: friend(p.friend)?.id ?? null,
    })).filter((p) => PLACE_IDS.includes(p.place) && Object.values(p.worn).every(real));
    s.n = { ...newSave(1).n, ...raw.n };
    if (drawn || SHOP_IDS.some((x) => !s.stock[x]?.every(real))) restock(s);
    return s;
  } catch {
    return null;
  }
}

/** A thing can have moved to another slot since it was put on. */
function slots(s: Save, w: Worn): Worn {
  const out: Worn = {};
  for (const id of Object.values(w)) out[kind(item(s, id)!.kind).slot] = id;
  if (out.dress !== undefined) { delete out.top; delete out.bottom; }
  return Object.fromEntries(SLOTS.filter((x) => out[x] !== undefined).map((x) => [x, out[x]]));
}

function add(s: Save, k: KindId, color: ColorId): Item {
  const i = { id: s.next++, kind: k, color };
  s.items.push(i);
  if (!s.seen.includes(k)) s.seen.push(k);
  return i;
}

/* Shopping */
export function restock(s: Save) {
  const top = Math.min(3, level(s));
  s.trend = { color: pick(s, COLOR_IDS), style: pick(s, STYLE_IDS) };
  for (const shop of SHOP_IDS) {
    const pool = KIND_IDS.filter((id) => shopOf(id) === shop && kind(id).tier <= top), offers: Offer[] = [];
    let left = [...pool];
    while (offers.length < 6) {
      if (!left.length) left = [...pool];
      const id = pick(s, left);
      left = left.filter((x) => x !== id);
      // Something in the day's colour is always worth looking for.
      const color = offers.length === 0 ? s.trend.color : pick(s, COLOR_IDS);
      if (offers.some((o) => o.kind === id && o.color === color)) continue;
      const was = Math.max(5, Math.round(kind(id).worth * between(s, 0.85, 1.15)));
      offers.push({ kind: id, color, was, price: rnd(s) < 0.2 ? Math.round(was * 0.7) : was, tried: false, sold: false });
    }
    s.stock[shop] = offers;
  }
}

export function nextDay(s: Save) {
  s.day++;
  s.today = {};
  s.money += pocket(s);
  s.news = true;
  restock(s);
}

export function buy(s: Save, o: Offer): Item | null {
  if (o.sold || s.money < o.price) return null;
  s.money -= o.price;
  o.sold = true;
  s.n.bought++;
  return add(s, o.kind, o.color);
}

/** `at` is where the marker stopped, 0 to 1. The middle is best. One try for each thing. */
export function haggle(s: Save, o: Offer, at: number): 0 | 1 | 2 {
  if (o.tried || o.sold) return 0;
  o.tried = true;
  const off = Math.abs(at - 0.5), how = off < 0.07 ? 2 : off < 0.2 ? 1 : 0;
  if (how) { o.price = Math.max(3, Math.round(o.price * (how === 2 ? 0.7 : 0.85))); s.n.deals++; }
  return how;
}

/* The wardrobe */
export function wear(s: Save, id: number) {
  const i = item(s, id);
  if (!i) return;
  const slot = kind(i.kind).slot;
  if (s.worn[slot] === id) { delete s.worn[slot]; return; }
  if (slot === "dress") { delete s.worn.top; delete s.worn.bottom; }
  if (slot === "top" || slot === "bottom") delete s.worn.dress;
  s.worn[slot] = id;
}
export function keepOutfit(s: Save, at: number) { s.outfits[at] = { ...s.worn }; }
export function wearOutfit(s: Save, at: number) { const o = s.outfits[at]; if (o) s.worn = { ...o }; }

/** Something new from the player's own things, for days when choosing is hard. */
export function surprise(s: Save) {
  const of = (sl: Slot) => s.items.filter((i) => kind(i.kind).slot === sl), w: Worn = {};
  const take = (sl: Slot, chance = 1) => { const l = of(sl); if (l.length && rnd(s) < chance) w[sl] = pick(s, l).id; };
  if (of("dress").length && rnd(s) < 0.4) take("dress"); else { take("top"); take("bottom"); }
  take("shoes"); take("hat", 0.6); take("bag", 0.6); take("extra", 0.6);
  s.worn = w;
}

/* Going out */
export const NEED = 2;
export const suits = (p: PlaceId, k: KindId) => kind(k).styles.some((x) => PLACES[p].styles.includes(x));
/** The three things a place asks for: the right style, the right piece, and something in fashion today. */
export function wishes(s: Save, p: PlaceId): { done: boolean; have: number }[] {
  const w = wearing(s), have = w.filter((i) => suits(p, i.kind)).length;
  return [{ done: have >= NEED, have: Math.min(NEED, have) }, { done: w.some((i) => PLACES[p].must.includes(i.kind)), have: 0 }, { done: w.some((i) => trendy(s, i)), have: 0 }];
}
export const stars = (s: Save, p: PlaceId) => wishes(s, p).filter((x) => x.done).length;

/** Hearts count once a day for each place. Coming back better dressed brings the rest. */
export function visit(s: Save, p: PlaceId): { stars: number; hearts: number; up: number | null } {
  const n = stars(s, p), was = level(s), hearts = Math.max(0, n - (s.today[p] ?? 0));
  s.today[p] = Math.max(n, s.today[p] ?? 0);
  s.best[p] = Math.max(n, s.best[p] ?? 0);
  s.hearts += hearts;
  s.n.trips++;
  if (n === 3) s.n.perfect++;
  return { stars: n, hearts, up: level(s) > was ? level(s) : null };
}

export function snap(s: Save, p: PlaceId, how: Setup): Photo | null {
  if (s.photos.length >= ALBUM) return null;
  const worn: Photo["worn"] = {};
  for (const i of wearing(s)) worn[kind(i.kind).slot] = { kind: i.kind, color: i.color };
  const x: Photo = { ...how, id: s.next++, place: p, day: s.day, stars: stars(s, p), look: s.look, worn };
  s.photos.push(x);
  s.n.snaps++;
  return x;
}
export function wearPhoto(s: Save, p: Photo) {
  const w: Worn = {};
  for (const [sl, t] of Object.entries(p.worn)) { const i = s.items.find((x) => x.kind === t.kind && x.color === t.color); if (i) w[sl as Slot] = i.id; }
  s.worn = w;
}

/* Goals, one at a time, so there is always a next thing to do. */
export type Goal = { id: string; n: number; prize: number; have: (s: Save) => number };
const g = (id: string, n: number, prize: number, have: (s: Save) => number): Goal => ({ id, n, prize, have });
const been = (s: Save) => Object.keys(s.best).length, shotAt = (s: Save) => new Set(s.photos.map((p) => p.place)).size;
export const GOALS: Goal[] = [
  g("buy", 1, 10, (s) => s.n.bought),
  g("trip", 1, 10, (s) => s.n.trips),
  g("snap", 1, 10, (s) => s.n.snaps),
  g("outfit", 1, 15, (s) => s.outfits.filter(Boolean).length),
  g("perfect", 1, 25, (s) => s.n.perfect),
  g("been", 4, 25, been),
  g("deal", 1, 20, (s) => s.n.deals),
  g("level", 2, 30, level),
  g("kinds", 12, 40, (s) => s.seen.length),
  g("shot", 5, 40, shotAt),
  g("level", 4, 60, level),
  g("outfit", 4, 50, (s) => s.outfits.filter(Boolean).length),
  g("kinds", 25, 100, (s) => s.seen.length),
  g("been", PLACE_IDS.length, 100, been),
  g("perfect", 25, 120, (s) => s.n.perfect),
  g("kinds", KIND_IDS.length, 300, (s) => s.seen.length),
];
export const goal = (s: Save): Goal => GOALS[s.quest] ?? g("perfect", 30 + (s.quest - GOALS.length) * 10, 100, (x) => x.n.perfect);
export function claim(s: Save): Goal | null {
  const now = goal(s);
  if (now.have(s) < now.n) return null;
  s.money += now.prize;
  s.quest++;
  return now;
}
