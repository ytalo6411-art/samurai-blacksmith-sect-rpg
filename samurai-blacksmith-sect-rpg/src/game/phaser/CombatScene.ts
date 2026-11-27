import Phaser from 'phaser';
import { G } from '../state';
import { bus, ui, W, H } from './bus';
import { charKey, itemKey, prop } from './textures';
import * as A from '../art/worldArt';
import { frameName } from '../art/characterArt';
import { hex } from '../art/pixel';
import { MATERIALS, TECHS, recipeById } from '../core/data';
import { ENEMIES, regionById, type EnemyDef } from '../core/worldData';
import { RNG, clamp, hashStr } from '../core/rng';
import { gearTotals, playerMaxHp, playerMaxQi, randomLook, resolveLook, power } from '../systems/people';
import { hasTech } from '../systems/crafting';
import type { CombatDef, CombatResult, Look, Item, DmgType } from '../core/types';

const WP: Record<string, { range: number; arc: number; cd: number; heavy: number; thrust?: boolean }> = {
  katana: { range: 27, arc: 110, cd: 0.34, heavy: 0.85 }, wakizashi: { range: 21, arc: 120, cd: 0.24, heavy: 0.65 }, tanto: { range: 16, arc: 90, cd: 0.18, heavy: 0.55 }, nodachi: { range: 38, arc: 150, cd: 0.6, heavy: 1.15 },
  tsurugi: { range: 27, arc: 90, cd: 0.36, heavy: 0.85, thrust: false }, jian: { range: 26, arc: 100, cd: 0.28, heavy: 0.7 }, naginata: { range: 40, arc: 170, cd: 0.52, heavy: 1.0 }, yari: { range: 50, arc: 36, cd: 0.44, heavy: 0.95, thrust: true }, yumi: { range: 180, arc: 10, cd: 0.6, heavy: 1.0, thrust: true }, fist: { range: 16, arc: 90, cd: 0.3, heavy: 0.7 },
};
const basicLook = (): Look => ({ seed: 3, len: 0.5, curve: 0.5, thick: 0.5, wide: 0.5, tip: 0, steel: 'iron_scrap', tone: 0.5, hamon: 1, guard: 0, guardMat: 'iron_scrap', handle: 0, wrap: 'brown', lacquer: null, orn: 0, wear: 0, fx: 'none', rough: 0.4, mark: 0, wave: 0, style: 0, wood: 'cedar' });
interface Ent { s: Phaser.GameObjects.Sprite; x: number; y: number; vx: number; vy: number; kx: number; ky: number; hp: number; max: number; def?: EnemyDef; atk: number; spd: number; st: 'idle' | 'wind' | 'rec' | 'stun'; t: number; face: number; dir: number; moving: boolean; anim: number; flash: number; ally?: string; cd: number; atkT: number; bx: number; by: number; dead?: boolean; aim: number; resist: Partial<Record<DmgType, number>>; shotAng: number }
interface Proj { x: number; y: number; vx: number; vy: number; dmg: number; team: 'p' | 'e'; kind: 'arrow' | 'orb' | 'wave' | 'rain'; life: number; type: DmgType; hit: Set<Ent>; ang: number; col: number }
interface Fx { t: number; life: number; draw: (g: Phaser.GameObjects.Graphics, p: number) => void }

export class CombatScene extends Phaser.Scene {
  private def!: CombatDef; private P = { x: 240, y: 190, vx: 0, vy: 0, kx: 0, ky: 0, hp: 100, max: 100, qi: 50, maxQi: 50, st: 100, combo: 0, comboT: 0, cd: 0, block: false, parry: 0, dodge: 0, inv: 0, shield: 0, face: 0, dir: 0, anim: 0, atkT: 0, flash: 0, moving: false, cds: [0, 0, 0, 0] as number[], swing: 0, swingAng: 0, swingArc: 0 };
  private ps!: Phaser.GameObjects.Sprite; private wpn!: Phaser.GameObjects.Image; private enemies: Ent[] = []; private allies: Ent[] = []; private projs: Proj[] = []; private fxs: Fx[] = []; private g!: Phaser.GameObjects.Graphics; private fxg!: Phaser.GameObjects.Graphics;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>; private weapon: Item | undefined; private wp = WP.fist; private cls = 'sword'; private dmgType: DmgType = 'slash'; private atkBase = 6; private defTot = 0; private sharp = 0; private crit = 0.05; private wearAcc = 0; private kills = 0; private over = false; private t0 = 0; private techs: string[] = []; private techTxt: Phaser.GameObjects.Text[] = []; private lastPtr = 0; private ptr = { x: 300, y: 150 }; private elapsed = 0; private blockStart = 0; private bladeCol = 0xdde4ee; private msg!: Phaser.GameObjects.Text; private wave = 0;
  constructor() { super('Combat'); }
  init(def: CombatDef) { this.def = def; this.enemies = []; this.allies = []; this.projs = []; this.fxs = []; this.over = false; this.kills = 0; this.wearAcc = 0; this.elapsed = 0; this.techTxt = []; }

