// Arte do mundo: terrenos por região, vegetação, props e construções da seita.
import { Buf, RGB, hex, mix, shade } from './pixel';
import { hash2, noise2, RNG } from '../core/rng';
import { drawEmblem } from './characterArt';
import type { Emblem } from '../core/types';

export interface Theme { id: string; name: string; g: [string, string, string]; path: [string, string]; tree: string; tree2: string; water: [string, string]; rock: [string, string, string]; sky: string; snow?: boolean; mist?: string; flower?: string; sand?: boolean }
export const THEMES: Record<string, Theme> = {
  village: { id: 'village', name: 'Vila de Primavera', g: ['#6fae56', '#5f9a4a', '#82c062'], path: ['#c9a874', '#a9895a'], tree: 'sakura', tree2: 'pine', water: ['#4a8ac0', '#6aaee0'], rock: ['#8a8a8e', '#aeaeb2', '#5c5c64'], sky: '#bde0f0', flower: '#f6a8c0' },
  port: { id: 'port', name: 'Porto', g: ['#d8c48a', '#c8b078', '#e6d6a0'], path: ['#9a8460', '#7a6644'], tree: 'pine', tree2: 'pine', water: ['#2e78b8', '#58a8e0'], rock: ['#8a8a8e', '#aeaeb2', '#5c5c64'], sky: '#a8d8f0', sand: true },
  mountain: { id: 'mountain', name: 'Montanha', g: ['#7a8a86', '#6a7a76', '#8c9c98'], path: ['#a8a09a', '#847c78'], tree: 'pine', tree2: 'dead', water: ['#5a8ab0', '#8ac0e0'], rock: ['#6c6c78', '#9a9aa8', '#44444e'], sky: '#c8d8e8', snow: true, mist: '#dce8f4' },
  forest: { id: 'forest', name: 'Floresta Sombria', g: ['#3f7a48', '#336a3e', '#4c8a54'], path: ['#7a6a4a', '#5a4c34'], tree: 'pine', tree2: 'maple', water: ['#2e5a78', '#4a82a0'], rock: ['#5a6a5e', '#7a8a7e', '#3a463e'], sky: '#7aa890', mist: '#a8d8c0', flower: '#d8c8f0' },
  city: { id: 'city', name: 'Capital', g: ['#9a9a8c', '#8a8a7c', '#aaaa9c'], path: ['#c8bca0', '#a89c80'], tree: 'sakura', tree2: 'pine', water: ['#4a8ac0', '#6aaee0'], rock: ['#8a8a8e', '#aeaeb2', '#5c5c64'], sky: '#e8d8c0' },
  plains: { id: 'plains', name: 'Planícies de Batalha', g: ['#a8b060', '#98a050', '#b8c070'], path: ['#9a7a50', '#78603c'], tree: 'dead', tree2: 'pine', water: ['#5a8aa8', '#8ab8d0'], rock: ['#7a7468', '#a09a8c', '#544e44'], sky: '#e8c898', mist: '#e8d0a8' },
  temple: { id: 'temple', name: 'Templo', g: ['#7aa860', '#6a9852', '#8ab870'], path: ['#b8b0a0', '#968e80'], tree: 'maple', tree2: 'pine', water: ['#4a8ab0', '#7ac0e0'], rock: ['#8a8a8e', '#aeaeb2', '#5c5c64'], sky: '#f0c8a8', flower: '#e86a40' },
  castle: { id: 'castle', name: 'Castelo', g: ['#78a060', '#689050', '#88b070'], path: ['#b8b0a0', '#968e80'], tree: 'pine', tree2: 'sakura', water: ['#3a6a98', '#5a9ac8'], rock: ['#8a8a92', '#b0b0ba', '#5a5a64'], sky: '#c0d8f0' },
  cn_city: { id: 'cn_city', name: 'Capital Imperial', g: ['#a8a078', '#98906a', '#b8b088'], path: ['#d0b890', '#a89870'], tree: 'willow', tree2: 'maple', water: ['#3a8a98', '#6ac0c8'], rock: ['#8a8478', '#aea898', '#5a564a'], sky: '#f0d890' },
  cn_mountain: { id: 'cn_mountain', name: 'Picos de Névoa', g: ['#5a8a6a', '#4a7a5c', '#6a9a78'], path: ['#9a9080', '#786e60'], tree: 'bamboo', tree2: 'pine', water: ['#4a9aa8', '#80d0d8'], rock: ['#7a8a8a', '#a8baba', '#4a5a5c'], sky: '#b8d8d0', mist: '#d0ecec' },
  cn_river: { id: 'cn_river', name: 'Rios de Jiangnan', g: ['#74b068', '#64a058', '#84c078'], path: ['#c0a878', '#9a8458'], tree: 'willow', tree2: 'bamboo', water: ['#3a98b8', '#78d0e0'], rock: ['#8a8a82', '#b0b0a8', '#5a5a54'], sky: '#c8e8d8' },
  cn_desert: { id: 'cn_desert', name: 'Estepes do Oeste', g: ['#d8b870', '#c8a860', '#e6c880'], path: ['#b89458', '#947444'], tree: 'dead', tree2: 'dead', water: ['#4a8aa8', '#7ab8d0'], rock: ['#a8824c', '#c8a068', '#7a5a30'], sky: '#f0d8a0', sand: true },
};
const C = (s: string) => hex(s);

