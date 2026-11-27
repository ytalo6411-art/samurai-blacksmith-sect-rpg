"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Appearance, Horse, Item, Look } from "@/game/core/types";
import { Buf, hex, shade } from "@/game/art/pixel";
import { renderGear } from "@/game/art/gearArt";
import { drawChar, drawEmblem, type Held } from "@/game/art/characterArt";
import { drawHorse } from "@/game/art/horseArt";
import { MATERIALS } from "@/game/core/data";
import { hash2 } from "@/game/core/rng";

function Cv({ bufs, scale, fps = 0, style }: { bufs: Buf[]; scale: number; fps?: number; style?: React.CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null); const [f, setF] = useState(0);
  useEffect(() => { if (bufs.length < 2 || !fps) return; const t = setInterval(() => setF((x) => (x + 1) % bufs.length), 1000 / fps); return () => clearInterval(t); }, [bufs, fps]);
  useEffect(() => {
    const b = bufs[f % bufs.length]; const c = ref.current; if (!c || !b) return; c.width = b.w * scale; c.height = b.h * scale;
    const ctx = c.getContext("2d")!; ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(b.toCanvas(), 0, 0, c.width, c.height);
  }, [bufs, f, scale]);
  return <canvas ref={ref} style={{ imageRendering: "pixelated", ...style }} />;
}
export function ItemArt({ item, scale = 1, sheath = true, look, anim = true }: { item?: Pick<Item, "look" | "type" | "kind">; scale?: number; sheath?: boolean; look?: Look; anim?: boolean }) {
  const lk = look ?? item!.look; const type = item?.type; const kind = item?.kind ?? "weapon";
  const key = JSON.stringify([lk, type, kind, sheath]);
  const bufs = useMemo(() => { const n = lk.fx !== "none" && anim ? 4 : 1; return Array.from({ length: n }, (_, i) => renderGear(lk, type ?? "katana", kind, { size: 64, frame: i, sheath })); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Cv bufs={bufs} scale={scale} fps={6} />;
}
export function CharArt({ look, held, scale = 4, scab, walk }: { look: Appearance; held?: Held | null; scale?: number; scab?: [number, number, number] | null; walk?: boolean }) {
  const key = JSON.stringify([look, held?.type, held?.look.seed, scab, walk]);
  const bufs = useMemo(() => (walk ? [0, 1, 2, 3].map((f) => drawChar(look, 0, "walk", f, held, scab)) : [0, 1].map((f) => drawChar(look, 0, "idle", f, held, scab))), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Cv bufs={bufs} scale={scale} fps={walk ? 8 : 2} />;
}
export function HorseView({ h, scale = 3, items }: { h: Horse; scale?: number; items?: Item[] }) {
  const sd = h.saddle ? items?.find((i) => i.id === h.saddle) : undefined; const br = h.barding ? items?.find((i) => i.id === h.barding) : undefined;
  const key = JSON.stringify([h.breed, h.coat, h.mane, h.marks, h.seed, sd?.look, br?.look]);
  const bufs = useMemo(() => [0, 1, 2, 3].map((f) => drawHorse(h, "walk", f, { saddle: sd?.look, barding: br?.look })), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Cv bufs={bufs} scale={scale} fps={6} />;
}
export function EmblemArt({ shape, glyph, c1, c2, size = 24, scale = 2 }: { shape: number; glyph: number; c1: string; c2: string; size?: number; scale?: number }) {
  const bufs = useMemo(() => [drawEmblem(shape, glyph, c1, c2, size)], [shape, glyph, c1, c2, size]);
  return <Cv bufs={bufs} scale={scale} />;
}
// ícones de materiais (16x16)
export function matIcon(id: string): Buf {
  const m = MATERIALS[id]; const b = new Buf(16, 16); const [c0, c1, c2] = m.c.map(hex);
  if (m.kind === "metal") { for (let y = 5; y < 13; y++) for (let x = 1 + (y < 8 ? 2 : 0); x < 15 - (y < 8 ? 2 : 0); x++) b.set(x, y, y < 7 ? c1 : y > 10 ? c2 : c0); b.rect(3, 4, 10, 1, c1); b.set(5, 6, [255, 255, 255]); }
  else if (m.kind === "wood") { b.rect(1, 5, 14, 7, c0); b.rect(1, 5, 14, 1, c1); b.rect(1, 11, 14, 1, c2); b.ellipse(13, 8, 2, 3.5, c1); b.set(13, 8, c2); for (let x = 3; x < 11; x += 3) b.set(x, 8, c2); }
  else if (m.kind === "binding") { b.ellipse(8, 8, 6, 5, c0); b.ellipse(8, 8, 3, 2, c2); for (let k = 0; k < 6; k++) b.set(3 + k * 2, 4 + (k % 2) * 8, c1); b.rect(2, 7, 12, 1, c1); }
  else if (m.kind === "fuel") { for (const [x, y] of [[3, 8], [8, 6], [6, 10], [10, 10]]) { b.rect(x, y, 4, 3, c0); b.set(x, y, c1); b.set(x + 3, y + 2, c2); } if (id === "spirit_coal") for (let k = 0; k < 4; k++) b.set(4 + k * 3, 4, c1); }
  else if (m.kind === "additive") { b.disc(8, 8, 4.5, c0); b.disc(7, 7, 2, c1); b.set(10, 10, c2); b.set(11, 9, c2); }
  else { for (let k = 0; k < 5; k++) { b.line(8, 14, 3 + k * 2, 3 + (k % 2) * 2, c0); b.set(3 + k * 2, 3 + (k % 2) * 2, c1); } if (id === "ginseng") { b.rect(6, 6, 4, 7, c0); b.rect(7, 12, 2, 3, c2); b.rect(6, 4, 4, 2, [74, 154, 82]); } }
  b.outline(0.6); void hash2; void shade; return b;
}
export function MatIcon({ id, scale = 2 }: { id: string; scale?: number }) { const bufs = useMemo(() => [matIcon(id)], [id]); return <Cv bufs={bufs} scale={scale} />; }
