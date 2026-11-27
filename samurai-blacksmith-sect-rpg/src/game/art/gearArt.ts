// Arte procedural de armaduras, capacetes, máscaras, escudos, roupas, calçados, acessórios, instrumentos, ferramentas e arreios.
import { Buf, RGB, hex, mix, shade, axisPaint, Hit } from './pixel';
import { MATERIALS, WRAP_COLORS, LACQUER_COLORS } from '../core/data';
import { hash2, noise1, clamp } from '../core/rng';
import type { Look } from '../core/types';
import { renderWeapon, renderSaya, wrapColor, SPECS } from './weaponArt';

const GOLD: RGB[] = [[212, 168, 48], [255, 228, 136], [138, 106, 20]];
interface Pal { m: RGB; mh: RGB; ml: RGB; wr: RGB; lq: RGB; hasLq: boolean; wd: RGB; wdh: RGB; wdl: RGB; g: RGB }

function palette(l: Look): Pal {
  const mat = MATERIALS[l.steel] ?? MATERIALS.tamahagane_lo; const wd = MATERIALS[l.wood] ?? MATERIALS.cedar;
  const base = mix(mix(hex(mat.c[0]), [118, 112, 108], 0.55 * (1 - l.tone)), hex(mat.c[0]), l.tone);
  const lq = l.lacquer ? hex(LACQUER_COLORS[l.lacquer]?.c ?? '#1d1b22') : base;
  return { m: base, mh: mix(base, hex(mat.c[1]), 0.4 + 0.6 * l.tone), ml: hex(mat.c[2]), wr: hex(WRAP_COLORS[l.wrap]?.c ?? '#2a2a33'), lq, hasLq: !!l.lacquer, wd: hex(wd.c[0]), wdh: hex(wd.c[1]), wdl: hex(wd.c[2]), g: hex((MATERIALS[l.guardMat] ?? MATERIALS.iron_scrap).c[0]) };
}
const lerpA = (a: number[], t: number) => { const i = clamp(t, 0, 0.9999) * (a.length - 1); const k = Math.floor(i); return a[k] + (a[k + 1] - a[k]) * (i - k); };

function laced(y: number, y0: number, rowH: number): 0 | 1 | 2 { const r = (y - y0) % rowH; return r === rowH - 1 ? 2 : r === 0 ? 1 : 0; }
function post(b: Buf, l: Look, N: number): Buf {
  const seed = l.seed | 0;
  if (l.wear > 0.05) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (b.has(x, y) && hash2(x * 3, y * 5, seed + 9) < l.wear * 0.3) b.set(x, y, hash2(x, y, seed) > 0.5 ? [140, 80, 44] : [96, 70, 56]);
  b.outline(0.66); return b;
}
const jit = (y: number, l: Look, k = 0) => (noise1(y * 0.35 + k, (l.seed | 0) + 3) - 0.5) * l.rough * 2.4;

