// What the shops sell, and every number worth tuning. Draws nothing.
export type Pair = readonly [zh: string, en: string];
export type Slot = "top" | "bottom" | "dress" | "shoes" | "hat" | "bag" | "extra";
export type ShopId = "clothes" | "shoes" | "extras" | "sport";
export type StyleId = "cute" | "cool" | "elegant" | "sporty" | "cosy";
export type ColorId = "red" | "pink" | "yellow" | "green" | "blue" | "purple" | "white" | "black";

/** Pocket money for each day, which grows with the player's style level. There is no selling and no work. */
export const POCKET = [60, 70, 85, 100, 115, 130];
/** Hearts needed for each style level. Hearts come from going out in clothes that suit the place. */
export const LEVELS = [0, 8, 26, 56, 100, 160];
export const OUTFITS = 6;
export const ALBUM = 80;

export const COLORS: Record<ColorId, { name: Pair; main: string; dark: string; light: string; deep: string }> = {
  red: { name: ["红色", "Red"], main: "#e2483d", dark: "#b92f2b", light: "#f78577", deep: "#7d1c20" },
  pink: { name: ["粉色", "Pink"], main: "#f48fb1", dark: "#dc6590", light: "#ffc3d6", deep: "#9c3a60" },
  yellow: { name: ["黄色", "Yellow"], main: "#f9c63c", dark: "#dd9a1c", light: "#ffe592", deep: "#8f5a0c" },
  green: { name: ["绿色", "Green"], main: "#58b368", dark: "#36894c", light: "#a0dba3", deep: "#1f5733" },
  blue: { name: ["蓝色", "Blue"], main: "#4a90d9", dark: "#2f6cb3", light: "#9cc9f5", deep: "#1d4170" },
  purple: { name: ["紫色", "Purple"], main: "#9a72d0", dark: "#734cab", light: "#cdb2f0", deep: "#472a72" },
  white: { name: ["白色", "White"], main: "#f7f3ec", dark: "#d9d0c4", light: "#ffffff", deep: "#81766b" },
  black: { name: ["黑色", "Black"], main: "#46434f", dark: "#2e2b36", light: "#77738a", deep: "#17151d" },
};
export const COLOR_IDS = Object.keys(COLORS) as ColorId[];

export const STYLES: Record<StyleId, Pair> = {
  cute: ["可爱", "cute"],
  cool: ["帅气", "cool"],
  elegant: ["优雅", "elegant"],
  sporty: ["运动", "sporty"],
  cosy: ["舒服", "cosy"],
};
export const STYLE_IDS = Object.keys(STYLES) as StyleId[];

export interface Kind { slot: Slot; name: Pair; worth: number; tier: 1 | 2 | 3; styles: StyleId[] }
const k = (slot: Slot, zh: string, en: string, worth: number, tier: 1 | 2 | 3, ...styles: StyleId[]): Kind => ({ slot, name: [zh, en], worth, tier, styles });

export const KINDS = {
  tee: k("top", "T恤", "T-shirt", 12, 1, "sporty", "cute"),
  knit: k("top", "条纹毛衣", "striped jumper", 20, 1, "cosy", "cute"),
  shirt: k("top", "衬衫", "shirt", 24, 1, "elegant"),
  tank: k("top", "运动背心", "sports top", 14, 1, "sporty"),
  raincoat: k("top", "雨衣", "raincoat", 28, 1, "cosy", "cute"),
  hoodie: k("top", "连帽衫", "hoodie", 34, 2, "sporty", "cosy"),
  track: k("top", "运动外套", "track jacket", 40, 2, "sporty", "cool"),
  blazer: k("top", "西装外套", "blazer", 54, 2, "elegant", "cool"),
  puffer: k("top", "羽绒服", "puffer jacket", 62, 2, "cool", "cosy"),
  tang: k("top", "唐装", "Tang jacket", 88, 3, "elegant", "cool"),

  shorts: k("bottom", "短裤", "shorts", 12, 1, "sporty"),
  jeans: k("bottom", "长裤", "trousers", 22, 1, "cool"),
  leggings: k("bottom", "紧身裤", "leggings", 18, 1, "sporty"),
  pleats: k("bottom", "百褶裙", "pleated skirt", 24, 1, "cute"),
  joggers: k("bottom", "运动裤", "joggers", 30, 2, "sporty", "cosy"),
  tennis: k("bottom", "网球裙", "tennis skirt", 34, 2, "sporty", "cute"),
  maxi: k("bottom", "长裙", "long skirt", 48, 2, "elegant"),

  sun: k("dress", "连衣裙", "sundress", 32, 1, "cute"),
  dungarees: k("dress", "背带裤", "dungarees", 44, 2, "cute", "cool"),
  qipao: k("dress", "旗袍", "qipao", 98, 3, "elegant"),
  gown: k("dress", "公主裙", "ball gown", 150, 3, "elegant", "cute"),

  sneakers: k("shoes", "运动鞋", "trainers", 18, 1, "sporty"),
  flats: k("shoes", "芭蕾鞋", "ballet flats", 16, 1, "cute", "elegant"),
  sandals: k("shoes", "凉鞋", "sandals", 14, 1, "cosy"),
  wellies: k("shoes", "雨靴", "rain boots", 26, 1, "cute"),
  boots: k("shoes", "皮靴", "leather boots", 56, 2, "cool"),
  hightops: k("shoes", "高帮鞋", "high-tops", 46, 2, "cool", "sporty"),
  heels: k("shoes", "水晶鞋", "crystal shoes", 120, 3, "elegant"),

  cap: k("hat", "棒球帽", "cap", 14, 1, "sporty", "cool"),
  headband: k("hat", "运动头带", "headband", 10, 1, "sporty"),
  bow: k("hat", "蝴蝶结", "hair bow", 12, 1, "cute"),
  beanie: k("hat", "毛线帽", "bobble hat", 18, 1, "cosy"),
  sunhat: k("hat", "草帽", "sun hat", 34, 2, "elegant", "cosy"),
  beret: k("hat", "贝雷帽", "beret", 38, 2, "cute", "elegant"),
  crown: k("hat", "小皇冠", "little crown", 130, 3, "elegant"),
  tote: k("bag", "帆布包", "tote bag", 20, 1, "cosy"),
  satchel: k("bag", "斜挎包", "shoulder bag", 42, 2, "cool", "elegant"),
  starbag: k("bag", "星星包", "star bag", 72, 3, "cute"),
  kitbag: k("bag", "运动包", "sports bag", 36, 2, "sporty"),
  shades: k("extra", "墨镜", "sunglasses", 22, 1, "cool"),
  scarf: k("extra", "围巾", "scarf", 20, 1, "cosy"),
  beads: k("extra", "彩珠项链", "bead necklace", 16, 1, "cute"),
  earrings: k("extra", "星星耳环", "star earrings", 30, 2, "cute", "elegant"),
  pearls: k("extra", "珍珠项链", "pearl necklace", 84, 3, "elegant"),
} satisfies Record<string, Kind>;
export type KindId = keyof typeof KINDS;
export const KIND_IDS = Object.keys(KINDS) as KindId[];
export const kind = (id: KindId): Kind => KINDS[id];

