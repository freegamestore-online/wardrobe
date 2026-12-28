import { COLORS, type ColorId, type KindId, kind, type Pair, PLACES, type PlaceId, STYLES } from "./data";
import type { Goal } from "./sim";
export type Lang = 0 | 1;
export const say = (l: Lang, p: Pair) => p[l];
export const fullName = (l: Lang, i: { kind: KindId; color: ColorId }) =>
  l ? `${COLORS[i.color].name[1]} ${kind(i.kind).name[1]}` : COLORS[i.color].name[0] + kind(i.kind).name[0];

const W = {
  street: ["逛街", "Shops"], wardrobe: ["衣橱", "Wardrobe"], out: ["出门", "Go out"], album: ["相册", "Album"],
  today: ["今天流行", "In fashion"], goal: ["目标", "Goal"], got: ["完成！+%", "Done! +%"],
  sleep: ["明天", "Next day"], done: ["好了", "Done"],
  buy: ["买下", "Buy"], haggle: ["讲价", "Haggle"], stop: ["停！", "Stop!"], soldOut: ["买走了", "Yours"],
  haggleHow: ["停在中间最便宜，只能试一次！", "Stop in the middle for the best price. One try!"],
  deal2: ["好吧好吧，大减价！", "Oh, all right. Big discount!"], deal1: ["那就便宜一点点。", "A little off, then."], deal0: ["不行不行，这个价很实在了。", "No, no. That's a fair price."],
  poor: ["金币不够。明天又有零花钱啦！", "Not enough coins. You get more pocket money tomorrow!"],
  bought: ["买到了！", "It's yours!"], wearNow: ["穿上", "Wear it"], keep: ["放进衣橱", "Put it away"],
  me: ["样子", "Me"], skin: ["肤色", "Skin"], hair: ["发型", "Hair"], tint: ["发色", "Colour"],
  surprise: ["帮我搭配", "Surprise me"], outfits: ["搭配", "Outfits"], saveOutfit: ["存下这一身", "Save this outfit"], savedOutfit: ["这一身存好了！", "Outfit saved!"],
  wearOutfit: ["穿这身", "Wear it"], dropOutfit: ["不要了", "Remove"], myOutfit: ["搭配 %", "Outfit %"],
  nothing: ["这里还是空的，去街上买吧。", "Nothing here yet. Go shopping!"],
  level: ["时髦 % 级", "Style level %"], hearts: ["还要 % 颗心", "% hearts to go"], maxLevel: ["最高级啦！", "Top level!"], opensAt: ["% 级开放", "Level %"],
  change: ["换衣服", "Change"], go: ["出发！", "Go!"], wishStyle: ["% 件", "% things"], wishTrend: ["一件今天流行的", "Something in fashion today"],
  star0: ["玩得开心！换一身再来？", "Have fun! Maybe try another outfit?"], star1: ["这身不错呀！", "Nice outfit!"], star2: ["你今天真好看！", "You look great today!"], star3: ["哇！太完美了！", "Wow! That is perfect!"],
  gotHearts: ["得到 % 颗心", "+% hearts"],
  pose: ["姿势", "Pose"], face: ["表情", "Face"], friend: ["朋友", "Friend"], selfie: ["自拍", "Selfie"], full: ["全身", "Full"], snap: ["拍照", "Take photo"], home: ["回家", "Go home"],
  kept: ["放进相册了！", "It's in your album!"], again: ["再拍一张", "One more"], toAlbum: ["看相册", "See album"],
  albumFull: ["相册满了，先删掉一张吧。", "Your album is full. Delete a picture first."], albumEmpty: ["还没有照片。出门去拍一张自拍吧！", "No pictures yet. Go out and take a selfie!"],
  wearAgain: ["再穿这身", "Wear this again"], bin: ["删掉", "Delete"], binSure: ["真的删掉？", "Really delete?"], keepIt: ["留着", "Keep it"], day: ["第 % 天", "Day %"],
  welcome: ["欢迎来到你的衣橱！", "Welcome to your wardrobe!"], welcomeSub: ["买漂亮衣服，搭配好，出门玩，拍自拍！", "Buy clothes you love, dress up, go out and take selfies!"],
  morning: ["早上好！", "Good morning!"], pocket: ["今天的零花钱 +%", "Today's pocket money +%"], newStock: ["店里都换了新货。", "The shops have new things in."], toShops: ["去逛街", "Go shopping"],
  lvUp: ["时髦 % 级啦！", "Style level %!"], lvPocket: ["零花钱变成每天 %", "Pocket money is now % a day"], lvPlace: ["新地方：%", "New place: %"], lvTier: ["店里来了更漂亮的衣服", "Fancier clothes are in the shops"],
  close: ["关闭", "Close"], turn: ["拖动转身", "Drag to turn"], back: ["返回", "Back"], next: ["下一页", "Next page"], prev: ["上一页", "Previous page"], tryOn: ["试穿中", "Trying on"],
  loading: ["正在准备三维画面…", "Getting the 3D ready…"], slow: ["第一次打开要下载几兆图片，请等一下。", "The first time takes a moment while pictures download."],
  trouble: ["有张图片没下载好。", "A picture didn't arrive."], retry: ["再试一次", "Try again"],
  no3d: ["这个浏览器打不开三维画面。游戏还能玩，只是看不到人物。换一个新一点的浏览器试试。", "This browser can't show 3D. You can still play, but you won't see your character. Try a newer browser."],
  woman: ["女", "Woman"], man: ["男", "Man"], between: ["中间", "In between"], random: ["随机", "Random"], reset: ["还原", "Reset"], custom: ["自选颜色", "Any colour"], otherSkin: ["换一种皮肤", "Other skin"],
  meet: ["先选一张脸，再慢慢改。每个地方都能调。", "Pick a face to start from, then change anything you like."], meetTitle: ["你是谁？", "Who are you?"], start: ["开始", "Start"],
  savePic: ["存图片", "Save picture"], shot: ["拍好了！", "Got it!"], alone: ["自己", "Just me"], places: ["去哪里？", "Where to?"], suitsFor: ["给%搭配", "For: %"], anything: ["不限", "Anywhere"],
  poseeasy: ["站着", "Relaxed"], posehip: ["叉腰", "Hand on hip"], posewave: ["挥手", "Wave"], posepeace: ["剪刀手", "Peace"], posecheer: ["欢呼", "Cheer"], posewalk: ["走路", "Walk"],
  moodcalm: ["平静", "Calm"], moodsmile: ["微笑", "Smile"], moodbeam: ["大笑", "Beam"], moodwink: ["眨眼", "Wink"], moodpout: ["嘟嘴", "Pout"],
} satisfies Record<string, Pair>;
export type Word = keyof typeof W;
export const word = (l: Lang, w: Word, n?: string | number) => {
  const text = W[w][l].replace("%", String(n ?? ""));
  return n === 1 ? text.replace("hearts", "heart") : text;
};