export function groundTile(t: Theme, v: number, seed = 0): Buf {
  const b = new Buf(16, 16); const g = t.g.map(C); const base = g[v % 3 === 0 ? 0 : v % 3];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const n = noise2(x * 0.5 + v * 7, y * 0.5, seed); b.set(x, y, n > 0.62 ? g[2] : n < 0.36 ? g[1] : base); }
  const r = new RNG(seed + v * 31);
  for (let i = 0; i < 5; i++) { const x = r.int(1, 14), y = r.int(2, 14); if (t.sand) { b.set(x, y, shade(base, -0.12)); b.set(x + 1, y, shade(base, -0.06)); } else { b.set(x, y, shade(g[1], -0.12)); b.set(x, y - 1, shade(g[2], 0.1)); } }
  if (t.flower && v === 3) { const fc = C(t.flower); b.set(5, 6, fc); b.set(6, 6, shade(fc, 0.2)); b.set(11, 11, fc); b.set(11, 10, [250, 240, 200]); }
  if (t.snow && v === 2) for (let i = 0; i < 20; i++) b.set(r.int(0, 15), r.int(0, 15), [236, 242, 250]);
  return b;
}
export function pathTile(t: Theme, seed = 0): Buf {
  const b = new Buf(16, 16); const p = t.path.map(C);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) b.set(x, y, hash2(x, y, seed) > 0.8 ? p[1] : hash2(x >> 1, y >> 1, seed + 2) > 0.7 ? shade(p[0], 0.08) : p[0]);
  return b;
}
export function stoneTile(t: Theme, seed = 0): Buf {
  const b = new Buf(16, 16); const p = t.rock.map(C);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const row = y >> 3, off = row ? 4 : 0; const bx = (x + off) % 8; const edge = y % 8 === 0 || bx === 0; b.set(x, y, edge ? p[2] : hash2(x, y, seed) > 0.85 ? p[1] : mix(p[0], p[1], 0.35)); }
  return b;
}
export function woodFloorTile(seed = 0): Buf {
  const b = new Buf(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const line = y % 4 === 0; const c: RGB = line ? [120, 78, 46] : hash2(x >> 2, y >> 2, seed) > 0.5 ? [176, 122, 76] : [164, 112, 68]; b.set(x, y, hash2(x, y, seed + 9) > 0.93 ? shade(c, -0.12) : c); } return b;
}
export function waterTile(t: Theme, frame: number): Buf {
  const b = new Buf(16, 16); const w = t.water.map(C);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const n = Math.sin((x + frame * 2) * 0.7 + y * 0.9) + Math.sin(y * 0.6 - (x + frame) * 0.4); b.set(x, y, n > 1.5 ? w[1] : n < -1.2 ? shade(w[0], -0.1) : w[0]); }
  return b;
}
export function sandTile(seed = 0): Buf { const b = new Buf(16, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) b.set(x, y, hash2(x, y, seed) > 0.85 ? [196, 168, 110] : [214, 188, 130]); return b; }