  create() {
    const S = G(); ui.mode = 'combat'; ui.blocking = false; bus.emit('mode', 'combat'); bus.emit('prompt', null); this.input.keyboard!.enabled = true;
    this.drawArena();
    const { look, held, scab } = resolveLook(S, S.player.look, S.player.equip); const g0 = gearTotals(S, S.player.equip); this.weapon = g0.weapon; this.defTot = g0.def;
    const rc = this.weapon ? recipeById(this.weapon.type) : null; this.cls = rc?.cls ?? 'sword'; this.dmgType = rc?.dmg ?? 'blunt'; this.wp = this.weapon ? WP[this.weapon.type] ?? WP.katana : WP.fist; this.atkBase = this.weapon ? Math.max(5, this.weapon.stats.attack) * (0.55 + 0.45 * this.weapon.stats.durability / Math.max(1, this.weapon.stats.maxDurability)) : 5;
    this.sharp = this.weapon?.stats.sharpness ?? 0; this.crit = 0.04 + (this.weapon?.stats.precision ?? 3) * 0.02; this.bladeCol = this.weapon ? parseInt(MATERIALS[this.weapon.look.steel]?.c[1].slice(1) ?? 'dde4ee', 16) : 0xdde4ee;
    const P = this.P; P.max = playerMaxHp(S); P.hp = P.max; P.maxQi = playerMaxQi(S); P.qi = P.maxQi * 0.6; P.x = 240; P.y = 200;
    this.ps = this.add.sprite(P.x, P.y, charKey(this, look, held, scab), frameName('idle', 0, 1)).setOrigin(0.5, 1);
    this.wpn = this.add.image(0, 0, this.weapon ? itemKey(this, this.weapon, 32, 'done', 0, 0, false) : '__DEFAULT').setOrigin(0.12, 0.88).setVisible(false).setScale(1.25);
    this.g = this.add.graphics().setDepth(50000); this.fxg = this.add.graphics().setDepth(49000);
    const rng = new RNG(hashStr(this.def.title) ^ S.day);
    const scale = 1 + (this.def.danger - 1) * 0.12; const n = this.def.enemies.length;
    this.def.enemies.forEach((id, i) => { const d = ENEMIES[id] ?? ENEMIES.bandit; const l = { ...randomLook(rng, rng.chance(0.3)), ...d.look, emblem: 0 }; const wl = { ...basicLook(), ...(d.id === 'samurai' || d.id === 'champion' || d.id === 'oni' ? { steel: 'tamahagane', tone: 0.8, rough: 0.1 } : {}) }; const key = charKey(this, l as never, { type: d.held, look: wl }, null);
      const ang = (i / n) * Math.PI - Math.PI / 2 + Math.PI; const x = 240 + Math.cos(ang) * 150 + rng.range(-20, 20), y = 90 + Math.sin(ang) * 30 + rng.range(-10, 20);
      const e = this.mkEnt(key, clamp(x, 30, 450), clamp(y, 60, 150)); e.def = d; e.max = e.hp = Math.round(d.hp * scale); e.atk = d.atk * (1 + (this.def.danger - 1) * 0.1); e.spd = d.spd; e.resist = d.resist; e.t = 0.6 + i * 0.4; this.enemies.push(e); });
    this.def.allies.forEach((id, i) => { const d = S.disciples.find((x) => x.id === id); if (!d) return; const { look: l, held: h, scab: sc } = resolveLook(S, d.look, d.equip); const a = this.mkEnt(charKey(this, l, h, sc), 200 + i * 80, 225); a.ally = id; a.max = a.hp = 70 + d.attr.end; a.atk = Math.max(4, power(S, d) / 9); a.spd = 52; this.allies.push(a); });
    this.techs = S.player.cult.techniques.filter((id) => { const t = TECHS.find((x) => x.id === id); return t?.active && (!t.active.cls || t.active.cls.includes(this.cls) || id === 'b_wind'); }).slice(0, 4);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,SHIFT,J,K,L,ONE,TWO,THREE,FOUR,ESC') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { this.ptr = { x: p.x, y: p.y }; this.lastPtr = this.time.now; });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.ptr = { x: p.x, y: p.y }; this.lastPtr = this.time.now; if (p.rightButtonDown()) this.attack(true); else this.attack(false); });
    const style = { fontFamily: '"Pixelify Sans", monospace', fontSize: '9px', color: '#fff0d0', stroke: '#1a1410', strokeThickness: 2 };
    this.techs.forEach((id, i) => { this.techTxt.push(this.add.text(10 + i * 34, H - 14, `${i + 1} ${TECHS.find((t) => t.id === id)!.name.split(' ')[0]}`, { ...style, fontSize: '8px' }).setDepth(60000)); });
    this.msg = this.add.text(W / 2, 30, this.def.title, { ...style, fontSize: '12px' }).setOrigin(0.5).setDepth(60000); this.tweens.add({ targets: this.msg, alpha: 0, delay: 1600, duration: 600 });
    this.t0 = this.time.now;
    this.events.once('shutdown', () => { this.input.off('pointermove'); this.input.off('pointerdown'); });
  }
  private drawArena() {
    const reg = regionById(this.def.region); const th = A.THEMES[reg.theme] ?? A.THEMES.village; const key = 'arena_' + th.id; const S = G();
    if (!this.textures.exists(key)) {
      const ct = this.textures.createCanvas(key, W, H)!; const ctx = ct.getContext(); const tiles = [0, 1, 2, 3].map((v) => A.groundTile(th, v, 11 + v).toCanvas()); const stone = A.stoneTile(th, 4).toCanvas();
      for (let y = 0; y < H / 16 + 1; y++) for (let x = 0; x < W / 16; x++) { const n = (x * 7 + y * 13) % 11; ctx.drawImage(y < 2 ? stone : tiles[n < 6 ? 0 : n < 8 ? 1 : n < 9 ? 2 : 3], x * 16, y * 16); }
      ctx.fillStyle = 'rgba(20,14,10,0.25)'; ctx.fillRect(0, 0, W, 32); ct.refresh();
    }
    this.add.image(0, 0, key).setOrigin(0).setDepth(0); const r = new RNG(hashStr(th.id));
    for (let i = 0; i < 9; i++) { const k = i % 2 ? th.tree : th.tree2; const kk = `ct_${k}`; prop(this, kk, () => A.treeSprite(k, 0, 5)); this.add.image(10 + i * 56 + r.int(-8, 8), 46 + r.int(-4, 4), kk).setOrigin(0.5, 1).setDepth(r.int(40, 46)); }
    for (let i = 0; i < 5; i++) { const kk = 'cr_' + th.id; prop(this, kk, () => A.rockSprite(th, 18, 3)); this.add.image(r.int(20, 460), r.int(70, 250), kk).setOrigin(0.5, 1).setDepth(300).setAlpha(0.95); }
    const tint = [0xffe6d2, 0xffffff, 0xffc088, 0x6a78b0][S.period] ?? 0xffffff; this.add.rectangle(0, 0, W, H, tint).setOrigin(0).setDepth(55000).setBlendMode(Phaser.BlendModes.MULTIPLY);
  }
  private mkEnt(key: string, x: number, y: number): Ent { const s = this.add.sprite(x, y, key, frameName('idle', 0, 0)).setOrigin(0.5, 1); return { s, x, y, vx: 0, vy: 0, kx: 0, ky: 0, hp: 50, max: 50, atk: 8, spd: 46, st: 'idle', t: 0, face: 0, dir: 0, moving: false, anim: 0, flash: 0, cd: 0, atkT: 0, bx: 0, by: 0, aim: 0, resist: {}, shotAng: 0 }; }
  private aimAngle(): number { const near = this.nearest(this.P.x, this.P.y); if (this.time.now - this.lastPtr > 2500 && near) return Math.atan2(near.y - 10 - (this.P.y - 10), near.x - this.P.x); return Math.atan2(this.ptr.y - (this.P.y - 12), this.ptr.x - this.P.x); }
  private nearest(x: number, y: number): Ent | null { let b: Ent | null = null, bd = 1e9; for (const e of this.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { b = e; bd = d; } } return b; }
  private num(x: number, y: number, v: number, col = '#fff0d0') { const t = this.add.text(Math.round(x), Math.round(y), String(Math.round(v)), { fontFamily: '"Pixelify Sans", monospace', fontSize: '9px', color: col, stroke: '#1a1410', strokeThickness: 2 }).setOrigin(0.5).setDepth(60001); this.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 700, onComplete: () => t.destroy() }); }
  private fx(life: number, draw: Fx['draw']) { this.fxs.push({ t: 0, life, draw }); }
  private px(g: Phaser.GameObjects.Graphics, x: number, y: number, c: number, a = 1, s = 1) { g.fillStyle(c, a); g.fillRect(Math.round(x), Math.round(y), s, s); }

  // ───────── ataques do jogador ─────────
  private attack(heavy: boolean) {
    const P = this.P; if (this.over || P.cd > 0 || P.dodge > 0 || P.hp <= 0) return; const cost = heavy ? 22 : 8; if (P.st < cost) return; P.st -= cost;
    const ang = this.aimAngle(); P.face = ang; const w = this.wp; const balMul = 1.15 - (this.weapon?.stats.balance ?? 4) * 0.03;
    if (!heavy) { P.combo = P.comboT > 0 ? (P.combo + 1) % 3 : 0; P.comboT = 0.7; } else P.combo = 0;
    const mult = heavy ? 2.2 : [1, 1, 1.5][P.combo]; P.cd = (heavy ? w.heavy : w.cd) * balMul; P.atkT = 0.2; P.swing = 0.2; P.swingAng = ang; P.swingArc = (w.arc * Math.PI) / 180 * (heavy ? 1.15 : 1) * (P.combo === 1 ? -1 : 1);
    const S = G(); const str = 1 + S.player.attr.str / 120;
    if (this.cls === 'bow') { this.projs.push({ x: P.x, y: P.y - 14, vx: Math.cos(ang) * 260, vy: Math.sin(ang) * 260, dmg: this.atkBase * str * mult, team: 'p', kind: 'arrow', life: 1.1, type: 'pierce', hit: new Set(), ang, col: 0xe8e0c0 }); this.wearAcc += 0.5; return; }
    const range = w.range * (heavy ? 1.15 : 1); const half = (w.arc * Math.PI) / 360 * (heavy ? 1.15 : 1); let hits = 0;
    for (const e of this.enemies) { if (e.dead) continue; const dx = e.x - P.x, dy = e.y - 8 - (P.y - 12); const d = Math.hypot(dx, dy); if (d > range + 8) continue; let da = Math.atan2(dy, dx) - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > half) continue; hits++; const crit = Math.random() < this.crit; this.hitEnemy(e, this.atkBase * str * mult * (crit ? 1.8 : 1), this.dmgType, heavy ? 150 : P.combo === 2 ? 110 : 55, ang, crit); }
    this.wearAcc += hits ? (1.1 * (1 - (this.weapon?.stats.flexibility ?? 4) * 0.04)) * (heavy ? 1.5 : 1) : 0.15;
    const col = this.bladeCol; const kind = w.thrust ? 'thrust' : 'arc'; const cx = P.x, cy = P.y - 12; const arcA = ang - half * (P.swingArc < 0 ? -1 : 1), spanA = half * 2 * (P.swingArc < 0 ? -1 : 1);
    const fxMat = this.weapon?.look.fx ?? 'none'; const fxc = fxMat === 'ember' ? 0xff9a40 : fxMat === 'frost' ? 0x9ae8ff : fxMat === 'storm' ? 0xffe860 : fxMat === 'spirit' ? 0xb0a0ff : fxMat === 'blood' ? 0xd02840 : col;
    if (kind === 'arc') this.fx(0.2, (g, p) => { const R = range * 0.95; for (let k = 0; k < 24; k++) { const f = k / 24; if (f > p * 1.5) continue; const a = arcA + spanA * f; const r = R - (heavy ? 0 : 3) * (1 - f); g.fillStyle(f > 0.6 ? col : 0xffffff, (1 - p) * (0.4 + f * 0.6)); g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), heavy ? 3 : 2, heavy ? 3 : 2); if (heavy || f > 0.7) { g.fillStyle(fxc, (1 - p) * 0.7); g.fillRect(Math.round(cx + Math.cos(a) * (r - 3)), Math.round(cy + Math.sin(a) * (r - 3)), 1, 1); } } });
    else this.fx(0.2, (g, p) => { const L = range * Math.min(1, p * 3.5); for (let k = 0; k < L; k += 1) { const w2 = Math.max(0, 2 - k / L * 2); for (let o = -Math.floor(w2); o <= Math.floor(w2); o++) g.fillStyle(k > L - 5 ? 0xffffff : col, 1 - p), g.fillRect(Math.round(cx + Math.cos(ang) * k - Math.sin(ang) * o), Math.round(cy + Math.sin(ang) * k + Math.cos(ang) * o), 1, 1); } });
    P.vx += Math.cos(ang) * 40; P.vy += Math.sin(ang) * 40;
  }
  private hitEnemy(e: Ent, dmg: number, type: DmgType, kb: number, ang: number, crit = false) {
    const res = e.resist[type] ?? 0; const eff = res > 0 ? Math.max(0, res - this.sharp * 0.03) : res; const d = Math.max(1, dmg * (1 - eff)); e.hp -= d; e.flash = 0.12; e.kx += Math.cos(ang) * kb * (e.def?.ai === 'brute' ? 0.5 : 1); e.ky += Math.sin(ang) * kb * (e.def?.ai === 'brute' ? 0.5 : 1);
    if (e.st === 'wind' && kb > 100) { e.st = 'stun'; e.t = 0.5; } this.num(e.x, e.y - 34, d, crit ? '#ffe060' : eff < 0 ? '#ff9a60' : eff > 0.2 ? '#a0a0b0' : '#fff0d0');
    for (let i = 0; i < (crit ? 8 : 4); i++) { const a = ang + (Math.random() - 0.5) * 1.6, sp = 30 + Math.random() * 60; const x0 = e.x, y0 = e.y - 14; this.fx(0.3, (g, p) => { this.px(g, x0 + Math.cos(a) * sp * p * 0.4, y0 + Math.sin(a) * sp * p * 0.4 + p * p * 10, p < 0.5 ? 0xffe890 : 0xe04a30, 1 - p); }); }
    if (crit || kb > 100) this.cameras.main.shake(70, 0.004);
    if (e.hp <= 0 && !e.dead) { e.dead = true; this.kills++; this.tweens.add({ targets: e.s, alpha: 0, angle: 80, y: e.s.y + 4, duration: 450 }); }
  }
  private tech(i: number) {
    const id = this.techs[i]; if (!id || this.over) return; const P = this.P; const def = TECHS.find((t) => t.id === id)!.active!; if (P.cds[i] > 0 || P.qi < def.qi) return; P.qi -= def.qi; P.cds[i] = def.cd;
    const ang = this.aimAngle(); const S = G(); const str = (1 + S.player.attr.str / 120) * (1 + S.player.attr.spi / 200); const base = this.atkBase * str; const cx = P.x, cy = P.y - 12; const col = this.bladeCol; P.face = ang; P.atkT = 0.3;
    if (id === 'b_wind') { P.dodge = 0.3; P.inv = 0.4; P.vx += Math.cos(ang) * 340; P.vy += Math.sin(ang) * 340; for (let k = 0; k < 5; k++) this.time.delayedCall(k * 45, () => { const gh = this.add.sprite(this.P.x, this.P.y, this.ps.texture.key, this.ps.frame.name).setOrigin(0.5, 1).setAlpha(0.5).setTint(0x9ad0ff).setDepth(this.P.y - 1).setFlipX(this.ps.flipX); this.tweens.add({ targets: gh, alpha: 0, duration: 260, onComplete: () => gh.destroy() }); }); for (const e of this.enemies) { if (!e.dead && this.segDist(e.x, e.y - 10, cx, cy, cx + Math.cos(ang) * 80, cy + Math.sin(ang) * 80) < 14) this.hitEnemy(e, base * 0.9, this.dmgType, 80, ang); } }
    if (id === 'b_crescent') { this.projs.push({ x: cx + Math.cos(ang) * 14, y: cy + Math.sin(ang) * 14, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230, dmg: base * 1.7, team: 'p', kind: 'wave', life: 0.9, type: this.dmgType, hit: new Set(), ang, col }); this.fx(0.25, (g, p) => { for (let k = 0; k < 14; k++) { const a = ang - 0.9 + k * 0.13; this.px(g, cx + Math.cos(a) * (14 + p * 6), cy + Math.sin(a) * (14 + p * 6), 0xffffff, 1 - p, 2); } }); }
    if (id === 'b_dragon') { const L = 78; for (const e of this.enemies) if (!e.dead && this.segDist(e.x, e.y - 10, cx, cy, cx + Math.cos(ang) * L, cy + Math.sin(ang) * L) < 12) this.hitEnemy(e, base * 2.4, 'pierce', 160, ang, true); P.vx += Math.cos(ang) * 120; P.vy += Math.sin(ang) * 120; this.fx(0.45, (g, p) => { const Lp = L * Math.min(1, p * 3); for (let k = 0; k < Lp; k += 1) { const sp = Math.sin(k * 0.35 - p * 14) * 5 * (1 - k / L); this.px(g, cx + Math.cos(ang) * k - Math.sin(ang) * sp, cy + Math.sin(ang) * k + Math.cos(ang) * sp, k % 6 < 3 ? 0xffd070 : 0xff6a30, (1 - p), 2); this.px(g, cx + Math.cos(ang) * k + Math.sin(ang) * sp, cy + Math.sin(ang) * k - Math.cos(ang) * sp, 0x9ae0ff, (1 - p) * 0.8, 1); } }); }
    if (id === 'b_rain') { for (let k = -2; k <= 2; k++) { const a = ang + k * 0.16; this.projs.push({ x: cx, y: cy, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, dmg: base * 1.0, team: 'p', kind: 'arrow', life: 1.1, type: 'pierce', hit: new Set(), ang: a, col: 0xfff0b0 }); } }
    if (id === 'b_iaido') { const L = 110; this.fx(0.35, (g, p) => { for (let k = 0; k < L; k += 1) { this.px(g, cx + Math.cos(ang) * k, cy + Math.sin(ang) * k, 0xffffff, 1 - p, p < 0.3 ? 2 : 1); if (k % 3 === 0) this.px(g, cx + Math.cos(ang) * k + Math.sin(ang) * 3, cy + Math.sin(ang) * k - Math.cos(ang) * 3, col, (1 - p) * 0.7); } }); for (const e of this.enemies) if (!e.dead && this.segDist(e.x, e.y - 10, cx, cy, cx + Math.cos(ang) * L, cy + Math.sin(ang) * L) < 12) this.hitEnemy(e, base * 2.6, this.dmgType, 90, ang, true); P.x = clamp(P.x + Math.cos(ang) * 50, 16, W - 16); P.y = clamp(P.y + Math.sin(ang) * 50, 60, H - 14); P.inv = 0.3; }
    if (id === 'b_whirl') { this.fx(0.5, (g, p) => { for (let k = 0; k < 28; k++) { const a = p * 14 + k * 0.224; const r = 30 + (k % 3) * 4; this.px(g, this.P.x + Math.cos(a) * r, this.P.y - 12 + Math.sin(a) * r * 0.9, k % 2 ? col : 0xffffff, (1 - p) * 0.9, 2); } }); for (let t = 0; t < 3; t++) this.time.delayedCall(t * 120, () => { for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - this.P.x, e.y - 8 - (this.P.y - 12)) < 44) this.hitEnemy(e, base * 1.0, this.dmgType, 90, Math.atan2(e.y - this.P.y, e.x - this.P.x)); }); }
    if (id === 's_heal') { const h = P.max * 0.35; P.hp = Math.min(P.max, P.hp + h); this.num(P.x, P.y - 36, h, '#80ff90'); this.fx(0.9, (g, p) => { for (let k = 0; k < 14; k++) { const a = k * 0.45 + p * 5; this.px(g, this.P.x + Math.cos(a) * 12, this.P.y - 4 - p * 26 + Math.sin(a * 2) * 3, k % 2 ? 0x90ffa0 : 0xe0ffe8, 1 - p, 2); } }); }
    if (id === 's_lotus') { this.fx(0.7, (g, p) => { const R = 12 + p * 70; for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.283 + p * 2; const r = R + Math.sin(k * 3) * 4; const x = this.P.x + Math.cos(a) * r, y = this.P.y - 12 + Math.sin(a) * r * 0.75; this.px(g, x, y, k % 3 === 0 ? 0xffffff : 0xf0a0d0, 1 - p, 3); this.px(g, x + 1, y + 1, 0xb060c0, (1 - p) * 0.8, 2); } }); this.time.delayedCall(180, () => { for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - this.P.x, e.y - this.P.y) < 78) this.hitEnemy(e, base * 2.1, 'spirit', 120, Math.atan2(e.y - this.P.y, e.x - this.P.x), true); }); }
    if (id === 's_guard') { P.shield = 70 + S.player.attr.spi; this.time.delayedCall(6000, () => { this.P.shield = 0; }); }
    if (id === 's_thunder') { const t = this.nearest(cx, cy); if (t) { const tx = t.x, ty = t.y; this.time.delayedCall(150, () => this.hitEnemy(t, base * 3.0, 'spirit', 120, ang, true)); this.fx(0.45, (g, p) => { let x = tx + 6, y = 0; while (y < ty) { g.fillStyle(0xffffff, 1 - p); g.fillRect(Math.round(x), Math.round(y), 3, 6); g.fillStyle(0xffe860, (1 - p) * 0.8); g.fillRect(Math.round(x) - 1, Math.round(y), 1, 6); x += (Math.sin(y * 0.7 + p * 20) * 3); y += 6; } g.fillStyle(0xffffaa, (1 - p) * 0.5); g.fillCircle(tx, ty, 14 * (1 - p) + 4); }); this.cameras.main.flash(120, 255, 255, 200, true); } else { P.qi += def.qi; P.cds[i] = 0; } }
  }
  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number { const dx = bx - ax, dy = by - ay; const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(px - (ax + dx * t), py - (ay + dy * t)); }

  // ───────── dano ao jogador ─────────
  private hurtPlayer(dmg: number, ang: number, src?: Ent) {
    const P = this.P; if (P.inv > 0 || P.hp <= 0) return; let d = dmg * (100 / (100 + this.defTot * 2.2));
    if (P.block) { if (P.parry > 0 && src) { src.st = 'stun'; src.t = 1.3; this.num(P.x, P.y - 34, 0, '#9ae8ff'); this.fx(0.3, (g, p) => { for (let k = 0; k < 12; k++) this.px(g, this.P.x + Math.cos(k * 0.52) * (8 + p * 18), this.P.y - 14 + Math.sin(k * 0.52) * (8 + p * 18), 0xffffff, 1 - p, 2); }); this.cameras.main.shake(80, 0.006); P.qi = Math.min(P.maxQi, P.qi + 8); return; } d *= 0.3; P.st = Math.max(0, P.st - 14); }
    if (P.shield > 0) { const a = Math.min(P.shield, d); P.shield -= a; d -= a; }
    if (d <= 0) return; P.hp -= d; P.flash = 0.15; P.inv = 0.45; P.kx += Math.cos(ang) * 120; P.ky += Math.sin(ang) * 120; this.num(P.x, P.y - 34, d, '#ff6a50'); this.cameras.main.shake(90, 0.006);
  }

  // ───────── loop ─────────
  update(_t: number, dtMs: number) {
    const dt = Math.min(0.05, dtMs / 1000); const P = this.P; const k = this.keys; const JD = Phaser.Input.Keyboard.JustDown; if (this.over) { this.drawHud(); return; } this.elapsed += dt; this.fxg.clear();
    P.cd -= dt; P.comboT -= dt; P.atkT -= dt; P.inv -= dt; P.dodge -= dt; P.flash -= dt; P.swing -= dt; P.parry -= dt; for (let i = 0; i < 4; i++) P.cds[i] -= dt;
    P.st = Math.min(100, P.st + (P.block ? 8 : 34) * dt); P.qi = Math.min(P.maxQi, P.qi + (hasTech(G(), 's_breath') ? 3.2 : 1.8) * dt);
    const wantBlock = k.SHIFT.isDown || k.L.isDown || this.input.activePointer.middleButtonDown(); if (wantBlock && !P.block && P.st > 8) { P.block = true; P.parry = 0.2; } if (!wantBlock) P.block = false;
    if (JD(k.J)) this.attack(false); if (JD(k.K)) this.attack(true); if (JD(k.ONE)) this.tech(0); if (JD(k.TWO)) this.tech(1); if (JD(k.THREE)) this.tech(2); if (JD(k.FOUR)) this.tech(3);
    if (JD(k.SPACE) && P.dodge <= 0 && P.st >= 18) { let vx = 0, vy = 0; if (k.A.isDown || k.LEFT.isDown) vx--; if (k.D.isDown || k.RIGHT.isDown) vx++; if (k.W.isDown || k.UP.isDown) vy--; if (k.S.isDown || k.DOWN.isDown) vy++; if (!vx && !vy) { vx = -Math.cos(this.aimAngle()); vy = -Math.sin(this.aimAngle()); } const l = Math.hypot(vx, vy) || 1; P.vx = (vx / l) * 210; P.vy = (vy / l) * 210; P.dodge = 0.28; P.inv = 0.32; P.st -= 18; P.block = false; }
    if (JD(k.ESC) && this.elapsed > 2) { this.finish(false, true); return; }
    // movimento
    let mx = 0, my = 0; if (k.A.isDown || k.LEFT.isDown) mx--; if (k.D.isDown || k.RIGHT.isDown) mx++; if (k.W.isDown || k.UP.isDown) my--; if (k.S.isDown || k.DOWN.isDown) my++;
    const sp = (P.block ? 36 : 82) * (P.atkT > 0 ? 0.55 : 1); if (P.dodge <= 0) { const l = Math.hypot(mx, my) || 1; P.vx += ((mx / l) * sp - P.vx) * Math.min(1, dt * 14); P.vy += ((my / l) * sp - P.vy) * Math.min(1, dt * 14); } else { P.vx *= 0.96; P.vy *= 0.96; }
    P.moving = !!(mx || my); P.x = clamp(P.x + (P.vx + P.kx) * dt, 16, W - 16); P.y = clamp(P.y + (P.vy + P.ky) * dt, 62, H - 10); P.kx *= 0.86; P.ky *= 0.86;
    if (P.atkT <= 0 && !P.moving && P.dodge <= 0) { P.face = this.aimAngle(); }
    const fa = P.face; const dir = Math.abs(Math.cos(fa)) > Math.abs(Math.sin(fa)) ? 2 : Math.sin(fa) < 0 ? 1 : 0; P.anim += dt;
    const frame = P.atkT > 0 ? frameName('attack', P.atkT > 0.13 ? 0 : P.atkT > 0.06 ? 1 : 2, dir) : frameName(P.moving ? 'walk' : 'idle', P.moving ? Math.floor(P.anim / 0.12) % 4 : Math.floor(P.anim / 0.5) % 2, dir);
    this.ps.setFrame(frame).setFlipX(dir === 2 && Math.cos(fa) < 0).setPosition(Math.round(P.x), Math.round(P.y)).setDepth(P.y).setAlpha(P.dodge > 0 ? 0.55 : P.inv > 0 && Math.floor(this.time.now / 60) % 2 ? 0.6 : 1).setTint(P.flash > 0 ? 0xff9a9a : 0xffffff); if (P.flash <= 0) this.ps.clearTint();
    // arma girando
    if (P.swing > 0 && this.weapon && this.cls !== 'bow') { const f = 1 - P.swing / 0.2; const a0 = P.swingAng - P.swingArc / 2, a = a0 + P.swingArc * f; this.wpn.setVisible(true).setPosition(Math.round(P.x + Math.cos(a) * 3), Math.round(P.y - 12 + Math.sin(a) * 3)).setRotation(this.wp.thrust ? P.swingAng + Math.PI / 4 : a + Math.PI / 4).setDepth(P.y + 1); if (this.wp.thrust) { this.wpn.x += Math.cos(P.swingAng) * Math.sin(f * Math.PI) * 14; this.wpn.y += Math.sin(P.swingAng) * Math.sin(f * Math.PI) * 14; } } else this.wpn.setVisible(false);
    // inimigos
    for (const e of this.enemies) { if (e.dead) { continue; } this.enemyAI(e, dt); }
    for (const a of this.allies) this.allyAI(a, dt);
    // projéteis
    for (const p of this.projs) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.team === 'p') { for (const e of this.enemies) { if (e.dead || p.hit.has(e)) continue; if (Math.hypot(e.x - p.x, e.y - 10 - p.y) < (p.kind === 'wave' ? 14 : 9)) { p.hit.add(e); this.hitEnemy(e, p.dmg, p.type, 80, p.ang, false); if (p.kind === 'arrow') p.life = 0; } } } else if (Math.hypot(P.x - p.x, P.y - 12 - p.y) < 8) { this.hurtPlayer(p.dmg, p.ang); p.life = 0; } if (p.x < 0 || p.x > W || p.y < 40 || p.y > H) p.life = 0; }
    this.projs = this.projs.filter((p) => p.life > 0);
    // separação
    for (const e of this.enemies) if (!e.dead) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < 10 && d > 0.1) { P.x -= ((e.x - P.x) / d) * (10 - d) * 0.5; P.y -= ((e.y - P.y) / d) * (10 - d) * 0.5; } }
    this.draw(dt);
    const alive = this.enemies.filter((e) => !e.dead).length; if (alive === 0) this.finish(true, false); else if (P.hp <= 0) this.finish(false, false);
  }
  private enemyAI(e: Ent, dt: number) {
    const P = this.P; const d = e.def!; e.t -= dt; e.flash -= dt; e.cd -= dt; e.anim += dt;
    const tgt: { x: number; y: number; ally?: Ent } = (() => { let best: { x: number; y: number; ally?: Ent } = { x: P.x, y: P.y }; let bd = Math.hypot(e.x - P.x, e.y - P.y); for (const a of this.allies) { if (a.hp <= 0) continue; const dd = Math.hypot(e.x - a.x, e.y - a.y); if (dd < bd - 30) { bd = dd; best = { x: a.x, y: a.y, ally: a }; } } return best; })();
    const dx = tgt.x - e.x, dy = tgt.y - e.y; const dist = Math.hypot(dx, dy) || 1; const ang = Math.atan2(dy, dx); e.moving = false;
    e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= 0.86; e.ky *= 0.86; e.x = clamp(e.x, 16, W - 16); e.y = clamp(e.y, 60, H - 10);
    const sp = e.spd * (e.st === 'stun' ? 0 : 1);
    if (e.st === 'stun') { if (e.t <= 0) e.st = 'idle'; }
    else if (e.st === 'wind') { if (e.t <= 0) { this.enemyStrike(e, tgt, ang); e.st = 'rec'; e.t = d.ai === 'brute' ? 0.9 : d.ai === 'fast' ? 0.35 : 0.7; } }
    else if (e.st === 'rec') { if (e.t <= 0) e.st = 'idle'; if (d.ai === 'fast') { e.x -= Math.cos(ang) * sp * dt * 1.6; e.y -= Math.sin(ang) * sp * dt * 1.6; e.moving = true; } }
    else if (e.t <= 0) {
      const keep = d.ai === 'archer' ? 100 : d.ai === 'caster' ? 85 : d.range * 0.85;
      if (d.ai === 'archer' || d.ai === 'caster') { if (dist < keep - 18) { e.x -= (dx / dist) * sp * dt; e.y -= (dy / dist) * sp * dt; e.moving = true; } else if (dist > keep + 30) { e.x += (dx / dist) * sp * dt; e.y += (dy / dist) * sp * dt; e.moving = true; } if (e.cd <= 0 && dist < d.range) { e.st = 'wind'; e.t = d.ai === 'caster' ? 0.7 : 0.6; e.cd = d.ai === 'caster' ? 2.1 : 1.8; } }
      else { if (dist > keep) { e.x += (dx / dist) * sp * dt; e.y += (dy / dist) * sp * dt; e.moving = true; } else if (e.cd <= 0) { e.st = 'wind'; e.t = d.ai === 'brute' ? 0.7 : d.ai === 'fast' ? 0.24 : 0.46; e.cd = 0.5; } }
    }
    e.face = ang; const dir = Math.abs(dx) > Math.abs(dy) ? 2 : dy < 0 ? 1 : 0; const f = e.st === 'wind' ? frameName('attack', 0, dir) : e.st === 'rec' ? frameName('attack', 2, dir) : frameName(e.moving ? 'walk' : 'idle', e.moving ? Math.floor(e.anim / 0.14) % 4 : Math.floor(e.anim / 0.6) % 2, dir);
    e.s.setFrame(f).setFlipX(dir === 2 && dx < 0).setPosition(Math.round(e.x), Math.round(e.y)).setDepth(e.y); if (e.flash > 0) e.s.setTintFill(0xffffff); else if (e.st === 'wind' && Math.floor(this.time.now / 70) % 2) e.s.setTint(0xffa0a0); else { e.s.clearTint(); }
    if (e.st === 'wind') this.px(this.fxg, e.x, e.y - 40, 0xff3030, 1, 3);
  }
  private enemyStrike(e: Ent, tgt: { x: number; y: number; ally?: Ent }, ang: number) {
    const d = e.def!; const dist = Math.hypot(tgt.x - e.x, tgt.y - e.y);
    if (d.ai === 'archer') { this.projs.push({ x: e.x, y: e.y - 14, vx: Math.cos(ang) * 170, vy: Math.sin(ang) * 170, dmg: e.atk, team: 'e', kind: 'arrow', life: 1.6, type: 'pierce', hit: new Set(), ang, col: 0xe8e0c0 }); return; }
    if (d.ai === 'caster') { this.projs.push({ x: e.x, y: e.y - 14, vx: Math.cos(ang) * 105, vy: Math.sin(ang) * 105, dmg: e.atk, team: 'e', kind: 'orb', life: 2.4, type: 'spirit', hit: new Set(), ang, col: 0x9a80ff }); if (Math.random() < 0.4) { e.x = clamp(e.x + (Math.random() - 0.5) * 120, 30, 450); e.y = clamp(e.y + (Math.random() - 0.5) * 50, 70, 170); } return; }
    if (dist <= d.range * 1.2) { const cx = e.x, cy = e.y - 12; this.fx(0.18, (g, p) => { for (let k = 0; k < 14; k++) { const a = ang - 0.7 + k * 0.1; this.px(g, cx + Math.cos(a) * (d.range * 0.8), cy + Math.sin(a) * (d.range * 0.8), 0xffb090, 1 - p, 2); } }); if (tgt.ally) { tgt.ally.hp -= e.atk; tgt.ally.flash = 0.1; } else this.hurtPlayer(e.atk * (d.ai === 'brute' ? 1.2 : 1), ang, e); }
  }
  private allyAI(a: Ent, dt: number) {
    if (a.hp <= 0) { a.s.setVisible(false); return; } a.cd -= dt; a.anim += dt; a.flash -= dt; const t = this.nearest(a.x, a.y); a.moving = false;
    if (t) { const dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy) || 1; if (d > 22) { a.x += (dx / d) * a.spd * dt; a.y += (dy / d) * a.spd * dt; a.moving = true; } else if (a.cd <= 0) { a.cd = 0.9; a.atkT = 0.2; this.hitEnemy(t, a.atk, 'slash', 40, Math.atan2(dy, dx)); } }
    a.atkT -= dt; const dir = t && Math.abs(t.x - a.x) > Math.abs(t.y - a.y) ? 2 : 1;
    a.s.setFrame(a.atkT > 0 ? frameName('attack', 1, dir) : frameName(a.moving ? 'walk' : 'idle', a.moving ? Math.floor(a.anim / 0.14) % 4 : Math.floor(a.anim / 0.6) % 2, dir)).setFlipX(!!t && t.x < a.x).setPosition(Math.round(a.x), Math.round(a.y)).setDepth(a.y); if (a.flash > 0) a.s.setTint(0xffa0a0); else a.s.clearTint();
  }
  private draw(dt: number) {
    const g = this.fxg;
    for (const f of this.fxs) { f.t += dt; f.draw(g, clamp(f.t / f.life, 0, 1)); } this.fxs = this.fxs.filter((f) => f.t < f.life);
    for (const p of this.projs) { if (p.kind === 'arrow') { for (let k = 0; k < 6; k++) this.px(g, p.x - Math.cos(p.ang) * k, p.y - Math.sin(p.ang) * k, k === 0 ? 0xffffff : p.col, 1 - k * 0.12, 1); } else if (p.kind === 'orb') { g.fillStyle(0x6a4ae0, 0.5); g.fillCircle(Math.round(p.x), Math.round(p.y), 5); g.fillStyle(0xd0c0ff); g.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4); } else { for (let k = -6; k <= 6; k++) { const a = p.ang + Math.PI / 2; const r = k * 1.6; const bx = p.x + Math.cos(a) * r - Math.cos(p.ang) * Math.abs(k) * 0.8, by = p.y + Math.sin(a) * r - Math.sin(p.ang) * Math.abs(k) * 0.8; this.px(g, bx, by, k === 0 ? 0xffffff : p.col, 1, 2); this.px(g, bx - Math.cos(p.ang) * 3, by - Math.sin(p.ang) * 3, p.col, 0.5, 1); } } }
    this.drawHud();
  }
  private drawHud() {
    const g = this.g; g.clear(); const P = this.P;
    const bar = (x: number, y: number, w: number, f: number, c: number) => { g.fillStyle(0x1a1410, 0.85); g.fillRect(x - 1, y - 1, w + 2, 6); g.fillStyle(c); g.fillRect(x, y, Math.round(w * clamp(f, 0, 1)), 4); g.fillStyle(0xffffff, 0.25); g.fillRect(x, y, Math.round(w * clamp(f, 0, 1)), 1); };
    bar(10, 8, 110, P.hp / P.max, 0xd04a3a); bar(10, 16, 90, P.st / 100, 0x6ac060); bar(10, 24, 90, P.qi / P.maxQi, 0x58a0e8); if (P.shield > 0) bar(10, 32, 60, P.shield / 120, 0xe8e0a0);
    for (const e of this.enemies) if (!e.dead) { const w = 22; bar(Math.round(e.x - w / 2), Math.round(e.y - 38), w, e.hp / e.max, e.def?.ai === 'brute' ? 0xe08a30 : 0xd04a3a); }
    for (const a of this.allies) if (a.hp > 0) bar(Math.round(a.x - 10), Math.round(a.y - 36), 20, a.hp / a.max, 0x6ac0e0);
    this.techs.forEach((id, i) => { const x = 10 + i * 34, y = H - 30; const def = TECHS.find((t) => t.id === id)!.active!; g.fillStyle(0x1a1410, 0.85); g.fillRect(x, y, 30, 14); const f = clamp(1 - P.cds[i] / def.cd, 0, 1); g.fillStyle(P.qi >= def.qi ? 0xc9a23a : 0x5a4a3a); g.fillRect(x + 1, y + 1, Math.round(28 * f), 12); this.techTxt[i]?.setColor(P.qi >= def.qi ? '#fff0d0' : '#8a7a6a'); });
    if (P.block) { g.lineStyle(1, 0x9ad0ff, 0.9); g.strokeCircle(Math.round(P.x), Math.round(P.y - 12), 12 + (P.parry > 0 ? 3 : 0)); }
    if (P.shield > 0) { g.lineStyle(1, 0xffe890, 0.7); g.strokeCircle(Math.round(P.x), Math.round(P.y - 12), 15); }
  }
  private finish(win: boolean, fled: boolean) {
    if (this.over) return; this.over = true; const res: CombatResult = { win, kills: this.kills, hpLeft: this.P.hp, wear: Math.round(this.wearAcc * 10) / 10, ctx: this.def.ctx, def: this.def, fled };
    const t = this.add.text(W / 2, H / 2 - 20, win ? 'VITÓRIA' : fled ? 'RECUO' : 'DERROTA', { fontFamily: '"DotGothic16", "Pixelify Sans", monospace', fontSize: '28px', color: win ? '#f6e08a' : '#e07060', stroke: '#1a1410', strokeThickness: 4 }).setOrigin(0.5).setDepth(70000); this.tweens.add({ targets: t, scale: { from: 0.4, to: 1 }, duration: 300, ease: 'Back.Out' });
    this.time.delayedCall(1100, () => bus.emit('combat:end', res));
  }
}
void hex;
