// Motor procedural de armas: cada arma é "pintada" pixel a pixel a partir das suas características.
// Geometria (comprimento, curvatura, largura, ponta), materiais, acabamento, desgaste e efeitos mudam o resultado.
import { Buf, RGB, hex, mix, shade, Hit } from './pixel';
import { MATERIALS, WRAP_COLORS, LACQUER_COLORS } from '../core/data';
import { hash2, noise1, clamp, lerp, RNG } from '../core/rng';
import type { Look } from '../core/types';

export interface WOpts { size?: number; stage?: 'billet' | 'blade' | 'done'; heat?: number; frame?: number; sheath?: boolean; sayaOnly?: boolean }

interface Spec { tot: [number, number]; hilt: [number, number]; bw: [number, number]; amp: number; edge: 1 | 2; taper: number; hw: number; fam: 'sword' | 'pole' | 'bow'; tl: number; te: number }
export const SPECS: Record<string, Spec> = {
  katana: { tot: [66, 76], hilt: [15, 17], bw: [5.2, 7.0], amp: 4.2, edge: 1, taper: 0.2, hw: 1.9, fam: 'sword', tl: 0.075, te: 0.55 },
  wakizashi: { tot: [50, 58], hilt: [11, 13], bw: [4.8, 6.4], amp: 3.2, edge: 1, taper: 0.18, hw: 1.8, fam: 'sword', tl: 0.08, te: 0.55 },
  tanto: { tot: [34, 42], hilt: [8, 10], bw: [5.0, 6.6], amp: 1.4, edge: 1, taper: 0.05, hw: 1.7, fam: 'sword', tl: 0.14, te: 0.6 },
  nodachi: { tot: [76, 82], hilt: [22, 26], bw: [6.0, 8.0], amp: 4.8, edge: 1, taper: 0.22, hw: 2.0, fam: 'sword', tl: 0.06, te: 0.55 },
  tsurugi: { tot: [60, 70], hilt: [11, 13], bw: [5.4, 7.0], amp: 0, edge: 2, taper: 0.28, hw: 1.8, fam: 'sword', tl: 0.2, te: 0.9 },
  jian: { tot: [64, 74], hilt: [14, 16], bw: [4.4, 5.8], amp: 0.6, edge: 2, taper: 0.3, hw: 1.6, fam: 'sword', tl: 0.2, te: 0.9 },
  naginata: { tot: [72, 78], hilt: [46, 50], bw: [6.0, 8.4], amp: 5.5, edge: 1, taper: 0.0, hw: 1.5, fam: 'pole', tl: 0.12, te: 0.6 },
  yari: { tot: [78, 84], hilt: [58, 64], bw: [4.6, 6.4], amp: 0, edge: 2, taper: 0, hw: 1.25, fam: 'pole', tl: 0, te: 1 },
  yumi: { tot: [74, 80], hilt: [0, 0], bw: [2, 3], amp: 8, edge: 1, taper: 0, hw: 1.5, fam: 'bow', tl: 0, te: 1 },
};

// Armas lendárias desenhadas "à mão": geometrias que o jogador não consegue reproduzir na forja.
export const LEGENDS: Record<string, { name: string; type: string; desc: string; look: Partial<Look> }> = {
  kusanagi: { name: 'Kusanagi-no-Tsurugi', type: 'tsurugi', desc: 'A espada serpente que ceifou a névoa. Sua lâmina ondulante sussurra.', look: { steel: 'spirit_silver', wave: 0.95, guard: 4, guardMat: 'bronze', orn: 3, fx: 'spirit', wrap: 'green', handle: 2, len: 0.85, wide: 0.7, thick: 0.4, tone: 1, rough: 0, lacquer: 'jade', curve: 0 } },
  murasame: { name: 'Murasame Carmesim', type: 'katana', desc: 'Lâmina amaldiçoada que nunca permanece limpa. Sede e beleza.', look: { steel: 'dragon_steel', hamon: 3, guard: 3, guardMat: 'black_iron', orn: 2, fx: 'blood', wrap: 'red', handle: 1, lacquer: 'vermilion', curve: 0.95, len: 0.95, wide: 0.25, thick: 0.3, tone: 1, rough: 0, tip: 2, wave: 0 } },
  tsukinoshita: { name: 'Tsuki-no-Tsume', type: 'naginata', desc: 'A garra da lua: foice de gelo que corta o silêncio.', look: { steel: 'ice_steel', guard: 0, guardMat: 'spirit_silver', orn: 4, fx: 'frost', wrap: 'white', handle: 2, curve: 1, len: 1, wide: 0.95, thick: 0.5, tone: 1, rough: 0, hamon: 1, wave: 0, wood: 'ebony' } },
  raijin: { name: 'Raijin-no-Yari', type: 'yari', desc: 'Lança do deus do trovão, forjada com um meteoro.', look: { steel: 'meteoric', tip: 1, guard: 0, guardMat: 'bronze', orn: 3, fx: 'storm', wrap: 'indigo', handle: 1, len: 1, wide: 0.9, tone: 1, rough: 0, wood: 'ebony', wave: 0 } },
};

