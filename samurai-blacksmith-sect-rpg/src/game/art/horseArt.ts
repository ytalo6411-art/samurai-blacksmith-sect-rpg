// Cavalos procedurais: raças, pelagens, marcações, crina, arreios e animações (40x32, voltados para a direita).
import { Buf, RGB, hex, mix, shade } from './pixel';
import { MATERIALS, WRAP_COLORS, LACQUER_COLORS } from '../core/data';
import { noise2 } from '../core/rng';
import type { Look } from '../core/types';

export interface Breed { name: string; desc: string; body: [number, number]; leg: number; neck: number; head: number; base: { stamina: number; speed: number; carry: number; combat: number; discipline: number; temper: number }; price: number }
export const BREEDS: Record<string, Breed> = {
  kiso: { name: 'Kiso', desc: 'Cavalo nativo, robusto e confiável nas montanhas.', body: [22, 9], leg: 8, neck: 6, head: 4.2, base: { stamina: 6, speed: 4, carry: 7, combat: 5, discipline: 5, temper: 4 }, price: 180 },
  dosanko: { name: 'Dosanko', desc: 'Pônei de Hokkaidō, resistente ao frio e dócil.', body: [20, 9], leg: 7, neck: 6, head: 4, base: { stamina: 8, speed: 3, carry: 6, combat: 3, discipline: 6, temper: 3 }, price: 150 },
  misaki: { name: 'Misaki', desc: 'Cavalo costeiro esguio e veloz, de temperamento sensível.', body: [22, 7.5], leg: 11, neck: 8, head: 4.2, base: { stamina: 5, speed: 8, carry: 4, combat: 4, discipline: 4, temper: 7 }, price: 320 },
  mongol: { name: 'Estepe Mongol', desc: 'Cavalo continental incansável das planícies.', body: [20, 9], leg: 8, neck: 6, head: 4.2, base: { stamina: 9, speed: 5, carry: 6, combat: 6, discipline: 5, temper: 5 }, price: 360 },
  ferghana: { name: 'Ferghana Celeste', desc: 'O "cavalo que sua sangue". Imponente e rápido.', body: [24, 8], leg: 12, neck: 9, head: 4.6, base: { stamina: 7, speed: 9, carry: 6, combat: 7, discipline: 6, temper: 6 }, price: 900 },
  reiba: { name: 'Reiba Espiritual', desc: 'Montaria mística que corre sobre a névoa.', body: [23, 8.5], leg: 11, neck: 8, head: 4.4, base: { stamina: 9, speed: 9, carry: 7, combat: 9, discipline: 8, temper: 3 }, price: 2600 },
};
export const COATS: Record<string, { n: string; c: string; d: string }> = {
  bay: { n: 'Baio', c: '#8a4a2a', d: '#4a2414' }, black: { n: 'Preto', c: '#2e282e', d: '#141016' }, chestnut: { n: 'Alazão', c: '#a85a2a', d: '#6a3414' },
  grey: { n: 'Tordilho', c: '#a8aab2', d: '#6a6c78' }, palomino: { n: 'Palomino', c: '#d8a860', d: '#9a6a30' }, white: { n: 'Branco', c: '#ece8e0', d: '#aaa498' },
  dun: { n: 'Isabel', c: '#c8a470', d: '#8a6a3c' }, pinto: { n: 'Malhado', c: '#6a3a22', d: '#3a1c0e' }, spirit: { n: 'Espectral', c: '#b8d8f0', d: '#6a98c0' },
};
export const MANES: Record<string, { n: string; c: string }> = { black: { n: 'Preta', c: '#18141a' }, brown: { n: 'Castanha', c: '#4a2a18' }, white: { n: 'Branca', c: '#f0ece4' }, gold: { n: 'Dourada', c: '#e8c060' }, blue: { n: 'Azul Etérea', c: '#78d8ff' }, red: { n: 'Rubra', c: '#a8322c' } };
export interface HorseLook { breed: string; coat: string; mane: string; marks: number; seed: number }
export interface HorseGear { saddle?: Look; barding?: Look }

