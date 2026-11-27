// Gerador pseudo-aleatório determinístico — base de toda a geração procedural.
export function hashStr(s: string): number {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

export function hash2(a: number, b: number, c = 0): number {
  let h = (a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class RNG {
  private f: () => number;
  constructor(seed: number | string) {
    this.f = mulberry32(typeof seed === 'string' ? hashStr(seed) : seed);
  }
  next(): number { return this.f(); }
  range(a: number, b: number): number { return a + (b - a) * this.f(); }
  int(a: number, b: number): number { return Math.floor(a + (b - a + 1) * this.f()); }
  chance(p: number): boolean { return this.f() < p; }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.f() * arr.length)]; }
  gauss(): number { let s = 0; for (let i = 0; i < 4; i++) s += this.f(); return (s - 2) / 0.58; }
  shuffle<T>(arr: T[]): T[] {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  weighted<T>(arr: readonly T[], w: (t: T) => number): T {
    const tot = arr.reduce((s, t) => s + w(t), 0);
    let r = this.f() * tot;
    for (const t of arr) { r -= w(t); if (r <= 0) return t; }
    return arr[arr.length - 1];
  }
}

export const rnd32 = (): number => (Math.random() * 4294967296) >>> 0;
export const uid = (p: string): string => `${p}_${Date.now().toString(36)}${Math.floor(Math.random() * 1e8).toString(36)}`;
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// ruído de valor 1D suave (para bordas irregulares de lâminas, etc.)
export function noise1(x: number, seed: number): number {
  const i = Math.floor(x), f = x - Math.floor(x);
  const a = hash2(i, seed), b = hash2(i + 1, seed);
  const t = f * f * (3 - 2 * f);
  return a + (b - a) * t;
}
export function noise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}
