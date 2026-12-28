import { describe, expect, it } from "vitest";
import { ALBUM, KIND_IDS, kind, OUTFITS, PLACE_IDS, SHOP_IDS, SHOPS } from "./data";
import * as S from "./sim";

const HOW: S.Setup = { selfie: true, pose: "easy", mood: "smile", friend: null };

/** One sensible day: buy something affordable, dress for each open place, go there and take a picture. */
function playDay(s: S.Save) {
  const o = SHOP_IDS.flatMap((x) => s.stock[x]).filter((x) => !x.sold && x.price <= s.money).sort((a, b) => a.price - b.price)[0];
  if (o) expect(S.buy(s, o)).not.toBeNull();
  for (const p of PLACE_IDS.filter((x) => S.isOpen(s, x))) {
    for (const i of s.items) if (S.suits(p, i.kind) && !Object.values(s.worn).includes(i.id)) S.wear(s, i.id);
    S.visit(s, p);
    S.snap(s, p, HOW);
  }
  S.keepOutfit(s, 0);
  while (S.claim(s));
}

describe("shopping", () => {
  it("starts dressed, with pocket money and full shops", () => {
    const s = S.newSave(3);
    expect(S.wearing(s)).toHaveLength(3);
    expect(s.money).toBeGreaterThan(0);
    for (const x of SHOP_IDS) expect(s.stock[x]).toHaveLength(6);
    expect(Object.keys(SHOPS)).toHaveLength(4);
  });

  it("never sells what the player can't afford, or the same thing twice", () => {
    const s = S.newSave(5), o = s.stock.shoes[0]!;
    s.money = o.price - 1;
    expect(S.buy(s, o)).toBeNull();
    s.money = 500;
    expect(S.buy(s, o)?.kind).toBe(o.kind);
    expect(s.money).toBe(500 - o.price);
    expect(S.buy(s, o)).toBeNull();
  });

  it("lets the player haggle once for each thing", () => {
    const s = S.newSave(5), o = s.stock.clothes[0]!, was = o.price;
    expect(S.haggle(s, o, 0.5)).toBe(2);
    expect(o.price).toBeLessThan(was);
    expect(S.haggle(s, o, 0.5)).toBe(0);
  });

  it("brings pocket money and new things every day", () => {
    const s = S.newSave(5), had = s.money, stock = s.stock.clothes;
    S.nextDay(s);
    expect(s.money).toBe(had + S.pocket(s));
    expect(s.stock.clothes).not.toBe(stock);
  });
});

describe("the wardrobe", () => {
  it("swaps a dress for a top and bottom, and takes things off again", () => {
    const s = S.newSave(1), id = 900;
    s.items.push({ id, kind: KIND_IDS.find((k) => kind(k).slot === "dress")!, color: "red" });
    const top = s.worn.top!;
    S.wear(s, id);
    expect(s.worn.dress).toBe(id);
    expect(s.worn.top ?? s.worn.bottom).toBeUndefined();
    S.wear(s, top);
    expect(s.worn.dress).toBeUndefined();
    S.wear(s, top);
    expect(s.worn.top).toBeUndefined();
  });

  it("keeps outfits", () => {
    const s = S.newSave(1), was = { ...s.worn };
    S.keepOutfit(s, OUTFITS - 1);
    s.worn = {};
    S.wearOutfit(s, OUTFITS - 1);
    expect(s.worn).toEqual(was);
  });
});

describe("going out", () => {
  it("counts hearts once a day for each place", () => {
    const s = S.newSave(2);
    for (const id of KIND_IDS) s.items.push({ id: s.next++, kind: id, color: s.trend.color });
    for (const i of s.items) if (S.suits("promenade", i.kind)) S.wear(s, i.id);
    const n = S.visit(s, "promenade").hearts;
    expect(n).toBeGreaterThan(0);
    expect(S.visit(s, "promenade").hearts).toBe(0);
    S.nextDay(s);
    expect(s.today).toEqual({});
  });

  it("keeps pictures as they were, and stops when the album is full", () => {
    const s = S.newSave(2), p = S.snap(s, "promenade", HOW)!;
    s.worn = {};
    expect(Object.keys(p.worn)).toHaveLength(3);
    S.wearPhoto(s, p);
    expect(S.wearing(s)).toHaveLength(3);
    while (s.photos.length < ALBUM) S.snap(s, "promenade", HOW);
    expect(S.snap(s, "promenade", HOW)).toBeNull();
  });

  it("opens every place within two months from any start", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = S.newSave(seed);
      for (let day = 0; day < 60; day++) { playDay(s); S.nextDay(s); }
      expect(s.money).toBeGreaterThanOrEqual(0);
      expect(PLACE_IDS.every((p) => S.isOpen(s, p))).toBe(true);
    }
  });
});

describe("saving", () => {
  it("reads back what it wrote", () => {
    const s = S.newSave(9);
    playDay(s);
    expect(S.load(JSON.stringify(s))).toEqual(s);
  });

  it("repairs what it can and refuses the rest", () => {
    const s = S.newSave(9);
    s.outfits[0] = { hat: 12345 };
    const bad = JSON.parse(JSON.stringify(s));
    bad.items.push({ id: 77, kind: "gone", color: "red" });
    const r = S.load(JSON.stringify(bad))!;
    expect(r.items).toHaveLength(3);
    expect(r.outfits[0]).toEqual({});
    expect(S.load("{")).toBeNull();
    expect(S.load(null)).toBeNull();
  });
});
