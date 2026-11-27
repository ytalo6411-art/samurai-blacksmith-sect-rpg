// Composição de personagens em pixel art (24x32): corpo, rosto, cabelo, barba, roupas, armadura, elmo, máscara, arma, emblema.
import { Buf, RGB, hex, mix, shade } from './pixel';
import { MATERIALS, WRAP_COLORS } from '../core/data';
import type { Appearance, Look } from '../core/types';
import { SPECS } from './weaponArt';

export const SKIN = ['#f4d2b0', '#e8b890', '#d49a70', '#b87a52', '#8a5a3a', '#f8e0c8'];
export const HAIR = ['#1c1822', '#3a2a22', '#6a4428', '#8a8a92', '#e8e4e0', '#a8322c', '#243a6a', '#d8b868'];
export const EYES = ['#1c1418', '#2a4a7a', '#2f6a3a', '#a8322c'];
export const HAIR_NAMES = ['Coque de samurai', 'Curto desgrenhado', 'Rabo de cavalo', 'Careca (monge)', 'Selvagem', 'Coques duplos', 'Solto e longo', 'Franja e coque'];
export const OUTFIT_NAMES = ['Gi e Hakama', 'Quimono longo', 'Avental de ferreiro', 'Manto de monge', 'Capa de rōnin', 'Robe nobre'];
export interface Held { type: string; look: Look }
export type Anim = 'idle' | 'walk' | 'attack';
export const FRAMES: Record<Anim, number> = { idle: 2, walk: 4, attack: 3 };
export const SHEET_COLS = 9;
export const frameName = (anim: Anim, f: number, dir: number) => `${anim}${f}_${dir}`;

function drawHeld(b: Buf, h: Held, hx: number, hy: number, ang: number, behind = false): void {
  void behind;
  const sp = SPECS[h.type]; if (!sp) return; const mat = MATERIALS[h.look.steel] ?? MATERIALS.tamahagane_lo;
  const steel = hex(mat.c[0]), hi = hex(mat.c[1]); const wr = hex(WRAP_COLORS[h.look.wrap]?.c ?? '#2a2a33'); const gm = hex((MATERIALS[h.look.guardMat] ?? MATERIALS.iron_scrap).c[0]);
  const len = Math.max(7, Math.min(22, Math.round(sp.tot[1] / (sp.fam === 'pole' ? 3.7 : 3.4) * (0.8 + h.look.len * 0.3))));
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const pt = (t: number): [number, number] => [hx + dx * t, hy + dy * t];
  if (sp.fam === 'bow') { const wd = hex((MATERIALS[h.look.wood] ?? MATERIALS.bamboo).c[0]); for (let t = -9; t <= 9; t++) { const k = Math.round(Math.abs(t) * Math.abs(t) * 0.04); b.set(hx + 2 - k, hy + t, wd); } b.line(hx + 2 - 3, hy - 9, hx + 2 - 3, hy + 9, [232, 226, 206]); return; }
  if (sp.fam === 'pole') {
    const wd = hex((MATERIALS[h.look.wood] ?? MATERIALS.cedar).c[0]);
    for (let t = -6; t < len - 5; t++) { const [x, y] = pt(t); b.set(x, y, t % 6 === 0 ? wr : wd); }
    const L = h.type === 'naginata' ? 7 : 6; for (let t = len - 5; t < len - 5 + L; t++) { const [x, y] = pt(t); b.set(x, y, hi); b.set(x - dy * 1, y + dx * 1, steel); if (h.type === 'naginata') b.set(x + dy, y - dx, steel); }
    return;
  }
  for (let t = -2; t < 2; t++) { const [x, y] = pt(t); b.set(x, y, wr); }
  { const [x, y] = pt(2); b.set(x, y, gm); b.set(x - dy, y + dx, gm); b.set(x + dy, y - dx, gm); }
  for (let t = 3; t < len; t++) { const [x, y] = pt(t); b.set(x, y, t % 3 === 0 ? hi : steel); if (sp.edge === 2 || t < len - 4) b.set(x + (dy > 0.5 ? 1 : 0), y + (dy <= 0.5 ? 1 : 0), shade(steel, -0.15)); }
}

