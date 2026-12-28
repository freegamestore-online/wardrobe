// The mirror: everything about how the player looks.
import { type ReactNode, useState } from "react";
import { type Pair } from "../rules/data";
import { BROWS, DYES, EYES, FACES, HAIRS, type Looks, MIX, otherSkin, setGender, setMix, setTone, type Slide, SLIDES, slideAt, slideTo, stranger, type TabId, TABS, toneOf, TONES } from "../rules/people";
import { type Lang, word } from "../rules/words";
import { Btn, Chip, Pages, Shot } from "./bits";

export const TAB_IDS = Object.keys(TABS) as TabId[];

function Slider({ name, v, from, onChange }: { name: string; v: number; from: number; onChange: (v: number) => void }) {
  return (
    <label className="grid h-full min-h-[44px] grid-cols-[6.2rem_1fr] items-center gap-2 rounded-xl bg-paper px-3 text-[14px] leading-tight font-bold">
      <span>{name}</span>
      <input type="range" min={from} max={1} step={0.02} value={v} onChange={(e) => onChange(Number(e.target.value))} className="h-[44px] w-full min-w-0 touch-none accent-accent" />
    </label>
  );
}
const Dot = ({ on, color, label, onClick }: { on: boolean; color: string; label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} aria-pressed={on} onClick={onClick} className="grid h-full min-h-[44px] w-full place-items-center">
    {/* dynamic: the colour that this button gives */}
    <span className={`size-9 rounded-full border-2 ${on ? "border-accent ring-2 ring-accent" : "border-line"}`} style={{ background: color }} />
  </button>
);

/** Rows of different kinds on one page: big choices first, then the sliders. */
type Row = { id: string; el: ReactNode };

export function Mirror({ look, l, change, tab, setTab, tap }: { look: Looks; l: Lang; change: (n: Looks) => void; tab: TabId; setTab: (t: TabId) => void; tap: () => void }) {
  const [before, setBefore] = useState(look), words = [word(l, "prev"), word(l, "next")] as const, t = (p: Pair) => p[l];
  const pick = (n: Looks) => { tap(); change(n); }, other = otherSkin(look);
  const slides: Row[] = (SLIDES[tab] ?? []).map((s: Slide) => ({ id: s.id, el: <Slider name={t(s.name)} v={slideAt(look, s)} from={s.from ?? -1} onChange={(v) => change(slideTo(look, s, v))} /> }));
  const rows: Row[] = [];
  if (tab === "body") rows.push({ id: "sex", el: (
    <div className="flex h-full gap-1.5">
      {([["woman", 0], ["between", 0.5], ["man", 1]] as const).map(([w, g]) => <Chip key={w} on={Math.abs(look.gender - g) < 0.2} onClick={() => pick(setGender(look, g))}>{word(l, w)}</Chip>)}
    </div>
  ) });
  if (tab === "skin") rows.push({ id: "tone", el: (
    <div className="flex h-full gap-1.5">
      {TONES.map((x) => <Chip key={x.id} on={toneOf(look) === x.id} onClick={() => pick(setTone(look, x.id))}>{/* dynamic: the skin tone */}<span className="size-5 rounded-full border border-line" style={{ background: x.dot }} />{t(x.name)}</Chip>)}
      {other && <Chip on={false} onClick={() => pick(other)}>{word(l, "otherSkin")}</Chip>}
    </div>
  ) });
  if (tab === "face") MIX.forEach((n, i) => rows.push({ id: n[1], el: <Slider name={t(n)} v={look.mix[i]!} from={0} onChange={(v) => change(setMix(look, i, v))} /> }));

  let body: ReactNode;
  if (tab === "start") {
    body = (
      <>
        <Pages key="faces" of={FACES} w={76} h={76} words={words}>{(x, i) => <button key={i} type="button" aria-label={`${word(l, "me")} ${i + 1}`} onClick={() => pick(x)} className="min-h-0 overflow-hidden rounded-xl bg-paper"><Shot of={{ look: x, id: `f${i}` }} className="h-full w-full" /></button>}</Pages>
        <div className="flex shrink-0 gap-1.5">
          <Btn icon="dice" className="flex-1 !px-2" onClick={() => pick(stranger(Math.random))}>{word(l, "random")}</Btn>
          <Btn className="flex-1 !px-2" off={look === before} onClick={() => pick(before)}>{word(l, "reset")}</Btn>
        </div>
      </>
    );
  } else if (tab === "hair") {
    const styles = Object.keys(HAIRS), who = FACES[look.gender > 0.5 ? 1 : 0]!;
    body = (
      <>
        <Pages key="hair" of={styles} at={styles.indexOf(look.hair)} w={76} h={76} words={words}>{(x) => <button key={x} type="button" aria-pressed={look.hair === x} onClick={() => pick({ ...look, hair: x })} className={`flex min-h-0 flex-col items-center overflow-hidden rounded-xl bg-paper text-[11px] leading-tight font-bold ${look.hair === x ? "ring-2 ring-accent ring-inset" : ""}`}><Shot of={{ look: { ...who, hair: x, hairColor: "#4a3224" }, id: `${look.gender > 0.5 ? "m" : "w"}.${x}` }} className="w-full flex-1" /><span className="shrink-0 truncate pb-1">{t(HAIRS[x]!)}</span></button>}</Pages>
        <div className="flex h-[44px] shrink-0 gap-1.5">
          <Pages key="dyes" of={DYES} at={DYES.indexOf(look.hairColor)} w={44} h={44} words={words}>{(x) => <Dot key={x} on={look.hairColor === x} color={x} label={x} onClick={() => pick({ ...look, hairColor: x })} />}</Pages>
          <label className="relative grid size-[44px] shrink-0 place-items-center rounded-xl bg-paper text-accent" aria-label={word(l, "custom")}><span className="text-[20px] leading-none font-bold">+</span><input type="color" value={look.hairColor} onChange={(e) => change({ ...look, hairColor: e.target.value })} className="absolute inset-0 size-full cursor-pointer opacity-0" /></label>
        </div>
      </>
    );
  } else {
    const all = [...rows, ...slides];
    body = (
      <>
        {tab === "eyes" && <Pages key="eyes" of={Object.keys(EYES)} at={Object.keys(EYES).indexOf(look.eyes)} w={44} h={44} words={words} className="h-[44px] shrink-0">{(x) => <Dot key={x} on={look.eyes === x} color={EYES[x]!} label={x} onClick={() => pick({ ...look, eyes: x })} />}</Pages>}
        {tab === "brow" && <Pages key="brows" of={BROWS} at={BROWS.indexOf(look.brows)} w={44} h={44} words={words} className="h-[44px] shrink-0">{(x, i) => <Chip key={x} on={look.brows === x} onClick={() => pick({ ...look, brows: x })}>{i + 1}</Chip>}</Pages>}
        <Pages key={tab} of={all} w={260} h={46} words={words}>{(x) => <div key={x.id} className="min-h-0">{x.el}</div>}</Pages>
      </>
    );
  }
  return (
    <>
      <Pages key="tabs" of={TAB_IDS} at={TAB_IDS.indexOf(tab)} w={62} h={44} words={words} className="h-[44px] shrink-0">{(x) => <Chip key={x} on={tab === x} onClick={() => { tap(); if (x === "start") setBefore(look); setTab(x); }}>{t(TABS[x])}</Chip>}</Pages>
      {body}
    </>
  );
}
