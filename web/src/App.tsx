import { GameConfirm, GameShell, GameTopbar, useGameSounds } from "@freegamestore/games";
import { useCallback, useEffect, useRef, useState } from "react";

import { load, newSave, type Save } from "./game/sim";
import { Game, type Sound } from "./game/stage";
import type { Lang } from "./game/words";

const KEY = "wardrobe:v1", LANG = "wardrobe:lang";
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
  what: ["买衣服、搭配、出门拍照的换装游戏", "A dress-up game about shopping, your wardrobe and going out"],
} as const;

const HOW = [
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

export default function App() {
  const [l, setL] = useState<Lang>(firstLang);
  const [save, setSave] = useState<Save>(() => load(read(KEY)) ?? newSave());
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
          about={<p>{TEXT.what[l]}</p>}
          onRestart={() => setAsk(true)}
          actions={<button type="button" onClick={() => setL(l ? 0 : 1)} aria-label={l ? "换成中文" : "Switch to English"} className="grid min-h-[36px] min-w-[36px] place-items-center rounded-lg text-[15px] font-bold text-accent">{l ? "中" : "EN"}</button>}
        />
      }
    >
      <Play key={run} save={save} l={l} change={change} />
      <GameConfirm open={ask} title={TEXT.again[l]} message={TEXT.lose[l]} confirmLabel={TEXT.yes[l]} cancelLabel={TEXT.no[l]} variant="danger" onCancel={() => setAsk(false)} onConfirm={() => { const s = newSave(); setAsk(false); setSave(s); setRun(run + 1); change(s); }} />
    </GameShell>
  );
}

const isDark = () => document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);

function Play({ save, l, change }: { save: Save; l: Lang; change: (s: Save) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sounds = useGameSounds();
  const play = useRef(sounds);
  play.current = sounds;
  const [said, setSaid] = useState("");
  const [game] = useState(() => new Game(save, l, {
    sound: (s: Sound) => {
      const p = play.current;
      ({ tap: p.playMove, coin: p.playScore, no: p.playError, level: p.playLevelUp, win: p.playClear, put: p.playDrop })[s]();
    },
    change,
    live: setSaid,
  }));
  useEffect(() => game.speak(l), [game, l]);

  useEffect(() => {
    const c = canvas.current, g = c?.getContext("2d");
    if (!c || !g) return;
    game.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, k = 1, id = 0, last = 0, busy = 0;
    const size = () => {
      const r = c.getBoundingClientRect();
      w = r.width; h = r.height; k = Math.min(2.5, devicePixelRatio || 1);
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      last = 0;
    };
    const frame = (ms: number) => {
      id = requestAnimationFrame(frame);
      // Full speed while something moves, half speed while the player is thinking.
      if (!w || !h || (ms > busy && !game.lively && ms - last < 30)) return;
      last = ms;
      game.ui.dark = isDark();
      g.setTransform(k, 0, 0, k, 0, 0);
      game.draw(g, w, h, ms / 1000);
    };
    const at = (e: PointerEvent, go: (x: number, y: number) => void) => { const r = c.getBoundingClientRect(); busy = performance.now() + 700; go(e.clientX - r.left, e.clientY - r.top); };
    const down = (e: PointerEvent) => { if (e.isPrimary && e.button === 0) at(e, (x, y) => game.down(x, y)); };
    const up = (e: PointerEvent) => { if (e.isPrimary) at(e, (x, y) => game.up(x, y)); };
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("[role=dialog]") || /^(BUTTON|A|INPUT)$/.test((e.target as HTMLElement).tagName)) return;
      busy = performance.now() + 700;
      if (game.key(e.key)) e.preventDefault();
    };
    const watch = new ResizeObserver(size);
    watch.observe(c); size();
    c.addEventListener("pointerdown", down); c.addEventListener("pointerup", up); window.addEventListener("keydown", key);
    id = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(id); watch.disconnect(); c.removeEventListener("pointerdown", down); c.removeEventListener("pointerup", up); window.removeEventListener("keydown", key); };
  }, [game]);

  return (
    <>
      <canvas ref={canvas} tabIndex={0} role="application" aria-label={TEXT.what[l]} className="absolute inset-0 h-full w-full touch-none outline-none" />
      <p className="sr-only" aria-live="polite">{said}</p>
    </>
  );
}
