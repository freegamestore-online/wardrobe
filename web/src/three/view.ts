// Opens the 3D window on a canvas and keeps it running. Everything heavy is behind this file, so the page itself opens at once.
import { WebGLRenderer } from "three";
import { Kit } from "./load";
import type { Fine } from "./shape";
import { Stage } from "./stage";

export interface Ears { busy(on: boolean): void; trouble(): void; loading(part: number): void }

export class View {
  private frame = 0; private slow = 0; private last = 0; private ratio: number; private box = { w: 1, h: 1 };
  private constructor(readonly gl: WebGLRenderer, readonly kit: Kit, readonly stage: Stage) {
    this.ratio = Math.min(2, devicePixelRatio || 1);
    const go = (ms: number) => { this.frame = requestAnimationFrame(go); this.pace(ms); stage.tick(ms); };
    this.frame = requestAnimationFrame(go);
    gl.domElement.addEventListener("webglcontextrestored", () => stage.restore());
  }

  /** Gives null where the browser has no 3D. */
  static async open(canvas: HTMLCanvasElement, on: Ears): Promise<View | null> {
    if (typeof WebGL2RenderingContext === "undefined") return null;
    const probe = document.createElement("canvas").getContext("webgl2");
    if (!probe) return null;
    probe.getExtension("WEBGL_lose_context")?.loseContext();
    const kit = new Kit();
    kit.onload = () => on.loading(kit.came / Math.max(8, kit.asked));
    const [fines] = await Promise.all([kit.json<Record<string, Fine>>("fines.json"), kit.start(), kit.pack("body"), kit.pack("shapes")]);
    let gl: WebGLRenderer;
    try { gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); } catch { return null; }
    gl.setClearColor(0, 0);
    const stage = new Stage({ gl, src: kit, fines });
    stage.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    stage.onbusy = on.busy;
    stage.ontrouble = () => on.trouble();
    return new View(gl, kit, stage);
  }

  size(w: number, h: number) { this.box = { w, h }; this.stage.size(w, h, this.ratio); }
  /** A phone that can't keep up gets a slightly softer picture. */
  private pace(ms: number) {
    const gap = ms - this.last;
    this.last = ms;
    if (!this.stage.ready || gap > 400) { this.slow = 0; return; }
    this.slow = Math.max(0, this.slow + (gap > 48 ? 1 : -1.5));
    if (this.slow > 25 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio * 0.8); this.slow = 0; this.size(this.box.w, this.box.h); }
  }
  close() { cancelAnimationFrame(this.frame); this.stage.forget(); this.gl.dispose(); this.gl.forceContextLoss(); }
}
