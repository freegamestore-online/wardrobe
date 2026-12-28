// Who somebody can be: every choice in the mirror, ready-made faces to start from, and four friends.
import type { Looks } from "../three/person";
import type { ColorId, KindId, Pair } from "./data";

export type { Looks };
export interface Thing { kind: KindId; color: ColorId }

/** The colours in the little round buttons. Close to what the photos of skin and eyes look like. */
export const TONES = [
  { id: "caucasian", dot: "#e2b79c", name: ["浅", "Light"] },
  { id: "asian", dot: "#cf9d78", name: ["中", "Medium"] },
  { id: "african", dot: "#7a4c36", name: ["深", "Deep"] },
] as const;
export type Tone = (typeof TONES)[number]["id"];
export const EYES: Record<string, string> = {
  darkbrown: "#3a2418", brown: "#6b4226", brownlight: "#96693c", blackbrown: "#1f1713", green: "#5d7a4c", bluegreen: "#4e8583",
  blue: "#5681ab", lightblue: "#8fb7d2", deepblue: "#2f528c", ice: "#b9ced8", grey: "#87898c",
};
export const BROWS = Array.from({ length: 12 }, (_, i) => `eyebrow0${String(i + 1).padStart(2, "0")}`);
export const HAIRS: Record<string, Pair> = {
  short02: ["短碎发", "Short crop"], short01: ["短发", "Short"], short03: ["侧分短发", "Side part"], short04: ["利落短发", "Neat short"],
  culturalibre_hair_05: ["蓬松短发", "Tousled"], culturalibre_hair_02: ["后梳短发", "Slicked back"], afro01: ["爆炸头", "Afro"],
  toigo_blunt_bob: ["齐肩波波头", "Blunt bob"], toigo_blunt_bob_with_bangs: ["齐刘海波波头", "Bob with fringe"], toigo_curled_under_bob: ["内扣波波头", "Curled bob"], toigo_curled_under_bob_with_bangs: ["内扣刘海", "Curled, fringe"],
  toigo_inverted_bob: ["前长后短", "Angled bob"], toigo_inverted_bob_with_bangs: ["前长后短刘海", "Angled, fringe"], bob01: ["短波波头", "Short bob"], bob02: ["波波头", "Classic bob"],
  rehmanpolanski_hair_bun_brown: ["低发髻", "Low bun"], elvs_reverse_french_braid_bun: ["编发发髻", "Braided bun"], ponytail01: ["马尾", "Ponytail"], braid01: ["麻花辫", "Braid"], elvs_french_braid_variation: ["法式辫", "French braid"], elvs_double_mh_braid: ["双辫", "Two braids"],
  culturalibre_hair_01: ["长直发", "Long straight"], long01: ["长发", "Long"],
};
export const DYES = ["#17120f", "#2a1d17", "#4a3224", "#6d4a32", "#8f6844", "#b98f5e", "#d8bd8c", "#eadfc8", "#8c3f22", "#b4552c", "#8b8a88", "#d9d8d5", "#7b2436", "#c77790", "#5a4a86", "#37608a", "#3f6f5c"];

/** One slider. `ids` are the fine shapes it moves, with how far. `main` moves one of the big ones instead. */
export interface Slide { id: string; name: Pair; ids?: Record<string, number>; main?: "weight" | "muscle" | "height" | "shape" | "chest" | "age" | "tone"; from?: number }
const m = (main: NonNullable<Slide["main"]>, zh: string, en: string, from = 0): Slide => ({ id: main, main, name: [zh, en], from });
const f = (id: string, zh: string, en: string, from = -1, more: Record<string, number> = {}): Slide => ({ id, name: [zh, en], ids: { [id]: 1, ...more }, from });

