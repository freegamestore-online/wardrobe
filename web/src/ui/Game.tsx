import { GameConfirm, GameShell, GameTopbar, useGameSounds } from "@freegamestore/games";
import { useCallback, useEffect, useRef, useState } from "react";

import { load, newSave, type Save } from "../rules/sim";
import type { Lang } from "../rules/words";
import { Play, type Sound } from "./Play";
import { dropPhotos } from "./store";

/** The first key is from the drawn version. Its things move over, and it stays as it was. */
const DRAWN = "wardrobe:v1", KEY = "wardrobe:v2", LANG = "wardrobe:lang";
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* Private mode: the game still plays. */ } };
const firstLang = (): Lang => { const l = read(LANG); return l === "0" || l === "1" ? (Number(l) as Lang) : navigator.language.toLowerCase().startsWith("zh") ? 0 : 1; };

const TEXT = {
  title: ["我的衣橱", "Wardrobe"],
  coins: ["金币", "Coins"],
  again: ["重新开始？", "Start again?"],
  lose: ["你的衣服、金币和照片都会没有，从第一天重新玩。", "You'll lose your clothes, your coins and your photos, and go back to day one."],
  yes: ["重新开始", "Start again"],
  no: ["继续玩", "Keep playing"],
  thanks: [
    "人物、头发和衣服来自 MakeHuman 及其社区（CC0）：Data Collection AB、Joel Palmius、Jonas Hauquier、Margaret Toigo、Elvaerwyn、culturalibre、RehmanPolanski、aethelraed、mindfront、wdg。场景照片来自 Poly Haven（CC0）。",
    "People, hair and clothes: MakeHuman and its community (CC0), with thanks to Data Collection AB, Joel Palmius, Jonas Hauquier, Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski, aethelraed, mindfront and wdg. Places: photographs from Poly Haven (CC0).",
  ],
  what: ["买衣服、搭配、出门拍照的三维换装游戏", "A 3D dress-up game about shopping, your wardrobe and going out"],
} as const;

const HOW = [
  ["样子：先选一张脸，再改性别、身材、皮肤、眼睛、头发和五官，每一样都能调。拖一下画面可以转身，放大镜可以看近一点。", "Me: pick a face to start from, then change gender, body, skin, eyes, hair and every part of the face. Drag the picture to turn around, and use the magnifier to look closer."],
  ["逛街：四家店每天换新货。衣服可以先试穿，还可以讲价，把指针停在绿色里最便宜。", "Shops: four shops with new things every day. Try clothes on first, or haggle. Stop the pointer in the green for the best price."],
  ["零花钱：每天都有。点“明天”就到新的一天，时髦等级越高，零花钱越多。", "Pocket money: you get some every day. Tap Next day to move on. The higher your style level, the more you get."],
  ["衣橱：点一下穿上，再点一下脱掉。喜欢的搭配可以存六套。", "Wardrobe: tap something to put it on, tap again to take it off. You can save six outfits you love."],
  ["出门：散步、打网球、健身、咖啡馆……每个地方想看不同的衣服。穿对了最多三颗星，每颗星是一颗心，心多了就升级，开放新地方。", "Go out: the promenade, tennis, exercise, the café and more. Each place suits different clothes. Dress right for up to three stars. Stars become hearts, and hearts raise your style level and open new places."],
  ["拍照：选姿势、表情和朋友，拍自拍或全身照，都会放进相册。", "Photos: choose a pose, a face and a friend, then take a selfie or a full picture. They all go in your album."],
  ["小标记：星星是今天流行的，爱心是适合你要去的地方的。", "Little signs: a star means it's in fashion today, a heart means it suits the place you're dressing for."],
] as const;

const Rules = ({ l }: { l: Lang }) => (
  <div className="grid gap-3 text-[16px] leading-relaxed">
    {HOW.map((x) => <p key={x[1]}>{x[l]}</p>)}
    <p>{l ? "The coins are pretend, and your game is saved on this device. More free games at " : "金币都是假的，不用花真钱。进度存在这台设备上。更多免费游戏："}<a className="font-bold text-accent underline" href="https://freegamestore.online">freegamestore.online</a></p>
  </div>
);

export default function Game() {
  const [l, setL] = useState<Lang>(firstLang);
  const [{ save, fresh }, setGame] = useState(() => { const old = load(read(KEY)); return { save: old ?? load(read(DRAWN)) ?? newSave(), fresh: !old }; });
  // The game changes its save as it plays, seed included, so only a counter may start a new screen.
  const [run, setRun] = useState(0);
  const [money, setMoney] = useState(save.money);
  const [ask, setAsk] = useState(false);
  const change = useCallback((s: Save) => { write(KEY, JSON.stringify(s)); setMoney(s.money); }, []);
  useEffect(() => { document.documentElement.lang = l ? "en" : "zh-CN"; write(LANG, String(l)); }, [l]);
  return (
    <GameShell
      topbar={
        <GameTopbar
          title={TEXT.title[l]}
          stats={[{ label: TEXT.coins[l], value: money, accent: true }]}
          rules={<Rules l={l} />}
          about={<div className="grid gap-2"><p>{TEXT.what[l]}</p><p className="text-[13px]">{TEXT.thanks[l]}</p></div>}
          onRestart={() => setAsk(true)}
          actions={<button type="button" onClick={() => setL(l ? 0 : 1)} aria-label={l ? "换成中文" : "Switch to English"} className="grid min-h-[36px] min-w-[36px] place-items-center rounded-lg text-[15px] font-bold text-accent">{l ? "中" : "EN"}</button>}
        />
      }
    >
      <Table key={run} save={save} fresh={fresh} l={l} change={change} />
      <GameConfirm open={ask} title={TEXT.again[l]} message={TEXT.lose[l]} confirmLabel={TEXT.yes[l]} cancelLabel={TEXT.no[l]} variant="danger" onCancel={() => setAsk(false)} onConfirm={() => { const s = newSave(); setAsk(false); dropPhotos(); setGame({ save: s, fresh: true }); setRun(run + 1); change(s); }} />
    </GameShell>
  );
}

function Table({ save, fresh, l, change }: { save: Save; fresh: boolean; l: Lang; change: (s: Save) => void }) {
  const p = useGameSounds(), play = useRef(p);
  play.current = p;
  const sound = useCallback((s: Sound) => { const x = play.current; ({ tap: x.playMove, coin: x.playScore, no: x.playError, level: x.playLevelUp, win: x.playClear, put: x.playDrop })[s](); }, []);
  return <Play save={save} fresh={fresh} l={l} saved={change} sound={sound} />;
}
