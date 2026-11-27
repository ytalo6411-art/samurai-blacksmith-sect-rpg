import Phaser from 'phaser';
import { G, subscribe, commit, toast } from '../state';
import { bus, ui, W, H } from './bus';
import { addBuf, charKey, horseKey, prop } from './textures';
import * as A from '../art/worldArt';
import { hex, mix } from '../art/pixel';
import { FACILITIES } from '../core/data';
import { ENEMIES, regionById } from '../core/worldData';
import { MATERIALS, RECIPES } from '../core/data';
import { RNG, hash2, hashStr, noise2 } from '../core/rng';
import { generateDisciple, resolveLook, randomLook } from '../systems/people';
import { advancePeriod } from '../systems/day';
import { makeLegend } from '../systems/world';
import { storageCap, storageUsed } from '../systems/economy';
import { frameName } from '../art/characterArt';
import type { CombatDef } from '../core/types';

const T = 16;
interface Interact { x: number; y: number; r: number; label: string; act: () => void }
interface Actor { s: Phaser.GameObjects.Sprite; key: string; dir: number; t: number; moving: boolean; kind: 'char' | 'horse'; spd: number; home: { x: number; y: number; r: number }; tx: number; ty: number; wait: number; enemy?: string; fixed?: boolean }
const FPOS: Record<string, { x: number; y: number; w: number; h: number }> = {
  forge: { x: 3, y: 3, w: 96, h: 80 }, depot: { x: 11, y: 4, w: 64, h: 72 }, dojo: { x: 17, y: 2, w: 128, h: 88 }, hall: { x: 28, y: 1, w: 112, h: 96 }, library: { x: 38, y: 3, w: 80, h: 84 },
  dorm: { x: 46, y: 3, w: 112, h: 72 }, masters: { x: 56, y: 4, w: 96, h: 68 }, stable: { x: 3, y: 23, w: 112, h: 76 }, traininghall: { x: 12, y: 23, w: 96, h: 76 }, garden: { x: 20, y: 25, w: 80, h: 52 },
  hq: { x: 26, y: 21, w: 144, h: 120 }, meditation: { x: 40, y: 22, w: 80, h: 88 }, field: { x: 47, y: 24, w: 128, h: 64 },
};
const FACT_PANEL: Record<string, [string, string?]> = { forge: ['craft'], depot: ['inventory'], dojo: ['disciples', 'train'], traininghall: ['disciples', 'train'], field: ['disciples', 'train'], hall: ['map', 'diplomacy'], library: ['character', 'cultivation'], meditation: ['character', 'cultivation'], dorm: ['rest'], masters: ['disciples', 'train'], stable: ['stable'], garden: ['sect', 'facilities'], hq: ['map', 'campaign'] };
const ARCH = [{ roof: '#5a5a68', wall: '#e8dcc0', accent: '#8a3a2a' }, { roof: '#2a2a33', wall: '#e8d4b8', accent: '#a8322c' }, { roof: '#4a4038', wall: '#c8b898', accent: '#4a3226' }, { roof: '#2e5a98', wall: '#e8e4d0', accent: '#2e7a63' }];
const TINT = [0xffe6d2, 0xffffff, 0xffc088, 0x5c6aa8];

const tileCache = new Map<string, HTMLCanvasElement[]>();
function tileSet(th: A.Theme): HTMLCanvasElement[] {
  if (!tileCache.has(th.id)) tileCache.set(th.id, [A.groundTile(th, 0, 1), A.groundTile(th, 1, 2), A.groundTile(th, 2, 3), A.groundTile(th, 3, 4), A.pathTile(th, 5), A.stoneTile(th, 6), A.waterTile(th, 0), A.woodFloorTile(7), A.sandTile(8), A.groundTile(th, 0, 9)].map((b) => b.toCanvas()));
  return tileCache.get(th.id)!;
}
// índices de tile
const GR = 0, PATH = 4, STONE = 5, WATER = 6, WOOD = 7, SAND = 8;

export class WorldScene extends Phaser.Scene {
  private S = G(); private regionId = 'kasumi'; private compound = true; private MW = 64; private MH = 36;
  private blocked!: Uint8Array; private player!: Actor; private actors: Actor[] = []; private inter: Interact[] = []; private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private overlay!: Phaser.GameObjects.Rectangle; private dirty = true; private unsub: (() => void)[] = []; private lamps: Phaser.GameObjects.Image[] = []; private promptSet = ''; private lastPeriod = -1; private busy = 0; private smoke: Phaser.GameObjects.Image[] = []; private theme!: A.Theme; private facSprites: Phaser.GameObjects.Image[] = [];
  constructor() { super('World'); }
  init(d: { region?: string }) { this.S = G(); this.regionId = d?.region ?? this.S.world.region; this.compound = this.regionId === 'kasumi'; this.actors = []; this.inter = []; this.lamps = []; this.smoke = []; this.facSprites = []; this.promptSet = ''; this.lastPeriod = -1; this.dirty = true; this.busy = 0; }