export type TabId = "start" | "skin" | "hair" | "eyes" | "body" | "limbs" | "face" | "brow" | "nose" | "mouth" | "ears";
export const TABS: Record<TabId, Pair> = {
  start: ["选人", "Start"], body: ["身材", "Body"], hair: ["头发", "Hair"], skin: ["皮肤", "Skin"], eyes: ["眼睛", "Eyes"], face: ["脸型", "Face"],
  nose: ["鼻子", "Nose"], mouth: ["嘴巴", "Mouth"], brow: ["眉毛", "Brows"], ears: ["耳朵", "Ears"], limbs: ["手和腿", "Arms, legs"],
};
export const SLIDES: Partial<Record<TabId, Slide[]>> = {
  body: [
    m("height", "身高", "Height"), m("weight", "体重", "Weight"), m("muscle", "肌肉", "Muscle"), m("shape", "曲线", "Curves"), m("chest", "胸部", "Chest"),
    f("torso-scale-horiz", "肩宽", "Shoulders"), f("hip-waist", "腰线高低", "Waist height"), f("hip-scale-horiz", "胯宽", "Hips"), f("buttocks-volume", "臀部", "Bottom"), f("stomach-tone", "腹部", "Tummy"),
    f("torso-scale-vert", "上身长度", "Torso length"), f("torso-vshape", "倒三角", "V shape"), f("neck-scale-vert", "脖子长度", "Neck length"), f("neck-scale-horiz", "脖子粗细", "Neck width"),
  ],
  limbs: [
    f("upperlegs-height", "大腿长度", "Thigh length"), f("lowerlegs-height", "小腿长度", "Calf length"), f("upperleg-fat", "大腿", "Thighs"), f("lowerleg-fat", "小腿", "Calves"), f("upperleg-muscle", "腿部肌肉", "Leg muscle", -1, { "lowerleg-muscle": 1 }),
    f("upperarm-fat", "上臂", "Upper arms"), f("lowerarm-fat", "前臂", "Forearms"), f("upperarm-muscle", "手臂肌肉", "Arm muscle", -1, { "lowerarm-muscle": 1 }), f("upperarm-shoulder-muscle", "肩膀", "Shoulder muscle"),
    f("hand-scale", "手的大小", "Hand size"), f("hand-fingers-length", "手指长度", "Finger length"), f("foot-scale", "脚的大小", "Foot size"),
  ],
  skin: [m("tone", "深浅", "Tan", -1), m("age", "年龄", "Age")],
  face: [
    f("head-fat", "脸的胖瘦", "Fullness"), f("head-oval", "鹅蛋脸", "Oval", 0), f("head-round", "圆脸", "Round", 0), f("head-square", "方脸", "Square", 0), f("head-diamond", "菱形脸", "Diamond", 0), f("head-invertedtriangular", "心形脸", "Heart", 0),
    f("head-scale-horiz", "头宽", "Head width"), f("head-scale-vert", "头长", "Head length"), f("cheek-volume", "脸颊", "Cheeks"), f("cheek-bones", "颧骨", "Cheekbones"),
    f("chin-width", "下巴宽度", "Chin width"), f("chin-height", "下巴长度", "Chin length"), f("chin-prominent", "下巴前后", "Chin depth"), f("chin-bones", "下颌骨", "Jaw"), f("chin-cleft", "美人沟", "Cleft"), f("forehead-scale-vert", "额头高度", "Forehead"), f("forehead-temple", "太阳穴", "Temples"),
  ],
  eyes: [
    f("eye-scale", "大小", "Size"), f("eye-trans", "间距", "Spacing"), f("eye-height2", "睁开", "Openness"), f("eye-corner2", "外眼角", "Outer corner"), f("eye-corner1", "内眼角", "Inner corner"),
    f("eye-eyefold", "眼皮", "Eyelid"), f("eye-epicanthus", "内眦", "Inner fold"), f("eye-bag", "卧蚕", "Under eye"),
  ],
  brow: [f("eyebrows-trans", "高低", "Height"), f("eyebrows-angle", "角度", "Angle")],
  nose: [
    f("nose-scale-vert", "长度", "Length"), f("nose-scale-horiz", "宽度", "Width"), f("nose-scale-depth", "高度", "Depth"), f("nose-trans", "位置", "Position"), f("nose-point", "鼻尖", "Tip up, down"), f("nose-point-width", "鼻尖宽度", "Tip width"),
    f("nose-nostrils-width", "鼻孔", "Nostrils"), f("nose-hump", "驼峰", "Bump"), f("nose-curve", "弧度", "Curve"), f("nose-width2", "鼻梁宽度", "Bridge width"), f("nose-volume", "饱满", "Fullness"),
  ],
  mouth: [
    f("mouth-scale-horiz", "宽度", "Width"), f("mouth-trans", "位置", "Position"), f("mouth-upperlip-volume", "上唇", "Upper lip"), f("mouth-lowerlip-volume", "下唇", "Lower lip"), f("mouth-angles", "嘴角", "Corners"),
    f("mouth-cupidsbow", "唇峰", "Cupid's bow"), f("mouth-dimples", "酒窝", "Dimples"), f("mouth-laugh-lines", "笑纹", "Laugh lines"), f("mouth-scale-depth", "前后", "Depth"),
  ],
  ears: [f("ear-scale", "大小", "Size"), f("ear-wing", "招风", "Stick out"), f("ear-trans", "位置", "Position"), f("ear-lobe", "耳垂", "Lobes"), f("ear-shape", "形状", "Shape"), f("ear-rot", "角度", "Angle")],
};