export function drawChar(a: Appearance, dir: number, anim: Anim, f: number, held?: Held | null, scabbard?: RGB | null): Buf {
  const b = new Buf(24, 32); const cx = 12;
  const skin = hex(SKIN[a.skin % 6]), skinSh = shade(skin, -0.2), hair = hex(HAIR[a.hairColor % 8]), eyeC = hex(EYES[a.eyes % 4]);
  const top = hex(a.top), bot = hex(a.bottom), sash = hex(a.sash), acc = hex(a.accent), arm = hex(a.armorColor);
  const bob = anim === 'walk' ? f % 2 : anim === 'idle' ? f % 2 : 0;
  const hy = 3 + bob, ty = hy + 10, ly = ty + 7; const side = dir === 2; const back = dir === 1;
  const bw = [8, 10, 12][a.build % 3]; const tx0 = cx - Math.floor(bw / 2), tx1 = tx0 + bw - 1;
  // sombra
  b.ellipse(12, 29.5, 7, 1.6, [0, 0, 0], 60);
  // capa atrás
  if (a.extra === 2 && !side) { b.rect(tx0 - 1, ty, bw + 2, 14 - bob, shade(acc, -0.3)); b.rect(tx0 - 1, ty + 12 - bob, bw + 2, 1, shade(acc, -0.5)); }
  const lift = anim === 'walk' ? (f === 0 ? 1 : f === 2 ? 2 : 0) : 0; // qual perna levanta
  const hak = a.outfit === 0 || a.outfit === 5, long = a.outfit === 1 || a.outfit === 3;
  const legC = hak ? bot : a.outfit === 4 ? shade(bot, -0.1) : bot;
  // pernas
  const legsH = 29 - ly;
  if (!side) {
    for (const s of [0, 1]) {
      const x0 = s ? 13 : 8, lh = legsH - (lift === s + 1 ? 1 : 0), w = hak ? 4 : 3, xx = s ? x0 : x0 - (hak ? 1 : 0);
      for (let y = ly; y < ly + lh - 1; y++) for (let x = xx; x < xx + w; x++) b.set(x, y, long ? top : x === xx ? shade(legC, 0.1) : legC);
      b.rect(xx, ly + lh - 1, w, 1, hex(a.outfit === 2 ? '#3a2a22' : '#e8e4d8')); // tabi/pé
      b.rect(xx, ly + lh, w, 1, [38, 30, 34]); // sandália
    }
    if (long) b.rect(tx0, ly, bw, 4, top);
  } else {
    const sw = anim === 'walk' ? [2, 0, -2, 0][f % 4] : 0;
    for (const s of [0, 1]) {
      const off = s ? sw : -sw, x0 = 10 + off; const lh = legsH - (anim === 'walk' && ((s && f === 0) || (!s && f === 2)) ? 1 : 0); const col = s ? legC : shade(legC, -0.25);
      for (let y = ly; y < ly + lh - 1; y++) for (let x = x0; x < x0 + (hak ? 4 : 3); x++) b.set(x, y, long ? top : col);
      b.rect(x0, ly + lh - 1, 4, 1, hex('#e8e4d8')); b.rect(x0, ly + lh, 5, 1, [38, 30, 34]);
    }
  }
  // tronco
  const tw0 = side ? cx - 3 : tx0, tw1 = side ? cx + 3 : tx1;
  for (let y = ty; y < ty + 7; y++) for (let x = tw0; x <= tw1; x++) {
    let c = top;
    if (a.outfit === 2) c = skin;
    if (a.outfit === 3 && x < cx - 1 && !side) c = skin;
    if (a.outfit === 4) c = shade(top, -0.15);
    if ((x - tw0 + y) % 5 === 0 && a.outfit !== 2) c = shade(c, -0.1);
    if (x === tw0 || x === tw1) c = shade(c, -0.18);
    b.set(x, y, c);
  }
  if (a.outfit === 2) { b.rect(tw0, ty + 2, tw1 - tw0 + 1, 5, hex('#4a3226')); b.rect(tw0 + 1, ty + 2, 1, 5, shade(hex('#4a3226'), 0.2)); if (!side) b.rect(tw0 + 1, ty, 1, 2, hex('#4a3226')), b.rect(tw1 - 1, ty, 1, 2, hex('#4a3226')); }
  if (!back && !side && a.outfit !== 2) { // gola cruzada
    for (let k = 0; k < 4; k++) { b.set(cx - 1 + k * 0 - k + 1 - 0, ty + k, [236, 230, 214]); b.set(cx + 1 + k - 1, ty + k, shade([236, 230, 214], -0.12)); }
  }
  if (a.outfit === 5) { b.rect(tw0, ty, 1, 7, acc); b.rect(tw1, ty, 1, 7, acc); b.rect(tw0, ty + 6, tw1 - tw0 + 1, 1, acc); }
  b.rect(tw0, ty + 5, tw1 - tw0 + 1, 2, sash); b.rect(tw0, ty + 5, tw1 - tw0 + 1, 1, shade(sash, 0.2));
  if (!back && !side) b.rect(cx, ty + 7, 2, 2, shade(sash, -0.15));
  // armadura
  if (a.armor > 0) {
    const al = shade(arm, 0.22), ad = shade(arm, -0.3);
    const rows = a.armor === 1 ? 5 : 6;
    for (let y = ty; y < ty + rows; y++) for (let x = tw0; x <= tw1; x++) { let c = (y - ty) % 2 ? ad : arm; if ((y - ty) % 2 === 0 && x === tw0) c = al; b.set(x, y, c); }
    if (a.armor >= 2) { for (const x of [tw0, tw1]) for (let y = ty + 6; y < ty + 9; y++) { b.set(x, y, y % 2 ? ad : arm); b.set(x + (x === tw0 ? 1 : -1), y, arm); } }
    if (a.armor >= 3) b.rect(tw0 + 1, ty + 7, tw1 - tw0 - 1, 2, ad);
    if (a.armor >= 2 && !side) { b.rect(tw0 - 2, ty - 1, 3, 3, al); b.rect(tw1, ty - 1, 3, 3, al); b.rect(tw0 - 2, ty + 2, 3, 1, ad); b.rect(tw1, ty + 2, 3, 1, ad); }
    if (a.armor >= 3 && !side) { b.rect(tw0 - 3, ty - 2, 4, 5, arm); b.rect(tw1 - 0, ty - 2, 4, 5, arm); b.rect(tw0 - 3, ty - 2, 4, 1, al); b.rect(tw1, ty - 2, 4, 1, al); b.rect(tw0 - 3, ty + 2, 4, 1, ad); b.rect(tw1, ty + 2, 4, 1, ad); }
    if (a.armor >= 3 && !back) b.set(cx, ty + 2, [232, 196, 70]);
  }
  // emblema da seita no peito / costas
  if (a.emblem > 0) { const ex = cx - 1, ey = back ? ty + 1 : ty + 2; if (!side) { const e = acc; if (a.emblem % 2) { b.set(ex + 1, ey, e); b.set(ex, ey + 1, e); b.set(ex + 2, ey + 1, e); b.set(ex + 1, ey + 2, e); } else { b.rect(ex, ey, 3, 3, e); b.set(ex + 1, ey + 1, shade(e, -0.45)); } } }
  // braços
  const sleeve = a.outfit === 2 ? skin : a.outfit === 3 ? top : top; const hand = skin;
  const ar = anim === 'attack' ? [-5, 0, 3][f] : anim === 'walk' ? [-1, 0, 1, 0][f] : 0;
  const drawArm = (x: number, y: number, len: number, w = 2) => { for (let i = 0; i < len; i++) for (let j = 0; j < w; j++) b.set(x + j, y + i, i >= len - 2 ? hand : (a.armor > 0 && i > 1 ? shade(arm, -0.05) : shade(sleeve, i === 0 ? 0.1 : 0))); };
  const wp = held ? SPECS[held.type] : null;
  let handX = 0, handY = 0;
  if (!side) {
    drawArm(tw0 - 2, ty + 1, 6, 2); drawArm(tw1 + 1, ty + 1 + (anim === 'attack' ? ar : 0), 6, 2);
    handX = tw1 + 2; handY = ty + 6 + (anim === 'attack' ? ar : 0);
  } else {
    const sw = anim === 'walk' ? [1, 0, -1, 0][f] : 0;
    drawArm(cx - 1 + sw, ty + 1 + (anim === 'attack' ? ar : 0), 6, 3); handX = cx + sw + 3; handY = ty + 6 + (anim === 'attack' ? ar : 0);
  }
  // espada na cintura (bainha)
  if (held && !wp?.fam?.startsWith('pole') && wp?.fam === 'sword' && anim !== 'attack' && scabbard) { const sx = side ? cx - 4 : tx0 - 1; for (let k = 0; k < 9; k++) b.set(sx - (k >> 1), ty + 5 + (k >> 1) + (k % 2 ? 0 : 0) - 0, k < 2 ? hex('#c9a23a') : scabbard); }
  // cabeça
  const hx0 = side ? 8 : 7, hx1 = side ? 16 : 16;
  for (let y = hy; y < hy + 10; y++) for (let x = hx0; x <= hx1; x++) {
    const rx = (x === hx0 || x === hx1), ry = (y === hy || y === hy + 9); if (rx && ry) continue; if (y === hy + 9 && (x === hx0 + 1 || x === hx1 - 1)) continue;
    b.set(x, y, x === hx1 && !side ? skinSh : (y > hy + 7 ? shade(skin, -0.08) : skin));
  }
  b.rect(cx - 1, hy + 10, 3, 1, skinSh);
  if (!back) {
    const ey = hy + 5;
    if (!side) {
      b.rect(9, ey, 2, 2, eyeC); b.rect(13, ey, 2, 2, eyeC); b.set(9, ey, shade(eyeC, 0.6)); b.set(13, ey, shade(eyeC, 0.6));
      b.rect(9, ey - 1, 2, 1, shade(hair, 0)); b.rect(13, ey - 1, 2, 1, shade(hair, 0)); b.set(12, hy + 8, shade(skin, -0.35));
      if (a.eyes === 3) { b.set(10, ey + 1, [255, 214, 90]); }
      b.set(8, hy + 7, mix(skin, [220, 90, 90], 0.3)); b.set(15, hy + 7, mix(skin, [220, 90, 90], 0.3));
    } else { b.rect(14, ey, 2, 2, eyeC); b.set(14, ey, shade(eyeC, 0.6)); b.rect(14, ey - 1, 3, 1, hair); b.set(17, hy + 6, skin); b.set(16, hy + 8, shade(skin, -0.35)); }
    if (a.scar) b.line(side ? 14 : 9, ey - 2, side ? 15 : 10, ey + 3, [180, 70, 70]);
  }
  // barba
  if (!back && a.beard > 0) {
    const hc = hair; const bx0 = side ? 12 : 8, bx1 = side ? 16 : 15;
    if (a.beard === 1) { for (let x = bx0; x <= bx1; x += 2) b.set(x, hy + 8, shade(hc, 0.1)), b.set(x + 1, hy + 9, shade(hc, 0.1)); }
    if (a.beard >= 2) for (let x = side ? 13 : 9; x <= (side ? 16 : 14); x++) b.set(x, hy + 7, hc);
    if (a.beard === 3) { b.rect(side ? 15 : 11, hy + 8, 2, 3, hc); }
    if (a.beard === 4) { for (let y = hy + 7; y < hy + 10; y++) for (let x = bx0; x <= bx1; x++) if (!(y === hy + 8 && x > bx0 + 2 && x < bx1 - 2)) b.set(x, y, y > hy + 8 ? shade(hc, -0.15) : hc); b.rect(cx - 2, hy + 10, 5, 2, shade(hc, -0.15)); }
  }
  // cabelo
  const hrow = (y: number, x0: number, x1: number, c = hair) => b.rect(x0, y, x1 - x0 + 1, 1, c);
  const hs = a.hair % 8;
  if (hs !== 3 || back) {
    const full = back; const lo = shade(hair, -0.2), hi = shade(hair, 0.18);
    if (back && hs === 3) { /* careca: nada */ }
    else if (back) { b.rect(hx0, hy - 1 + (hs === 4 ? -1 : 0), hx1 - hx0 + 1, 9, hair); b.rect(hx0 + 2, hy, 3, 1, hi); if (hs === 2) b.rect(cx - 1, hy + 9, 3, 9, lo); if (hs === 6) b.rect(hx0 - 1, hy + 4, hx1 - hx0 + 3, 9, hair); if (hs === 0 || hs === 7) b.rect(cx - 1, hy - 3, 3, 3, hair); }
    else if (!side) {
      hrow(hy - 1, hx0 + 1, hx1 - 1); hrow(hy, hx0, hx1); hrow(hy + 1, hx0, hx1, hs === 7 ? hair : hair); b.set(hx0, hy + 2, hair); b.set(hx1, hy + 2, hair); b.set(hx0, hy + 3, hair); b.set(hx1, hy + 3, hair);
      b.rect(hx0 + 2, hy - 1, 3, 1, hi);
      if (hs === 0 || hs === 7) { hrow(hy + 1, hx0 + 2, hx1 - 2, skin); b.rect(cx - 1, hy - 3, 3, 2, hair); b.set(cx, hy - 4, hair); }
      if (hs === 1) { for (let x = hx0 + 1; x <= hx1 - 1; x += 2) b.set(x, hy - 2, hair); hrow(hy + 2, hx0 + 1, hx0 + 2); hrow(hy + 2, hx1 - 2, hx1 - 1); }
      if (hs === 2) { b.rect(hx1 + 1, hy + 1, 2, 9, hair); b.rect(hx1 + 1, hy + 9, 2, 2, lo); }
      if (hs === 4) { for (const x of [hx0, hx0 + 3, cx, hx1 - 3, hx1]) { b.rect(x, hy - 3, 2, 3, hair); } b.set(cx - 1, hy - 4, hair); hrow(hy + 1, hx0 + 1, hx1 - 1); }
      if (hs === 5) { b.disc(hx0 - 1, hy, 2, hair); b.disc(hx1 + 1, hy, 2, hair); b.set(hx0 - 1, hy - 1, hi); b.set(hx1 + 1, hy - 1, hi); }
      if (hs === 6) { b.rect(hx0 - 1, hy + 1, 2, 12, hair); b.rect(hx1, hy + 1, 2, 12, hair); b.rect(hx0 - 1, hy + 11, 2, 2, lo); b.rect(hx1, hy + 11, 2, 2, lo); }
      if (hs === 7) { b.set(hx0 + 3, hy + 2, hair); b.set(hx0 + 5, hy + 2, hair); b.set(hx1 - 3, hy + 2, hair); }
    } else {
      hrow(hy - 1, hx0, hx1 - 1); hrow(hy, hx0 - 1, hx1); b.rect(hx0 - 1, hy + 1, 4, 6, hair); hrow(hy + 1, hx0 + 3, hx1 - 1); b.rect(hx0, hy + 7, 2, 2, lo);
      if (hs === 0 || hs === 7) b.rect(cx - 1, hy - 3, 3, 2, hair);
      if (hs === 1) { for (let x = hx0; x <= hx1 - 1; x += 2) b.set(x, hy - 2, hair); }
      if (hs === 2) { b.rect(hx0 - 3, hy + 1, 3, 9, hair); b.rect(hx0 - 3, hy + 8, 3, 2, lo); }
      if (hs === 4) { for (const x of [hx0, hx0 + 3, hx0 + 6]) b.rect(x, hy - 3, 2, 3, hair); }
      if (hs === 5) b.disc(hx0 + 1, hy - 1, 2, hair);
      if (hs === 6) { b.rect(hx0 - 1, hy + 1, 4, 13, hair); b.rect(hx0 - 1, hy + 12, 4, 2, lo); }
    }
    void full;
  } else b.rect(hx0 + 2, hy, 3, 1, shade(skin, 0.25));
  // máscara
  if (!back && a.mask === 1) { const x0 = side ? 12 : 8, x1 = side ? 17 : 15; for (let y = hy + 6; y < hy + 10; y++) for (let x = x0; x <= x1; x++) b.set(x, y, y === hy + 6 ? shade(hex('#6a6a78'), 0.2) : hex('#6a6a78')); for (let x = x0 + 1; x <= x1 - 1; x += 2) b.set(x, hy + 8, [236, 230, 210]); }
  if (!back && a.mask === 3) { const x0 = side ? 12 : 8, x1 = side ? 17 : 15; for (let y = hy + 5; y < hy + 10; y++) for (let x = x0; x <= x1; x++) b.set(x, y, y === hy + 5 ? shade(hex('#a8322c'), 0.2) : hex('#a8322c')); b.set(x0 + 1, hy + 9, [240, 232, 200]); b.set(x1 - 1, hy + 9, [240, 232, 200]); b.set(x0, hy + 4, [240, 232, 200]); b.set(x1, hy + 4, [240, 232, 200]); }
  if (a.mask === 2) { const x0 = side ? 13 : 14, y0 = hy; b.rect(x0, y0 - 1, 4, 5, [240, 236, 224]); b.set(x0 + 1, y0 + 1, [200, 40, 40]); b.set(x0 + 2, y0 + 2, [200, 40, 40]); b.set(x0 + 3, y0 - 2, [240, 236, 224]); b.set(x0, y0 - 2, [240, 236, 224]); }
  // cobertura de cabeça
  const hg = a.head % 5;
  if (hg === 1) { b.rect(hx0, hy + 2, hx1 - hx0 + 1, 2, acc); b.rect(hx0, hy + 2, hx1 - hx0 + 1, 1, shade(acc, 0.2)); if (!back) b.rect(hx1 + 1, hy + 3, 1, 4, acc); else b.rect(cx, hy + 3, 2, 5, acc); }
  if (hg === 2) { const col: RGB = [216, 186, 110]; const rows = [[10, 13], [8, 15], [5, 18], [3, 20]]; rows.forEach(([x0, x1], i) => { const y = hy - 3 + i; for (let x = x0; x <= x1; x++) b.set(x, y, (x + i) % 3 === 0 ? shade(col, -0.2) : col); }); for (let x = 3; x <= 20; x++) b.set(x, hy + 1, shade(col, -0.3)); }
  if (hg === 3) { const hm = arm; for (let y = hy - 2; y < hy + 3; y++) for (let x = hx0 - (y > hy + 1 ? 1 : 0); x <= hx1 + (y > hy + 1 ? 1 : 0); x++) b.set(x, y, y === hy - 2 ? shade(hm, 0.25) : y > hy + 1 ? shade(hm, -0.3) : hm); for (const s of [-1, 1]) { b.set(cx + s * 4, hy - 3, [232, 196, 70]); b.set(cx + s * 5, hy - 4, [232, 196, 70]); } b.rect(hx0 - 1, hy + 3, 2, 4, shade(arm, -0.2)); b.rect(hx1, hy + 3, 2, 4, shade(arm, -0.2)); }
  if (hg === 4) { for (let y = hy - 5; y < hy + 1; y++) for (let x = 9 + (y < hy - 3 ? 1 : 0); x <= 14; x++) b.set(x, y, shade([30, 28, 36], y === hy - 5 ? 0.3 : 0)); b.rect(hx0, hy, hx1 - hx0 + 1, 1, [30, 28, 36]); }
  // extras: cachecol / contas
  if (a.extra === 1 && !back) { b.rect(tw0, ty - 1, tw1 - tw0 + 1, 2, acc); if (!side) b.rect(tw1 - 1, ty + 1, 2, 4, shade(acc, -0.2)); }
  if (a.extra === 4 && !back && !side) for (let k = 0; k < 6; k++) b.set(cx - 3 + k, ty + (k === 0 || k === 5 ? 0 : k === 1 || k === 4 ? 1 : 2), [120, 70, 40]);
  // arma na mão
  if (held && wp) {
    let ang: number; const L = wp.fam;
    if (anim === 'attack') ang = (side ? [-2.4, -0.2, 0.9] : [-2.1, 0.6, 2.2])[f]; else ang = L === 'sword' ? 1.6 : -1.57;
    if (L === 'sword' && anim !== 'attack') { if (!scabbard) drawHeld(b, held, handX, handY, side ? 0.9 : 1.9); }
    else if (L === 'bow') drawHeld(b, held, handX, handY - 2, ang);
    else drawHeld(b, held, handX, handY, anim === 'attack' && L === 'pole' ? [(side ? -0.4 : -0.9), 0.0, 0.5][f] : ang);
  }
  b.outline(0.55);
  return b;
}

