// The window onto the 3D stage.
import { useEffect, useRef, useState } from "react";
import { type Lang, word } from "../rules/words";
import type { View } from "../three/view";
import { Btn, useSize } from "./bits";

/** The code and the pictures for it come after the page is there. */
export function Window({ l, opened }: { l: Lang; opened: (v: View | null) => void }) {
  const [box, size] = useSize<HTMLDivElement>(), view = useRef<View | null>(null);
  const [state, setState] = useState<"wait" | "none" | "on">("wait"), [part, setPart] = useState(0), [busy, setBusy] = useState(false), [trouble, setTrouble] = useState(false), [go, setGo] = useState(0);
  useEffect(() => {
    const host = box.current;
    if (!host) return;
    let on = true;
    const c = document.createElement("canvas");
    c.className = "block size-full"; host.append(c);
    void (async () => {
      try {
        const { View: V } = await import("../three/view");
        const v = on ? await V.open(c, { busy: setBusy, trouble: () => setTrouble(true), loading: setPart }) : null;
        if (!on) { v?.close(); return; }
        if (!v) { setState("none"); return; }
        view.current = v; v.size(host.clientWidth, host.clientHeight); opened(v);
        await v.stage.settled(); await new Promise((ok) => setTimeout(ok, 60)); await v.stage.settled();
        if (on) setState("on");
      } catch { if (on) setTrouble(true); }
    })();
    return () => { on = false; opened(null); view.current?.close(); view.current = null; c.remove(); };
  }, [box, opened, go]);
  useEffect(() => { if (size.w) view.current?.size(size.w, size.h); }, [size]);
  const x = useRef<number | null>(null);
  return (
    <>
      <div ref={box} role="img" aria-label={word(l, "turn")} className="absolute inset-0 cursor-grab touch-none" onPointerDown={(e) => { x.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); view.current?.stage.touch(); }} onPointerMove={(e) => { if (x.current === null) return; view.current?.stage.turn((e.clientX - x.current) * 0.012); x.current = e.clientX; }} onPointerUp={() => { x.current = null; }} onPointerCancel={() => { x.current = null; }} />
      {state === "wait" && !trouble && <div className="pointer-events-none absolute inset-0 grid content-center justify-items-center gap-3 bg-panel p-6 text-center text-ink"><b className="font-display text-[20px]">{word(l, "loading")}</b><div className="h-2 w-44 overflow-hidden rounded-full bg-line">{/* dynamic: how much has come */}<div className="h-full bg-accent transition-[width]" style={{ width: `${Math.round(part * 100)}%` }} /></div><p className="max-w-[22rem] text-[14px] text-muted">{word(l, "slow")}</p></div>}
      {state === "none" && <p className="absolute inset-0 grid place-items-center bg-panel p-6 text-center text-[15px] text-ink">{word(l, "no3d")}</p>}
      {busy && state === "on" && <span className="pointer-events-none absolute bottom-4 left-4 size-6 animate-spin rounded-full border-[3px] border-paper border-t-accent" />}
      {trouble && <div className="absolute inset-x-3 bottom-16 mx-auto grid w-fit justify-items-center gap-2 rounded-2xl bg-paper p-3 text-[15px] text-ink"><p>{word(l, "trouble")}</p><Btn main onClick={() => { setTrouble(false); if (view.current) view.current.stage.again(); else { setState("wait"); setGo(go + 1); } }}>{word(l, "retry")}</Btn></div>}
    </>
  );
}
