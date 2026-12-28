// The street, the shop fronts and the rooms behind them.
import { type G, goods, type Thing } from "./art";
import { box, type R, type Ui } from "./ui";

export function sky(ui: Ui, r: R) {
  const { g, u, t, dark } = ui, s = g.createLinearGradient(0, r.y, 0, r.y + r.h);
  s.addColorStop(0, dark ? "#2b2450" : "#a5defa"); s.addColorStop(0.6, dark ? "#6d4a7d" : "#ffe9d6"); s.addColorStop(1, dark ? "#4a3a55" : "#f1cdb0");
  g.fillStyle = s; g.fillRect(r.x, r.y, r.w, r.h);
  g.fillStyle = dark ? "rgba(255,255,255,.7)" : "rgba(255,255,255,.85)";
  if (dark) { for (let i = 0; i < 24; i++) { g.beginPath(); g.arc(r.x + ((i * 97) % 100) / 100 * r.w, r.y + ((i * 41) % 100) / 100 * r.h * 0.6, 1.2 + (i % 3) * 0.5, 0, 7); g.fill(); } return; }
  g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
  for (let i = 0; i < 3; i++) {
    const x = r.x + ((i * 0.37 * r.w + t * 6 * u) % (r.w + 120 * u)) - 60 * u, y = r.y + (24 + i * 34) * u;
    g.beginPath(); for (const [a, b, c] of [[0, 0, 15], [17, -6, 18], [36, 1, 14]] as const) { g.moveTo(x + a * u + c * u, y + b * u); g.arc(x + a * u, y + b * u, c * u, 0, 7); } g.fill();
  }
  g.restore();
}

export function awning(g: G, r: R, hue: string, n = 6) {
  const w = r.w / n;
  for (let i = 0; i < n; i++) {
    g.beginPath(); g.moveTo(r.x + i * w, r.y); g.lineTo(r.x + (i + 1) * w, r.y); g.lineTo(r.x + (i + 1) * w, r.y + r.h - w / 2);
    g.arc(r.x + (i + 0.5) * w, r.y + r.h - w / 2, w / 2, 0, Math.PI); g.closePath();
    g.fillStyle = i % 2 ? "#fffaf3" : hue; g.fill(); g.strokeStyle = "rgba(60,20,30,.28)"; g.lineWidth = 1.4; g.stroke();
  }
}

/** One shop on the street, with real goods in the window. */
export function front(ui: Ui, id: string, r: R, name: string, hue: string, hue2: string, show: Thing[], go: () => void) {
  const { g, u, dark } = ui, down = ui.held === id ? 2 : 0;
  r = box(r.x, r.y + down, r.w, r.h);
  ui.round(box(r.x + 2, r.y + r.h - 6 * u, r.w - 4, 11 * u), 6 * u, "rgba(60,20,30,.22)");
  ui.round(r, 12 * u, hue, "rgba(60,20,30,.35)", 2);
  const sh = Math.max(24, r.h * 0.2), ah = r.h * 0.17;
  ui.round(box(r.x + 6 * u, r.y + 5 * u, r.w - 12 * u, sh), 8 * u, "#fffaf3");
  ui.text(name, r.x + r.w / 2, r.y + 5 * u + sh / 2, 15.5, { color: "#43292f", bold: 800, max: r.w - 24 * u });
  const y = r.y + sh + 9 * u, win = box(r.x + 8 * u, y + ah * 0.6, r.w * 0.68 - 10 * u, r.y + r.h - y - ah * 0.6 - 10 * u);
  const door = box(r.x + r.w * 0.7 + 2 * u, win.y, r.w * 0.3 - 10 * u, r.y + r.h - win.y);
  ui.round(win, 6 * u, dark ? "#ffe7a8" : hue2, "rgba(60,20,30,.4)", 2);
  ui.round(door, 6 * u, dark ? "#ffd98a" : "#fffaf3", "rgba(60,20,30,.4)", 2);
  g.fillStyle = "rgba(60,20,30,.55)"; g.beginPath(); g.arc(door.x + door.w * 0.22, door.y + door.h * 0.6, 2.6 * u, 0, 7); g.fill();
  const inner = box(win.x, win.y + ah * 0.35, win.w, win.h - ah * 0.35), n = show.length, s = Math.min(inner.h * 0.88, (inner.w / Math.max(1, n)) * 0.94);
  show.forEach((x, i) => goods(g, x, inner.x + (inner.w * (i + 0.5)) / n, inner.y + inner.h / 2, s));
  awning(g, box(r.x - 3 * u, y, r.w + 6 * u, ah), hue, 8);
  ui.ring(id, r, 12 * u);
  ui.hit(id, r, go);
}

/** A shop seen from inside: papered wall, skirting and a wooden floor. */
export function inside(ui: Ui, r: R, hue: string, hue2: string, floor = 0.78) {
  const { g, u, dark } = ui, fy = r.y + r.h * floor;
  g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
  g.fillStyle = dark ? "#40333f" : hue2; g.fillRect(r.x, r.y, r.w, r.h);
  g.globalAlpha = dark ? 0.16 : 0.13; g.fillStyle = hue;
  for (let x = r.x; x < r.x + r.w; x += 44 * u) g.fillRect(x, r.y, 22 * u, fy - r.y);
  g.globalAlpha = 1;
  g.fillStyle = dark ? "#6b4c40" : "#e2b48a"; g.fillRect(r.x, fy, r.w, r.y + r.h - fy);
  g.strokeStyle = dark ? "#553a31" : "#cc9a6e"; g.lineWidth = 1.6; g.beginPath();
  for (let y = fy + 16 * u; y < r.y + r.h; y += 18 * u) { g.moveTo(r.x, y); g.lineTo(r.x + r.w, y); }
  g.stroke();
  g.fillStyle = dark ? "#2c222c" : "#fffaf3"; g.fillRect(r.x, fy - 7 * u, r.w, 8 * u);
  g.restore();
}
