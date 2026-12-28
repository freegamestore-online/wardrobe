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
export const ALBUM = 60;

/** The colours of real cloth, a little muted. */
export const COLORS: Record<ColorId, { name: Pair; main: string }> = {
  red: { name: ["红色", "Red"], main: "#8f2b2e" },
  pink: { name: ["粉色", "Pink"], main: "#d3a0ab" },
  yellow: { name: ["黄色", "Yellow"], main: "#c99a3f" },
  green: { name: ["绿色", "Green"], main: "#4a6850" },
  blue: { name: ["蓝色", "Blue"], main: "#375580" },
  purple: { name: ["紫色", "Purple"], main: "#5f4a7a" },
  white: { name: ["白色", "White"], main: "#efebe4" },
  black: { name: ["黑色", "Black"], main: "#26262b" },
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

/** `own` is the colour a thing has in its photo. In that colour it keeps its pattern as it is. */
export interface Kind { slot: Slot; name: Pair; worth: number; tier: 1 | 2 | 3; styles: StyleId[]; own?: ColorId }
const k = (slot: Slot, zh: string, en: string, worth: number, tier: 1 | 2 | 3, own: ColorId | 0, ...styles: StyleId[]): Kind => ({ slot, name: [zh, en], worth, tier, styles, own: own || undefined });

export const KINDS = {
  tee: k("top", "T恤", "T-shirt", 12, 1, 0, "sporty", "cute"),
  knit: k("top", "条纹毛衣", "striped jumper", 22, 1, 0, "cosy", "cute"),
  sweater: k("top", "毛衣", "jumper", 24, 1, 0, "cosy"),
  shirt: k("top", "衬衫", "shirt", 24, 1, 0, "elegant", "cool"),
  blouse: k("top", "条纹衬衣", "striped blouse", 26, 1, "red", "elegant", "cute"),
  tank: k("top", "运动背心", "sports top", 14, 1, 0, "sporty"),
  track: k("top", "运动外套", "track top", 36, 2, 0, "sporty", "cool"),
  raincoat: k("top", "雨衣", "raincoat", 32, 1, 0, "cosy", "cute"),
  jacket: k("top", "工装外套", "field jacket", 48, 2, "green", "cool", "cosy"),
  blazer: k("top", "西装外套", "blazer", 54, 2, "black", "elegant", "cool"),
  puffer: k("top", "羽绒服", "puffer jacket", 62, 2, 0, "cool", "cosy"),
  double: k("top", "双排扣外套", "double-breasted jacket", 78, 3, "blue", "elegant", "cool"),
  dinner: k("top", "礼服外套", "dinner jacket", 96, 3, "white", "elegant"),

  runshorts: k("bottom", "跑步短裤", "running shorts", 12, 1, 0, "sporty"),
  shorts: k("bottom", "牛仔短裤", "denim shorts", 18, 1, "blue", "cute", "cool"),
  jeans: k("bottom", "牛仔裤", "jeans", 24, 1, "blue", "cool"),
  leggings: k("bottom", "紧身裤", "leggings", 18, 1, 0, "sporty"),
  skirt: k("bottom", "短裙", "skirt", 24, 1, "green", "elegant", "cute"),
  joggers: k("bottom", "运动裤", "joggers", 30, 2, 0, "sporty", "cosy"),
  tennis: k("bottom", "网球裙", "tennis skirt", 34, 2, 0, "sporty", "cute"),
  slim: k("bottom", "修身牛仔裤", "slim jeans", 36, 2, "blue", "cool", "cute"),
  trousers: k("bottom", "西裤", "suit trousers", 40, 2, "black", "elegant"),
  maxi: k("bottom", "层叠长裙", "tiered skirt", 48, 2, "white", "elegant", "cute"),

  sun: k("dress", "碎花连衣裙", "flower dress", 34, 1, "red", "cute"),
  tunic: k("dress", "直筒连衣裙", "shift dress", 38, 1, "white", "elegant"),
  dungarees: k("dress", "背带裤", "dungarees", 44, 2, "blue", "cute", "cool"),
  flapper: k("dress", "印花长裙", "print dress", 52, 2, "green", "cosy", "elegant"),
  ruffle: k("dress", "荷叶边裙", "ruffle dress", 56, 2, "purple", "cute"),
  leopard: k("dress", "豹纹裙", "leopard dress", 60, 2, "yellow", "cool"),
  tiered: k("dress", "层叠长裙", "tiered dress", 84, 3, "white", "elegant", "cute"),
  halter: k("dress", "挂脖礼服裙", "halter dress", 98, 3, "red", "elegant"),
  gown: k("dress", "拖尾晚礼服", "evening gown", 150, 3, 0, "elegant"),
  kimono: k("dress", "和服长袍", "kimono robe", 90, 3, "pink", "elegant", "cosy"),

  sneakers: k("shoes", "跑步鞋", "running shoes", 20, 1, "blue", "sporty"),
  walkers: k("shoes", "休闲鞋", "walking shoes", 22, 1, "black", "cosy", "sporty"),
  loafers: k("shoes", "皮鞋", "leather shoes", 28, 1, "yellow", "elegant", "cosy"),
  wellies: k("shoes", "雨靴", "rain boots", 26, 1, 0, "cute"),
  hightops: k("shoes", "高帮鞋", "high-tops", 46, 2, 0, "cool", "sporty"),
  ankle: k("shoes", "短靴", "ankle boots", 52, 2, "black", "cool"),
  boots: k("shoes", "长靴", "tall boots", 66, 2, "black", "cool", "elegant"),
  patent: k("shoes", "漆皮鞋", "patent shoes", 88, 3, "black", "elegant"),

  cap: k("hat", "棒球帽", "cap", 14, 1, 0, "sporty", "cool"),
  headband: k("hat", "运动头带", "headband", 10, 1, 0, "sporty"),
  beanie: k("hat", "毛线帽", "bobble hat", 18, 1, 0, "cosy"),
  sunhat: k("hat", "草帽", "sun hat", 34, 2, "yellow", "elegant", "cosy"),
  fedora: k("hat", "绅士帽", "fedora", 38, 2, "black", "cool", "elegant"),
  tiara: k("hat", "头冠", "tiara", 130, 3, "white", "elegant"),
  tote: k("bag", "帆布包", "tote bag", 20, 1, 0, "cosy"),
  satchel: k("bag", "斜挎包", "shoulder bag", 42, 2, 0, "cool", "elegant"),
  backpack: k("bag", "双肩包", "backpack", 36, 2, 0, "sporty", "cute"),
  shades: k("extra", "墨镜", "sunglasses", 22, 1, 0, "cool"),
  scarf: k("extra", "围巾", "scarf", 20, 1, 0, "cosy"),
  beads: k("extra", "珠子项链", "bead necklace", 16, 1, 0, "cute"),
  earrings: k("extra", "耳环", "earrings", 30, 2, 0, "cute", "elegant"),
  pearls: k("extra", "珍珠项链", "pearl necklace", 84, 3, "white", "elegant"),
} satisfies Record<string, Kind>;
export type KindId = keyof typeof KINDS;
export const KIND_IDS = Object.keys(KINDS) as KindId[];
export const kind = (id: KindId): Kind => KINDS[id];

/** Things from the drawn version of the game, and what each became. */
export const WAS: Record<string, KindId> = {
  hoodie: "sweater", tang: "dinner", pleats: "skirt", qipao: "halter", flats: "loafers", sandals: "walkers", heels: "patent",
  bow: "headband", beret: "fedora", crown: "tiara", starbag: "backpack", kitbag: "backpack",
};

export const SLOT_NAMES: Record<Slot, Pair> = {
  top: ["上衣", "Tops"], bottom: ["裤裙", "Bottoms"], dress: ["连身", "Dresses"], shoes: ["鞋子", "Shoes"],
  hat: ["帽子", "Hats"], bag: ["包包", "Bags"], extra: ["配饰", "Extras"],
};
export const SLOTS = Object.keys(SLOT_NAMES) as Slot[];

/** `at` is the photographed room each shop is in. */
export const SHOPS: Record<ShopId, { name: Pair; hello: Pair; at: string }> = {
  clothes: { name: ["云朵衣橱", "Cloud Closet"], hello: ["随便看看，都可以试穿。", "Have a look. You can try anything on."], at: "witsand_woolshop" },
  shoes: { name: ["哒哒鞋店", "Pitter Patter"], hello: ["走两步试试，舒服吗？", "Take a few steps. Comfy?"], at: "leadenhall_market" },
  extras: { name: ["叮当配饰", "Jingle"], hello: ["小小一件，马上不一样。", "One small thing changes the whole look."], at: "decor_shop" },
  sport: { name: ["跑跑运动", "Zoomies"], hello: ["今天去哪里运动？", "Where are we off to? Running? Tennis?"], at: "wooden_lounge" },
};
export const SHOP_IDS = Object.keys(SHOPS) as ShopId[];
/** Which shop sells a kind: sports things together, the rest by what they are. */
export const shopOf = (id: KindId): ShopId => {
  const x = kind(id);
  return x.styles[0] === "sporty" ? "sport" : x.slot === "shoes" ? "shoes" : ["hat", "bag", "extra"].includes(x.slot) ? "extras" : "clothes";
};

export type PlaceId = "promenade" | "court" | "gym" | "cafe" | "rain" | "concert" | "snow" | "gala";
/** Somewhere to go. `styles` and `must` are what suits the place, `from` is the style level that opens it. */
export interface Place { name: Pair; from: number; styles: StyleId[]; must: KindId[]; ask: Pair; at: string }
export const PLACES: Record<PlaceId, Place> = {
  promenade: { name: ["散步", "Promenade"], from: 1, styles: ["elegant", "cute"], must: ["cap", "sunhat", "fedora", "shades"], ask: ["一顶帽子或墨镜", "A hat or sunglasses"], at: "belvedere" },
  court: { name: ["球场", "Sports court"], from: 1, styles: ["sporty"], must: ["sneakers", "hightops"], ask: ["一双跑步鞋或高帮鞋", "Running shoes or high-tops"], at: "netball_court" },
  gym: { name: ["健身", "Exercise"], from: 1, styles: ["sporty"], must: ["leggings", "joggers", "runshorts"], ask: ["紧身裤、运动裤或跑步短裤", "Leggings, joggers or running shorts"], at: "gym_01" },
  cafe: { name: ["咖啡馆", "Café"], from: 1, styles: ["cute", "cosy"], must: ["tote", "satchel", "backpack"], ask: ["一个包", "A bag"], at: "comfy_cafe" },
  rain: { name: ["雨后夜街", "Rainy street"], from: 2, styles: ["cosy", "cute"], must: ["raincoat", "wellies"], ask: ["雨衣或雨靴", "A raincoat or rain boots"], at: "cobblestone_street_night" },
  concert: { name: ["演出", "Concert"], from: 3, styles: ["cool"], must: ["boots", "ankle", "hightops", "shades"], ask: ["靴子、高帮鞋或墨镜", "Boots, high-tops or sunglasses"], at: "theater_01" },
  snow: { name: ["雪天", "Snow day"], from: 4, styles: ["cosy", "cool"], must: ["puffer", "beanie", "scarf"], ask: ["羽绒服、毛线帽或围巾", "A puffer, a bobble hat or a scarf"], at: "snowy_forest_path_01" },
  gala: { name: ["舞会", "Ball"], from: 5, styles: ["elegant"], must: ["gown", "halter", "tiered", "dinner", "double", "blazer"], ask: ["礼服裙或西装", "A gown or a suit jacket"], at: "ballroom" },
};
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
/** The dressing room at home. */
export const HOME = "photo_studio_loft_hall";
/** Which way each photographed room is turned, in degrees, so that the best of it is behind the person. */
export const TURN: Record<string, number> = {
  belvedere: 200, netball_court: 180, gym_01: 45, comfy_cafe: 130, cobblestone_street_night: 320, theater_01: 90, snowy_forest_path_01: 45, ballroom: 70,
  witsand_woolshop: 45, leadenhall_market: 180, decor_shop: 235, wooden_lounge: 180, photo_studio_loft_hall: 0,
};

export const POSES = ["easy", "hip", "wave", "peace", "cheer", "walk"] as const;
export type PoseId = (typeof POSES)[number];
export const MOODS = ["calm", "smile", "beam", "wink", "pout"] as const;
export type MoodId = (typeof MOODS)[number];