function armor(type: string, l: Look, N: number): Buf {
  const b = new Buf(N, N); const P = palette(l); const cx = 32; const st = ({ haramaki: 0, do_maru: 1, o_yoroi: 2, lamellar: 3 } as Record<string, number>)[type] ?? 1;
  const hwT = [[6, 12, 11, 10], [6, 15, 13, 12], [6, 17, 14, 13], [6, 15, 13, 12]][st];
  const plate = st === 0 ? mix(MATERIALS.leather ? hex(MATERIALS.leather.c[0]) : P.m, P.wr, 0.1) : P.lq; const trim = l.orn >= 2 ? GOLD[0] : P.mh;
  for (let y = 10; y < 40; y++) {
    const hw = Math.round(lerpA(hwT, (y - 10) / 30) + jit(y, l));
    for (let x = cx - hw; x <= cx + hw; x++) {
      const r = laced(y, 14, 3); const e = Math.abs(x - cx);
      let c = r === 2 ? P.wr : plate; if (r === 1) c = shade(plate, 0.2); else if (r === 0) c = plate;
      if (r === 2 && (x + (y >> 1)) % 3 === 0) c = shade(P.wr, -0.3);
      if (st === 3 && r !== 2 && (x + y) % 4 < 2) c = shade(plate, -0.12);
      if (e < 1) c = shade(c, -0.3); if (e >= hw - 0.5) c = shade(c, -0.25);
      if (y < 13 && e < 4) continue; // gola
      if (y < 12 && e > 5) c = trim;
      b.set(x, y, c);
    }
  }
  b.disc(cx, 25, 3.1, trim); b.disc(cx, 25, 1.6, shade(P.lq, -0.3)); if (l.style % 2) b.set(cx, 25, GOLD[1]);
  // saiote (kusazuri)
  const n = [3, 4, 5, 6][st]; const sw = [30, 28, 34, 30][st] / n;
  for (let i = 0; i < n; i++) for (let y = 40; y < (st === 0 ? 47 : 40 + 10 + (st === 2 ? 5 : 0)); y++) {
    const x0 = Math.round(cx - (sw * n) / 2 + i * sw + 0.5), x1 = Math.round(cx - (sw * n) / 2 + (i + 1) * sw - 1.5);
    for (let x = x0; x <= x1; x++) { const r = laced(y, 40, 3); let c = r === 2 ? P.wr : plate; if (r === 1) c = shade(plate, 0.2); if (y > 46 && (y + x) % 2 === 0 && st > 1) c = shade(c, -0.1); b.set(x, y + (i % 2) * (st > 1 ? 1 : 0), c); }
  }
  // ombreiras (sode)
  if (st > 0) for (const sg of [-1, 1]) {
    const w = [0, 7, 11, 9][st], h = [0, 12, 20, 15][st], x0 = sg < 0 ? cx - hwT[1] - w + 1 : cx + hwT[1] - 1;
    for (let y = 13; y < 13 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const r = laced(y, 13, 3); let c = r === 2 ? P.wr : plate; if (r === 1) c = shade(plate, 0.2); if (y === 13 + h - 1 || x === x0 || x === x0 + w - 1) c = shade(c, -0.25);
      if (y < 15) c = trim; b.set(x, y + Math.round((st === 2 ? (x - x0) * 0.12 : 0)), c);
    }
  } else for (const sg of [-1, 1]) for (let y = 11; y < 16; y++) b.rect(cx + sg * 9 - 2, y, 4, 1, y % 2 ? P.wr : plate);
  return post(b, l, N);
}

function helmet(type: string, l: Look, N: number): Buf {
  const b = new Buf(N, N); const P = palette(l); const cx = 32; const trim = l.orn >= 2 ? GOLD[0] : P.mh; const st = l.style % 4;
  if (type === 'jingasa') {
    for (let y = 22; y < 44; y++) { const hw = Math.round(((y - 20) / 24) * 24 + jit(y, l)); for (let x = cx - hw; x <= cx + hw; x++) { let c = y > 40 ? shade(P.m, -0.25) : P.m; if (x < cx - hw + 3) c = P.mh; if ((x + y) % 5 === 0) c = shade(c, -0.1); if (x === cx) c = shade(c, -0.15); b.set(x, y, c); } }
    b.disc(cx, 21, 2.2, trim); return post(b, l, N);
  }
  for (let y = 12; y < 36; y++) { const t = (y - 12) / 24; const hw = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow(1 - t * 1.0, 2))) * 14 + jit(y, l)); for (let x = cx - hw; x <= cx + hw; x++) { let c = P.m; if (x < cx - hw + 3) c = P.mh; if (x > cx + hw - 3) c = shade(P.m, -0.28); if ((x - cx) % 5 === 0) c = shade(c, -0.18); b.set(x, y, c); } }
  for (let x = cx - 14; x <= cx + 14; x++) b.set(x, 34, trim); // viseira
  for (let y = 35; y < 52; y++) { const hw = 15 + Math.round((y - 35) * 0.7); for (let x = cx - hw; x <= cx + hw; x++) { if (Math.abs(x - cx) < 7 && y < 46) continue; const r = laced(y, 35, 3); let c = r === 2 ? P.wr : P.lq; if (r === 1) c = shade(P.lq, 0.2); if (y > 49 && (x % 2)) continue; b.set(x, y, c); } }
  const gc = l.orn >= 1 ? GOLD[0] : trim;
  if (st === 0) for (let i = -12; i <= 12; i++) { const y = 10 - Math.round(Math.sqrt(Math.max(0, 144 - i * i)) * 0.5 + 0) + 6; b.set(cx + i, y - 1, gc); b.set(cx + i, y, GOLD[1]); }
  else if (st === 1) for (const sg of [-1, 1]) for (let k = 0; k < 14; k++) { b.set(cx + sg * (4 + k), 12 - Math.round(k * 0.7), gc); b.set(cx + sg * (4 + k), 13 - Math.round(k * 0.7), GOLD[2]); }
  else if (st === 2) for (let k = 0; k < 10; k++) for (let w = -k / 3; w <= k / 3; w++) b.set(cx + Math.round(w), 12 - k, k % 3 === 0 ? GOLD[1] : gc);
  else for (let y = 6; y < 14; y++) b.set(cx, y, trim);
  return post(b, l, N);
}

