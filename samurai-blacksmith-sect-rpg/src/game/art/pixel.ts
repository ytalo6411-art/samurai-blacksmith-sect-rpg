// Utilitários de pixel art: buffers RGBA, cores, contornos seletivos.
export type RGB = [number, number, number];
export const hex = (s: string): RGB => { const n = parseInt(s.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix = (a: RGB, b: RGB, t: number): RGB => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
export const shade = (c: RGB, f: number): RGB => (f < 0 ? mix(c, [8, 6, 14], -f) : mix(c, [255, 252, 240], f));
export const rgbCss = (c: RGB, a = 1): string => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const hexCss = (c: RGB): string => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');

export class Buf {
  w: number; h: number; d: Uint8ClampedArray<ArrayBuffer>;
  constructor(w: number, h: number) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(new ArrayBuffer(w * h * 4)); }
  set(x: number, y: number, c: RGB, a = 255): void {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a;
  }
  has(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
  get(x: number, y: number): RGB | null { if (!this.has(x, y)) return null; const i = (y * this.w + x) * 4; return [this.d[i], this.d[i + 1], this.d[i + 2]]; }
  erase(x: number, y: number): void { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[(y * this.w + x) * 4 + 3] = 0; }
  rect(x: number, y: number, w: number, h: number, c: RGB, a = 255): void { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a); }
  disc(cx: number, cy: number, r: number, c: RGB, a = 255): void {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.25) this.set(x, y, c, a);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 255): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) this.set(x, y, c, a);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 255): void {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    for (;;) { this.set(x0, y0, c, a); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  // contorno seletivo: cada pixel de borda recebe uma versão escura da cor vizinha
  outline(dark = 0.62, fixed?: RGB): void {
    const src = this.d.slice(); const { w, h } = this;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (src[i + 3] > 0) continue;
      let n = -1;
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = (yy * w + xx) * 4; if (src[j + 3] > 0) { n = j; break; } }
      if (n < 0) continue;
      const c: RGB = fixed ?? shade([src[n], src[n + 1], src[n + 2]], -dark);
      this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255;
    }
  }
  blit(s: Buf, dx: number, dy: number, flip = false): void {
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const sx = flip ? s.w - 1 - x : x; const i = (y * s.w + sx) * 4; if (s.d[i + 3] === 0) continue;
      const tx = x + dx, ty = y + dy; if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) continue;
      const j = (ty * this.w + tx) * 4; this.d[j] = s.d[i]; this.d[j + 1] = s.d[i + 1]; this.d[j + 2] = s.d[i + 2]; this.d[j + 3] = s.d[i + 3];
    }
  }
  clone(): Buf { const b = new Buf(this.w, this.h); b.d.set(this.d); return b; }
  toCanvas(scale = 1): HTMLCanvasElement {
    const c = document.createElement('canvas'); c.width = this.w * scale; c.height = this.h * scale;
    const ctx = c.getContext('2d')!; ctx.imageSmoothingEnabled = false;
    if (scale === 1) { ctx.putImageData(new ImageData(this.d, this.w, this.h), 0, 0); return c; }
    const t = document.createElement('canvas'); t.width = this.w; t.height = this.h;
    t.getContext('2d')!.putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    ctx.drawImage(t, 0, 0, c.width, c.height); return c;
  }
}

// converte "u,v" ao longo de uma diagonal em pixels (eixo do objeto: canto inferior esquerdo → superior direito)
export const AX = Math.SQRT1_2;
export type Hit = [RGB, number] | null; // cor, meta (1 lâmina, 2 fio, 3 metal, 0 resto)
export function axisPaint(N: number, fn: (u: number, v: number, x: number, y: number) => Hit): { buf: Buf; meta: Uint8Array } {
  const buf = new Buf(N, N); const meta = new Uint8Array(N * N); const s = N / 64;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = (x + 0.5 - N / 2) / s, py = (y + 0.5 - N / 2) / s;
    const h = fn(AX * (px - py), AX * (px + py), x, y);
    if (h) { buf.set(x, y, h[0]); meta[y * N + x] = h[1]; }
  }
  return { buf, meta };
}