export const heatColor = (h: number): RGB => {
  const S: [number, RGB][] = [[0, [58, 56, 62]], [0.3, [110, 48, 36]], [0.55, [196, 62, 30]], [0.75, [255, 140, 40]], [0.9, [255, 214, 110]], [1, [255, 246, 210]]];
  h = clamp(h, 0, 1);
  for (let i = 1; i < S.length; i++) if (h <= S[i][0]) return mix(S[i - 1][1], S[i][1], (h - S[i - 1][0]) / (S[i][0] - S[i - 1][0]));
  return S[S.length - 1][1];
};

const GOLD = { b: [212, 168, 48] as RGB, h: [255, 228, 136] as RGB, l: [138, 106, 20] as RGB };
const hit = (c: RGB, m = 0): Hit => [c, m];
const tri = (x: number) => Math.abs(((x % 1) + 1) % 1 - 0.5) * 2;

export function wrapColor(u: number, v: number, style: number, c: RGB, seed: number): RGB {
  const hi = shade(c, 0.26), lo = shade(c, -0.38);
  switch (style % 4) {
    case 1: {
      const a = (u + v) / 2.5, b = (u - v) / 2.5; const fa = a - Math.floor(a), fb = b - Math.floor(b);
      if (fa < 0.2 || fb < 0.2) return lo;
      if (fa > 0.34 && fa < 0.66 && fb > 0.34 && fb < 0.66 && (Math.floor(a) + Math.floor(b)) % 2 === 0) return mix([226, 222, 208], c, 0.15);
      return (Math.floor(a) + Math.floor(b)) % 2 === 0 ? c : hi;
    }
    case 2: { const k = (u + v * 0.8) / 2.0; const f = k - Math.floor(k); return f < 0.22 ? lo : f < 0.62 ? c : hi; }
    case 3: { const cu = u / 2.1, cv = (v + 4) / 2.1; const fu = cu - Math.floor(cu), fv = cv - Math.floor(cv); return fu < 0.2 || fv < 0.2 ? lo : fu > 0.5 && fv > 0.5 ? hi : c; }
    default: { const k = Math.floor(u * 0.5); return hash2(k, 7, seed) > 0.82 ? lo : (Math.floor(u) % 5 === 0 ? hi : c); }
  }
}

function hamonLine(k: number, u: number, seed: number, rough: number): number {
  const j = (noise1(u * 0.5, seed + 9) - 0.5) * rough * 0.22;
  let v: number;
  switch (k % 5) {
    case 1: v = 0.66 + 0.08 * Math.sin(u * 0.26); break;
    case 2: v = 0.62 + 0.1 * Math.abs(Math.sin(u * 0.42)); break;
    case 3: v = 0.6 + 0.2 * (noise1(u * 0.33, seed + 3) - 0.25); break;
    case 4: v = 0.58 + 0.16 * tri(u * 0.17); break;
    default: v = 0.72 + 0.015 * Math.sin(u * 0.3);
  }
  return clamp(v + j, 0.52, 0.9);
}

function legendLook(l: Look): Look { return l; }