const styleList = (l: Lang, p: PlaceId) => PLACES[p].styles.map((x) => STYLES[x][l]).join(l ? " or " : "或");
/** The three things a place asks for, in words. */
export const wishText = (l: Lang, p: PlaceId, n: number): string =>
  n === 0 ? (l ? `2 ${styleList(l, p)} things` : `2 件${styleList(l, p)}的`) : n === 1 ? PLACES[p].ask[l] : word(l, "wishTrend");

export function goalText(l: Lang, g: Goal): string {
  const t: Record<string, Pair> = {
    buy: ["去店里买一件喜欢的", "Buy something you like"],
    trip: ["出门玩一次", "Go out somewhere"],
    snap: ["出门拍一张照片", "Take a photo while you're out"],
    outfit: g.n === 1 ? ["在衣橱里存一套搭配", "Save an outfit in your wardrobe"] : [`存 ${g.n} 套搭配`, `Save ${g.n} outfits`],
    perfect: g.n === 1 ? ["穿对衣服，拿到三颗星", "Get all 3 stars on a trip"] : [`三颗星出门 ${g.n} 次`, `Make ${g.n} trips with 3 stars`],
    been: [`去过 ${g.n} 个地方`, `Visit ${g.n} different places`],
    deal: ["讲价成功一次", "Haggle and get a discount"],
    level: [`时髦升到 ${g.n} 级`, `Reach style level ${g.n}`],
    kinds: [`衣橱里有 ${g.n} 种东西`, `Own ${g.n} different kinds`],
    shot: [`在 ${g.n} 个地方拍照`, `Take photos in ${g.n} places`],
  };
  return t[g.id]![l];
}