function mask(l: Look, N: number): Buf {
  const b = new Buf(N, N); const P = palette(l); const cx = 32; const st = l.style % 4;
  const skin: RGB = st === 3 ? [236, 230, 216] : st === 0 ? mix(hex('#b8321f'), P.lq, 0.5) : P.m;
  for (let y = 12; y < 54; y++) { const t = (y - 12) / 42; const hw = Math.round(14 * Math.sqrt(Math.max(0, 1 - Math.pow(t * 1.35 - 0.62, 2))) + (t > 0.7 ? -(t - 0.7) * 22 : 0) + jit(y, l)); for (let x = cx - hw; x <= cx + hw; x++) { let c = skin; if (x < cx - hw + 3) c = shade(skin, 0.2); if (x > cx + hw - 3) c = shade(skin, -0.28); b.set(x, y, c); } }
  for (const sg of [-1, 1]) { b.rect(cx + sg * 7 - 2, 27, 5, 3, [18, 10, 14]); b.set(cx + sg * 7, 27, [255, 214, 90]); b.line(cx + sg * 4, 24 - (st === 0 ? 2 : 0), cx + sg * 11, 22, shade(skin, -0.45)); }
  const nose = st === 1 ? 18 : 4; for (let y = 28; y < 28 + nose; y++) b.set(cx, y, shade(skin, 0.25)), b.set(cx + 1, y, shade(skin, -0.25));
  if (st === 1) b.rect(cx - 2, 28 + nose - 2, 5, 3, shade(skin, -0.2));
  for (let x = cx - 9; x <= cx + 9; x += 2) { b.rect(x, 43, 1, 4, [236, 230, 210]); if (st === 0 && Math.abs(x - cx) > 6) b.rect(x, 39, 1, 5, [240, 232, 200]); }
  b.rect(cx - 10, 41, 21, 2, [30, 22, 26]);
  if (st === 0) for (const sg of [-1, 1]) for (let k = 0; k < 8; k++) b.set(cx + sg * (9 + (k >> 1)), 12 - k, GOLD[0]);
  if (st === 3) for (const sg of [-1, 1]) for (let k = 0; k < 9; k++) { b.set(cx + sg * (11 + (k >> 2)), 14 - k, [236, 230, 216]); b.set(cx + sg * (12 + (k >> 2)), 15 - k, [200, 40, 40]); }
  if (l.orn >= 2) for (let k = 0; k < 7; k++) b.set(cx - 12 + k * 4, 20 + (k % 2), GOLD[0]);
  return post(b, l, N);
}