// ───────── vegetação ─────────
export function treeSprite(kind: string, v: number, seed = 0): Buf {
  const r = new RNG(seed + v * 101 + kind.length * 7);
  const b = new Buf(32, 40);
  const trunk = (x: number, y0: number, h: number, w = 3, c = C('#6a4a30')) => { for (let y = y0; y < y0 + h; y++) for (let k = 0; k < w; k++) b.set(x + k, y, k === 0 ? shade(c, 0.15) : k === w - 1 ? shade(c, -0.3) : c); };
  const blob = (cx: number, cy: number, rad: number, c1: RGB, c2: RGB, c3: RGB) => { for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { if (x * x + y * y > rad * rad) continue; const l = (x + y) / (rad * 1.6); b.set(cx + x, cy + y, l < -0.35 ? c3 : l > 0.35 ? c1 : c2); if (hash2(cx + x, cy + y, seed) > 0.9) b.set(cx + x, cy + y, shade(c2, 0.14)); } };
  if (kind === 'pine') {
    trunk(14, 30, 8, 4); const g1 = C('#2e5a3a'), g2 = C('#3f7a4c'), g3 = C('#58a064'); const tiers = 4;
    for (let t = 0; t < tiers; t++) { const y0 = 6 + t * 7, hw = 5 + t * 3; for (let y = 0; y < 9; y++) { const w = Math.round(hw * (y + 1) / 9); for (let x = -w; x <= w; x++) { const c = x < -w * 0.35 ? g3 : x > w * 0.4 ? g1 : g2; b.set(16 + x, y0 + y, (y === 8 || Math.abs(x) === w) && hash2(x, y, seed + t) > 0.4 ? g1 : c); } } }
    return b.outline(0.7), b;
  }
  if (kind === 'sakura' || kind === 'maple' || kind === 'willow') {
    const pal: RGB[][] = kind === 'sakura' ? [[C('#f6b8cc'), C('#e88aa8'), C('#c05a80')]] : kind === 'maple' ? [[C('#e8663a'), C('#c8442a'), C('#8a2a1e')]] : [[C('#8ad07a'), C('#5aa058'), C('#3a7040')]];
    trunk(14, 22, 14, 4, C('#5a3e2c')); const p = pal[0];
    blob(16, 14, 10, p[0], p[1], p[2]); blob(8, 18, 6, p[0], p[1], p[2]); blob(24, 18, 6, p[0], p[1], p[2]); blob(16, 8, 7, p[0], p[1], p[2]);
    if (kind === 'willow') for (let i = 0; i < 9; i++) { const x = 5 + i * 2.6; for (let y = 18; y < 30 + r.int(0, 5); y++) b.set(x + Math.round(Math.sin(y * 0.4 + i) * 0.8), y, y % 4 === 0 ? p[0] : p[1]); }
    if (kind === 'sakura') for (let i = 0; i < 14; i++) b.set(r.int(4, 28), r.int(4, 24), C('#fff0f4'));
    return b.outline(0.65), b;
  }
  if (kind === 'bamboo') {
    for (let s = 0; s < 4; s++) { const x = 6 + s * 7 + r.int(-1, 1), h = 28 + r.int(0, 8); for (let y = 40 - h; y < 38; y++) { b.set(x, y, (y % 6 === 0) ? C('#4a6a2a') : C('#8ab048')); b.set(x + 1, y, C('#5a8a34')); } for (let k = 0; k < 4; k++) { const y = 40 - h + 2 + k * 5; b.line(x + 1, y, x + 5 + (k % 2) * 2, y - 2, C('#6a9a3c')); b.line(x, y + 2, x - 4, y, C('#7aaa44')); } }
    return b.outline(0.7), b;
  }
  // árvore morta
  trunk(14, 16, 22, 3, C('#5a4a40')); b.line(15, 22, 6, 12, C('#5a4a40')); b.line(16, 18, 26, 8, C('#5a4a40')); b.line(15, 28, 24, 22, C('#5a4a40')); b.line(6, 12, 4, 8, C('#6a5a50'));
  return b.outline(0.7), b;
}
export function rockSprite(t: Theme, size: number, seed = 0): Buf {
  const b = new Buf(size, Math.round(size * 0.8)); const p = t.rock.map(C); const cx = size / 2, cy = b.h * 0.58;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < size; x++) { const dx = (x - cx) / (size * 0.48), dy = (y - cy) / (b.h * 0.46); const n = noise2(x * 0.3, y * 0.3, seed) * 0.25; if (dx * dx + dy * dy < 1 - n + 0.05) { const l = (x - cx) * -0.5 + (y - cy) * -0.9; b.set(x, y, l > 3 ? p[1] : l < -3 ? p[2] : p[0]); } }
  if (t.snow) for (let y = 0; y < b.h * 0.4; y++) for (let x = 0; x < size; x++) if (b.has(x, y) && hash2(x, y, seed) > 0.3) b.set(x, y, [236, 242, 250]);
  return b.outline(0.7), b;
}
export function bushSprite(t: Theme, seed = 0): Buf {
  const b = new Buf(16, 12); const g = t.g.map(C); for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) { const d = ((x - 8) / 7.5) ** 2 + ((y - 7) / 5) ** 2; if (d < 1) b.set(x, y, shade(g[1], y < 5 ? 0.15 : x > 10 ? -0.2 : 0)); }
  if (t.flower) { const f = C(t.flower); for (let i = 0; i < 4; i++) b.set(3 + ((i * 5 + seed) % 10), 4 + (i * 3) % 5, f); }
  return b.outline(0.7), b;
}
export function herbBed(): Buf { const b = new Buf(16, 12); b.rect(0, 3, 16, 9, C('#6a4a30')); b.rect(0, 3, 16, 1, C('#8a6a48')); for (let i = 0; i < 5; i++) { const x = 2 + i * 3; b.rect(x, 1, 2, 4, C('#5ab05a')); b.set(x, 0, C('#a8e8a0')); b.set(x + 1, 2, C('#2e7a3a')); } return b.outline(0.7), b; }

