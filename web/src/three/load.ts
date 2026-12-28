// Fetches people, clothes and places when they are needed, and lets go of pictures nobody has used for a while.
import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from "three";
import { gunzip, unpack, type Pack } from "./pack";
import type { Source } from "./person";

/** The number goes up when the files change, so nobody is left with old ones. */
const HOME = "/kit/1/", KEEP = 40;
export interface Room { dir: number[]; sun: number[] }

export class Kit implements Source {
  private packs = new Map<string, Promise<Pack>>();
  private pictures = new Map<string, Promise<Texture>>();
  private seen: Record<string, ReturnType<Source["about"]>> = {};
  rooms: Record<string, Room> = {};
  /** How many files were asked for and how many have come. */
  asked = 0; came = 0;
  onload: () => void = () => undefined;

  private async get(name: string): Promise<Response> {
    this.asked++;
    try {
      for (let go = 0; ; go++) {
        try {
          const r = await fetch(HOME + name);
          if (r.ok) return r;
          throw new Error(`${name} ${r.status}`);
        } catch (e) { if (go === 2) throw e; await new Promise((ok) => setTimeout(ok, 400 * (go + 1))); }
      }
    } finally { this.came++; this.onload(); }
  }
  json = async <T>(name: string) => (await this.get(name)).json() as Promise<T>;
  bytes = async (name: string) => (await this.get(name)).arrayBuffer();
  async start() { [this.seen, this.rooms] = await Promise.all([this.json<typeof this.seen>("about.json"), this.json<typeof this.rooms>("rooms.json")]); }

  about = (mesh: string) => this.seen[mesh] ?? {};
  pack(name: string) { return this.once(this.packs, name, async () => unpack(await gunzip(await this.bytes(`${name}.bin`)))); }
  picture(name: string, color: boolean) {
    const at = name.startsWith("kit:") ? name.slice(4).replace(/\.\w+$/, "") : `tex/${name.replace(/\.\w+$/, "")}`;
    const p = this.once(this.pictures, `${at}.webp|${color}`, () => this.paint(`${at}.webp`, color));
    this.tidy();
    return p;
  }
  room(name: string) { return this.once(this.pictures, `bg/${name}`, () => this.paint(`bg/${name}.jpg`, true)); }
  light = async (name: string) => new Float32Array(await this.bytes(`bg/${name}.bin`));

  private async paint(name: string, color: boolean) {
    const url = URL.createObjectURL(await (await this.get(name)).blob()), im = new Image();
    im.src = url;
    await im.decode();
    URL.revokeObjectURL(url);
    const t = new Texture(im);
    t.colorSpace = color ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
    t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true;
    return t;
  }
  private once<T>(mem: Map<string, Promise<T>>, key: string, f: () => Promise<T>) {
    let p = mem.get(key);
    if (!p) { p = f(); p.catch(() => mem.delete(key)); } else mem.delete(key);
    // The last one used goes to the end of the line.
    mem.set(key, p);
    return p;
  }
  private tidy() {
    // Frees room on the graphics chip. A picture that is still in use is simply sent there again.
    for (const [k, p] of this.pictures) { if (this.pictures.size <= KEEP) break; this.pictures.delete(k); void p.then((t) => t.dispose(), () => undefined); }
  }
}