function shield(l: Look, N: number): Buf {
  const b = new Buf(N, N); const P = palette(l); const cx = 32; const st = l.style % 3; const face = P.hasLq ? P.lq : P.wd; const rim = l.orn >= 2 ? GOLD[0] : P.mh;
  const test = (x: number, y: number): number => { // devolve 0 fora, 1 rim, 2 face
    const dx = x - cx, dy = y - 32;
    if (st === 1) { const d = Math.hypot(dx, dy * 1.0); return d > 21 ? 0 : d > 18.5 ? 1 : 2; }
    if (st === 2) { const hw = dy < 0 ? 17 : 17 * (1 - dy / 26); if (Math.abs(dx) > hw || dy < -24 || dy > 26) return 0; return (Math.abs(dx) > hw - 2.5 || dy < -22) ? 1 : 2; }
    if (Math.abs(dx) > 17 || Math.abs(dy) > 25) return 0; return (Math.abs(dx) > 14.5 || Math.abs(dy) > 22.5) ? 1 : 2;
  };
  for (let y = 4; y < 60; y++) for (let x = 8; x < 56; x++) {
    const t = test(x + Math.round(jit(y, l)), y); if (!t) continue;
    let c: RGB;
    if (t === 1) c = (x + y) % 6 === 0 ? shade(rim, -0.2) : rim; else { c = face; if ((x - cx + 17) % 7 === 0) c = shade(face, -0.28); else if (hash2(x, y >> 1, l.seed) > 0.85) c = shade(face, 0.1); }
    b.set(x, y, c);
  }
  const e = P.wr, d = Math.hypot; for (let y = 4; y < 60; y++) for (let x = 8; x < 56; x++) { if (d(x - cx, y - 30) < 8 && test(x, y) === 2) { const r = d(x - cx, y - 30); b.set(x, y, r < 3 ? GOLD[1] : (Math.floor(Math.atan2(y - 30, x - cx) * 2) + 100) % 2 ? e : shade(e, -0.3)); } }
  b.disc(cx, 54 - (st === 1 ? 6 : 0), 1.4, rim);
  return post(b, l, N);
}

function clothes(type: string, l: Look, N: number): Buf {
  const b = new Buf(N, N); const P = palette(l); const cx = 32; const top = P.wr; const sash = l.lacquer ? P.lq : GOLD[0]; const pant = shade(mix(top, P.wd, 0.2), -0.25);
  const sleeve = l.style % 2 ? 22 : 15;
  for (let y = 8; y < 52; y++) for (let x = 8; x < 56; x++) {
    const dx = Math.abs(x - cx); let inBody = false; let isSleeve = false;
    if (y >= 8 && y < 40) { if (dx <= 11 + jit(y, l)) inBody = true; if (y >= 12 && y < sleeve + 12 && dx > 10 && dx <= 25 - (y - 12) * 0.2) isSleeve = true; }
    if (type === 'hakama_set' ? y >= 38 && y < 52 && dx <= 11 + (y - 38) * 0.9 && !(y > 44 && dx < 1.5) : y >= 38 && y < 50 && dx <= 10 && !(y > 43 && dx < 1.5)) { b.set(x, y, (x + y) % 5 === 0 ? shade(pant, 0.12) : pant); continue; }
    if (!inBody && !isSleeve) continue;
    let c = top; const fold = (x + (y >> 2)) % 6 === 0; if (fold) c = shade(top, -0.18);
    if (isSleeve) c = (y >= sleeve + 10) ? shade(top, -0.3) : c;
    if (inBody && y < 20 && Math.abs(x - (cx + (y - 8) * 0.0) - (cx - x < 0 ? -(y - 8) * 0.5 : (y - 8) * 0.5) * 0 ) >= 0 && dx < (y - 7) * 0.55 && dx > (y - 7) * 0.55 - 1.7) c = [236, 230, 214]; // gola
    if (inBody && y >= 28 && y < 33) c = sash;
    if (inBody && y >= 28 && y < 33 && (x + y) % 6 === 0) c = shade(sash, 0.25);
    b.set(x, y, c);
  }
  if (type === 'hakama_set' && l.orn >= 1) for (let k = 0; k < 5; k++) b.set(cx - 8 + k * 4, 45, GOLD[0]);
  b.rect(cx - 2, 33, 4, 8, shade(sash, -0.2));
  return post(b, l, N);
}

