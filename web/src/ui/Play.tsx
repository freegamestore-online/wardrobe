// The game's screens: the stage on one side, what can be done there on the other.
import { GameModal } from "@freegamestore/games";
import { type ReactNode, useCallback, useEffect, useReducer, useRef, useState } from "react";
import { COLORS, HOME, kind, MOODS, OUTFITS, PLACE_IDS, PLACES, type PlaceId, POSES, SHOP_IDS, SHOPS, type ShopId, type Slot, SLOT_NAMES, STYLES } from "../rules/data";
import { friend, FRIENDS, type TabId, type Thing } from "../rules/people";
import * as S from "../rules/sim";
import { fullName, goalText, type Lang, type Word, wishText, word } from "../rules/words";
import type { View as Eye, Wish } from "../three/stage";
import type { View } from "../three/view";
import { Btn, Chip, Icon, type IconId, Pages, Shot, Stars, thumb } from "./bits";
import { Haggle, Print } from "./extras";
import { Mirror } from "./Mirror";
import { known, dropPhoto, photo, photoKey, savePhoto, studio } from "./store";
import { Window } from "./Window";

export type Sound = "tap" | "coin" | "no" | "level" | "win" | "put";
type Tab = "home" | "me" | "street" | "wardrobe" | "out" | "album";
const TABS: [Tab, IconId][] = [["home", "home"], ["me", "me"], ["street", "shop"], ["wardrobe", "hanger"], ["out", "pin"], ["album", "album"]];
const RACKS: { id: string; slots: Slot[]; name: readonly [string, string] }[] = [
  { id: "top", slots: ["top"], name: SLOT_NAMES.top }, { id: "bottom", slots: ["bottom"], name: SLOT_NAMES.bottom }, { id: "dress", slots: ["dress"], name: SLOT_NAMES.dress },
  { id: "shoes", slots: ["shoes"], name: SLOT_NAMES.shoes }, { id: "extra", slots: ["hat", "bag", "extra"], name: SLOT_NAMES.extra }, { id: "outfits", slots: [], name: ["搭配", "Outfits"] },
];
const EYE: Record<Slot, Eye> = { top: "upper", bottom: "legs", dress: "full", shoes: "feet", hat: "face", bag: "full", extra: "face" };
const LOOK_AT: Record<TabId, Eye> = { start: "upper", body: "full", limbs: "full", hair: "face", skin: "face", eyes: "face", face: "face", nose: "face", mouth: "face", brow: "face", ears: "face" };
/** Close-fitting clothes show what the body sliders do. */
const FITTED: Thing[] = [{ kind: "tank", color: "white" }, { kind: "leggings", color: "black" }];
type Say = { of: "welcome" } | { of: "morning" } | { of: "up"; level: number };

