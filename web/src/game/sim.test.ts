import { expect, it } from "vitest";
import { load } from "../rules/sim";

it("moves a save from the drawn version into this one", () => {
  const s = load(JSON.stringify({ v: 1, seed: 4, money: 77, day: 3, next: 4, hearts: 9, items: [{ id: 1, kind: "hoodie", color: "red" }, { id: 2, kind: "qipao", color: "red" }], worn: { dress: 2 }, outfits: [], seen: ["hoodie"], photos: [], look: { skin: 1, hair: 1, tint: 1 }, quest: 1, today: {}, best: {}, stock: {}, trend: { color: "red", style: "cute" }, news: false, n: {} }))!;
  expect(s.v).toBe(2);
  expect(s.money).toBe(77);
  expect(s.items.map((i) => i.kind)).toEqual(["sweater", "halter"]);
  expect(s.worn.dress).toBe(2);
});