function footwear(type: string, l: Look, N: number): Buf {
  const b = new Buf(N, N); const P = palette(l);
  const draw = (ox: number, oy: number) => {
    if (type === 'waraji') {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 28; x++) { const hw = 3.6 - Math.abs(x - 13) * 0.04; if (Math.abs(y - 4) > hw + (x < 4 ? -1 : 0)) continue; b.set(ox + x, oy + 20 + y, hash2(x, y, l.seed) > 0.6 ? shade(P.wd, 0.18) : P.wdh); }
      for (let x = 6; x < 14; x++) { b.set(ox + x, oy + 18 + (x & 1), P.wr); b.set(ox + x, oy + 15 + (x - 6) * -0.2 + 0, P.wr); }
      b.line(ox + 6, oy + 20, ox + 12, oy + 12, P.wr); b.line(ox + 18, oy + 20, ox + 12, oy + 12, P.wr); b.line(ox + 10, oy + 12, ox + 14, oy + 12, shade(P.wr, 0.2));
    } else if (type === 'geta') {
      b.rect(ox + 2, oy + 18, 26, 4, P.wdh); b.rect(ox + 2, oy + 21, 26, 1, P.wdl); b.rect(ox + 6, oy + 22, 4, 6, P.wd); b.rect(ox + 20, oy + 22, 4, 6, P.wd); b.rect(ox + 6, oy + 27, 4, 1, P.wdl); b.rect(ox + 20, oy + 27, 4, 1, P.wdl);
      b.line(ox + 15, oy + 18, ox + 11, oy + 9, P.wr); b.line(ox + 15, oy + 18, ox + 19, oy + 9, P.wr); b.line(ox + 11, oy + 9, ox + 19, oy + 9, shade(P.wr, 0.2));
    } else {
      const lea = hex(MATERIALS.leather.c[0]); const c = l.lacquer ? P.lq : lea;
      for (let y = 0; y < 22; y++) for (let x = 2; x < 26; x++) { if (y < 14 && (x < 6 || x > 14)) continue; if (y >= 14 && x > 25 - (y - 14) * 0.15 - (y > 18 ? 1 : 0)) continue; let cc = c; if (y > 18) cc = shade(c, -0.35); else if (x < 8) cc = shade(c, 0.18); if (y === 13) cc = shade(c, 0.3); b.set(ox + x, oy + 8 + y, cc); }
      b.rect(ox + 6, oy + 12, 9, 1, P.wr); for (let k = 0; k < 4; k++) b.set(ox + 10, oy + 16 + k * 1, GOLD[0]);
    }
  };
  draw(0, 0); draw(6, 24); return post(b, l, N);
}

function accessory(type: string, l: Look, N: number): Buf {
  const b = new Buf(N, N); const P = palette(l); const cx = 32;
  if (type === 'omamori') {
    for (let y = 14; y < 50; y++) for (let x = 20; x < 44; x++) { const r = y < 20 ? 0 : 0; void r; let c = P.wr; if ((x + y) % 4 === 0) c = shade(c, 0.15); if (y < 18) c = shade(c, 0.2); if (y > 44) c = shade(c, -0.3); if (x === 20 || x === 43) c = shade(c, -0.3); b.set(x, y, c); }
    b.rect(26, 24, 12, 12, GOLD[0]); b.rect(28, 26, 8, 8, shade(P.wr, -0.4)); b.line(28, 26, 35, 33, GOLD[1]); b.line(35, 26, 28, 33, GOLD[1]);
    b.rect(30, 8, 4, 8, shade(P.wr, 0.3)); b.line(26, 14, 32, 6, GOLD[2]); b.line(38, 14, 32, 6, GOLD[2]); b.rect(30, 50, 4, 8, GOLD[0]);
  } else if (type === 'hachimaki') {
    for (let x = 6; x < 56; x++) for (let y = 24; y < 36; y++) { let c = P.wr; if ((x + (y >> 1)) % 7 === 0) c = shade(c, -0.15); if (y === 24) c = shade(c, 0.25); if (y === 35) c = shade(c, -0.3); b.set(x, y + Math.round(Math.sin(x * 0.2) * 1.4), c); }
    b.disc(cx, 30, 6, [236, 230, 214]); b.disc(cx, 30, 4, P.lq); b.rect(cx - 1, 27, 2, 6, [236, 230, 214]);
    b.line(54, 30, 62, 42, P.wr); b.line(54, 32, 60, 46, shade(P.wr, -0.2)); b.line(55, 34, 58, 48, P.wr);
  } else if (type === 'jade_pendant') {
    const jade = hex(MATERIALS.jade.c[0]); b.line(20, 6, 32, 24, P.wr); b.line(44, 6, 32, 24, P.wr);
    b.disc(cx, 38, 14, jade); b.disc(cx, 38, 5, [0, 0, 0], 0); for (let y = 24; y < 52; y++) for (let x = 18; x < 46; x++) { const d = Math.hypot(x - cx, y - 38); if (d < 5.5) b.erase(x, y); else if (d < 14 && b.has(x, y)) { const a = Math.atan2(y - 38, x - cx); b.set(x, y, a > -2.4 && a < -0.8 ? hex(MATERIALS.jade.c[1]) : a > 0.5 && a < 2.2 ? hex(MATERIALS.jade.c[2]) : jade); } }
    b.rect(30, 22, 5, 4, GOLD[0]); b.rect(30, 52, 4, 8, GOLD[0]);
  } else return renderSaya(l, { size: N });
  return post(b, l, N);
}