export function renderWeapon(look0: Look, type: string, o: WOpts = {}): Buf {
  const N = o.size ?? 64; const s = N / 64; const frame = o.frame ?? 0;
  const look = legendLook(look0);
  const sp = SPECS[type] ?? SPECS.katana; const stage = o.stage ?? 'done'; const rough = clamp(look.rough, 0, 1);
  const seed = look.seed | 0;
  const L = lerp(sp.tot[0], sp.tot[1], look.len);
  const hiltL = sp.fam === 'bow' ? 0 : lerp(sp.hilt[0], sp.hilt[1], look.len);
  const bw = lerp(sp.bw[0], sp.bw[1], look.wide) * (0.92 + 0.16 * look.thick);
  const u0 = -L / 2, uG = u0 + hiltL, uT = L / 2;
  const amp = sp.fam === 'bow' ? sp.amp * (0.7 + 0.5 * look.curve) : sp.amp * (sp.amp === 0 ? 0 : 0.35 + 0.9 * look.curve);
  const mat = MATERIALS[look.steel] ?? MATERIALS.tamahagane_lo;
  const MC = { b: hex(mat.c[0]), h: hex(mat.c[1]), l: hex(mat.c[2]) };
  const dull = mix(MC.b, [118, 112, 108], 0.55 * (1 - look.tone));
  const B = mix(dull, MC.b, look.tone), H = mix(B, MC.h, 0.35 + 0.65 * look.tone), Lo = mix(MC.l, B, 0.25 * (1 - look.tone));
  const gm = MATERIALS[look.guardMat] ?? MATERIALS.iron_scrap;
  const G = { b: hex(gm.c[0]), h: hex(gm.c[1]), l: hex(gm.c[2]) };
  const WR = hex(WRAP_COLORS[look.wrap]?.c ?? '#2a2a33');
  const wd = MATERIALS[look.wood] ?? MATERIALS.cedar; const WD = { b: hex(wd.c[0]), h: hex(wd.c[1]), l: hex(wd.c[2]) };
  const LQ = look.lacquer ? hex(LACQUER_COLORS[look.lacquer]?.c ?? '#1d1b22') : null;
  const sheath = !!o.sheath && stage === 'done' && sp.fam === 'sword' && L <= 78 && !!LQ;
  const heat = o.heat ?? 0;
  const vS = sheath ? -4.0 : 0, vSc = 5.6;
  const gT = look.guard === 4 ? 1.7 : 2.1; const guardOn = sp.fam === 'sword' || (type === 'naginata' && look.guard > 0);
  const uB0 = sp.fam === 'sword' ? uG + gT + 1.5 : uG + (type === 'yari' ? 5 : 1.6);
  const tipL = type === 'tanto' ? sp.tl : sp.tl * (look.tip === 1 ? 0.7 : look.tip === 2 ? 1.5 : 1);
  const half0 = bw / 2; const legend = look.legend;

  const curve = (u: number): number => {
    if (stage === 'billet') return 0;
    let c = 0;
    if (sp.fam === 'sword') { const t = (u - u0) / L; c = amp * 4 * t * (1 - t); }
    else if (sp.fam === 'pole') { const tb = clamp((u - uG) / (uT - uG), 0, 1); c = -amp * tb * tb; }
    else { const t = (u - u0) / L; c = -amp * 4 * t * (1 - t) + amp / 2; }
    return c + (noise1(u * 0.11, seed + 77) - 0.5) * rough * 1.5;
  };

  // ───── lâmina / cabeça ─────
  const bladeHalf = (sN: number, u: number): number => {
    let h = half0 * (1 - sp.taper * sN);
    if (type === 'yari') {
      const k = look.tip % 4;
      if (k === 0) h = half0 * (1 - Math.pow(sN, 1.4) * 0.98);
      else if (k === 1) h = half0 * 0.62 * (1 - Math.pow(sN, 1.5));
      else if (k === 2) h = half0 * 0.7 * (1 - Math.pow(sN, 1.5));
      else h = half0 * (0.55 + 0.8 * Math.sin(Math.PI * Math.pow(sN, 0.75))) * (sN > 0.97 ? 0.1 : 1);
    } else if (sN > 1 - tipL) { h *= Math.pow(Math.max((1 - sN) / tipL, 0), sp.te); }
    h += (noise1(u * 0.45, seed) - 0.5) * rough * 1.5;
    if (look.wave > 0) h *= 1 + 0.2 * look.wave * Math.sin(sN * 15);
    return h;
  };
  const bladeSample = (u: number, vp: number, x: number, y: number): Hit => {
    const BL = uT - uB0; const sN = (u - uB0) / BL; if (sN < 0 || sN > 1) return null;
    const h = bladeHalf(sN, u); if (h <= 0.15) return null;
    const f = sN > 1 - tipL && sp.edge === 1 ? (1 - sN) / tipL : 1;
    const shift = (sp.edge === 1 && sN > 1 - tipL ? -half0 * 0.55 * (1 - f) : 0) + look.wave * 1.8 * Math.sin(sN * 11);
    let d = vp - shift;
    let extra: RGB | null = null;
    if (type === 'yari') {
      const k = look.tip % 4; const hh = half0;
      if (k === 1 || k === 2) {
        const av = Math.abs(d); const e = clamp((av - hh * 0.5) / (hh * 1.05), 0, 1);
        const lo = 0.14 + 0.2 * e;
        if (av >= hh * 0.5 && av <= hh * 1.55 && sN >= lo && sN <= lo + 0.1 && (k === 1 || d > 0)) extra = B;
      }
      if (extra === null && Math.abs(d) > h) return null;
    } else if (Math.abs(d) > h) return null;
    const hh = Math.max(h, 1.2);
    let col: RGB; let meta = 1;
    if (stage === 'blade') {
      col = mix(mix(Lo, B, 0.35 + 0.2 * look.tone), heatColor(0.5), clamp(heat, 0, 1) * 0.9);
      if (hash2(x, y, seed) > 0.8) col = shade(col, -0.12);
      if (Math.abs(d) > h - 0.8) col = shade(col, -0.2);
      return hit(col, 1);
    }
    if (extra) return hit(shade(B, 0.1), 1);
    if (sp.edge === 1) {
      const a = d + h, e = 2 * h - a; const ridgeA = 2 * h * (0.42 + 0.08 * look.thick);
      const hl = hamonLine(look.hamon, u, seed, rough) * 2 * h;
      if (a < 0.9) col = Lo;
      else if (Math.abs(a - ridgeA) < 0.48) col = H;
      else if (a < ridgeA) col = mix(Lo, B, 0.55);
      else if (e < 0.62) { col = mix(H, [255, 255, 255], 0.55); meta = 2; }
      else if (a >= hl) { col = mix(H, [255, 255, 255], 0.22); if (Math.abs(a - hl) < 0.5 && (x + y) % 2 === 0) col = B; }
      else col = B;
      if (a > ridgeA && a < hl && hash2(Math.floor(u * 0.8), Math.floor(a), seed) > 0.88) col = mix(col, H, 0.6);
      if (look.orn === 1 && a > ridgeA * 0.5 && a < ridgeA - 0.5 && sN < 0.65 && sN > 0.04) col = shade(Lo, -0.2);
    } else {
      const av = Math.abs(d) / h;
      if (av < 0.14) col = H; else if (h - Math.abs(d) < 0.62) { col = mix(H, [255, 255, 255], 0.55); meta = 2; }
      else col = d < 0 ? mix(B, Lo, 0.5) : mix(B, H, 0.28);
      if (look.orn === 1 && av > 0.22 && av < 0.5 && sN < 0.7 && sN > 0.03) col = shade(Lo, -0.2);
      if (av > 0.6 && av < 0.7 && d > 0 && sN < 0.5) col = mix(col, H, 0.3);
    }
    // ornamentos de lâmina
    const aB = sp.edge === 1 ? (d + h) / (2 * h) : 0.3;
    if (look.orn === 2 && sN > 0.04 && sN < 0.3 && aB > 0.28 && aB < 0.5 && hash2(x, y, seed + 2) > 0.38) col = GOLD.h;
    if (look.orn === 3 && sN > 0.05 && sN < 0.6 && Math.abs(aB - 0.34 - 0.1 * Math.sin(sN * 36)) < 0.07) col = GOLD.b;
    if (look.orn === 4) for (const c of [0.14, 0.3, 0.46]) { const du = (sN - c) * BL, dv = d + h * 0.4; if (du * du + dv * dv < 1.4) col = (Math.abs(du) < 0.5 && Math.abs(dv) < 0.5) ? GOLD.h : [236, 150, 176]; }
    // assinatura do ferreiro (mei)
    const mu = Math.floor(u - uB0 - 1.5), mv = Math.floor(vp + 0.9);
    const MK = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 1], [1, -1]]][look.mark % 4];
    if (sN < 0.14 && MK.some(([a, b]) => a === mu && b === mv)) col = shade(Lo, -0.3);
    // efeitos de material sobre o aço
    if (look.fx === 'ember' && meta === 2) col = mix(col, [255, 150, 60], 0.6);
    else if (look.fx === 'ember' && sN > 0.7) col = mix(col, [255, 120, 50], 0.18 * (sN - 0.7) / 0.3);
    else if (look.fx === 'frost') col = mix(col, [170, 232, 255], 0.28);
    else if (look.fx === 'storm' && (Math.floor(u * 0.5) + frame) % 6 === 0) col = mix(col, [255, 240, 140], 0.4);
    else if (look.fx === 'spirit') col = mix(col, (x + y + frame) % 7 === 0 ? [200, 255, 240] : [180, 220, 255], 0.22);
    else if (look.fx === 'sun') col = mix(col, [255, 224, 140], 0.25);
    else if (look.fx === 'blood') col = mix(col, [190, 24, 44], meta === 2 ? 0.55 : 0.25);
    return hit(col, meta);
  };

  // ───── guarda / colar ─────
  const guardSample = (u: number, vp: number, x: number, y: number): Hit => {
    if (!guardOn) return null;
    const uc = uG + gT / 2; const uu = u - uc; if (Math.abs(uu) > gT / 2 + 1.1) return null;
    const jit = (noise1(u * 0.2 + 5, seed + 4) - 0.5) * rough * 1.6;
    const vv = vp - jit; const av = Math.abs(vv);
    let gR = type === 'naginata' ? 3.6 : (half0 * 0.95 + 1.6); let ok = false; let tt = gT / 2;
    switch (look.guard % 5) {
      case 1: gR *= 0.95; ok = Math.abs(uu) <= tt && av <= gR && !(av > gR - 0.7 && Math.abs(uu) > tt - 0.4); break;
      case 2: tt = gT / 2 + 0.75 * (0.5 + 0.5 * Math.cos(av * 1.5)); ok = av <= gR && Math.abs(uu) <= tt; break;
      case 3: tt = gT / 2 * (0.55 + 0.45 * Math.abs(Math.cos(av * 1.15))) + 0.2; gR *= 1.1; ok = av <= gR && Math.abs(uu) <= tt; break;
      case 4: gR *= 1.5; ok = av <= gR && Math.abs(uu - 0.012 * vv * vv * Math.sign(1)) <= 0.8; break;
      default: ok = (uu / (gT / 2 + 0.45)) ** 2 + (vv / gR) ** 2 <= 1;
    }
    if (!ok) return null;
    let c = G.b;
    if (uu > tt - 0.65) c = G.h; else if (uu < -tt + 0.6) c = G.l;
    if (look.orn >= 2 && hash2(x, y, seed + 8) > 0.86) c = GOLD.h;
    if (look.legend === 'kusanagi' && av < 0.8 && Math.abs(uu) < 0.5) c = [90, 232, 170];
    return hit(c, 3);
  };
  const seppa = (u: number, vp: number): Hit => {
    if (!guardOn || sp.fam !== 'sword' || !(look.orn >= 2 || rough < 0.15)) return null;
    const uc = uG + gT / 2; const uu = u - uc;
    if ((uu > gT / 2 + 0.2 && uu < gT / 2 + 1.0 || uu < -gT / 2 - 0.2 && uu > -gT / 2 - 1.0) && Math.abs(vp) < half0 * 0.9 + 0.6) return hit(GOLD.b, 3);
    return null;
  };
  const habaki = (u: number, vp: number): Hit => {
    if (sp.fam === 'bow') return null;
    const a = uB0 - (sp.fam === 'sword' ? 1.5 : 1.6), b = uB0 + 0.3; if (u < a || u > b) return null;
    const hw2 = type === 'yari' ? 1.9 : (sp.fam === 'pole' ? sp.hw + 0.7 : half0 * 0.88 + 0.3);
    if (Math.abs(vp) > hw2) return null; return hit(vp < -hw2 + 0.8 ? GOLD.h : vp > hw2 - 0.8 ? GOLD.l : GOLD.b, 3);
  };
  const yariSocket = (u: number, vp: number): Hit => {
    if (type !== 'yari' || u < uG || u > uB0) return null; if (Math.abs(vp) > 1.5) return null;
    return hit(vp < -0.6 ? G.h : vp > 0.6 ? G.l : G.b, 3);
  };

  // ───── cabo / haste ─────
  const hiltSample = (u: number, vp: number, x: number, y: number): Hit => {
    if (u < u0 || u > uG + 0.2) return null;
    const tt = (u - u0) / Math.max(hiltL, 1);
    if (sp.fam === 'pole') {
      const hw = sp.hw; if (Math.abs(vp) > hw) return null;
      const du = u - u0;
      if (du < 2.8) { if (Math.abs(vp) > hw * (0.55 + 0.45 * du / 2.8)) return null; return hit(vp < -0.4 ? G.h : G.b, 3); }
      const inGrip = du < 6 + hiltL * 0.34 && du > 5;
      const ring = (du > 3.4 && du < 4.6) || (Math.abs(du - (uG - u0 - 8)) < 0.7);
      let c: RGB;
      if (inGrip) c = wrapColor(du, vp, look.handle, WR, seed);
      else if (ring) c = vp < 0 ? G.h : G.b;
      else { c = vp < -hw + 0.7 ? WD.h : vp > hw - 0.7 ? WD.l : WD.b; if (hash2(Math.floor(u * 0.6), Math.floor(vp * 2), seed + 1) > 0.88) c = WD.l; }
      if (type === 'yari' && look.guard % 2 === 0 && u > uG - 9 && u < uG - 0.6 && Math.abs(vp) < 2.4 * (1 - (uG - u) / 14 + 0.3)) return hit(vp < 0 ? shade(WR, 0.2) : shade(WR, -0.2), 0);
      return hit(c, 0);
    }
    const hw = sp.hw * (1 + 0.14 * Math.sin(Math.PI * tt)) + (noise1(u * 0.3, seed + 6) - 0.5) * rough * 0.5;
    if (Math.abs(vp) > hw) return null;
    if (stage === 'blade') { if (Math.abs(vp) > 1.1) return null; return hit(mix(Lo, B, 0.3), 1); }
    if (u < u0 + 2.5) {
      if (u < u0 + 0.9 && Math.abs(vp) > hw - 0.7) return null;
      const orn = look.orn >= 3 ? GOLD : G; return hit(vp < -0.3 ? orn.h : u > u0 + 2 ? orn.l : orn.b, 3);
    }
    const phase = u - u0 + (noise1(u * 0.3, seed + 12) - 0.5) * rough * 2;
    let c = wrapColor(phase, vp, look.handle, WR, seed);
    if (vp < -hw + 0.8) c = shade(c, 0.12); else if (vp > hw - 0.8) c = shade(c, -0.22);
    return hit(c, 0);
  };
  const tassel = (u: number, vp: number): Hit => {
    // jian, murasame: fita pendente do pomo
    const has = type === 'jian' || look.legend === 'murasame' || (sp.fam === 'sword' && look.orn >= 3 && look.handle === 2);
    if (!has || sp.fam !== 'sword' || stage !== 'done') return null;
    const du = u0 - u; if (du < 0 || du > 9) return null;
    const w = 0.7 + du * 0.12; const sway = Math.sin(du * 0.55 + frame * 0.6) * 0.9 + 1.2;
    if (Math.abs(vp - sway) > w) return null; return hit(du % 2 < 1 ? shade(WR, 0.2) : shade(WR, -0.15), 0);
  };

  // ───── arco ─────
  const bowSample = (u: number, v: number, x: number, y: number): Hit => {
    const t = (u - u0) / L; if (t < 0 || t > 1) return null;
    if (Math.abs(v - amp / 2) < 0.55 && u > u0 + 1.5 && u < uT - 1.5 && stage === 'done') return hit(mix([236, 230, 210], WR, 0.2), 0);
    const vv = v - curve(u); const w = 1.55 * (1 - 0.3 * Math.pow(Math.abs(2 * t - 1), 2));
    if (Math.abs(vv) > w) return null;
    if (t < 0.025 || t > 0.975) return hit(G.l, 3);
    if (t > 0.35 && t < 0.47) return hit(wrapColor(u, vv, look.handle, WR, seed), 0);
    let c = vv < -w + 0.7 ? WD.h : vv > w - 0.7 ? WD.l : WD.b;
    if (Math.floor((t * L) / 9.5) !== Math.floor(((t * L) - 1) / 9.5)) c = WD.l;
    if (look.orn === 2 && hash2(x, y, seed) > 0.8) c = GOLD.h;
    if (look.orn === 3 && Math.abs(vv) < 0.5 && Math.sin(u * 0.6) > 0.2) c = GOLD.b;
    return hit(c, 0);
  };

  // ───── bainha ─────
  const scabbard = (u: number, vp: number, x: number, y: number): Hit => {
    if (!LQ) return null;
    const a = uG + gT + 0.2, b = uT - 0.5; if (u < a || u > b) return null;
    const hw = half0 + 0.55 - 0.4 * ((u - a) / (b - a)) ** 2; if (Math.abs(vp) > hw) return null;
    if (u < a + 1.3) return hit(vp < 0 ? GOLD.h : GOLD.b, 3);
    if (u > b - 2.2) return hit(vp < 0 ? GOLD.b : GOLD.l, 3);
    let c = LQ; const pat = Math.abs(seed) % 3;
    if (vp < -hw + 1) c = shade(LQ, 0.3); else if (vp > hw - 1) c = shade(LQ, -0.35);
    if (pat === 1 && (Math.floor(u) + Math.floor(vp * 1.3)) % 4 === 0) c = shade(LQ, 0.16);
    if (pat === 2 && hash2(x, y, seed) > 0.86) c = GOLD.h;
    if (Math.abs(u - (a + 7)) < 0.8 && vp < 0.5) c = WR;
    return hit(c, 0);
  };
  const sageo = (u: number, vp: number): Hit => {
    if (!LQ) return null; const a = uG + gT + 7; const du = u - a; if (du < -1 || du > 15) return null;
    const cy = -half0 - 1.8 - Math.sin(du * 0.4) * 1.2 - du * 0.08; if (Math.abs(vp - cy) < 0.55) return hit(du % 3 < 1.5 ? shade(WR, 0.15) : WR, 0); return null;
  };

  // ───── legendas: adornos exclusivos ─────
  const legendExtra = (u: number, vp: number): Hit => {
    if (!legend || stage !== 'done') return null;
    if (legend === 'tsukinoshita') { const sN = (u - uB0) / (uT - uB0); if (sN > 0.04 && sN < 0.14 && vp < -half0 + 0.5 && vp > -half0 - 2.2 + (sN - 0.04) * 20) return hit([210, 240, 255], 1); }
    return null;
  };

  const out = new Buf(N, N); const mt = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = (x + 0.5 - N / 2) / s, py = (y + 0.5 - N / 2) / s;
    const u = Math.SQRT1_2 * (px - py), v = Math.SQRT1_2 * (px + py);
    let h: Hit = null;
    if (stage === 'billet') {
      const bl = L * 0.58, hb = half0 * 1.25 + (noise1(u * 0.5, seed) - 0.5) * rough;
      if (Math.abs(u) <= bl / 2 && Math.abs(v) <= hb) {
        let c = heatColor(heat + (noise1(u * 0.2, seed) - 0.5) * 0.08 * (heat > 0.2 ? 1 : 0)); if (v < -hb + 1) c = shade(c, 0.15); else if (v > hb - 1) c = shade(c, -0.2);
        if (hash2(x, y, seed) > 0.85) c = shade(c, -0.1); h = hit(c, 1);
      }
    } else if (sp.fam === 'bow') h = bowSample(u, v, x, y);
    else {
      const c = curve(u);
      if (o.sayaOnly) { h = scabbardFull(u, v - c, x, y); }
      else {
        const vp = v - c - vS;
        h = legendExtra(u, vp) ?? tassel(u, vp) ?? guardSample(u, vp, x, y) ?? seppa(u, vp) ?? habaki(u, vp) ?? yariSocket(u, vp) ?? hiltSample(u, vp, x, y) ?? bladeSample(u, vp, x, y);
        if (!h && sheath) h = scabbard(u, v - c - vSc, x, y) ?? sageo(u, v - c - vSc);
      }
    }
    if (h) { out.set(x, y, h[0]); mt[y * N + x] = h[1]; }
  }

  function scabbardFull(u: number, vp: number, x: number, y: number): Hit {
    const a = u0 + 4, b = uT - 2; if (u < a || u > b) return null;
    const hw = half0 + 1.3; if (Math.abs(vp) > hw) return null;
    if (u < a + 1.6) return hit(vp < 0 ? GOLD.h : GOLD.b, 3);
    if (u > b - 2.6) return hit(vp < 0 ? GOLD.b : GOLD.l, 3);
    let c = LQ ?? hex('#1d1b22'); const base = c; const pat = Math.abs(seed) % 3;
    if (vp < -hw + 1.1) c = shade(base, 0.3); else if (vp > hw - 1.1) c = shade(base, -0.35);
    if (pat === 1 && (Math.floor(u) + Math.floor(vp * 1.3)) % 4 === 0) c = shade(base, 0.16);
    if (pat === 2 && hash2(x, y, seed) > 0.86) c = GOLD.h;
    if (Math.abs(u - (a + 8)) < 0.8) c = WR;
    return hit(c, 0);
  }

  // desgaste: lascas no fio, ferrugem, rachaduras (posições determinísticas e crescentes com o desgaste)
  const wear = clamp(look.wear, 0, 1);
  if (wear > 0.02 && stage === 'done') {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const m = mt[y * N + x]; if (m !== 1 && m !== 2) continue;
      if (m === 2 && hash2(x, y, seed + 31) < wear * 0.26) { out.erase(x, y); continue; }
      if (hash2(x * 3, y * 7, seed + 5) < Math.pow(wear, 1.3) * 0.5) out.set(x, y, hash2(x, y, seed + 6) > 0.5 ? [150, 82, 42] : [112, 62, 36]);
    }
    if (wear > 0.55) {
      const uc = u0 + L * 0.62;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (!(mt[y * N + x] === 1)) continue; const px = (x + 0.5 - N / 2) / s, py = (y + 0.5 - N / 2) / s;
        const u = Math.SQRT1_2 * (px - py), v = Math.SQRT1_2 * (px + py);
        if (Math.abs(u - uc - 0.8 * v - Math.sin(v * 2) * 0.5) < 0.45) out.set(x, y, [46, 36, 42]);
      }
    }
  }
  out.outline(0.66);
  // pontos de brilho no aço polido
  if (stage === 'done' && look.tone > 0.75) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (mt[y * N + x] === 2 && hash2(x, y, seed + 40 + (frame % 4 === 0 ? 1 : 0)) > 0.96) out.set(x, y, [255, 255, 255]);
  }
  if (stage === 'done' && look.fx !== 'none' && N >= 48) applyFx(out, mt, look, frame);
  return out;
}

