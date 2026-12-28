// The haggling game and the small prints in the album.
import { useEffect, useRef, useState } from "react";
import type { PlaceId } from "../rules/data";
import { type Lang, word } from "../rules/words";
import { Btn, thumb } from "./bits";
import { known, photo, photoKey } from "./store";

/** A photo in the album, or the place it was taken when the picture has to be made again. */
export function Print({ id, place }: { id: number; place: PlaceId }) {
  const [url, setUrl] = useState(() => known(photoKey(id)));
  useEffect(() => { let on = true; void photo(id).then((u) => { if (on) setUrl(u); }); return () => { on = false; }; }, [id]);
  return <img src={url ?? thumb(place)} alt="" draggable={false} className="size-full object-cover" />;
}

/** Stop the pointer in the middle. */
export function Haggle({ l, done }: { l: Lang; done: (at: number) => void }) {
  const dot = useRef<HTMLDivElement>(null), at = useRef(0);
  useEffect(() => {
    let id = 0;
    const t0 = performance.now(), go = (ms: number) => { const x = ((ms - t0) / 900) % 2; at.current = x < 1 ? x : 2 - x; if (dot.current) dot.current.style.left = `${at.current * 100}%`; id = requestAnimationFrame(go); };
    id = requestAnimationFrame(go);
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="grid min-h-0 flex-1 content-center gap-3">
      <p className="text-center text-[14px]">{word(l, "haggleHow")}</p>
      <div className="relative h-7 overflow-hidden rounded-full bg-line"><div className="absolute inset-y-0 left-[30%] w-[40%] bg-warning opacity-50" /><div className="absolute inset-y-0 left-[43%] w-[14%] bg-success" /><div ref={dot} className="absolute inset-y-0 w-1.5 -translate-x-1/2 rounded-full bg-ink" /></div>
      <Btn main className="w-full" onClick={() => done(at.current)}>{word(l, "stop")}</Btn>
    </div>
  );
}