function instrument(type: string, l: Look, N: number): Buf {
  const P = palette(l); const seed = l.seed | 0;
  const { buf, meta } = axisPaint(N, (u, v, x, y): Hit => {
    if (type === 'shakuhachi') { if (u < -34 || u > 34 || Math.abs(v) > 2.4 - (u > 30 ? (u - 30) * 0.3 : 0)) return null; let c = Math.abs(v) < 0.8 ? P.wdh : v < 0 ? shade(P.wd, 0.15) : shade(P.wd, -0.15); if (Math.floor((u + 34) / 11.3) !== Math.floor((u + 33) / 11.3)) c = shade(P.wd, -0.4); if ([-12, -4, 4, 12, 19].some((k) => Math.hypot(u - k, v - 0.6) < 0.9)) c = [20, 14, 16]; if (u > 30) c = [30, 24, 24]; return [c, 0]; }
    const neck = type === 'shamisen' ? 40 : 30;
    if (Math.abs(v) < 1.3 && u > -4 && u < neck) { let c = v < 0 ? P.wdh : P.wdl; if (u > neck - 8) c = shade(P.wd, -0.3); return [c, 0]; }
    if (Math.abs(v + 0.1) < 0.35 && u > -4 && u < neck) return [[236, 230, 210], 0];
    const bx = -16, bw = type === 'shamisen' ? 11 : 16; const dx = u - bx, dy = v;
    const inBody = type === 'shamisen' ? Math.abs(dx) < bw && Math.abs(dy) < 10 * Math.sqrt(1 - (dx / bw) ** 2) + (Math.abs(dx) < 8 ? 2 : 0) && Math.abs(dy) < 11 : (dx / bw) ** 2 + (dy / (10 + (dx < 0 ? 3 : 0))) ** 2 < 1;
    if (inBody) { let c = type === 'shamisen' ? [236, 226, 200] as RGB : P.wd; if (type === 'biwa') { c = Math.abs(dy) < 8 && Math.abs(dx) < 11 ? P.wdh : P.wd; if (Math.abs(dy) < 1.2 && dx > -3) c = P.wdl; } if (type === 'shamisen' && (Math.abs(dx) > bw - 2 || Math.abs(dy) > 8)) c = P.lq; if (hash2(x, y, seed) > 0.9) c = shade(c, -0.08); if (Math.abs(dx) < 1.5 && dy > 3) c = [30, 24, 26]; return [c, 0]; }
    return null;
  });
  void meta; return post(buf, l, N);
}