function applyFx(buf: Buf, mt: Uint8Array, look: Look, frame: number): void {
  const N = buf.w; const rng = new RNG(look.seed ^ 0x9e3779b9); const solids: [number, number][] = []; const bl: [number, number][] = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (buf.has(x, y)) { solids.push([x, y]); if (mt[y * N + x] === 1 || mt[y * N + x] === 2) bl.push([x, y]); }
  const src = bl.length ? bl : solids; if (!src.length) return;
  const put = (x: number, y: number, c: RGB, a = 255) => { if (!buf.has(Math.round(x), Math.round(y))) buf.set(x, y, c, a); };
  const fx = look.fx; const K = 16;
  for (let i = 0; i < K; i++) {
    const [bx, by] = rng.pick(src); const ang = rng.range(0, 6.28); const r = rng.range(2, 7); const ph = rng.next() * 4;
    const f = (frame + ph) % 4;
    if (fx === 'ember') { const px = bx + Math.cos(ang) * r * 0.6, py = by - f * 1.6 - r * 0.5; const c: RGB = f < 1.3 ? [255, 214, 100] : f < 2.6 ? [255, 128, 40] : [160, 44, 28]; put(px, py, c); }
    else if (fx === 'frost') { const px = bx + Math.cos(ang) * r, py = by + Math.sin(ang) * r; if (Math.floor(f) % 2 === 0) { put(px, py, [190, 240, 255]); if (f < 1) { put(px + 1, py, [120, 200, 240]); put(px - 1, py, [120, 200, 240]); put(px, py + 1, [120, 200, 240]); put(px, py - 1, [120, 200, 240]); } } }
    else if (fx === 'storm') { if (i % 3 !== 0) continue; let px = bx, py = by; const rr = new RNG(look.seed + i * 13 + frame * 101); for (let k = 0; k < 5; k++) { put(px, py, k % 2 ? [255, 250, 190] : [255, 224, 90]); px += rr.int(-1, 1); py += rr.int(-2, -1); } }
    else if (fx === 'spirit') { const px = bx + Math.cos(ang) * r + Math.sin(f * 1.6) * 1.5, py = by - f * 1.2 - r * 0.4; put(px, py, i % 2 ? [190, 160, 255] : [130, 255, 232]); if (f < 2) put(px + 1, py + 1, [110, 90, 200], 200); }
    else if (fx === 'sun') { const px = bx + Math.cos(ang) * r, py = by + Math.sin(ang) * r; if (Math.floor(f) !== 2) { put(px, py, [255, 232, 130]); put(px + 1, py, [255, 190, 70]); } }
    else if (fx === 'blood') { const px = bx + rng.int(-1, 1); const len = 2 + Math.floor(f); for (let k = 0; k < len; k++) put(px, by + 2 + k, k === len - 1 ? [120, 16, 30] : [190, 24, 44]); }
  }
}

// Bainha avulsa (item "Saya"): reutiliza o motor com apenas a bainha centralizada
export function renderSaya(look: Look, o: WOpts = {}): Buf {
  const types = ['katana', 'wakizashi', 'tanto'];
  return renderWeapon({ ...look, lacquer: look.lacquer ?? 'black' }, types[look.style % 3], { ...o, sayaOnly: true, stage: 'done' });
}