  create() {
    const S = this.S; const reg = regionById(this.regionId); this.theme = A.THEMES[reg.theme] ?? A.THEMES.village;
    this.MW = this.compound ? 64 : 56; this.MH = this.compound ? 36 : 34; this.blocked = new Uint8Array(this.MW * this.MH);
    ui.mode = 'world'; bus.emit('mode', 'world');
    const tiles = new Uint8Array(this.MW * this.MH); const rng = new RNG(hashStr(this.regionId) ^ S.seed);
    for (let y = 0; y < this.MH; y++) for (let x = 0; x < this.MW; x++) { const n = noise2(x * 0.3, y * 0.3, 7); tiles[y * this.MW + x] = n > 0.7 ? 2 : n < 0.25 ? 1 : n > 0.55 && (x * 7 + y * 3) % 5 === 0 ? 3 : 0; if (this.theme.sand) tiles[y * this.MW + x] = SAND; }
    if (this.compound) this.buildCompound(tiles, rng); else this.buildRegion(tiles, rng);
    // textura do chão
    const key = `ground_${this.regionId}_${S.seed}_${this.compound ? S.sect.architecture : 0}`;
    if (this.textures.exists(key)) this.textures.remove(key);
    const ct = this.textures.createCanvas(key, this.MW * T, this.MH * T)!; const ctx = ct.getContext(); const ts = tileSet(this.theme);
    for (let y = 0; y < this.MH; y++) for (let x = 0; x < this.MW; x++) { const t = tiles[y * this.MW + x]; ctx.drawImage(ts[t <= 3 ? t : t === 9 ? 9 : t], x * T, y * T); }
    ct.refresh(); this.add.image(0, 0, key).setOrigin(0).setDepth(0);
    // jogador
    const { look, held, scab } = resolveLook(S, S.player.look, S.player.equip);
    const sx = this.compound ? 36 * T : this.MW * T / 2, sy = this.compound ? 27 * T : (this.MH - 4) * T;
    this.player = this.mkChar(charKey(this, look, held, scab), sx, sy); this.player.s.setDepth(sy);
    const cam = this.cameras.main; cam.setBounds(0, 0, this.MW * T, this.MH * T); cam.startFollow(this.player.s, true, 0.18, 0.18); cam.roundPixels = true;
    this.overlay = this.add.rectangle(0, 0, W, H, 0xffffff).setOrigin(0).setScrollFactor(0).setDepth(99999).setBlendMode(Phaser.BlendModes.MULTIPLY);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,ENTER') as Record<string, Phaser.Input.Keyboard.Key>;
    this.unsub.push(subscribe(() => { this.dirty = true; }));
    this.events.once('shutdown', () => { this.unsub.forEach((f) => f()); this.unsub = []; bus.emit('prompt', null); });
    const refresh = () => { this.dirty = true; }; this.unsub.push(bus.on('refresh', refresh));
  }

  // ───────── helpers ─────────
  private place(key: string, x: number, y: number, ox = 0.5, oy = 1, depth?: number) { const im = this.add.image(Math.round(x), Math.round(y), key).setOrigin(ox, oy); im.setDepth(depth ?? y); return im; }
  private block(px: number, py: number, w: number, h: number) { for (let y = Math.floor(py / T); y <= Math.floor((py + h - 1) / T); y++) for (let x = Math.floor(px / T); x <= Math.floor((px + w - 1) / T); x++) if (x >= 0 && y >= 0 && x < this.MW && y < this.MH) this.blocked[y * this.MW + x] = 1; }
  private mkChar(key: string, x: number, y: number): Actor { const s = this.add.sprite(x, y, key, frameName('idle', 0, 0)).setOrigin(0.5, 1); return { s, key, dir: 0, t: 0, moving: false, kind: 'char', spd: 0, home: { x, y, r: 0 }, tx: x, ty: y, wait: 0 }; }
  private mkHorse(key: string, x: number, y: number, home: Actor['home']): Actor { const s = this.add.sprite(x, y, key, 'idle0').setOrigin(0.5, 1); return { s, key, dir: 2, t: 0, moving: false, kind: 'horse', spd: 20, home, tx: x, ty: y, wait: 1, fixed: false }; }
  private npc(look: Partial<ReturnType<typeof randomLook>>, x: number, y: number, seed: number, held?: string): Actor {
    const r = new RNG(seed); const l = { ...randomLook(r, r.chance(0.4)), ...look }; const a = this.mkChar(charKey(this, l, held ? { type: held, look: { seed: 1, len: 0.5, curve: 0.5, thick: 0.5, wide: 0.5, tip: 0, steel: 'tamahagane', tone: 0.8, hamon: 1, guard: 0, guardMat: 'iron_scrap', handle: 1, wrap: 'black', lacquer: null, orn: 0, wear: 0, fx: 'none', rough: 0.1, mark: 0, wave: 0, style: 0, wood: 'cedar' } } : null, null), x, y);
    a.s.setDepth(y); this.actors.push(a); return a;
  }
  private wander(a: Actor, r: number, spd = 18) { a.spd = spd; a.home = { x: a.s.x, y: a.s.y, r }; a.wait = Math.random() * 3; }
  private addInter(x: number, y: number, label: string, act: () => void, r = 22) { this.inter.push({ x, y, r, label, act }); }
  private lamp(x: number, y: number) { const g = this.place(prop(this, 'glow_l', () => A.glowSprite(26, [255, 190, 90])), x, y, 0.5, 0.5, 90000).setBlendMode(Phaser.BlendModes.ADD).setVisible(false); this.lamps.push(g); }
  private go(name: string, data: unknown) { bus.emit('scene:go', name, data); }
  private act(n: number) { const r = advancePeriod(this.S, n); commit(); if (r) bus.emit('dayreport', r); this.dirty = true; }
  private startCombat(def: CombatDef) { this.go('Combat', def); }