export function Play({ save: s, fresh, l, saved, sound }: { save: S.Save; fresh: boolean; l: Lang; saved: (s: S.Save) => void; sound: (x: Sound) => void }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [tab, setTab] = useState<Tab>("home"), [zoom, setZoom] = useState<Eye | null>(null);
  const [mirror, setMirror] = useState<TabId>("start");
  const [shop, setShop] = useState<ShopId>("clothes"), [offer, setOffer] = useState(-1), [deal, setDeal] = useState(false);
  const [rack, setRack] = useState(0), [slot, setSlot] = useState<Slot>("top");
  const [goal, setGoal] = useState<PlaceId | null>(null), [there, setThere] = useState<PlaceId | null>(null), [how, setHow] = useState<S.Setup>({ selfie: true, pose: "easy", mood: "smile", friend: null }), [knob, setKnob] = useState<"pose" | "face" | "friend">("pose");
  const [pic, setPic] = useState<number | null>(null), [picUrl, setPicUrl] = useState<string | null>(null), [sure, setSure] = useState(false);
  const [says, setSays] = useState<Say[]>(fresh ? [{ of: "welcome" }] : s.news && s.day > 1 ? [{ of: "morning" }] : []);
  const [toast, setToast] = useState(""), [flash, setFlash] = useState(false);
  const w = (x: Word, n?: string | number) => word(l, x, n), words = [w("prev"), w("next")] as const;
  const note = useRef(0), tell = (x: string) => { setToast(x); clearTimeout(note.current); note.current = window.setTimeout(() => setToast(""), 2600); };
  useEffect(() => () => clearTimeout(note.current), []);

  const slow = useRef(0);
  /** After every change: hand out a prize if a goal was met, keep the game, draw the page again. */
  const did = useCallback(() => {
    const g = S.claim(s);
    if (g) { sound("win"); setToast(word(l, "got", g.prize)); clearTimeout(note.current); note.current = window.setTimeout(() => setToast(""), 2600); }
    saved(s); redraw();
  }, [s, l, sound, saved]);
  /** A slider changes the look many times a second. The game is kept once it rests. */
  const looked = (look: S.Save["look"]) => { s.look = look; redraw(); clearTimeout(slow.current); slow.current = window.setTimeout(() => saved(s), 400); };
  useEffect(() => () => { clearTimeout(slow.current); saved(s); }, [s, saved]);
  const go = (t: Tab) => { sound("tap"); view.current?.stage.face(); setTab(t); setZoom(null); setOffer(-1); setDeal(false); setPic(null); setSure(false); if (t !== "out" && t !== "wardrobe") { setThere(null); setGoal(null); } if (t === "wardrobe") setThere(null); };

  /* What the stage shows */
  const o = offer >= 0 ? s.stock[shop][offer] : undefined, snap = s.photos.find((p) => p.id === pic);
  const things = S.wearing(s).map(({ kind: k, color }) => ({ kind: k, color }));
  let wish: Wish = { at: HOME, look: s.look, worn: things, pose: "easy", mood: "smile", friend: null, view: "full" };
  if (tab === "me") wish = { ...wish, mood: mirror === "start" ? "smile" : "calm", worn: mirror === "body" || mirror === "limbs" ? FITTED : things, view: LOOK_AT[mirror] };
  if (tab === "street") {
    wish.at = SHOPS[shop].at;
    if (o) {
      const sl = kind(o.kind).slot, off = sl === "dress" ? ["top", "bottom", "dress"] : sl === "top" || sl === "bottom" ? [sl, "dress"] : [sl];
      wish.worn = [...things.filter((x) => !off.includes(kind(x.kind).slot)), { kind: o.kind, color: o.color }]; wish.view = EYE[sl];
    }
  }
  if (tab === "wardrobe" && rack < 5) wish.view = slot === "hat" || slot === "extra" ? "upper" : EYE[slot];
  if (tab === "out" && there) wish = { ...wish, at: PLACES[there].at, pose: how.selfie ? "selfie" : how.pose, mood: how.mood, friend: friend(how.friend), view: how.selfie ? "selfie" : "full" };
  if (snap && !picUrl) wish = { at: PLACES[snap.place].at, look: snap.look, worn: Object.values(snap.worn), pose: snap.selfie ? "selfie" : snap.pose, mood: snap.mood, friend: friend(snap.friend), view: snap.selfie ? "selfie" : "full" };
  if (zoom) wish.view = zoom;

  const view = useRef<View | null>(null), [up, setUp] = useState(false);
  const opened = useCallback((v: View | null) => { view.current = v; studio.use(v); setUp(!!v); }, []);
  const key = JSON.stringify(wish), live = useRef(wish);
  live.current = wish;
  useEffect(() => { if (up) view.current?.stage.wish(live.current); }, [key, up]);

  /* Going out, and photos */
  const visit = (p: PlaceId) => {
    const r = S.visit(s, p);
    sound(r.stars === 3 ? "win" : "coin"); setThere(p); setZoom(null); setKnob("pose");
    tell(w(`star${r.stars}` as Word) + (r.hearts ? ` ${w("gotHearts", r.hearts)}` : ""));
    if (r.up) { sound("level"); setSays((x) => [...x, { of: "up", level: r.up! }]); }
    did();
  };
  const shoot = async () => {
    if (!there) return;
    const p = S.snap(s, there, how);
    if (!p) { sound("no"); tell(w("albumFull")); return; }
    setFlash(true); setTimeout(() => setFlash(false), 260); sound("put");
    const b = await view.current?.stage.photo(1080, 1350);
    if (b) savePhoto(p.id, b);
    did(); tell(w("kept"));
  };
  useEffect(() => {
    if (pic === null) { setPicUrl(null); return; }
    let on = true;
    const k = known(photoKey(pic));
    setPicUrl(k);
    // A picture that isn't on this device any more is taken again: the place, the clothes and the pose are all known.
    if (!k) void photo(pic).then(async (u) => {
      if (!on) return;
      if (u) { setPicUrl(u); return; }
      await new Promise((ok) => setTimeout(ok, 300));
      const v = view.current;
      await v?.stage.settled();
      const b = on && v?.stage.ready ? await v.stage.photo(1080, 1350) : null;
      if (b && on) setPicUrl(savePhoto(pic, b));
    });
    return () => { on = false; };
  }, [pic]);
  const share = async (p: S.Photo) => {
    const u = known(photoKey(p.id));
    if (!u) return;
    const name = `wardrobe-${p.place}-${p.id}.jpg`, file = new File([await (await fetch(u)).blob()], name, { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch(() => undefined); return; }
    const a = document.createElement("a");
    a.href = u; a.download = name; a.click();
  };

  /* The panels */
  const lv = S.level(s), need = S.nextLevel(s);
  const trend = (
    <span className="inline-flex items-center gap-1.5">
      {/* dynamic: today's colour */}
      <span className="size-4 rounded-full border border-line" style={{ background: COLORS[s.trend.color].main }} />{COLORS[s.trend.color].name[l]}{l ? ", " : "、"}{STYLES[s.trend.style][l]}
    </span>
  );
  const now = S.goal(s);
  let panel: ReactNode;
  if (tab === "home") panel = (
    <div className="grid content-center gap-2 text-[14px] leading-snug landscape:h-full">
      <div className="flex items-center justify-between gap-2"><b className="font-display text-[20px]">{w("day", s.day)}</b><span className="inline-flex items-center gap-1 font-bold text-accent"><Icon of="heart" full className="size-4" />{w("level", lv)}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-line" role="presentation">{/* dynamic: how far to the next level */}<div className="h-full rounded-full bg-accent" style={{ width: `${need ? 100 * need.part : 100}%` }} /></div>
      <p className="text-muted">{need ? w("hearts", need.left) : w("maxLevel")}</p>
      <p><b>{w("today")}: </b>{trend}</p>
      <p><b>{w("goal")}: </b>{goalText(l, now)}{now.n > 1 && ` (${Math.min(now.n, now.have(s))}/${now.n})`} <span className="font-bold text-warning">+{now.prize}</span></p>
      <Btn main className="w-full" onClick={() => { S.nextDay(s); sound("coin"); setSays((x) => [...x, { of: "morning" }]); did(); }}>{w("sleep")}  +{S.pocket(s)}</Btn>
    </div>
  );
  else if (tab === "me") panel = <Mirror look={s.look} l={l} change={looked} tab={mirror} setTab={(x) => { setMirror(x); setZoom(null); }} tap={() => sound("tap")} />;
  else if (tab === "street") panel = (
    <>
      <Pages of={SHOP_IDS} at={SHOP_IDS.indexOf(shop)} w={66} h={44} words={words} className="h-[44px] shrink-0">{(x) => <Chip key={x} on={x === shop} onClick={() => { sound("tap"); setShop(x); setOffer(-1); setDeal(false); setZoom(null); }}>{SHOPS[x].name[l]}</Chip>}</Pages>
      {deal && o ? <Haggle l={l} done={(at) => { const r = S.haggle(s, o, at); sound(r ? "coin" : "no"); tell(w(`deal${r}` as Word)); setDeal(false); did(); }} /> : (
        <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-1.5">
          {s.stock[shop].map((x, i) => (
            <button key={`${x.kind}${x.color}`} type="button" aria-pressed={i === offer} aria-label={`${fullName(l, x)} ${x.sold ? w("soldOut") : x.price}`} onClick={() => { sound("tap"); setOffer(i === offer ? -1 : i); setZoom(null); }} className={`relative flex min-h-0 min-w-0 flex-col items-center overflow-hidden rounded-xl bg-paper p-1 ${i === offer ? "ring-2 ring-accent ring-inset" : ""} ${x.sold ? "opacity-50" : ""}`}>
              {S.trendy(s, x) && <Icon of="star" full className="absolute top-1.5 left-1.5 size-4 text-warning" />}
              <Shot of={{ thing: { kind: x.kind, color: x.color } }} className="w-full flex-1" />
              <span className="shrink-0 text-[13px] leading-tight font-bold">{x.sold ? w("soldOut") : <><span className={x.price < x.was ? "text-success" : ""}>{x.price}</span>{x.price < x.was && <s className="ml-1 font-normal text-muted">{x.was}</s>}</>}</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex min-h-[44px] shrink-0 items-center gap-1.5">
        {!o ? <p className="flex-1 text-center text-[14px] text-muted">{SHOPS[shop].hello[l]}</p> : (
          <>
            <p className="min-w-0 flex-1 text-[14px] leading-tight font-bold">{fullName(l, o)}</p>
            {!o.sold && !o.tried && !deal && <Btn icon="tag" className="!px-3" onClick={() => { sound("tap"); setDeal(true); }}>{w("haggle")}</Btn>}
            {!o.sold && !deal && <Btn main onClick={() => {
              const had = S.buy(s, o);
              if (!had) { sound("no"); tell(w("poor")); return; }
              S.wear(s, had.id); sound("coin"); tell(w("bought")); did();
            }}>{w("buy")} {o.price}</Btn>}
          </>
        )}
      </div>
    </>
  );
  else if (tab === "wardrobe") {
    const r = RACKS[rack]!, mine = s.items.filter((i) => r.slots.includes(kind(i.kind).slot)).sort((a, b) => r.slots.indexOf(kind(a.kind).slot) - r.slots.indexOf(kind(b.kind).slot) || b.id - a.id);
    panel = (
      <>
        <div className="flex h-[44px] shrink-0 gap-0.5">{RACKS.map((x, i) => <Chip key={x.id} on={i === rack} className="!px-0 !text-[11px] sm:!text-[13px]" onClick={() => { sound("tap"); setRack(i); setZoom(null); if (x.slots[0]) setSlot(x.slots[0]); }}>{x.name[l]}</Chip>)}</div>
        {r.id === "outfits" ? (
          <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-1.5">
            {Array.from({ length: OUTFITS }, (_, i) => {
              const fit = s.outfits[i], on = fit && JSON.stringify(Object.entries(fit).sort()) === JSON.stringify(Object.entries(s.worn).sort());
              return (
                <button key={i} type="button" aria-label={fit ? `${w("wearOutfit")}: ${w("myOutfit", i + 1)}` : w("saveOutfit")} onClick={() => { if (fit) { S.wearOutfit(s, i); sound("put"); } else { S.keepOutfit(s, i); sound("coin"); tell(w("savedOutfit")); } did(); }} className={`flex min-h-0 flex-col items-center justify-center overflow-hidden rounded-xl p-1 text-[12px] leading-tight font-bold ${fit ? "bg-paper" : "border border-dashed border-line text-muted"} ${on ? "ring-2 ring-accent ring-inset" : ""}`}>
                  {fit ? <><span className="grid min-h-0 w-full flex-1 grid-cols-2 grid-rows-2">{S.wearing(s, fit).slice(0, 4).map((x) => <Shot key={x.id} of={{ thing: { kind: x.kind, color: x.color } }} className="h-full w-full" />)}</span>{i + 1}</> : `+ ${w("saveOutfit")}`}
                </button>
              );
            })}
          </div>
        ) : !mine.length ? <p className="grid flex-1 place-items-center text-center text-[14px] text-muted">{w("nothing")}</p> : (
          <Pages key={r.id} of={mine} w={78} h={78} words={words}>{(x) => {
            const on = s.worn[kind(x.kind).slot] === x.id;
            return (
              <button key={x.id} type="button" aria-pressed={on} aria-label={fullName(l, x)} onClick={() => { S.wear(s, x.id); setSlot(kind(x.kind).slot); setZoom(null); sound("put"); did(); }} className={`relative flex min-h-0 min-w-0 flex-col items-center overflow-hidden rounded-xl bg-paper p-0.5 text-[11px] leading-tight font-bold ${on ? "ring-2 ring-accent ring-inset" : ""}`}>
                <span className="absolute top-1 left-1 flex flex-col">{S.trendy(s, x) && <Icon of="star" full className="size-4 text-warning" />}{goal && S.suits(goal, x.kind) && <Icon of="heart" full className="size-4 text-accent" />}</span>
                {on && <span className="absolute top-1 right-1 rounded-full bg-accent p-0.5 text-paper"><Icon of="check" className="size-3" /></span>}
                <Shot of={{ thing: { kind: x.kind, color: x.color } }} className="w-full flex-1" /><span className="max-w-full shrink-0 truncate px-0.5 pb-0.5">{fullName(l, x)}</span>
              </button>
            );
          }}</Pages>
        )}
        <div className="flex shrink-0 gap-1.5">
          {r.id === "outfits" && s.outfits.some(Boolean)
            ? <Btn className="flex-1 !px-2" onClick={() => { const i = s.outfits.findIndex((x) => x && JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(s.worn).sort())); if (i < 0) { sound("no"); return; } s.outfits[i] = null; sound("tap"); did(); }}>{w("dropOutfit")}</Btn>
            : <Btn icon="dice" className="flex-1 !px-2" onClick={() => { S.surprise(s); sound("put"); did(); }}>{w("surprise")}</Btn>}
          {goal && <Btn main className="flex-1 !px-2" onClick={() => { sound("tap"); setTab("out"); setZoom(null); }}>{w("done")}: {PLACES[goal].name[l]}</Btn>}
        </div>
      </>
    );
  } else if (tab === "out" && there) {
    const set = (x: Partial<S.Setup>) => { sound("tap"); setHow({ ...how, ...x }); };
    panel = (
      <>
        <div className="flex h-[44px] shrink-0 gap-1.5">
          <Chip on={how.selfie} onClick={() => set({ selfie: true })}>{w("selfie")}</Chip><Chip on={!how.selfie} onClick={() => set({ selfie: false })}>{w("full")}</Chip>
          <Btn icon="home" className="shrink-0 !px-3 !text-[13px] whitespace-nowrap" onClick={() => { sound("tap"); setThere(null); setGoal(null); setZoom(null); }}>{w("home")}</Btn>
        </div>
        <div className="flex h-[44px] shrink-0 gap-1.5">{(["pose", "face", "friend"] as const).filter((x) => x !== "pose" || !how.selfie).map((x) => <Chip key={x} on={knob === x || (how.selfie && knob === "pose" && x === "face")} onClick={() => { sound("tap"); setKnob(x); }}>{w(x)}</Chip>)}</div>
        {knob === "friend" ? <Pages key="friends" of={[null, ...FRIENDS]} at={how.friend ? FRIENDS.findIndex((x) => x.id === how.friend) + 1 : 0} w={62} h={62} most={5} words={words}>{(f) => (
          <button key={f?.id ?? "none"} type="button" aria-pressed={how.friend === (f?.id ?? null)} onClick={() => set({ friend: f?.id ?? null })} className={`flex min-h-0 flex-col items-center justify-center overflow-hidden rounded-xl bg-paper text-[12px] font-bold ${how.friend === (f?.id ?? null) ? "ring-2 ring-accent ring-inset" : ""}`}>{f ? <><Shot of={{ look: f.look, id: f.id }} className="w-full flex-1" />{f.name[l]}</> : w("alone")}</button>
        )}</Pages>
          : knob === "face" || how.selfie ? <Pages key="moods" of={MOODS} at={MOODS.indexOf(how.mood)} w={74} h={44} words={words}>{(m) => <Chip key={m} on={how.mood === m} onClick={() => set({ mood: m })}>{w(`mood${m}`)}</Chip>}</Pages>
            : <Pages key="poses" of={POSES} at={POSES.indexOf(how.pose)} w={84} h={44} words={words}>{(m) => <Chip key={m} on={how.pose === m} onClick={() => set({ pose: m })}>{w(`pose${m}`)}</Chip>}</Pages>}
        <Btn main icon="camera" className="w-full shrink-0" onClick={() => void shoot()}>{w("snap")}</Btn>
      </>
    );
  } else if (tab === "out" && goal) {
    panel = (
      <>
        <div className="flex shrink-0 items-center gap-2"><Btn icon="left" className="!px-0" label={w("back")} onClick={() => { sound("tap"); setGoal(null); }} /><b className="min-w-0 flex-1 font-display text-[19px] leading-tight">{PLACES[goal].name[l]}</b><Stars n={S.stars(s, goal)} className="size-5" /></div>
        <ul className="grid min-h-0 flex-1 content-center gap-2 text-[15px] leading-snug">
          {S.wishes(s, goal).map((x, i) => (
            <li key={i} className="flex items-start gap-2"><span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${x.done ? "border-success bg-success text-paper" : "border-line"}`}>{x.done && <Icon of="check" className="size-3.5" />}</span><span className={x.done ? "text-muted" : "font-bold"}>{wishText(l, goal, i)}{i === 0 && !x.done && ` (${x.have}/${S.NEED})`}{i === 2 && <span className="block font-normal">{trend}</span>}</span></li>
          ))}
        </ul>
        <div className="flex shrink-0 gap-1.5"><Btn icon="hanger" className="flex-1 !px-2" onClick={() => { sound("tap"); setTab("wardrobe"); setZoom(null); }}>{w("change")}</Btn><Btn main className="flex-1" onClick={() => visit(goal)}>{w("go")}</Btn></div>
      </>
    );
  } else if (tab === "out") panel = (
    <>
      <b className="shrink-0 font-display text-[19px] leading-tight">{w("places")}</b>
      <Pages key="places" of={PLACE_IDS} w={70} h={78} words={words}>{(p) => {
        const open = S.isOpen(s, p);
        return (
          <button key={p} type="button" onClick={() => { if (!open) { sound("no"); tell(w("opensAt", PLACES[p].from)); return; } sound("tap"); setGoal(p); }} className="relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-paper text-[12px] leading-tight font-bold">
            <img src={thumb(p)} alt="" draggable={false} className={`min-h-0 w-full flex-1 object-cover ${open ? "" : "opacity-40 grayscale"}`} />
            {!open && <span className="absolute inset-x-0 top-[22%] grid justify-items-center gap-0.5"><Icon of="lock" /><span>{w("opensAt", PLACES[p].from)}</span></span>}
            <span className="flex w-full shrink-0 flex-col items-center py-1">{PLACES[p].name[l]}{open && <Stars n={s.today[p] ?? 0} className="size-3" />}</span>
          </button>
        );
      }}</Pages>
    </>
  );
  else if (snap) panel = (
    <div className="grid h-full content-center gap-2">
      <div className="flex items-center justify-between"><Btn icon="left" className="!px-0" label={w("back")} onClick={() => { sound("tap"); setPic(null); setSure(false); }} /><b className="font-display text-[18px]">{PLACES[snap.place].name[l]}</b><span className="text-[14px] text-muted">{w("day", snap.day)}</span></div>
      {sure ? <div className="flex gap-1.5"><Btn className="flex-1" onClick={() => { sound("tap"); setSure(false); }}>{w("keepIt")}</Btn><Btn main className="flex-1" onClick={() => { s.photos = s.photos.filter((x) => x !== snap); dropPhoto(snap.id); setPic(null); setSure(false); sound("tap"); did(); }}>{w("binSure")}</Btn></div>
        : <><Btn main icon="bag" className="w-full" off={!picUrl} onClick={() => void share(snap)}>{w("savePic")}</Btn><div className="flex gap-1.5"><Btn icon="hanger" className="flex-1 !px-2 !text-[14px]" onClick={() => { S.wearPhoto(s, snap); go("wardrobe"); sound("put"); did(); }}>{w("wearAgain")}</Btn><Btn className="!px-3 !text-[14px]" onClick={() => { sound("tap"); setSure(true); }}>{w("bin")}</Btn></div></>}
    </div>
  );
  else panel = s.photos.length ? (
    <Pages key="album" of={[...s.photos].reverse()} w={78} h={96} words={words}>{(p) => <button key={p.id} type="button" aria-label={`${PLACES[p.place].name[l]}, ${w("day", p.day)}`} onClick={() => { sound("tap"); setPic(p.id); }} className="min-h-0 overflow-hidden rounded-xl bg-paper"><Print id={p.id} place={p.place} /></button>}</Pages>
  ) : <p className="grid flex-1 place-items-center text-center text-[15px] text-muted">{w("albumEmpty")}</p>;

  const say = says[0], closeSay = () => { sound("tap"); setSays((x) => x.slice(1)); if (say?.of === "morning") { s.news = false; saved(s); } if (say?.of === "welcome") { setTab("me"); setMirror("start"); } };
  return (
    <div className="absolute inset-0 flex flex-col landscape:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-line">
        <Window l={l} opened={opened} />
        {snap && picUrl && <img src={picUrl} alt="" className="absolute inset-0 size-full bg-panel object-contain" />}
        {!snap && <button type="button" aria-label={w("face")} onClick={() => { sound("tap"); setZoom(wish.view === "face" ? "full" : wish.view === "full" ? "upper" : "face"); }} className={`absolute right-2 bottom-2 grid size-[44px] place-items-center rounded-full bg-paper text-accent ${there && how.selfie ? "hidden" : ""}`}><Icon of="zoom" /></button>}
        {flash && <div className="absolute inset-0 animate-fgs-fade bg-paper" />}
        <p aria-live="polite" className={`pointer-events-none absolute inset-x-3 top-3 mx-auto w-fit max-w-[90%] rounded-2xl bg-paper px-4 py-2 text-center text-[15px] leading-snug font-bold text-ink ${toast ? "" : "invisible"}`}>{toast}</p>
      </div>
      <div className="flex min-h-0 shrink-0 flex-col bg-panel portrait:w-full landscape:w-[min(46%,390px)]">
        <div className={`flex min-h-0 flex-col gap-1.5 p-2 landscape:flex-1 ${tab === "home" ? "" : "portrait:h-[clamp(236px,40dvh,440px)]"}`}>{panel}</div>
        <nav className="flex h-[52px] shrink-0 border-t border-line">
          {TABS.map(([t, icon]) => <button key={t} type="button" aria-current={tab === t ? "page" : undefined} onClick={() => go(t)} className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] leading-none font-bold ${tab === t ? "text-accent" : "text-muted"}`}><Icon of={icon} />{t === "home" ? (l ? "Home" : "首页") : w(t)}</button>)}
        </nav>
      </div>
      <GameModal open={!!say} onClose={closeSay} title={say?.of === "welcome" ? w("welcome") : say?.of === "morning" ? w("morning") : say ? w("lvUp", say.level) : ""}>
        <div className="grid gap-3 text-[16px] leading-relaxed text-ink">
          {say?.of === "welcome" && <><p>{w("welcomeSub")}</p><p>{w("meet")}</p></>}
          {say?.of === "morning" && <><p className="font-bold text-warning">{w("pocket", S.pocket(s))}</p><p>{w("newStock")}</p><p><b>{w("today")}: </b>{trend}</p></>}
          {say?.of === "up" && <><p>{w("lvPocket", S.pocket(s))}</p>{PLACE_IDS.filter((p) => PLACES[p].from === say.level).map((p) => <p key={p}>{w("lvPlace", PLACES[p].name[l])}</p>)}{say.level <= 3 && <p>{w("lvTier")}</p>}</>}
          <div className="flex gap-2">{say?.of === "morning" && <Btn className="flex-1" onClick={() => { closeSay(); go("street"); }}>{w("toShops")}</Btn>}<Btn main className="flex-1" onClick={closeSay}>{say?.of === "welcome" ? w("start") : w("done")}</Btn></div>
        </div>
      </GameModal>
    </div>
  );
}