export const slideAt = (l: Looks, s: Slide) => (s.main ? l[s.main] : (l.fine[Object.keys(s.ids!)[0]!] ?? 0));
export function slideTo(l: Looks, s: Slide, v: number): Looks {
  if (s.main) return fit({ ...l, [s.main]: v });
  const fine = { ...l.fine };
  for (const [id, k] of Object.entries(s.ids!)) if (Math.abs(v) < 0.02) delete fine[id]; else fine[id] = v * k;
  return { ...l, fine };
}

const AGES = ["young", "middleage", "old"] as const;
export const toneOf = (l: Looks) => TONES.find((t) => l.skin.includes(t.id))!.id;
/** The photo of skin follows gender and age. Everyone here is a grown-up. */
const fit = (l: Looks, tone: Tone = toneOf(l)): Looks => {
  const sex = l.gender > 0.5 ? "male" : "female", age = AGES[l.age < 0.4 ? 0 : l.age < 0.75 ? 1 : 2], two = age === "young" && tone === "caucasian" && l.skin.endsWith("2") ? "2" : "";
  return { ...l, skin: `${age}_${tone}_${sex}${two}` };
};
export const setTone = (l: Looks, t: Tone) => fit(l, t);
export const setGender = (l: Looks, gender: number) => fit({ ...l, gender });
/** Another photo of the same kind of skin, where there is one. */
export const otherSkin = (l: Looks): Looks | null => (l.age < 0.4 && toneOf(l) === "caucasian" ? { ...l, skin: l.skin.endsWith("2") ? l.skin.slice(0, -1) : `${l.skin}2` } : null);
export const MIX: Pair[] = [["非洲特征", "African features"], ["亚洲特征", "Asian features"], ["欧洲特征", "European features"]];
export function setMix(l: Looks, at: number, v: number): Looks {
  const rest = l.mix.reduce((s, x, i) => (i === at ? s : s + x), 0), mix = l.mix.map((x, i) => (i === at ? v : rest > 0.001 ? (x / rest) * (1 - v) : (1 - v) / 2)) as Looks["mix"];
  return { ...l, mix };
}

const SMILE: Record<string, number> = {
  "forehead-scale-vert": -0.3, "eye-scale": 0.25, "torso-scale-horiz": -0.25, "upperarm-shoulder-muscle": -0.3, "head-scale-horiz": 0.12, "head-scale-vert": 0.12, "head-scale-depth": 0.12,
  "mouth-angles": 0.5, "mouth-dimples": 0.3, "cheek-volume": 0.15, "mouth-lowerlip-volume": 0.25, "mouth-upperlip-volume": 0.2,
};
const CALM = { ...SMILE, "mouth-angles": 0.25, "mouth-dimples": 0, "torso-scale-horiz": -0.1 };
const who = (o: Partial<Looks>): Looks => ({
  gender: 0, age: 0, weight: 0.45, muscle: 0.5, height: 0.5, shape: 0.8, chest: 0.5, mix: [0, 0, 1], fine: { ...(o.gender ? CALM : SMILE), ...o.fine },
  skin: "young_caucasian_female", tone: 0, eyes: "brown", brows: "eyebrow010", hair: "short02", hairColor: "#2a1d17", lips: null, ...omit(o),
});
const omit = ({ fine: _, ...o }: Partial<Looks>) => o;