export const SLOT_NAMES: Record<Slot, Pair> = {
  top: ["上衣", "Tops"], bottom: ["裤裙", "Bottoms"], dress: ["连身", "Dresses"], shoes: ["鞋子", "Shoes"],
  hat: ["帽子", "Hats"], bag: ["包包", "Bags"], extra: ["配饰", "Extras"],
};

export const SHOPS: Record<ShopId, { name: Pair; hue: string; hue2: string; hello: Pair }> = {
  clothes: { name: ["云朵衣橱", "Cloud Closet"], hue: "#ef7d95", hue2: "#fff3f1", hello: ["随便看看，都可以试穿！", "Have a look. You can try anything on!"] },
  shoes: { name: ["哒哒鞋店", "Pitter Patter"], hue: "#3f9fb5", hue2: "#eefafa", hello: ["走两步试试，舒服吗？", "Take a few steps. Comfy?"] },
  extras: { name: ["叮当配饰", "Jingle"], hue: "#8b6fc6", hue2: "#f6f1ff", hello: ["小小一件，马上不一样！", "One small thing changes the whole look!"] },
  sport: { name: ["跑跑运动", "Zoomies"], hue: "#4f9d69", hue2: "#eefaee", hello: ["今天去哪里运动？", "Where are we off to? Running? Tennis?"] },
};
export const SHOP_IDS = Object.keys(SHOPS) as ShopId[];
/** Which shop sells a kind: sports things together, the rest by what they are. */
export const shopOf = (id: KindId): ShopId => {
  const x = kind(id);
  return x.styles[0] === "sporty" ? "sport" : x.slot === "shoes" ? "shoes" : ["hat", "bag", "extra"].includes(x.slot) ? "extras" : "clothes";
};

export type PlaceId = "promenade" | "court" | "gym" | "cafe" | "rain" | "concert" | "snow" | "gala";
/** Somewhere to go. `styles` and `must` are what suits the place, `from` is the style level that opens it. */
export interface Place { name: Pair; from: number; styles: StyleId[]; must: KindId[]; ask: Pair }
export const PLACES: Record<PlaceId, Place> = {
  promenade: { name: ["海边散步", "Promenade"], from: 1, styles: ["elegant", "cute"], must: ["cap", "sunhat", "beret", "bow", "shades"], ask: ["一顶帽子、蝴蝶结或墨镜", "A hat, a bow or sunglasses"] },
  court: { name: ["打网球", "Tennis"], from: 1, styles: ["sporty"], must: ["sneakers", "hightops"], ask: ["一双运动鞋或高帮鞋", "Trainers or high-tops"] },
  gym: { name: ["健身", "Exercise"], from: 1, styles: ["sporty"], must: ["leggings", "joggers", "shorts"], ask: ["紧身裤、运动裤或短裤", "Leggings, joggers or shorts"] },
  cafe: { name: ["咖啡馆", "Café"], from: 1, styles: ["cute", "cosy"], must: ["tote", "satchel", "starbag"], ask: ["一个漂亮的包", "A pretty bag"] },
  rain: { name: ["踩水坑", "Puddle walk"], from: 2, styles: ["cosy", "cute"], must: ["raincoat", "wellies"], ask: ["雨衣或雨靴", "A raincoat or rain boots"] },
  concert: { name: ["演唱会", "Concert"], from: 3, styles: ["cool"], must: ["boots", "hightops", "shades"], ask: ["皮靴、高帮鞋或墨镜", "Boots, high-tops or sunglasses"] },
  snow: { name: ["玩雪", "Snow day"], from: 4, styles: ["cosy", "cool"], must: ["puffer", "beanie", "scarf"], ask: ["羽绒服、毛线帽或围巾", "A puffer, a bobble hat or a scarf"] },
  gala: { name: ["舞会", "Ball"], from: 5, styles: ["elegant"], must: ["gown", "qipao", "tang", "blazer"], ask: ["公主裙、旗袍、唐装或西装", "A gown, a qipao, a Tang jacket or a blazer"] },
};
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