function tool(type: string, l: Look, N: number): Buf {
  const P = palette(l); const seed = l.seed | 0; const b = new Buf(N, N);
  if (type === 'anvil') {
    const col = (y: number, x: number): RGB => (y < 24 ? (x < 26 ? P.mh : P.m) : y < 44 ? (x < 22 ? P.m : P.ml) : P.ml);
    for (let y = 16; y < 54; y++) for (let x = 6; x < 58; x++) {
      let ok = false; if (y < 26) ok = x >= 10 && x <= 54 - (y < 20 ? 0 : 0) || (y >= 18 && y < 24 && x >= 54 && x < 54 + (26 - y)); if (y >= 26 && y < 34) ok = x >= 20 && x <= 44 + (34 - y) * 0; if (y >= 34 && y < 44) ok = x >= 16 && x <= 48; if (y >= 44) ok = x >= 10 && x <= 54;
      if (ok) { let c = col(y, x); if (y === 16) c = P.mh; if (hash2(x, y, seed) > 0.93) c = shade(c, 0.1); b.set(x + Math.round(jit(y, l)), y, c); }
    }
    b.rect(18, 28, 3, 3, [20, 16, 20]); return post(b, l, N);
  }
  if (type === 'bellows') {
    const { buf } = axisPaint(N, (u, v, x, y): Hit => {
      if (u > -26 && u < 12 && Math.abs(v) < 8 * (1 - (u + 26) / 76)) { let c = P.wr; if (Math.floor((u + 26) / 5) % 2) c = shade(c, -0.25); if (Math.abs(v) < 1) c = P.lq; return [c, 0]; }
      if (u >= 12 && u < 36 && Math.abs(v) < 1.6 - (u - 12) * 0.03) return [v < 0 ? P.mh : P.ml, 3];
      if (u > -34 && u < -24 && Math.abs(v) < 3) return [P.wdh, 0];
      if (u > -26 && u < 12 && Math.abs(v) < 1.6 + 8 * (1 - (u + 26) / 76) && Math.abs(v) >= 8 * (1 - (u + 26) / 76)) return [P.wd, 0];
      void x; void y; return null;
    }); return post(buf, l, N);
  }
  const { buf } = axisPaint(N, (u, v, x, y): Hit => {
    if (type === 'whetstone') { if (Math.abs(u) < 22 && Math.abs(v) < 9) { let c: RGB = [150, 140, 128]; if (v < -7) c = [196, 188, 172]; else if (v > 7) c = [100, 92, 84]; if (Math.abs(v) < 4 + Math.sin(u * 0.3)) c = mix(c, [120, 112, 104], 0.4); if (hash2(x, y, seed) > 0.9) c = shade(c, 0.12); return [c, 0]; } return null; }
    if (type === 'tongs') {
      const k = u > 8 ? 1.1 + (u - 8) * 0.01 : Math.max(0.4, (u + 30) * 0.12); const sp = u > 8 ? Math.max(0, (u - 8) * 0.17) : 0;
      if (u > -34 && u < 32 && (Math.abs(v - sp) < k || Math.abs(v + sp) < k)) return [v - sp * Math.sign(v) < 0 ? P.mh : P.m, 3];
      if (Math.hypot(u - 8, v) < 2.2) return [P.ml, 3]; return null;
    }
    // martelo
    if (u > -30 && u < 24 && Math.abs(v) < 1.3) return [v < 0 ? P.wdh : P.wdl, 0];
    if (u > 14 && u < 30 && Math.abs(v) < 6) { let c = u > 26 ? P.ml : v < -3 ? P.mh : v > 3 ? P.ml : P.m; if (u > 14 && u < 17) c = shade(c, -0.2); if (hash2(x, y, seed) > 0.94) c = shade(c, 0.12); return [c, 3]; }
    if (u > -34 && u <= -29 && Math.abs(v) < 2) return [P.wr, 0];
    return null;
  });
  return post(buf, l, N);
}