/** Ready-made faces: a place to start from. */
export const FACES: Looks[] = [
  who({ mix: [0, 0.25, 0.75], height: 0.55, weight: 0.42, tone: 0.28, eyes: "green", hair: "toigo_blunt_bob", hairColor: "#4a3224" }),
  who({ gender: 1, muscle: 0.62, height: 0.6, skin: "young_caucasian_male", tone: 0.15, eyes: "blue", brows: "eyebrow001", hair: "short02", hairColor: "#2a1d17" }),
  who({ mix: [0, 0.8, 0.2], tone: 0.15, skin: "young_asian_female", brows: "eyebrow012", hair: "culturalibre_hair_01", hairColor: "#17120f" }),
  who({ gender: 1, mix: [0, 0.85, 0.15], muscle: 0.55, height: 0.56, skin: "young_asian_male", eyes: "darkbrown", brows: "eyebrow001", hair: "culturalibre_hair_05", hairColor: "#17120f" }),
  who({ mix: [1, 0, 0], weight: 0.55, skin: "young_african_female", eyes: "darkbrown", hair: "afro01", hairColor: "#17120f" }),
  who({ gender: 1, mix: [0.8, 0, 0.2], weight: 0.6, muscle: 0.6, height: 0.6, skin: "young_african_male", brows: "eyebrow001", hair: "culturalibre_hair_02", hairColor: "#17120f" }),
  who({ mix: [0.3, 0.2, 0.5], weight: 0.6, tone: 0.5, eyes: "brownlight", hair: "ponytail01", hairColor: "#6d4a32" }),
  who({ gender: 1, mix: [0.25, 0.25, 0.5], weight: 0.66, skin: "middleage_caucasian_male", age: 0.5, tone: 0.45, eyes: "brown", brows: "eyebrow001", hair: "short04", hairColor: "#4a3224" }),
  who({ age: 0.85, mix: [0, 0.15, 0.85], weight: 0.5, skin: "old_caucasian_female", eyes: "lightblue", hair: "bob02", hairColor: "#d9d8d5" }),
  who({ gender: 1, age: 0.85, mix: [0, 0.7, 0.3], skin: "old_asian_male", eyes: "darkbrown", brows: "eyebrow001", hair: "short01", hairColor: "#8b8a88" }),
];

export interface Friend { id: string; name: Pair; look: Looks; worn: Thing[] }
const t = (kind: KindId, color: ColorId): Thing => ({ kind, color });
export const FRIENDS: Friend[] = [
  { id: "bea", name: ["小贝", "Bea"], look: who({ mix: [0, 0.8, 0.2], tone: 0.15, skin: "young_asian_female", brows: "eyebrow012", hair: "toigo_curled_under_bob", hairColor: "#2a1d17" }), worn: [t("sun", "red"), t("walkers", "white"), t("satchel", "white")] },
  { id: "leo", name: ["里奥", "Leo"], look: who({ gender: 1, muscle: 0.62, height: 0.6, skin: "young_caucasian_male2", tone: 0.15, eyes: "blue", brows: "eyebrow001", hairColor: "#6d4a32" }), worn: [t("shirt", "white"), t("jeans", "blue"), t("walkers", "black")] },
  { id: "amara", name: ["阿玛", "Amara"], look: who({ mix: [1, 0, 0], weight: 0.62, skin: "young_african_female", eyes: "darkbrown", hair: "culturalibre_hair_02", hairColor: "#17120f" }), worn: [t("blouse", "yellow"), t("trousers", "black"), t("patent", "black")] },
  { id: "omar", name: ["奥马尔", "Omar"], look: who({ gender: 1, mix: [0.8, 0, 0.2], weight: 0.66, muscle: 0.6, skin: "young_african_male", brows: "eyebrow001", hair: "afro01", hairColor: "#17120f" }), worn: [t("jacket", "green"), t("slim", "blue"), t("ankle", "black")] },
];
export const friend = (id: string | null) => FRIENDS.find((x) => x.id === id) ?? null;

