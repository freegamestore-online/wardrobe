// The small pieces every screen is made of.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { COLORS, PLACES, type PlaceId } from "../rules/data";
import { known, nameOf, studio, type Subject } from "./store";

const PATHS = {
  home: "M4 11 12 4l8 7v9h-5v-6H9v6H4z", me: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.6-6 8-6s8 2 8 6", shop: "M5 8h14l1 13H4zM8.5 8a3.5 3.5 0 0 1 7 0", hanger: "M12 9V8a2 2 0 1 1 2-2M12 9l9 7a1.6 1.6 0 0 1-1 3H4a1.6 1.6 0 0 1-1-3z",
  pin: "M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12ZM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z", album: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01", left: "m15 5-7 7 7 7", right: "m9 5 7 7-7 7", check: "m5 12.5 4.5 4.5L19 7.5", lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  star: "m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z", heart: "M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20Z", camera: "M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z", dice: "M5 5h14v14H5zM9 9h.01M15 15h.01M15 9h.01M9 15h.01", zoom: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16 16l5 5M8.5 11h5M11 8.5v5", bag: "M12 3v12m0 0-4-4m4 4 4-4M5 19h14", tag: "M4 4h8l8 8-8 8-8-8zM8.5 8.5h.01",
} as const;
export type IconId = keyof typeof PATHS;
export const Icon = ({ of, full = false, className = "size-5" }: { of: IconId; full?: boolean; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0`} fill={full ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[of]} /></svg>
);

export function Btn({ children, onClick, main = false, off = false, icon, className = "", label }: { children?: ReactNode; onClick: () => void; main?: boolean; off?: boolean; icon?: IconId; className?: string; label?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={off} aria-label={label} className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-[15px] leading-tight font-bold transition-transform active:scale-95 disabled:opacity-45 ${main ? "bg-accent text-paper" : "border border-line bg-paper text-ink"} ${className}`}>
      {icon && <Icon of={icon} />}{children}
    </button>
  );
}

/** A choice out of a few. */
export const Chip = ({ on, onClick, children, label, className = "" }: { on: boolean; onClick: () => void; children: ReactNode; label?: string; className?: string }) => (
  <button type="button" onClick={onClick} aria-pressed={on} aria-label={label} className={`flex h-full min-h-[44px] w-full min-w-0 items-center justify-center gap-1 rounded-xl px-1 text-center text-[13px] leading-tight font-bold ${on ? "bg-accent text-paper" : "bg-paper text-ink"} ${className}`}>{children}</button>
);

/** The size of an element, kept up to date. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null), [size, set] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const e = ref.current;
    if (!e || typeof ResizeObserver === "undefined") return;
    const look = () => set((s) => (s.w === e.clientWidth && s.h === e.clientHeight ? s : { w: e.clientWidth, h: e.clientHeight })), o = new ResizeObserver(look);
    o.observe(e); look();
    return () => o.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Shows as many things as fit, and arrows to the rest, so nothing ever scrolls. `at` is the one that should be in sight. */
export function Pages<T>({ of, w, h, at = -1, most = 99, words, children, className = "min-h-0 flex-1" }: { of: readonly T[]; w: number; h: number; at?: number; most?: number; words: readonly [string, string]; children: (x: T, i: number) => ReactNode; className?: string }) {
  const [ref, box] = useSize<HTMLDivElement>(), [page, setPage] = useState(0), GAP = 6, ARROW = 44;
  // On a tablet the pictures get bigger instead of leaving the room empty.
  if (box.w > 560 && h > 60) { w *= 1.6; h *= 1.6; }
  const fit = (width: number) => Math.max(1, Math.min(most, Math.floor((width + GAP) / (w + GAP))));
  const rows = Math.max(1, Math.floor((box.h + GAP) / (h + GAP))), strip = rows === 1;
  // On a strip the arrows sit at the ends. On a grid they get a row of their own.
  let cols = fit(box.w), each = cols * rows, more = of.length > each, down = rows;
  if (more && strip) { cols = fit(box.w - 2 * (ARROW + GAP)); each = cols; }
  if (more && !strip) { down = Math.max(1, Math.floor((box.h - ARROW + GAP - GAP) / (h + GAP))); each = cols * down; more = true; }
  const pages = Math.max(1, Math.ceil(of.length / each)), now = Math.min(page, pages - 1);
  useEffect(() => { if (at >= 0) setPage(Math.floor(at / each)); }, [at, each]);
  const first = now * each, go = (by: number) => setPage((now + by + pages) % pages);
  const arrow = (by: number) => <button type="button" onClick={() => go(by)} aria-label={words[by < 0 ? 0 : 1]} className="grid size-[44px] shrink-0 place-items-center rounded-xl text-accent"><Icon of={by < 0 ? "left" : "right"} /></button>;
  const lines = strip ? 1 : Math.max(1, more ? down : Math.min(rows, Math.ceil(of.length / cols)));
  const grid = (
    // dynamic: the number of columns and rows follows the room there is
    <div className="grid min-h-0 min-w-0 flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${lines}, minmax(0, ${more || strip ? "1fr" : `${h * 1.35}px`}))` }}>
      {of.slice(first, first + each).map((x, i) => children(x, first + i))}
    </div>
  );
  return (
    <div ref={ref} className={`min-w-0 overflow-hidden ${className}`}>
      {box.w > 0 && (more ? (strip
        ? <div className="flex h-full gap-1.5">{arrow(-1)}{grid}{arrow(1)}</div>
        : <div className="flex h-full flex-col">{grid}<div className="flex h-[44px] shrink-0 items-center justify-center gap-3 text-[13px] font-bold text-muted">{arrow(-1)}<span>{now + 1} / {pages}</span>{arrow(1)}</div></div>)
        : <div className="flex h-full">{grid}</div>)}
    </div>
  );
}

/** A small picture of a thing or a face. It is taken the first time somebody looks. */
export function Shot({ of, className = "" }: { of: Subject; className?: string }) {
  const key = nameOf(of), [url, setUrl] = useState(() => known(key));
  useEffect(() => {
    const have = known(key);
    setUrl(have);
    return have ? undefined : studio.ask(of, setUrl);
    // The name says everything about the picture.
  }, [key]);
  if (url) return <img src={url} alt="" draggable={false} className={`min-h-0 rounded-lg bg-shelf object-contain ${className}`} />;
  return (
    <span className={`grid min-h-0 place-items-center rounded-lg bg-shelf ${className}`}>
      {/* dynamic: the colour of the thing, until its picture is there */}
      <span className="size-6 animate-pulse rounded-full border border-line" style={{ background: "thing" in of ? COLORS[of.thing.color].main : of.look.hairColor }} />
    </span>
  );
}

export const Stars = ({ n, className = "size-4" }: { n: number; className?: string }) => <span className="inline-flex text-warning" aria-label={`${n}/3`}>{[1, 2, 3].map((i) => <Icon key={i} of="star" full={i <= n} className={className} />)}</span>;

export const thumb = (p: PlaceId) => `/kit/1/bg/${PLACES[p].at}.s.jpg`;
