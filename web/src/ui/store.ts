// Pictures kept on this device: the album's photos, and small pictures of clothes and faces so they are made only once.
import type { Looks, Thing } from "../rules/people";
import type { View } from "../three/view";

const SMALL = "s1:", BIG = "p:";
let base: Promise<IDBDatabase | null> | null = null;
const open = () => (base ??= new Promise((ok) => {
  try {
    const r = indexedDB.open("wardrobe", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("pics");
    r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null);
  } catch { ok(null); }
}));
/** Private windows may refuse to keep anything. Then pictures last as long as the page is open. */
async function ask<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((ok) => { try { const r = f(db.transaction("pics", mode).objectStore("pics")); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
}

const urls = new Map<string, string>();
const keep = (key: string, b: Blob) => { const u = URL.createObjectURL(b); urls.set(key, u); return u; };
export const known = (key: string) => urls.get(key) ?? null;
const fetchUrl = async (key: string) => { const b = known(key) ? null : await ask<Blob | undefined>("readonly", (s) => s.get(key)); return known(key) ?? (b ? keep(key, b) : null); };

export const photoKey = (id: number) => BIG + id;
export const photo = (id: number) => fetchUrl(photoKey(id));
export function savePhoto(id: number, b: Blob) { void ask("readwrite", (s) => s.put(b, photoKey(id))); return keep(photoKey(id), b); }
export function dropPhoto(id: number) { const k = photoKey(id), u = urls.get(k); if (u) URL.revokeObjectURL(u); urls.delete(k); void ask("readwrite", (s) => s.delete(k)); }
export function dropPhotos() { for (const k of [...urls.keys()]) if (k.startsWith(BIG)) urls.delete(k); void ask("readwrite", (s) => s.delete(IDBKeyRange.bound(BIG, `${BIG}\uffff`))); }

/** What a small picture shows: a thing to wear, or somebody's face. */
export type Subject = { thing: Thing } | { look: Looks; id: string };
export const nameOf = (x: Subject) => SMALL + ("thing" in x ? `${x.thing.kind}.${x.thing.color}` : `who.${x.id}`);

/** Makes small pictures one after another. Only those on the screen are asked for. */
class Studio {
  private line: { key: string; of: Subject; done: (u: string) => void }[] = [];
  private busy = false;
  private view: View | null = null;
  use(v: View | null) { this.view = v; this.busy = false; void this.next(); }
  ask(of: Subject, done: (u: string) => void) {
    const x = { key: nameOf(of), of, done };
    this.line.push(x);
    void this.next();
    return () => { this.line = this.line.filter((y) => y !== x); };
  }
  private async next() {
    if (this.busy) return;
    const x = this.line[0];
    if (!x) return;
    this.busy = true;
    const have = await fetchUrl(x.key), told = (u: string) => { for (const y of this.line.filter((z) => z.key === x.key)) y.done(u); this.line = this.line.filter((z) => z.key !== x.key); this.busy = false; void this.next(); };
    if (have) { told(have); return; }
    const v = this.view;
    if (!v) { this.busy = false; return; }
    if (!this.line.includes(x)) { this.busy = false; void this.next(); return; }
    const done = (b: Blob | null) => { if (this.view !== v) return; if (b) { void ask("readwrite", (s) => s.put(b, x.key)); told(keep(x.key, b)); } else { this.line = this.line.filter((z) => z !== x); this.busy = false; } };
    if ("thing" in x.of) v.stage.goods(x.of.thing, done); else v.stage.portrait(x.of.look, done);
  }
}
export const studio = new Studio();