/** Somebody nobody has met before. `r` gives numbers from 0 to 1. */
export function stranger(r: () => number): Looks {
  const one = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]!, start = one(FACES), near = (v: number, by: number) => Math.min(0.95, Math.max(0.1, v + (r() - 0.5) * by));
  const fine = { ...start.fine }, some = [...SLIDES.face!, ...SLIDES.eyes!, ...SLIDES.nose!, ...SLIDES.mouth!].filter((s) => s.from === -1);
  for (const s of some) { const id = Object.keys(s.ids!)[0]!; if (r() < 0.6) fine[id] = Math.max(-0.7, Math.min(0.7, (fine[id] ?? 0) + (r() - 0.5) * 0.6)); }
  const hairs = Object.keys(HAIRS), man = start.gender > 0.5;
  return { ...start, fine, height: near(start.height, 0.4), weight: near(start.weight, 0.45), muscle: near(start.muscle, 0.4), tone: Math.max(-0.4, Math.min(0.8, start.tone + (r() - 0.5) * 0.5)), eyes: one(Object.keys(EYES)), hair: one(man ? hairs.slice(0, 7) : hairs), hairColor: one(start.age > 0.7 ? DYES.slice(10, 12) : DYES.slice(0, toneOf(start) === "african" ? 4 : 10)) };
}

/** The drawn version kept three numbers for a look. This finds the nearest real person. */
export function fromDrawn(o: { skin?: number; hair?: number; tint?: number }): Looks {
  const at = Math.max(0, Math.min(4, o.skin ?? 1)), base = FACES[at < 2 ? 0 : at < 3 ? 6 : 4]!;
  return { ...base, hair: Object.keys(HAIRS)[[7, 17, 21, 20, 15, 1][o.hair ?? 0] ?? 7]!, hairColor: ["#2a1d17", "#6d4a32", "#b4552c", "#d8bd8c", "#17120f", "#c77790"][o.tint ?? 0] ?? "#2a1d17" };
}

/** Repairs a look from an older save. */
export function sound(l: unknown): Looks {
  const o = l as Partial<Looks> | null;
  if (!o || typeof o !== "object" || typeof o.gender !== "number") return fromDrawn((o ?? {}) as object);
  const base = who({ gender: o.gender }), num = (v: unknown, d: number, lo = 0) => (typeof v === "number" && v >= lo && v <= 1 ? v : d);
  const fine = Object.fromEntries(Object.entries(o.fine ?? {}).filter(([, v]) => typeof v === "number" && Math.abs(v) <= 1));
  const r: Looks = {
    ...base, fine, age: num(o.age, 0), weight: num(o.weight, 0.45), muscle: num(o.muscle, 0.5), height: num(o.height, 0.5), shape: num(o.shape, 0.8), chest: num(o.chest, 0.5), tone: num(o.tone, 0, -1),
    mix: Array.isArray(o.mix) && o.mix.length === 3 ? o.mix : base.mix, eyes: o.eyes! in EYES ? o.eyes! : "brown", brows: BROWS.includes(o.brows!) ? o.brows! : "eyebrow010", hair: o.hair! in HAIRS ? o.hair! : "short02",
    hairColor: /^#[0-9a-f]{6}$/i.test(o.hairColor ?? "") ? o.hairColor! : "#2a1d17", skin: TONES.some((x) => o.skin?.includes(x.id)) ? o.skin! : base.skin,
  };
  return fit(r);
}