function horsegear(type: string, l: Look, N: number): Buf {
  const b = new Buf(N, N); const P = palette(l); const cx = 32;
  if (type === 'saddle') {
    const lea = P.hasLq ? P.lq : hex(MATERIALS.leather.c[0]);
    for (let y = 14; y < 44; y++) for (let x = 6; x < 58; x++) {
      const dx = x - cx; let ok = false;
      if (y < 24) ok = Math.abs(dx) < 6 + (y - 14) * 0.5 && (Math.abs(dx) > 3 || y > 16) && y >= (Math.abs(dx) > 14 ? 22 : 14);
      if (y >= 22 && y < 36) ok = ok || Math.abs(dx) < 22 - Math.abs(dx) * 0.0;
      if (y >= 22 && y < 28) ok = ok && !(Math.abs(dx) < 10 && y < 26 && Math.abs(dx) > 5 && false);
      if (y >= 36 && y < 44) ok = Math.abs(dx) < 24 - (y - 36) * 1.2 - (Math.abs(dx) > 14 ? 3 : 0);
      if (!ok) continue; let c = lea; if (y < 26) c = shade(lea, 0.15); if (y > 34) c = shade(lea, -0.3); if (y % 5 === 0) c = shade(c, -0.12); b.set(x, y + Math.round(jit(y, l)), c);
    }
    b.rect(12, 28, 40, 2, P.wr); for (let x = 14; x < 50; x += 4) b.set(x, 28, GOLD[1]);
    for (const sg of [-1, 1]) { b.rect(cx + sg * 17 - 1, 42, 2, 9, P.wr); b.rect(cx + sg * 17 - 4, 50, 8, 2, P.mh); b.rect(cx + sg * 17 - 4, 56, 8, 2, P.m); b.rect(cx + sg * 17 - 4, 52, 2, 4, P.m); b.rect(cx + sg * 17 + 2, 52, 2, 4, P.m); }
    return post(b, l, N);
  }
  for (let y = 10; y < 56; y++) { const hw = Math.round(lerpA([8, 18, 22, 20, 14], (y - 10) / 46) + jit(y, l)); for (let x = cx - hw; x <= cx + hw; x++) { const r = laced(y, 10, 3); let c = r === 2 ? P.wr : P.lq; if (r === 1) c = shade(P.lq, 0.2); if (r === 0 && (x + y) % 4 < 1) c = shade(P.lq, -0.15); if (Math.abs(x - cx) < 1) c = shade(c, -0.3); if (y > 50 && (x % 4 < 2)) c = trimC(P, l); b.set(x, y, c); } }
  b.rect(cx - 6, 8, 12, 3, trimC(P, l)); b.disc(cx, 30, 4, GOLD[0]); b.disc(cx, 30, 2, shade(P.lq, -0.4));
  return post(b, l, N);
}
const trimC = (P: Pal, l: Look): RGB => (l.orn >= 2 ? GOLD[0] : P.mh);

export function renderGear(look: Look, type: string, kind: string, o: { size?: number; frame?: number; sheath?: boolean; stage?: 'billet' | 'blade' | 'done'; heat?: number } = {}): Buf {
  const N = o.size ?? 64;
  if (kind === 'weapon') return renderWeapon(look, type, o);
  if (N !== 64) { const b = renderGear(look, type, kind, { ...o, size: 64 }); return downscale(b, N); }
  switch (kind) {
    case 'armor': return armor(type, look, N);
    case 'helmet': return helmet(type, look, N);
    case 'mask': return mask(look, N);
    case 'shield': return shield(look, N);
    case 'clothes': return clothes(type, look, N);
    case 'footwear': return footwear(type, look, N);
    case 'accessory': return accessory(type, look, N);
    case 'instrument': return instrument(type, look, N);
    case 'tool': return tool(type, look, N);
    case 'horsegear': return horsegear(type, look, N);
    default: return renderWeapon(look, 'katana', o);
  }
}
function downscale(b: Buf, N: number): Buf {
  const r = new Buf(N, N); const f = b.w / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = b.get(Math.floor((x + 0.5) * f), Math.floor((y + 0.5) * f)); if (c) r.set(x, y, c); }
  return r;
}
export const weaponLen = (type: string) => (SPECS[type]?.tot[1] ?? 70);
