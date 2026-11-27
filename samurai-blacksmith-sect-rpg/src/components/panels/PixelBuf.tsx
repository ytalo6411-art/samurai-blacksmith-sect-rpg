"use client";
import { useEffect, useRef } from "react";
import type { Buf } from "@/game/art/pixel";

export function PixelBuf({ buf, scale = 1 }: { buf: Buf; scale?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current; if (!c) return; c.width = buf.w * scale; c.height = buf.h * scale; const ctx = c.getContext("2d")!; ctx.imageSmoothingEnabled = false; ctx.drawImage(buf.toCanvas(), 0, 0, c.width, c.height); }, [buf, scale]);
  return <canvas ref={ref} style={{ imageRendering: "pixelated", display: "block" }} />;
}