// ───────── props ─────────
export function stoneLantern(): Buf { const b = new Buf(14, 26); const s = [C('#a8a8ac'), C('#8a8a90'), C('#5c5c64')]; b.rect(4, 22, 6, 3, s[1]); b.rect(5, 12, 4, 10, s[0]); b.rect(3, 8, 8, 5, s[2]); b.rect(4, 9, 6, 3, [255, 214, 120]); b.rect(1, 5, 12, 3, s[1]); b.rect(3, 3, 8, 2, s[0]); b.rect(5, 1, 4, 2, s[1]); b.set(6, 0, s[0]); b.rect(4, 22, 6, 1, s[0]); return b.outline(0.7), b; }
export function torii(c = '#c8402a'): Buf { const b = new Buf(48, 44); const R = C(c), Rd = shade(R, -0.35), Rl = shade(R, 0.2), K = C('#222028'); for (const x of [8, 34]) { b.rect(x, 12, 6, 32, R); b.rect(x, 12, 1, 32, Rl); b.rect(x + 5, 12, 1, 32, Rd); b.rect(x - 1, 41, 8, 3, K); } b.rect(4, 12, 40, 4, R); b.rect(4, 12, 40, 1, Rl); b.rect(0, 5, 48, 5, K); b.rect(0, 4, 48, 2, R); b.rect(2, 3, 44, 1, Rl); b.rect(21, 16, 6, 8, K); b.rect(22, 17, 4, 6, [236, 214, 140]); return b.outline(0.7), b; }
export function bannerPole(e: Emblem, c1: string, c2: string, S = 16): Buf { const b = new Buf(S + 6, S * 2 + 12); const p = C('#5a3e2c'); b.rect(0, 0, 2, b.h, p); b.rect(0, 0, 2, 1, C('#d4a830')); b.rect(2, 2, S + 3, 2, C('#d4a830')); b.rect(3, 4, S + 2, S * 2 - 4, C(c1)); b.rect(3, 4, S + 2, 1, shade(C(c1), 0.2)); for (let x = 3; x < S + 5; x += 2) b.set(x, S * 2, C(c2)); const em = drawEmblem(e.shape, e.glyph, c1, c2, S - 2); b.blit(em, 4, 7); b.rect(3, S * 2 - 3, S + 2, 1, C(c2)); return b.outline(0.7), b; }
export function fence(): Buf { const b = new Buf(16, 14); const w = [C('#a07a50'), C('#7a5a38'), C('#c8a070')]; b.rect(0, 4, 16, 2, w[0]); b.rect(0, 9, 16, 2, w[0]); b.rect(0, 4, 16, 1, w[2]); for (const x of [1, 11]) { b.rect(x, 1, 3, 13, w[1]); b.rect(x, 1, 1, 13, w[0]); } return b.outline(0.7), b; }
export function well(): Buf { const b = new Buf(24, 28); b.ellipse(12, 20, 10, 6, C('#7a7a82')); b.ellipse(12, 19, 8, 4, C('#2a4a68')); b.rect(3, 6, 2, 14, C('#6a4a30')); b.rect(19, 6, 2, 14, C('#6a4a30')); b.rect(1, 3, 22, 4, C('#8a3a2a')); b.rect(1, 3, 22, 1, C('#b05a40')); return b.outline(0.7), b; }
export function dummy(): Buf { const b = new Buf(16, 26); b.rect(7, 10, 3, 16, C('#6a4a30')); b.rect(2, 8, 13, 3, C('#7a5a38')); b.rect(4, 11, 9, 9, C('#c8a878')); b.rect(4, 14, 9, 2, C('#a82e2e')); b.rect(5, 1, 7, 7, C('#d8b888')); b.rect(5, 1, 7, 2, C('#4a3a2c')); b.set(7, 4, [30, 20, 20]); b.set(10, 4, [30, 20, 20]); return b.outline(0.7), b; }
export function weaponRack(): Buf { const b = new Buf(28, 22); b.rect(0, 18, 28, 4, C('#6a4a30')); b.rect(2, 2, 2, 18, C('#6a4a30')); b.rect(24, 2, 2, 18, C('#6a4a30')); b.rect(2, 6, 24, 2, C('#7a5a38')); b.rect(2, 12, 24, 2, C('#7a5a38')); for (let i = 0; i < 5; i++) { b.rect(6 + i * 4, 0, 1, 13, i % 2 ? C('#c8d0d8') : C('#9a7a50')); b.rect(6 + i * 4, 12, 1, 3, C('#2a2a33')); } return b.outline(0.7), b; }
export function anvilProp(): Buf { const b = new Buf(24, 22); b.rect(8, 14, 8, 8, C('#3e3e48')); b.rect(3, 6, 18, 6, C('#5a5a68')); b.rect(3, 6, 18, 1, C('#8a8a9a')); b.rect(0, 7, 4, 3, C('#5a5a68')); b.rect(6, 12, 12, 2, C('#44444e')); b.rect(10, 4, 4, 2, C('#e8683a')); b.rect(2, 20, 20, 2, C('#2e2e36')); return b.outline(0.7), b; }
export function crate(): Buf { const b = new Buf(16, 16); b.rect(0, 2, 16, 14, C('#a07a50')); b.rect(0, 2, 16, 2, C('#c8a070')); b.rect(0, 14, 16, 2, C('#6a4a30')); b.rect(0, 2, 2, 14, C('#7a5a38')); b.rect(14, 2, 2, 14, C('#7a5a38')); b.line(1, 3, 14, 14, C('#7a5a38')); b.line(14, 3, 1, 14, C('#7a5a38')); return b.outline(0.7), b; }
export function hayBale(): Buf { const b = new Buf(16, 14); for (let y = 0; y < 14; y++) for (let x = 0; x < 16; x++) { const e = ((x - 8) / 8) ** 2 + ((y - 7) / 6.5) ** 2; if (e < 1) b.set(x, y, hash2(x, y, 3) > 0.6 ? C('#f0d070') : C('#d8b050')); } b.line(5, 1, 5, 12, C('#8a6a2a')); b.line(10, 1, 10, 12, C('#8a6a2a')); return b.outline(0.7), b; }
export function boat(): Buf { const b = new Buf(40, 24); for (let x = 2; x < 38; x++) { const t = (x - 20) / 18; const d = Math.round(7 * (1 - t * t)); for (let y = 16; y < 16 + d; y++) b.set(x, y, y === 16 ? C('#c8a070') : y > 19 ? C('#5a3e2c') : C('#8a6240')); } b.rect(19, 2, 2, 15, C('#6a4a30')); for (let y = 3; y < 14; y++) for (let x = 21; x < 21 + Math.round((y - 2) * 0.9); x++) b.set(x, y, (x + y) % 3 === 0 ? C('#e8e0cc') : C('#f4eede')); return b.outline(0.7), b; }
export function stall(c = '#a8322c'): Buf { const b = new Buf(32, 32); b.rect(2, 12, 2, 18, C('#6a4a30')); b.rect(28, 12, 2, 18, C('#6a4a30')); for (let x = 0; x < 32; x++) for (let y = 4; y < 13; y++) b.set(x, y, Math.floor(x / 4) % 2 ? C(c) : C('#ece4d0')); b.rect(0, 12, 32, 1, shade(C(c), -0.3)); b.rect(2, 22, 28, 3, C('#a07a50')); b.rect(4, 19, 4, 3, C('#d8a040')); b.rect(10, 19, 4, 3, C('#c8402a')); b.rect(18, 19, 5, 3, C('#78a850')); return b.outline(0.7), b; }
export function tent(): Buf { const b = new Buf(36, 28); for (let y = 0; y < 26; y++) { const w = Math.round(17 * (y + 1) / 26); for (let x = -w; x <= w; x++) b.set(18 + x, y + 1, x < -w * 0.3 ? C('#e8dcc0') : x > w * 0.4 ? C('#a89a78') : C('#d0c4a4')); } b.rect(15, 16, 6, 11, C('#2e2a2a')); b.rect(17, 0, 2, 3, C('#6a4a30')); return b.outline(0.7), b; }