export function drawHorse(h: HorseLook, anim: 'idle' | 'walk', f: number, gear: HorseGear = {}): Buf {
  const b = new Buf(40, 32); const br = BREEDS[h.breed] ?? BREEDS.kiso; const co = COATS[h.coat] ?? COATS.bay;
  const base = hex(co.c), dark = hex(co.d), mane = hex((MANES[h.mane] ?? MANES.black).c);
  const [bl, bh] = br.body; const G = 29; const bodyBottom = G - br.leg; const cy = bodyBottom - bh / 2 + 1; const cx = 17; const rx = bl / 2, ry = bh / 2;
  const phase = (f / 4) * Math.PI * 2; const bob = anim === 'walk' ? (f % 2 === 0 ? 0 : -1) : 0;
  const pinto = (x: number, y: number) => h.coat === 'pinto' && noise2(x * 0.22, y * 0.3, h.seed) > 0.55;
  const col = (x: number, y: number, shd = 0): RGB => { let c = pinto(x, y) ? [236, 230, 218] as RGB : base; if (y < cy - ry * 0.35) c = shade(c, 0.12); if (y > cy + ry * 0.45) c = mix(c, dark, 0.45); return shd ? shade(c, shd) : c; };
  const legs = [{ x: cx - rx + 3, p: 0, far: true }, { x: cx + rx - 6, p: Math.PI, far: true }, { x: cx - rx + 6, p: Math.PI * 1.5, far: false }, { x: cx + rx - 3, p: Math.PI * 0.5, far: false }];
  const stock = br.leg <= 8 ? 1 : 0;
  for (const lg of [...legs].sort((a, c) => Number(c.far) - Number(a.far))) {
    const sw = anim === 'walk' ? Math.round(Math.sin(phase + lg.p) * 2.2) : 0; const lift = anim === 'walk' ? Math.max(0, Math.round(Math.cos(phase + lg.p) * 1.6)) : 0;
    const topY = bodyBottom - 3 + bob; const botY = G - lift;
    for (let y = topY; y < botY; y++) { const t = (y - topY) / (botY - topY); const x0 = Math.round(lg.x + sw * t); for (let k = 0; k < 2 + stock; k++) { const sock = (h.marks & 2) && y > botY - 4; b.set(x0 + k, y, sock ? (lg.far ? [196, 190, 180] : [240, 236, 226]) : (lg.far ? shade(col(x0, y), -0.28) : col(x0, y, k === 0 ? 0.06 : -0.06))); } }
    const x0 = Math.round(lg.x + sw); b.rect(x0, botY, 2 + stock, 1, [38, 30, 30]);
  }
  // cauda
  const sway = anim === 'walk' ? Math.round(Math.sin(phase) * 1.5) : f % 2;
  for (let t = 0; t < 11; t++) { const x = cx - rx - 1 - Math.round(t * 0.35) + Math.round(Math.sin(t * 0.5 + sway) * 1); const y = cy - 2 + t + bob; b.set(x, y, mane); b.set(x + 1, y, shade(mane, -0.15)); if (t > 2 && t < 9) b.set(x - 1, y, mane); }
  // corpo
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (e <= 1.02) b.set(x, y + bob, col(x, y)); }
  b.disc(cx + rx - 3, cy + 0.5 + bob, ry * 0.95, col(cx + rx - 3, cy)); b.disc(cx - rx + 3, cy + bob, ry * 0.92, col(cx - rx + 3, cy));
  // pescoço e cabeça
  const nx0 = cx + rx - 2, ny0 = cy - ry * 0.4 + bob, nx1 = cx + rx + br.neck * 0.55, ny1 = cy - ry - br.neck * 0.62 + bob;
  const N = 8; for (let i = 0; i <= N; i++) { const t = i / N; b.disc(nx0 + (nx1 - nx0) * t, ny0 + (ny1 - ny0) * t, 2.7 - t * 0.5, col(nx0 + (nx1 - nx0) * t, ny0 + (ny1 - ny0) * t - 2)); }
  const hx = nx1 + 1.5, hy = ny1 - 0.5; b.ellipse(hx + 1.5, hy + 1.5, br.head * 0.78, br.head * 0.52, col(hx, hy)); b.disc(hx + br.head * 0.95 + 0.5, hy + 3, 1.7, col(hx, hy + 4, 0.1));
  b.set(Math.round(hx + br.head * 0.95 + 1), Math.round(hy + 3), [28, 20, 22]); b.set(Math.round(hx + 1), Math.round(hy + 1), [14, 10, 14]); b.set(Math.round(hx + 1), Math.round(hy), [255, 255, 255, ] as RGB);
  b.set(Math.round(hx - 1), Math.round(hy - 2), shade(base, -0.3)); b.set(Math.round(hx), Math.round(hy - 2), base); b.set(Math.round(hx), Math.round(hy - 3), shade(base, -0.2));
  if (h.marks & 1) { for (let t = 0; t < 4; t++) b.set(Math.round(hx + 1 + t * 1.1), Math.round(hy + 0.6 + t * 0.6), [240, 236, 226]); }
  // crina
  for (let i = 0; i <= N; i++) { const t = i / N; const x = nx0 + (nx1 - nx0) * t - 2.4, y = ny0 + (ny1 - ny0) * t - 1.8 - (i % 2 === 0 ? 0 : 0.8); b.set(x, y, mane); b.set(x - 1, y + 1, shade(mane, -0.2)); }
  b.set(Math.round(hx), Math.round(hy - 1), mane); b.set(Math.round(hx + 1), Math.round(hy - 2), mane);
  // arreios
  const wc = (l: Look) => hex(WRAP_COLORS[l.wrap]?.c ?? '#a8282c'); const lc = (l: Look) => (l.lacquer ? hex(LACQUER_COLORS[l.lacquer]?.c ?? '#1d1b22') : hex(MATERIALS.leather.c[0]));
  if (gear.barding) {
    const l = gear.barding; const c = lc(l), w = wc(l);
    for (let y = Math.floor(cy - ry + 1); y <= Math.ceil(cy + ry - 1); y++) for (let x = Math.floor(cx - rx + 1); x <= Math.ceil(cx + rx - 3); x++) { if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 0.95) continue; b.set(x, y + bob, (y - Math.floor(cy)) % 3 === 0 ? w : (x + y) % 4 === 0 ? shade(c, 0.2) : c); }
    for (let k = 0; k < 5; k++) b.set(Math.round(nx0 + (nx1 - nx0) * (k / 6)) - 1, Math.round(ny0 + (ny1 - ny0) * (k / 6)), k % 2 ? w : c);
    b.rect(Math.round(hx + 1), Math.round(hy + 1), 4, 2, hex(MATERIALS[l.steel]?.c[1] ?? '#c0c0c8'));
  }
  if (gear.saddle) {
    const l = gear.saddle; const w = wc(l), c = lc(l);
    b.rect(cx - 5, Math.round(cy - ry) + bob, 10, 4, w); b.rect(cx - 5, Math.round(cy - ry) + 3 + bob, 10, 1, shade(w, -0.3));
    b.rect(cx - 4, Math.round(cy - ry) - 2 + bob, 8, 3, c); b.rect(cx - 5, Math.round(cy - ry) - 3 + bob, 2, 3, shade(c, 0.2)); b.rect(cx + 3, Math.round(cy - ry) - 3 + bob, 2, 3, shade(c, 0.2));
    b.line(cx, Math.round(cy - ry) + 3 + bob, cx, Math.round(cy - ry) + 9 + bob, [190, 190, 200]); b.rect(cx - 1, Math.round(cy - ry) + 9 + bob, 3, 1, [150, 150, 160]);
  }
  if (h.breed === 'reiba' || h.coat === 'spirit') { for (let i = 0; i < 8; i++) { const a = (i * 2.4 + f * 0.9); b.set(8 + (i * 5) % 26 + Math.round(Math.sin(a)), 6 + ((i * 7) % 20) - (f % 4), [180, 240, 255], 200); } }
  b.outline(0.6);
  return b;
}