  // ───────── complexo da seita ─────────
  private buildCompound(tiles: Uint8Array, rng: RNG) {
    const S = this.S; const MW = this.MW; const set = (x: number, y: number, v: number) => { if (x >= 0 && y >= 0 && x < MW && y < this.MH) tiles[y * MW + x] = v; };
    for (let y = 11; y <= 18; y++) for (let x = 22; x <= 42; x++) set(x, y, STONE);
    for (let y = 9; y <= 10; y++) for (let x = 2; x <= 62; x++) set(x, y, PATH);
    for (let y = 30; y <= 31; y++) for (let x = 2; x <= 62; x++) set(x, y, PATH);
    for (let y = 18; y < 36; y++) for (let x = 35; x <= 38; x++) set(x, y, PATH);
    for (let y = 10; y < 12; y++) for (let x = 30; x <= 33; x++) set(x, y, PATH);
    for (let y = 18; y < 22; y++) for (let x = 28; x <= 33; x++) if (y < 21) set(x, y, PATH);
    const arch = ARCH[S.sect.architecture % 4]; const col = { roof: '#' + hexMix(arch.roof, S.sect.colors.primary), wall: arch.wall, accent: arch.accent };
    // lago
    for (let y = 12; y <= 17; y++) for (let x = 4; x <= 11; x++) { const e = Math.hypot((x - 7.5) / 4.2, (y - 14.5) / 3.2); if (e < 1) { set(x, y, WATER); this.block(x * T, y * T, T, T); } }
    for (const f of FACILITIES) {
      const p = FPOS[f.id]; const lv = S.sect.facilities[f.id] ?? 0; const px = p.x * T, py = p.y * T;
      if (lv > 0) {
        const key = `bld_${f.id}_${lv}_${S.sect.architecture}_${S.sect.colors.primary}_${S.sect.emblem.shape}${S.sect.emblem.glyph}${S.sect.emblem.c1}`;
        prop(this, key, () => A.buildingSprite(f.id, lv, col, S.sect.emblem, S.sect.emblem.c1, S.sect.emblem.c2, 3));
        const im = this.add.image(px, py, key).setOrigin(0).setDepth(py + p.h); this.facSprites.push(im);
        if (f.id !== 'field' && f.id !== 'garden') this.block(px, py, p.w, p.h - 10);
        if (f.id === 'forge') { this.lamp(px + p.w / 2, py + p.h - 10); for (let i = 0; i < 3; i++) { const sm = this.add.image(px + p.w - 19, py + 4, prop(this, 'smoke', () => A.smokeSprite())).setDepth(80000).setAlpha(0.6); this.smoke.push(sm); sm.setData('i', i); } }
        if (f.id === 'dojo' || f.id === 'hall' || f.id === 'hq') this.lamp(px + 10, py + p.h - 8);
      } else {
        prop(this, 'plot', () => A.plotSprite(Math.min(p.w, 96), Math.min(p.h - 20, 44)));
        this.add.image(px + 6, py + p.h - 50, 'plot').setOrigin(0).setDepth(py + 5).setAlpha(0.9); this.add.image(px + p.w / 2, py + p.h - 4, prop(this, 'sign', () => A.signSprite())).setOrigin(0.5, 1).setDepth(py + p.h);
      }
      const dx = px + p.w / 2, dy = py + p.h + 8; const [panel, tab] = lv > 0 ? FACT_PANEL[f.id] : ['sect', 'facilities'];
      this.addInter(dx, dy, lv > 0 ? `${f.name} (nv ${lv}) — E: entrar` : `Terreno vazio: ${f.name} — E: construir`, () => bus.emit('panel', panel, tab), 26);
    }
    // mercado / aldeia
    this.place(prop(this, 'stall', () => A.stall(S.sect.colors.primary)), 40 * T, 33 * T); this.block(39 * T, 31 * T, 40, 22);
    const m = this.npc({ outfit: 5, top: '#7a5a2a', accent: '#c9a23a', hair: 0, head: 1 }, 41 * T + 8, 33 * T + 4, 11); m.dir = 0; this.addInter(40 * T + 8, 34 * T + 6, 'Mercador — E: comerciar', () => bus.emit('panel', 'market', 'materials'));
    this.place(prop(this, 'house', () => A.buildingSprite('house', 1, { roof: '#6a4a3a', wall: '#e8dcc0', accent: '#8a3a2a' }, undefined, '#000', '#fff', 2)), 27 * T, 30 * T, 0, 1); this.block(27 * T, 28 * T + 6, 56, 38);
    this.npc({ outfit: 1, top: '#8a5a3a', hair: 7, beard: 0, accent: '#e8c060' }, 29 * T + 8, 31 * T + 12, 12); this.addInter(29 * T + 16, 32 * T + 8, 'Estalagem — E: recrutar discípulos', () => bus.emit('panel', 'disciples', 'recruit'));
    this.place(prop(this, 'signb', () => A.signSprite()), 33 * T, 33 * T); this.addInter(33 * T, 33 * T + 6, 'Quadro de contratos — E: ver', () => bus.emit('panel', 'market', 'contracts'), 20);
    const gate = this.place(prop(this, 'torii', () => A.torii(S.sect.colors.accent === '#c9a23a' ? '#c8402a' : '#c8402a')), 36 * T + 8, 36 * T); gate.setDepth(36 * T);
    this.addInter(36 * T + 8, 35 * T, 'Portão — E: viajar pelo mundo', () => bus.emit('panel', 'map'), 28);
    this.addInter(30 * T, 15 * T, 'Poço da seita — E: dormir e encerrar o dia', () => bus.emit('panel', 'rest'), 20);
    this.place(prop(this, 'well', () => A.well()), 30 * T, 14 * T + 8); this.block(29 * T - 4, 13 * T, 24, 20);
    for (const [bx, by] of [[24, 12], [40, 12]]) { this.place(prop(this, 'bn_' + S.sect.emblem.glyph + S.sect.colors.primary, () => A.bannerPole(S.sect.emblem, S.sect.colors.primary, S.sect.colors.accent)), bx * T, by * T + 28); }
    for (const [lx, ly] of [[22, 19], [42, 19], [22, 11], [42, 11], [34, 20], [37, 20]]) { this.place(prop(this, 'lan', () => A.stoneLantern()), lx * T + 8, ly * T + 8); this.lamp(lx * T + 8, ly * T - 6); this.block(lx * T + 3, ly * T, 10, 10); }
    // vegetação
    const used = (x: number, y: number) => { for (const f of FACILITIES) { const p = FPOS[f.id]; if (x >= p.x - 1 && x <= p.x + p.w / T + 1 && y >= p.y - 1 && y <= p.y + p.h / T + 1) return true; } const t = tiles[y * MW + x]; return t === PATH || t === STONE || t === WATER || (x >= 26 && x <= 44 && y >= 30) || (x >= 3 && x <= 12 && y >= 11 && y <= 18); };
    const kinds = ['sakura', 'pine', 'maple']; const tr = new RNG(S.seed ^ 55);
    for (let y = 0; y < this.MH; y++) for (let x = 0; x < MW; x++) {
      if (used(x, y)) continue; const edge = x < 2 || y < 1 || x > MW - 3 || y > this.MH - 3; const d = edge ? 0.5 : (y < 2 ? 0.25 : 0.045);
      if (tr.next() < d) { const k = y < 3 || edge ? tr.pick(['pine', 'sakura']) : tr.pick(kinds); const key = `tree_${k}_${tr.int(0, 2)}`; prop(this, key, () => A.treeSprite(k, 0, hashStr(key))); this.place(key, x * T + 8, y * T + 16); this.block(x * T + 4, y * T + 8, 8, 8); }
    }
    // cavalos no pasto da estrebaria
    if ((S.sect.facilities.stable ?? 0) > 0) S.horses.slice(0, 6).forEach((h, i) => { const hk = horseKey(this, h, S.items); const a = this.mkHorse(hk, 4 * T + 10 + i * 14, 28 * T + 4 + (i % 2) * 8, { x: 8 * T, y: 29 * T, r: 36 }); a.s.setDepth(a.s.y); this.actors.push(a); });
    // discípulos
    const anchor = (id: string) => { const p = FPOS[id]; return (S.sect.facilities[id] ?? 0) > 0 ? { x: p.x * T + p.w / 2, y: p.y * T + p.h + 14 } : { x: 32 * T, y: 15 * T }; };
    const where: Record<string, string> = { sword: 'dojo', spear: 'dojo', bow: 'field', defense: 'dojo', speed: 'field', body: 'traininghall', riding: 'field', strategy: 'library', teaching: 'library', medicine: 'garden', meditate: 'meditation', smith: 'forge', rest: 'dorm' };
    S.disciples.slice(0, 16).forEach((d, i) => { const an = d.task === 'rest' ? { x: (26 + (i % 8) * 2) * T, y: 15 * T } : anchor(where[d.task] ?? 'dojo'); const { look, held, scab } = resolveLook(S, d.look, d.equip); const a = this.npc({}, an.x + (i % 5) * 9 - 18, an.y, 5); a.s.setTexture(charKey(this, look, held, scab)); a.key = a.s.texture.key; this.wander(a, 28, 16); if (d.injured) a.spd = 6; });
    this.player = undefined as unknown as Actor;
    void rng;
  }