// ───────── construções ─────────
export interface BColors { roof: string; wall: string; accent: string }
function roofBlock(b: Buf, x0: number, y0: number, w: number, h: number, roof: RGB, hip = true): void {
  const rl = shade(roof, 0.2), rd = shade(roof, -0.3);
  for (let r = 0; r < h; r++) { const inset = hip ? Math.round((1 - r / h) * w * 0.2) : 0; for (let x = x0 + inset; x < x0 + w - inset; x++) { const k = (x - x0 + (r % 6 < 3 ? 0 : 2)) % 4; let c = r % 3 === 2 ? rd : k === 0 ? rl : roof; if (r === 0) c = shade(roof, 0.4); b.set(x, y0 + r, c); } }
  for (let x = x0 - 2; x < x0 + w + 2; x++) { b.set(x, y0 + h, rd); b.set(x, y0 + h + 1, shade(rd, -0.3)); }
}
function wallBlock(b: Buf, x0: number, y0: number, w: number, h: number, wall: RGB, accent: RGB, doorW = 12, open = false): void {
  b.rect(x0, y0, w, h, wall); const wood = C('#5a3e2c');
  for (let x = x0; x < x0 + w; x += 16) { b.rect(x, y0, 2, h, wood); }
  b.rect(x0 + w - 2, y0, 2, h, wood); b.rect(x0, y0, w, 2, wood); b.rect(x0, y0 + h - 2, w, 2, shade(wood, -0.2));
  for (let x = x0 + 4; x < x0 + w - 4; x += 16) { if (Math.abs(x + 6 - (x0 + w / 2)) < doorW / 2 + 6) continue; for (let y = y0 + 4; y < y0 + h - 5; y++) for (let k = 0; k < 11; k++) b.set(x + k, y, (k % 4 === 0 || (y - y0) % 5 === 0) ? shade(wall, -0.2) : shade(wall, 0.12)); }
  const dx = Math.round(x0 + w / 2 - doorW / 2); b.rect(dx, y0 + 3, doorW, h - 3, open ? C('#3a2a1e') : shade(accent, -0.35)); b.rect(dx, y0 + 3, doorW, 2, shade(accent, -0.6)); if (!open) { b.rect(dx + doorW / 2 - 1, y0 + 3, 1, h - 3, shade(accent, -0.6)); b.set(dx + doorW / 2 - 3, y0 + h / 2, C('#d4a830')); b.set(dx + doorW / 2 + 2, y0 + h / 2, C('#d4a830')); } else { b.rect(dx + 1, y0 + h - 5, doorW - 2, 3, C('#a07a50')); }
}
export function buildingSprite(kind: string, level: number, col: BColors, emb?: Emblem, c1 = '#c8402a', c2 = '#f0e0b0', seed = 0): Buf {
  const roof = C(col.roof), wall = C(col.wall), acc = C(col.accent);
  const size: Record<string, [number, number]> = { forge: [96, 80], dojo: [128, 88], dorm: [112, 72], library: [80, 84], traininghall: [96, 76], stable: [112, 76], depot: [64, 72], garden: [80, 52], meditation: [80, 88], field: [128, 64], hall: [112, 96], masters: [96, 68], hq: [144, 120], house: [56, 52], castle: [96, 120], pagoda: [64, 120], temple: [96, 84], dock: [64, 40] };
  const [W, H] = size[kind] ?? [64, 64]; const b = new Buf(W, H); const lv = level;
  const facade = 28; const fy = H - facade;
  if (kind === 'field') {
    b.rect(0, 8, W, H - 8, C('#c8b078')); for (let y = 8; y < H; y++) for (let x = 0; x < W; x++) if (hash2(x, y, seed) > 0.88) b.set(x, y, C('#a8905c')); b.rect(0, 8, W, 2, C('#6a4a30')); b.rect(0, H - 2, W, 2, C('#6a4a30')); b.rect(0, 8, 2, H - 8, C('#6a4a30')); b.rect(W - 2, 8, 2, H - 8, C('#6a4a30'));
    for (let i = 0; i < 3 + lv; i++) b.blit(dummy(), 10 + i * 24, 24); b.blit(weaponRack(), W - 34, 14); return b.outline(0.7), b;
  }
  if (kind === 'garden') {
    b.rect(0, 14, W, H - 14, C('#6a9a48')); for (let i = 0; i < 4; i++) for (let j = 0; j < 1 + (lv > 2 ? 1 : 0); j++) b.blit(herbBed(), 4 + i * 18, 20 + j * 14); b.blit(fence(), 0, 6); b.blit(fence(), 16, 6); b.blit(fence(), 32, 6); b.blit(fence(), 64, 6); return b.outline(0.7), b;
  }
  if (kind === 'pagoda' || kind === 'castle') {
    const tiers = kind === 'pagoda' ? 3 + Math.min(lv, 2) : 3; const tw = W - 8; let y = H - 4;
    for (let t = 0; t < tiers; t++) { const w = Math.round(tw * (1 - t * 0.17)), h = 16, x0 = Math.round((W - w) / 2); y -= h; wallBlock(b, x0 + 4, y + 6, w - 8, 14, kind === 'castle' ? C('#ece8dc') : wall, acc, 8, false); roofBlock(b, x0 - 2, y - 6, w + 4, 11, roof, false); y -= 2; }
    b.rect(Math.round(W / 2) - 1, 0, 2, y + 2, C('#d4a830')); return b.outline(0.7), b;
  }
  if (kind === 'meditation') {
    wallBlock(b, 10, fy + 6, W - 20, facade - 6, wall, acc, 12); roofBlock(b, 6, 12, W - 12, fy - 10, roof, true); b.rect(Math.round(W / 2) - 2, 4, 4, 10, C('#d4a830')); b.disc(Math.round(W / 2), 8, 3, C('#d4a830')); return b.outline(0.7), b;
  }
  const open = kind === 'forge' || kind === 'stable' || kind === 'dojo';
  wallBlock(b, 4, fy + 6, W - 8, facade - 6, kind === 'depot' ? C('#ece8dc') : wall, acc, kind === 'house' ? 10 : kind === 'dorm' ? 10 : 18, open);
  if (kind === 'depot') { b.rect(4, H - 12, W - 8, 10, C('#2a2a32')); b.rect(Math.round(W / 2) - 8, fy + 8, 16, 22, C('#3a3a42')); b.rect(Math.round(W / 2) - 8, fy + 8, 16, 2, C('#d4a830')); }
  roofBlock(b, 0, 6 + (lv >= 3 && (kind === 'hall' || kind === 'hq' || kind === 'library') ? 12 : 0), W, fy - 2 - (lv >= 3 && (kind === 'hall' || kind === 'hq' || kind === 'library') ? 12 : 0), roof, true);
  if (kind === 'hall' || kind === 'hq' || kind === 'library' || lv >= 3) { const w2 = Math.round(W * 0.6); roofBlock(b, Math.round((W - w2) / 2), 0, w2, 14, shade(roof, 0.05), true); }
  if (kind === 'hq') { for (let i = 0; i < 3; i++) { const x = 14 + i * 56; b.rect(x, 24, 2, 40, C('#5a3e2c')); } }
  if (kind === 'forge') { b.rect(W - 24, 0, 10, 40, C('#6a6a74')); b.rect(W - 24, 0, 10, 3, C('#44444e')); b.rect(W - 24, 4, 2, 36, C('#8a8a94')); b.rect(Math.round(W / 2) - 6, H - 12, 12, 6, C('#e8683a')); b.rect(Math.round(W / 2) - 4, H - 14, 8, 3, C('#ffd070')); }
  if (kind === 'stable') { for (let i = 0; i < 3; i++) b.blit(hayBale(), 10 + i * 6, H - 16); }
  if (kind === 'masters') b.rect(W - 18, 0, 2, 6, C('#d4a830'));
  if (emb && (kind === 'dojo' || kind === 'hall' || kind === 'hq' || kind === 'forge')) { const e = drawEmblem(emb.shape, emb.glyph, c1, c2, 14); b.blit(e, Math.round(W / 2) - 7, fy - 2 + (kind === 'forge' ? 0 : 0)); }
  if (lv >= 2) { b.rect(0, 5, 3, 3, C('#d4a830')); b.rect(W - 3, 5, 3, 3, C('#d4a830')); }
  if (lv >= 4) { for (let x = 0; x < W; x += 4) b.set(x, fy - 3, C('#d4a830')); }
  return b.outline(0.7), b;
}
export function plotSprite(w = 64, h = 44): Buf { const b = new Buf(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const edge = x < 2 || y < 2 || x >= w - 2 || y >= h - 2; if (edge) { if ((x + y) % 4 < 2) b.set(x, y, C('#8a6a48')); } else if (hash2(x, y, 5) > 0.93) b.set(x, y, C('#8a7a58'), 140); } for (let i = 0; i < 4; i++) b.rect(i * 18 + 2, 0, 2, 4, C('#6a4a30')); return b; }
export function signSprite(): Buf { const b = new Buf(14, 20); b.rect(6, 8, 2, 12, C('#6a4a30')); b.rect(1, 1, 12, 9, C('#c8a070')); b.rect(1, 1, 12, 1, C('#e0c090')); b.rect(3, 4, 8, 1, C('#5a3e2c')); b.rect(3, 6, 6, 1, C('#5a3e2c')); return b.outline(0.7), b; }
export function glowSprite(r: number, c: RGB): Buf { const b = new Buf(r * 2, r * 2); for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) { const d = Math.hypot(x - r + 0.5, y - r + 0.5) / r; if (d < 1) b.set(x, y, c, Math.round(110 * (1 - d) * (1 - d))); } return b; }
export function smokeSprite(): Buf { const b = new Buf(8, 8); b.disc(4, 4, 3, [200, 200, 210], 150); b.disc(3, 3, 1.5, [236, 236, 244], 150); return b; }
export function petalSprite(c = '#f6b8cc'): Buf { const b = new Buf(3, 3); b.set(0, 0, C(c)); b.set(1, 1, C(c)); b.set(2, 1, shade(C(c), -0.15)); b.set(1, 0, shade(C(c), 0.2)); return b; }
export function spark(c: RGB): Buf { const b = new Buf(3, 3); b.set(1, 1, c); b.set(1, 0, shade(c, -0.2), 200); b.set(0, 1, shade(c, -0.2), 200); b.set(2, 1, shade(c, -0.2), 200); b.set(1, 2, shade(c, -0.2), 200); return b; }
export const markerSprite = (c: RGB): Buf => { const b = new Buf(9, 9); b.disc(4, 4, 3.6, c); b.disc(4, 4, 2, shade(c, 0.4)); return b.outline(0.6), b; };