export function buildSheet(a: Appearance, held?: Held | null, scab?: RGB | null): Buf {
  const sh = new Buf(24 * SHEET_COLS, 32 * 3);
  for (let d = 0; d < 3; d++) { let col = 0; for (const an of ['idle', 'walk', 'attack'] as Anim[]) for (let f = 0; f < FRAMES[an]; f++) { sh.blit(drawChar(a, d, an, f, held, scab), col * 24, d * 32); col++; } }
  return sh;
}
export const sheetFrameOrder: [Anim, number][] = [['idle', 0], ['idle', 1], ['walk', 0], ['walk', 1], ['walk', 2], ['walk', 3], ['attack', 0], ['attack', 1], ['attack', 2]];

// ───────────── Emblema da seita ─────────────
export const EMBLEM_SHAPES = ['Círculo', 'Losango', 'Escudo', 'Quadrado', 'Octógono', 'Montanha'];
export const EMBLEM_GLYPHS = ['Lua Crescente', 'Lótus', 'Lâminas Cruzadas', 'Picos', 'Ondas', 'Sol', 'Garras', 'Garça', 'Olho'];
export function drawEmblem(shape: number, glyph: number, c1: string, c2: string, S = 24): Buf {
  const b = new Buf(S, S); const A = hex(c1), Bc = hex(c2);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const nx = ((x + 0.5) / S) * 2 - 1, ny = ((y + 0.5) / S) * 2 - 1; const r = Math.hypot(nx, ny);
    let d: number; // distância normalizada à borda (<1 dentro)
    switch (shape % 6) {
      case 1: d = Math.abs(nx) + Math.abs(ny); break;
      case 2: d = ny > 0.1 ? Math.max(Math.abs(nx) / (1 - (ny - 0.1) * 0.9), ny) : Math.max(Math.abs(nx), -ny) * 1.0; break;
      case 3: d = Math.max(Math.abs(nx), Math.abs(ny)) * 1.02; break;
      case 4: d = Math.max(Math.abs(nx), Math.abs(ny), (Math.abs(nx) + Math.abs(ny)) * 0.72); break;
      case 5: d = ny > 0.55 ? 2 : Math.max(Math.abs(nx) * 1.0 + (ny + 1) * -0.0, (Math.abs(nx) * 0.9 + (-ny + 0.2) * 0.0)) + (ny < 0 ? -ny * 0 : 0) + ((Math.abs(nx) - (ny + 1) * 0.62) > 0 ? 2 : 0); break;
      default: d = r;
    }
    if (d > 1) continue;
    const edge = d > 1 - 2.2 / S * 1.2; const ink = glyphHit(glyph % 9, nx * 1.15, ny * 1.15);
    b.set(x, y, edge ? Bc : ink ? Bc : (nx + ny < -0.6 ? shade(A, 0.18) : A));
  }
  b.outline(0.7); return b;
}
function glyphHit(g: number, x: number, y: number): boolean {
  const r = Math.hypot(x, y);
  switch (g) {
    case 0: return r < 0.62 && Math.hypot(x + 0.3, y - 0.05) > 0.5;
    case 1: return (((x / 0.2) ** 2 + ((y + 0.15) / 0.55) ** 2 < 1) || ((((x - 0.36) + 0.35 * (y + 0.2)) / 0.17) ** 2 + ((y - 0.02) / 0.4) ** 2 < 1) || ((((x + 0.36) - 0.35 * (y + 0.2)) / 0.17) ** 2 + ((y - 0.02) / 0.4) ** 2 < 1)) || (y > 0.42 && y < 0.55 && Math.abs(x) < 0.5);
    case 2: return r < 0.8 && (Math.abs(x - y) < 0.15 || Math.abs(x + y) < 0.15);
    case 3: return y < 0.55 && ((y > -0.6 + Math.abs(x + 0.3) * 1.6) || (y > -0.15 + Math.abs(x - 0.4) * 1.3));
    case 4: return [0.25, -0.2].some((o) => Math.abs(y - o - 0.14 * Math.sin(x * 7)) < 0.09) && Math.abs(x) < 0.7;
    case 5: return r < 0.28 || (r < 0.72 && ((Math.atan2(y, x) + 7) % (Math.PI / 4)) < 0.28);
    case 6: return [-0.45, 0, 0.45].some((o) => Math.abs((x + o) - y * 0.6) < 0.11) && Math.abs(y) < 0.6;
    case 7: return (Math.abs(y + 0.45 - Math.abs(x) * 0.95) < 0.13 && Math.abs(x) < 0.75) || (Math.abs(x) < 0.1 && y > -0.4 && y < 0.55);
    default: return (r > 0.3 && r < 0.48) || r < 0.14;
  }
}