  // ───────── regiões ─────────
  private buildRegion(tiles: Uint8Array, rng: RNG) {
    const S = this.S; const reg = regionById(this.regionId); const th = this.theme; const MW = this.MW, MH = this.MH; const cx = 28; const F = (f: string) => reg.features.includes(f);
    const set = (x: number, y: number, v: number) => { if (x >= 0 && y >= 0 && x < MW && y < MH) tiles[y * MW + x] = v; };
    const nt = (x: number, y: number) => noise2(x * 0.11, y * 0.11, hashStr(this.regionId));
    if (th.id === 'port') for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (y < 7 + nt(x, y) * 4) { set(x, y, WATER); this.blocked[y * MW + x] = 1; }
    if (th.id === 'cn_river') for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (Math.abs(y - (9 + 3 * Math.sin(x * 0.17))) < 2.4) { set(x, y, x >= 26 && x <= 29 ? WOOD : WATER); if (!(x >= 26 && x <= 29)) this.blocked[y * MW + x] = 1; }
    if (th.id === 'castle') for (let y = 2; y <= 12; y++) for (let x = cx - 10; x <= cx + 10; x++) { const edge = y === 2 || y === 12 || x === cx - 10 || x === cx + 10; if (edge && !(y === 12 && Math.abs(x - cx) <= 2)) { set(x, y, WATER); this.blocked[y * MW + x] = 1; } }
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (tiles[y * MW + x] !== WATER && th.id !== 'port' && th.id !== 'cn_desert' && noise2(x * 0.12 + 20, y * 0.12, hashStr(this.regionId) + 9) > 0.76 && Math.hypot(x - cx, y - 17) > 8) { set(x, y, WATER); this.blocked[y * MW + x] = 1; }
    for (let y = 14; y <= 20; y++) for (let x = 22; x <= 33; x++) if (tiles[y * MW + x] !== WATER) set(x, y, STONE);
    for (let y = 17; y <= 18; y++) for (let x = 6; x <= 50; x++) if (tiles[y * MW + x] !== WATER) set(x, y, PATH);
    for (let y = 18; y < MH; y++) for (let x = 27; x <= 28; x++) set(x, y, PATH);
    for (let y = 6; y < 14; y++) for (let x = 27; x <= 28; x++) if (tiles[y * MW + x] !== WATER || th.id === 'port') set(x, y, th.id === 'port' ? WOOD : PATH);
    if (th.id === 'port') for (let y = 6; y < 11; y++) for (let x = 25; x <= 30; x++) { set(x, y, WOOD); this.blocked[y * MW + x] = 0; }
    // decoração de vegetação
    const tr = new RNG(S.seed ^ hashStr(this.regionId)); const dens = ({ forest: 0.2, mountain: 0.1, plains: 0.015, port: 0.02, cn_desert: 0.012, cn_mountain: 0.12, temple: 0.07, city: 0.04, cn_city: 0.05, castle: 0.05, cn_river: 0.06 } as Record<string, number>)[th.id] ?? 0.06;
    const near = (x: number, y: number) => Math.abs(x - cx) < 9 && y > 12 && y < 22 || (x >= 26 && x <= 29 && y > 17);
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const t = tiles[y * MW + x]; if (t === PATH || t === STONE || t === WATER || t === WOOD || near(x, y)) continue; const edge = x < 2 || y < 1 || x > MW - 3 || y > MH - 2; const d = edge ? Math.min(0.7, dens * 5 + 0.2) : dens;
      if (th.id === 'castle' && y > 1 && y < 13 && Math.abs(x - cx) < 11) continue; if (th.id === 'port' && y < 14 && !edge) continue;
      if (tr.next() < d) {
        const rock = th.id === 'mountain' || th.id === 'cn_mountain' ? tr.chance(0.5) : tr.chance(0.12);
        if (rock) { const sz = tr.pick([16, 20, 24]); const key = `rock_${th.id}_${sz}_${tr.int(0, 2)}`; prop(this, key, () => A.rockSprite(th, sz, hashStr(key))); this.place(key, x * T + 8, y * T + 16); this.block(x * T + 2, y * T + 6, 12, 10); }
        else { const k = tr.chance(0.7) ? th.tree : th.tree2; const key = `tree_${k}_${tr.int(0, 2)}`; prop(this, key, () => A.treeSprite(k, 0, hashStr(key))); this.place(key, x * T + 8, y * T + 16); this.block(x * T + 4, y * T + 8, 8, 8); }
      } else if (tr.chance(0.02)) { prop(this, 'bush_' + th.id, () => A.bushSprite(th, 3)); this.place('bush_' + th.id, x * T + 8, y * T + 14); }
    }
    // estruturas
    const pal = { roof: th.id.startsWith('cn') ? '#a83a2a' : '#4a4a58', wall: '#e8dcc0', accent: '#8a3a2a' };
    const house = (hx: number, hy: number, r?: string) => { const key = 'house_' + th.id + (r ?? ''); prop(this, key, () => A.buildingSprite('house', 1, { ...pal, roof: r ?? pal.roof }, undefined, '#000', '#fff', 2)); this.place(key, hx * T, hy * T + 52, 0, 1); this.block(hx * T, hy * T + 14, 56, 36); };
    if (th.id === 'castle' || (F('court') && !th.id.includes('city'))) { prop(this, 'castle', () => A.buildingSprite('castle', 1, { roof: '#2e3f7a', wall: '#ece8dc', accent: '#a8322c' })); this.place('castle', cx * T, 11 * T + 8); this.block(cx * T - 48, 4 * T, 96, 100); }
    if (th.id === 'temple' || th.id === 'cn_mountain') { prop(this, 'pagoda', () => A.buildingSprite('pagoda', 2, { roof: '#a83a2a', wall: '#e8dcc0', accent: '#8a3a2a' })); this.place('pagoda', (cx - 8) * T, 12 * T); this.block((cx - 8) * T - 30, 4 * T, 60, 130); }
    if (th.id === 'city' || th.id === 'cn_city' || th.id === 'port') { house(cx - 14, 12); house(cx + 8, 12); house(cx - 14, 22); house(cx + 8, 22); if (th.id !== 'port') house(cx + 14, 17); }
    if (F('market')) { this.place(prop(this, 'stall', () => A.stall('#a8322c')), (cx - 7) * T, 17 * T); this.block((cx - 8) * T, 15 * T, 36, 18); const m = this.npc({ outfit: 5, top: '#7a5a2a', accent: '#c9a23a', head: 1 }, (cx - 7) * T + 4, 18 * T + 6, 21); m.s.setDepth(m.s.y); this.addInter((cx - 7) * T + 4, 19 * T + 6, `Mercador de ${reg.name} — E: comerciar`, () => bus.emit('panel', 'market', 'materials')); }
    if (F('board') || F('military')) { this.place(prop(this, 'signb', () => A.signSprite()), (cx + 4) * T, 16 * T); this.addInter((cx + 4) * T, 17 * T + 4, 'Quadro de contratos — E: ver', () => bus.emit('panel', 'market', 'contracts'), 20); }
    if (F('tavern')) { const o = this.npc({ outfit: 1, top: '#8a5a3a', hair: 7, accent: '#e8c060' }, (cx + 7) * T, 17 * T + 10, 22); this.wander(o, 12); this.addInter((cx + 7) * T, 18 * T + 6, 'Estalagem — E: recrutar discípulos', () => bus.emit('panel', 'disciples', 'recruit')); }
    if (F('tournament')) { this.place(prop(this, 'tbanner', () => A.bannerPole({ shape: 2, glyph: 2, c1: '#a8322c', c2: '#f0e0b0' }, '#a8322c', '#f0e0b0')), (cx + 11) * T, 19 * T + 28); const o = this.npc({ outfit: 5, top: '#7a2a2a', accent: '#c9a23a', head: 4 }, (cx + 12) * T, 20 * T + 8, 23); void o; this.addInter((cx + 12) * T, 21 * T + 4, 'Organizador do torneio — E: participar', () => bus.emit('panel', 'map', 'region')); }
    if (F('master')) { const o = this.npc({ outfit: 3, top: '#d88a2a', hair: 3, hairColor: 4, beard: 4, head: 0 }, (cx - 11) * T, 22 * T, 24); this.addInter((cx - 11) * T, 23 * T, 'Mestre itinerante — E: conversar', () => { const S2 = this.S; if (Number(S2.flags['ev_last_master'] ?? -99) < S2.day - 6) { S2.flags['ev_last_master'] = S2.day; S2.pendingEvent = 'master'; commit(); bus.emit('event'); } else toast('O mestre medita em silêncio. Volte outro dia.', 'info'); }); void o; }
    if (F('shrine')) { this.place(prop(this, 'torii_s', () => A.torii('#c8402a')), (cx + 11) * T, 25 * T); this.addInter((cx + 11) * T, 25 * T - 2, 'Santuário — E: meditar', () => bus.emit('panel', 'character', 'cultivation'), 26); }
    if (F('port')) { this.place(prop(this, 'boat', () => A.boat()), (cx - 3) * T, 5 * T + 8); const o = this.npc({ outfit: 2, accent: '#2a5a8a', head: 1, beard: 3 }, cx * T + 8, 9 * T, 25); this.addInter(cx * T + 8, 10 * T, 'Capitão do porto — E: viajar (mapa)', () => bus.emit('panel', 'map'), 24); void o; }
    if (F('horses')) { const o = this.npc({ outfit: 4, top: '#6a5a48', head: 2, beard: 2 }, (cx - 12) * T, 24 * T, 26); this.addInter((cx - 12) * T, 25 * T, 'Comerciante de cavalos — E: ver', () => bus.emit('panel', 'stable', 'market')); void o; for (let i = 0; i < 2; i++) { const hh = marketHorsePreview(this, S, this.regionId, i); const a = this.mkHorse(hh, (cx - 14 + i * 2) * T, 26 * T, { x: (cx - 13) * T, y: 26 * T, r: 24 }); this.actors.push(a); } }
    if (F('ruins')) for (let i = 0; i < 2; i++) { const px = i ? 46 * T : 8 * T, py = (i ? 8 : 26) * T; const kk = `${this.regionId}_${i}`; this.place(prop(this, 'ruin', () => A.crate()), px, py); this.block(px - 8, py - 12, 16, 12); this.addInter(px, py + 6, 'Ruínas antigas — E: explorar (1 período)', () => this.explore(kk), 22); }
    const nodes = F('mine') ? 4 : 3; const rn = new RNG(S.seed ^ 777 ^ hashStr(this.regionId));
    for (let i = 0; i < nodes; i++) { let x = 0, y = 0, t = 0; do { x = rn.int(4, MW - 5); y = rn.int(4, MH - 5); t++; } while ((this.blocked[y * MW + x] || tiles[y * MW + x] === WATER || tiles[y * MW + x] === PATH || tiles[y * MW + x] === STONE || near(x, y)) && t < 80); const mine = F('mine') && i < 2; const key = mine ? 'ore_' + th.id : 'herbn_' + th.id; prop(this, key, () => (mine ? A.rockSprite({ ...th, snow: false, rock: ['#7a6a5a', '#c8a860', '#4a3a2a'] }, 18, 5) : A.herbBed())); this.place(key, x * T + 8, y * T + 14); this.block(x * T + 2, y * T + 6, 12, 8); const nm = i; this.addInter(x * T + 8, y * T + 20, mine ? 'Veio de minério — E: minerar (1 período)' : 'Recursos locais — E: coletar (1 período)', () => this.gather(mine, nm), 20); }
    this.place(prop(this, 'signx', () => A.signSprite()), cx * T + 16, (MH - 2) * T); this.addInter(cx * T + 8, (MH - 1) * T, 'Estrada — E: viajar (mapa)', () => bus.emit('panel', 'map'), 30);
    for (let i = 0; i < 3; i++) { const v = this.npc({}, (cx - 6 + i * 6) * T, 21 * T, 100 + i); this.wander(v, 40, 14); }
    // patrulhas inimigas
    if (reg.danger >= 2 && S.flags['patrol_' + this.regionId] !== S.day) {
      const n = 1 + (reg.danger >= 4 ? 1 : 0); for (let i = 0; i < n; i++) { const id = rn.pick(reg.enemies); const e = ENEMIES[id]; const a = this.npc({ ...e.look }, (i ? 8 : 48) * T, (i ? 28 : 9) * T, 300 + i, e.held); a.enemy = id; this.wander(a, 60, 16); a.s.setTint(0xffd0d0); }
    }
    for (let i = 0; i < 4; i++) this.lamp((cx - 9 + i * 6) * T, 15 * T);
  }

  // ───────── ações de exploração ─────────
  private gather(mine: boolean, i: number) {
    const S = this.S; const reg = regionById(this.regionId); const kk = `node_${this.regionId}_${i}`; if (S.flags[kk] === S.day) { toast('Já explorado hoje.', 'info'); return; }
    if (S.period >= 3 && false) return; S.flags[kk] = S.day;
    const pool = mine ? reg.resource.filter((m) => MATERIALS[m].kind === 'metal').concat(['iron_scrap']) : reg.resource.filter((m) => MATERIALS[m].kind !== 'metal').concat(['herb', 'charcoal']);
    const r = new RNG(S.day * 91 + i + S.seed); const m = r.pick(pool); const q = Math.min(r.int(1, 3) + (mine ? 0 : 1), storageCap(S) - storageUsed(S));
    if (q <= 0) { toast('Depósito cheio!', 'bad'); return; }
    S.materials[m] = (S.materials[m] ?? 0) + q; toast(`Coletou ${q}× ${MATERIALS[m].name}.`, 'good'); this.act(1);
    if (Math.random() < 0.1 * reg.danger && reg.enemies.length) this.startCombat({ ctx: 'ambush', region: this.regionId, enemies: [r.pick(reg.enemies), r.pick(reg.enemies)], title: 'Emboscada', allies: [], reward: 8, danger: reg.danger });
  }
  private explore(kk: string) {
    const S = this.S; const reg = regionById(this.regionId); const fk = 'poi_' + kk; if (Number(S.flags[fk] ?? -99) > S.day - 10) { toast('Você já vasculhou estas ruínas recentemente.', 'info'); return; }
    S.flags[fk] = S.day; const r = new RNG(S.day * 7 + hashStr(kk) + S.seed); const roll = r.next();
    if (roll < 0.05 && S.fame >= 30) { const ids = Object.keys({ kusanagi: 1, murasame: 1, tsukinoshita: 1, raijin: 1 }).filter((id) => !S.items.some((i) => i.legend === id)); if (ids.length) { const it = makeLegend(S, r.pick(ids)); S.items.push(it); S.stats.legends++; S.fame += 25; toast(`ARMA LENDÁRIA ENCONTRADA: ${it.name}!`, 'good'); this.act(1); return; } }
    if (roll < 0.28) { const un = RECIPES.filter((x) => !S.recipes.includes(x.id)); if (un.length) { const x = r.pick(un); S.recipes.push(x.id); toast(`Pergaminho antigo: receita de ${x.name}!`, 'good'); this.act(1); return; } }
    if (roll < 0.6) { const pool = reg.sells.filter((m) => MATERIALS[m].tier >= 3); const m = r.pick(pool.length ? pool : reg.sells); const q = Math.min(r.int(1, 3), storageCap(S) - storageUsed(S)); S.materials[m] = (S.materials[m] ?? 0) + q; toast(`Entre os escombros: ${q}× ${MATERIALS[m].name}.`, 'good'); this.act(1); return; }
    if (roll < 0.75) { const g = r.int(40, 120) * reg.danger; S.gold += g; toast(`Um cofre esquecido: +${g} ryō.`, 'good'); this.act(1); return; }
    toast('Guardiões acordam entre as ruínas!', 'bad'); this.act(1); this.startCombat({ ctx: 'ambush', region: this.regionId, enemies: [r.pick(reg.enemies), r.pick(reg.enemies), r.pick(reg.enemies)], title: 'Guardiões das Ruínas', allies: [], reward: 40 * reg.danger, danger: reg.danger });
  }

  // ───────── loop ─────────
  update(_t: number, dtMs: number) {
    const dt = Math.min(0.05, dtMs / 1000); const S = this.S;
    const kb = this.input.keyboard!; kb.enabled = !ui.blocking; if (this.dirty) this.refreshState();
    if (this.lastPeriod !== S.period) { this.lastPeriod = S.period; this.overlay.fillColor = TINT[S.period] ?? 0xffffff; const night = S.period >= 2; this.lamps.forEach((l) => l.setVisible(night).setAlpha(S.period === 3 ? 0.95 : 0.6)); }
    if (this.theme.mist && this.compound === false) { /* névoa */ }
    // movimento
    const p = this.player; let vx = 0, vy = 0;
    if (!ui.blocking) { const k = this.keys; if (k.A.isDown || k.LEFT.isDown) vx -= 1; if (k.D.isDown || k.RIGHT.isDown) vx += 1; if (k.W.isDown || k.UP.isDown) vy -= 1; if (k.S.isDown || k.DOWN.isDown) vy += 1; }
    if (vx || vy) { const l = Math.hypot(vx, vy); vx = (vx / l) * 76 * dt; vy = (vy / l) * 76 * dt; p.moving = true; p.dir = Math.abs(vx) > Math.abs(vy) ? 2 : vy < 0 ? 1 : 0; if (vx) p.s.setFlipX(vx < 0); } else p.moving = false;
    this.tryMove(p.s, vx, vy);
    p.s.setDepth(p.s.y);
    this.animate(p, dt);
    // atores
    for (const a of this.actors) {
      if (a.spd > 0) {
        if (a.wait > 0) { a.wait -= dt; a.moving = false; if (a.wait <= 0) { const ang = Math.random() * 6.28, rr = Math.random() * a.home.r; a.tx = a.home.x + Math.cos(ang) * rr; a.ty = a.home.y + Math.sin(ang) * rr * 0.6; } }
        else { const dx = a.tx - a.s.x, dy = a.ty - a.s.y; const d = Math.hypot(dx, dy); if (d < 2) { a.wait = 1 + Math.random() * 4; a.moving = false; } else { a.moving = true; const mx = (dx / d) * a.spd * dt, my = (dy / d) * a.spd * dt; const ox = a.s.x, oy = a.s.y; this.tryMove(a.s, mx, my); if (Math.abs(a.s.x - ox) + Math.abs(a.s.y - oy) < 0.01) a.wait = 0.5; a.dir = Math.abs(dx) > Math.abs(dy) ? 2 : dy < 0 ? 1 : 0; if (a.kind === 'horse') a.dir = 2; a.s.setFlipX(dx < 0); } }
      }
      a.s.setDepth(a.s.y); this.animate(a, dt);
      if (a.enemy && !ui.blocking && Math.hypot(a.s.x - p.s.x, a.s.y - p.s.y) < 16 && this.busy <= 0) { this.busy = 99; S.flags['patrol_' + this.regionId] = S.day; const reg = regionById(this.regionId); const n = 1 + Math.floor(Math.random() * 2); this.startCombat({ ctx: 'patrol', region: this.regionId, enemies: [a.enemy, ...Array.from({ length: n }, () => reg.enemies[Math.floor(Math.random() * reg.enemies.length)])], title: 'Patrulha Hostil', allies: S.disciples.filter((d) => d.task === 'ally' && !d.injured).map((d) => d.id).slice(0, 2), reward: 10 * reg.danger, danger: reg.danger }); }
    }
    // fumaça e luz
    this.smoke.forEach((s) => { const i = s.getData('i') as number; const t = ((this.time.now / 1400) + i / 3) % 1; s.setPosition(s.x, s.y); s.y = s.y - 0; const base = s.getData('by') ?? (s.setData('by', s.y), s.y); s.setY((base as number) - t * 26).setX(s.x + Math.sin(this.time.now / 500 + i) * 0.1).setAlpha(0.7 * (1 - t)).setScale(0.6 + t * 0.9); });
    if (this.lamps.length && S.period >= 2) this.lamps.forEach((l, i) => l.setScale(1 + Math.sin(this.time.now / 260 + i) * 0.05));
    // interação
    let best: Interact | null = null, bd = 1e9; if (!ui.blocking) for (const it of this.inter) { const d = Math.hypot(it.x - p.s.x, it.y - p.s.y); if (d < it.r && d < bd) { best = it; bd = d; } }
    const label = best?.label ?? ''; if (label !== this.promptSet) { this.promptSet = label; bus.emit('prompt', label || null); }
    if (best && !ui.blocking && (Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE) || Phaser.Input.Keyboard.JustDown(this.keys.ENTER))) best.act();
  }
  private refreshState() {
    this.dirty = false; const S = this.S; const { look, held, scab } = resolveLook(S, S.player.look, S.player.equip); const k = charKey(this, look, held, scab);
    if (k !== this.player.key) { this.player.key = k; this.player.s.setTexture(k); }
    if (this.compound) {
      // sincroniza a tarefa dos discípulos? (posições só mudam ao reentrar na cena)
    }
  }
  private tryMove(s: Phaser.GameObjects.Sprite, vx: number, vy: number) {
    const hit = (x: number, y: number) => { for (const [ox, oy] of [[-5, 0], [5, 0], [-5, -5], [5, -5]]) { const tx = Math.floor((x + ox) / T), ty = Math.floor((y + oy) / T); if (tx < 0 || ty < 0 || tx >= this.MW || ty >= this.MH || this.blocked[ty * this.MW + tx]) return true; } return false; };
    if (vx && !hit(s.x + vx, s.y)) s.x += vx; if (vy && !hit(s.x, s.y + vy)) s.y += vy; s.x = Math.round(s.x * 4) / 4; s.y = Math.round(s.y * 4) / 4;
  }
  private animate(a: Actor, dt: number) {
    a.t += dt;
    if (a.kind === 'char') { const f = a.moving ? Math.floor(a.t / 0.13) % 4 : Math.floor(a.t / 0.55) % 2; a.s.setFrame(frameName(a.moving ? 'walk' : 'idle', f, a.dir)); }
    else { const f = a.moving ? Math.floor(a.t / 0.16) % 4 : Math.floor(a.t / 0.9) % 2; a.s.setFrame(a.moving ? `walk${f}` : `idle${f}`); }
  }
}
function hexMix(a: string, b: string): string { const m = mix(hex(a), hex(b), 0.3); return m.map((v) => v.toString(16).padStart(2, '0')).join(''); }
function marketHorsePreview(scene: Phaser.Scene, S: ReturnType<typeof G>, region: string, i: number): string {
  const r = new RNG(hashStr(region) + i * 9); const breed = regionById(region).breeds[0] ?? 'kiso';
  return horseKey(scene, { id: 'x' + i, name: 'x', breed, female: false, born: 0, coat: r.pick(['bay', 'chestnut', 'grey', 'black', 'palomino']), mane: 'black', marks: r.int(0, 3), seed: r.int(1, 999), stats: { stamina: 5, speed: 5, carry: 5, combat: 5, discipline: 5, temper: 5 }, potential: 50, task: 'rest', history: [] }, S.items);
}
void hash2; void addBuf; void generateDisciple;
