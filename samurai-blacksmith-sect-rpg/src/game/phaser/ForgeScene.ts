import Phaser from 'phaser';
import { G, commit, toast } from '../state';
import { bus, ui, W, H } from './bus';
import { prop } from './textures';
import { renderGear } from '../art/gearArt';
import { anvilProp } from '../art/worldArt';
import { heatColor } from '../art/weaponArt';
import { STEP_INFO, recipeById } from '../core/data';
import type { CraftSel, ForgeJob, StepId, Look, Item } from '../core/types';
import { autoScores, craftItem, hasTech, playerCtx, previewLook, STEP_ORDER } from '../systems/crafting';
import { advancePeriod } from '../systems/day';
import { RNG, clamp } from '../core/rng';

type Phase = 'intro' | 'play' | 'result' | 'final';
interface Spark { x: number; y: number; vx: number; vy: number; life: number }

export class ForgeScene extends Phaser.Scene {
  private job!: ForgeJob; private steps: StepId[] = []; private idx = 0; private phase: Phase = 'intro'; private pt = 0; private scores: Partial<Record<StepId, number>> = {}; private medium: 'water' | 'oil' | 'warm' = 'oil';
  private g!: Phaser.GameObjects.Graphics; private fg!: Phaser.GameObjects.Graphics; private pic!: Phaser.GameObjects.Image; private look!: Look; private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private s: Record<string, number> = {}; private sparks: Spark[] = []; private shake = 0; private rating = ''; private heatShown = 0; private stageShown: 'billet' | 'blade' | 'done' = 'billet'; private item: Item | null = null; private unsub: (() => void)[] = []; private seq: string[] = []; private sp = 0; private lastKey = ''; private done = false;
  constructor() { super('Forge'); }
  init(job: ForgeJob) { this.job = job; this.idx = 0; this.phase = 'intro'; this.pt = 0; this.scores = {}; this.medium = 'oil'; this.sparks = []; this.done = false; this.item = null; this.s = {}; }

  create() {
    const S = G(); ui.mode = 'forge'; bus.emit('mode', 'forge'); bus.emit('prompt', null);
    const r = recipeById(this.job.sel.recipe); this.steps = r.steps; this.look = previewLook(S, this.job.sel);
    this.drawBackground(); this.g = this.add.graphics().setDepth(5); this.fg = this.add.graphics().setDepth(20);
    prop(this, 'anvilp', () => anvilProp());
    this.add.image(W / 2, 168, 'anvilp').setScale(5, 2.2).setDepth(1).setOrigin(0.5, 1);
    this.pic = this.add.image(W / 2, 112, '__DEFAULT').setDepth(4); this.keys = this.input.keyboard!.addKeys('SPACE,A,D,LEFT,RIGHT,UP,DOWN,ONE,TWO,THREE,ESC') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.enabled = true; ui.blocking = false;
    this.unsub.push(bus.on('forge:auto', () => this.autoFinish())); this.unsub.push(bus.on('forge:medium', (m: 'water' | 'oil' | 'warm') => { if (this.steps[this.idx] === 'quench' && this.s.picked !== 1) { this.medium = m; this.s.picked = 1; this.s.temp = 1; this.emitStep(); } }));
    this.events.once('shutdown', () => { this.unsub.forEach((f) => f()); this.unsub = []; });
    this.setStage('billet', 0.1); this.emitStep(); this.pic.setScale(2);
  }
  private emitStep() { const id = this.steps[this.idx]; bus.emit('forge:step', { index: this.idx, total: this.steps.length, id, name: id ? STEP_INFO[id].name : 'Concluído', hint: id ? STEP_INFO[id].hint : '', phase: this.phase, rating: this.rating, scores: this.steps.map((s) => Math.round((this.scores[s] ?? -1) * 100)), medium: this.medium, pickMedium: id === 'quench' && this.s.picked !== 1 && this.phase === 'play' }); }

  private drawBackground() {
    const b = this.add.graphics().setDepth(0);
    b.fillStyle(0x2a1e1a); b.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 24) { b.fillStyle(x % 48 ? 0x3a2a22 : 0x34261f); b.fillRect(x, 0, 23, 170); b.fillStyle(0x24180f); b.fillRect(x + 23, 0, 1, 170); }
    b.fillStyle(0x5a4030); b.fillRect(0, 170, W, 100); for (let y = 170; y < H; y += 12) { b.fillStyle(0x4a3326); b.fillRect(0, y, W, 1); } for (let x = 0; x < W; x += 36) { b.fillStyle(0x4a3326); b.fillRect(x, 170, 1, 100); }
    b.fillStyle(0x6a6a74); b.fillRect(14, 70, 78, 100); b.fillStyle(0x4a4a56); b.fillRect(14, 70, 78, 6); b.fillRect(14, 166, 78, 4); for (let i = 0; i < 18; i++) { b.fillStyle(i % 2 ? 0x5a5a66 : 0x7a7a86); b.fillRect(18 + (i % 6) * 12, 82 + Math.floor(i / 6) * 22, 10, 8); }
    b.fillStyle(0x16100e); b.fillRect(30, 112, 46, 40);
    b.fillStyle(0x6a4a30); b.fillRect(W - 116, 40, 100, 6); for (let i = 0; i < 5; i++) { b.fillStyle(0x9a9aa8); b.fillRect(W - 108 + i * 18, 46, 3, 30 + (i % 2) * 8); b.fillStyle(0x6a4a30); b.fillRect(W - 110 + i * 18, 44, 7, 4); }
    b.fillStyle(0x8a3a2a); b.fillRect(W / 2 - 60, 16, 120, 6); b.fillStyle(0xc9a23a); b.fillRect(W / 2 - 60, 16, 120, 1);
    b.fillStyle(0x1a1410, 0.35); b.fillRect(0, 0, W, H);
  }
  private makePic(stage: 'billet' | 'blade' | 'done', heat: number): string {
    const r = recipeById(this.job.sel.recipe); const key = `fp_${this.look.seed}_${r.id}_${stage}_${Math.round(heat * 20)}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, renderGear(this.look, r.id, r.kind, { size: 64, stage, heat, sheath: false }).toCanvas());
    return key;
  }
  private setStage(stage: 'billet' | 'blade' | 'done', heat: number) { this.stageShown = stage; this.heatShown = heat; const r = recipeById(this.job.sel.recipe); if (r.kind === 'weapon' || r.kind === 'tool') { this.pic.setTexture(this.makePic(stage, heat)); this.pic.setAlpha(1); } else { this.pic.setTexture(this.makePic('done', 0)); this.pic.setAlpha(0.25 + 0.7 * (this.idx / Math.max(1, this.steps.length))); } }

  private boom(x: number, y: number, n = 10) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, sp = 30 + Math.random() * 90; this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.5 + Math.random() * 0.4 }); } }
  private startStep() {
    const id = this.steps[this.idx]; const S = G(); this.s = {}; this.sp = 0; this.seq = [];
    if (id === 'heat') { this.s = { t: 0.15, inB: 0, time: 0, over: 0 }; }
    if (id === 'hammer') { this.s = { n: 0, ring: 0, acc: 0, wait: 0.5, speed: hasTech(S, 'f_rhythm') ? 0.78 : 1.0 }; this.s.ring = 1; }
    if (id === 'shape') { this.s = { x: W / 2, time: 0, inZ: 0, zx: W / 2, ptr: this.input.activePointer.x }; }
    if (id === 'quench') { this.s = { picked: 0, temp: 1, tmin: 0 }; }
    if (id === 'sharpen') { this.s = { beat: 0, time: 0, good: 0, n: 0, last: 0, total: 12, lastAlt: 0 }; }
    if (id === 'polish') { this.s = { shine: 0, fr: 0, time: 0, over: 0 }; }
    if (id === 'assemble') { const r = new RNG(Math.floor(Math.random() * 1e9)); this.seq = Array.from({ length: 5 }, () => r.pick(['UP', 'DOWN', 'LEFT', 'RIGHT'])); this.s = { time: 0 }; this.sp = 0; }
  }
  private finishStep(score: number) {
    const id = this.steps[this.idx]; this.scores[id] = clamp(score, 0, 1); this.phase = 'result'; this.pt = 0;
    this.rating = score >= 0.9 ? 'Perfeito!' : score >= 0.72 ? 'Excelente' : score >= 0.5 ? 'Bom' : score >= 0.3 ? 'Regular' : 'Fraco'; this.emitStep();
    if (score >= 0.5) { this.boom(W / 2, 112, 18); } else this.shake = 4;
  }
  private nextStep() {
    this.idx++; this.phase = 'intro'; this.pt = 0;
    const id = this.steps[this.idx]; if (!id) { this.finalize(); return; }
    const prog = this.steps.indexOf(id);
    if (id === 'quench' || id === 'sharpen' || id === 'shape') this.setStage('blade', id === 'quench' ? 0.9 : 0.1);
    if (id === 'polish' || id === 'assemble') this.setStage('blade', 0.0);
    if (id === 'hammer') this.setStage('billet', 0.7);
    void prog; this.emitStep();
  }
  private autoFinish() {
    if (this.done) return; const S = G(); const ctx = playerCtx(S, 1); const sc = autoScores(ctx, new RNG(Math.floor(Math.random() * 1e9)), this.steps);
    for (const s of this.steps) if (this.scores[s] === undefined) this.scores[s] = sc[s]; this.idx = this.steps.length; this.finalize();
  }
  private finalize() {
    if (this.done) return; this.done = true; const S = G(); this.phase = 'final';
    const { item, notes } = craftItem(S, this.job.sel as CraftSel, this.scores, this.medium); this.item = item; const r = advancePeriod(S, 1); commit();
    this.setStage('done', 0); this.pic.setTexture(this.makePic('done', 0)); this.pic.setAlpha(1);
    const key = `fin_${item.id}`; this.textures.addCanvas(key, renderGear(item.look, item.type, item.kind, { size: 64, sheath: true }).toCanvas()); this.pic.setTexture(key).setScale(3).setY(104);
    this.boom(W / 2, 100, 50); bus.emit('forge:done', { item, notes, report: r }); toast(`${item.name} — qualidade ${Math.round(item.stats.quality)}`, 'good'); this.emitStep();
  }

  update(_t: number, dtMs: number) {
    const dt = Math.min(0.05, dtMs / 1000); const k = this.keys; const JD = Phaser.Input.Keyboard.JustDown; this.pt += dt;
    if (Phaser.Input.Keyboard.JustDown(k.ESC) && !this.done) this.autoFinish();
    const g = this.g; g.clear(); const fg = this.fg; fg.clear();
    // fornalha animada
    for (let i = 0; i < 14; i++) { const x = 32 + (i * 3.2) % 42, h = 8 + Math.sin(this.time.now / 90 + i * 1.7) * 5 + (i % 3) * 3; fg.fillStyle(i % 3 === 0 ? 0xffd070 : i % 3 === 1 ? 0xff8a30 : 0xd04a20); fg.fillRect(Math.round(x), 150 - Math.round(h), 3, Math.round(h)); }
    fg.fillStyle(0xff8a30, 0.12); fg.fillCircle(52, 140, 70);
    const id = this.steps[this.idx]; const S = G();
    if (this.phase === 'final') { this.drawSparks(dt); this.pic.setY(104 + Math.sin(this.time.now / 400) * 2); return; }
    if (this.phase === 'intro') { if (this.pt === dt) this.emitStep(); if (this.pt > 0.9) { this.phase = 'play'; this.pt = 0; this.startStep(); this.emitStep(); } this.drawSparks(dt); this.cursorOff(); return; }
    if (this.phase === 'result') { if (this.pt > 0.95) this.nextStep(); this.drawSparks(dt); return; }
    const s = this.s; const barY = 214;
    // ───── minijogos ─────
    if (id === 'heat') {
      const band = 0.09 + (hasTech(S, 'f_sense') ? 0.045 : 0); const c = 0.72; s.time += dt;
      if (k.SPACE.isDown) s.t += 0.5 * dt; else s.t -= 0.26 * dt; s.t = clamp(s.t, 0, 1);
      const inB = Math.abs(s.t - c) < band; if (inB) s.inB += dt; if (s.t > 0.93) s.over += dt;
      if (Math.round(s.t * 20) !== Math.round(this.heatShown * 20)) this.setStage('billet', s.t);
      // medidor
      g.fillStyle(0x1a1410); g.fillRect(W - 60, 60, 20, 130); g.fillStyle(0xc9a23a, 0.45); g.fillRect(W - 60, 190 - (c + band) * 130, 20, band * 2 * 130);
      const col = heatColor(s.t); g.fillStyle(Phaser.Display.Color.GetColor(col[0], col[1], col[2])); g.fillRect(W - 58, 190 - s.t * 130, 16, s.t * 130); g.lineStyle(1, 0xffffff); g.strokeRect(W - 60, 60, 20, 130);
      this.bar(g, barY, s.inB / 3, 0xffb040);
      if (s.inB >= 3 || s.time > 11) this.finishStep(clamp(s.inB / 3 - s.over * 0.12, 0, 1) * (s.time > 11 ? 0.9 : 1) + (s.inB >= 3 ? 0 : 0));
    }
    if (id === 'hammer') {
      if (s.wait > 0) { s.wait -= dt; } else { s.ring -= dt / (1.15 / s.speed); }
      const R = 10 + s.ring * 44; const cx = W / 2, cy = 112;
      g.lineStyle(2, 0xffe08a); g.strokeCircle(cx, cy, 10); g.lineStyle(2, 0xff7a30, 0.9); g.strokeCircle(cx, cy, Math.max(2, R));
      if (s.wait <= 0 && (JD(k.SPACE) || s.ring <= -0.1)) {
        const err = Math.abs(R - 10); const win = 11 * (hasTech(S, 'f_rhythm') ? 1.25 : 1); const acc = s.ring <= -0.1 ? 0 : clamp(1 - err / win, 0, 1); s.acc += acc; s.n++; this.boom(cx, cy, 6 + Math.round(acc * 14)); this.shake = 2 + acc * 3; s.ring = 1; s.wait = 0.25;
        s.hit = acc; if (s.n === 3) this.setStage('billet', 0.55); if (s.n === 6) this.setStage('billet', 0.35);
        if (s.n >= 6) this.finishStep(s.acc / 6);
      }
      this.bar(g, barY, s.n / 6, 0xe8e0d0);
      // martelo
      const hy = s.wait > 0.1 ? -20 : 0; g.fillStyle(0x7a5a38); g.fillRect(cx + 20, 60 + hy, 4, 40); g.fillStyle(0x9a9aa8); g.fillRect(cx + 12, 54 + hy, 20, 10);
    }
    if (id === 'shape') {
      s.time += dt; const T = 7.5; const px = this.input.activePointer.x; if (Math.abs(px - s.ptr) > 1) { s.x = px; s.ptr = px; }
      if (k.LEFT.isDown || k.A.isDown) s.x -= 130 * dt; if (k.RIGHT.isDown || k.D.isDown) s.x += 130 * dt; s.x = clamp(s.x, 40, W - 40);
      const zw = 66; s.zx = W / 2 + Math.sin(s.time * 1.3) * 120 + Math.sin(s.time * 2.9 + 1) * 40; const inZ = Math.abs(s.x - s.zx) < zw / 2; if (inZ) s.inZ += dt;
      g.fillStyle(0x1a1410); g.fillRect(30, barY - 8, W - 60, 22); g.fillStyle(inZ ? 0x7ad07a : 0xc9a23a, 0.7); g.fillRect(s.zx - zw / 2, barY - 8, zw, 22); g.fillStyle(0xffffff); g.fillRect(Math.round(s.x) - 1, barY - 12, 3, 30);
      if (inZ && Math.random() < 0.3) this.boom(W / 2 + (Math.random() - 0.5) * 40, 112, 1);
      this.bar(g, barY + 24, s.time / T, 0x9ab0d8); if (s.time >= T) this.finishStep(s.inZ / T / 0.95);
    }
    if (id === 'quench') {
      if (s.picked !== 1) { if (JD(k.ONE)) bus.emit('forge:medium', 'water'); if (JD(k.TWO)) bus.emit('forge:medium', 'oil'); if (JD(k.THREE)) bus.emit('forge:medium', 'warm'); }
      else {
        const dur = this.medium === 'water' ? 2.6 : this.medium === 'oil' ? 3.4 : 4.2; s.temp -= dt / dur; const ideal = 0.5, win = hasTech(S, 'f_clay') ? 0.2 : 0.14;
        if (Math.round(s.temp * 20) !== Math.round(this.heatShown * 20)) this.setStage('blade', clamp(s.temp, 0, 1));
        g.fillStyle(0x1a1410); g.fillRect(40, barY, W - 80, 16); g.fillStyle(0x7ad0e8, 0.6); g.fillRect(40 + (1 - ideal - win) * (W - 80), barY, win * 2 * (W - 80), 16); const mx = 40 + (1 - s.temp) * (W - 80); g.fillStyle(0xffffff); g.fillRect(Math.round(mx) - 1, barY - 4, 3, 24);
        if (JD(k.SPACE) || s.temp <= 0) { const sc = s.temp <= 0 ? 0.1 : clamp(1 - Math.abs(s.temp - ideal) / (win * 2.6), 0, 1); this.boom(W / 2, 112, 24); this.finishStep(sc); }
      }
    }
    if (id === 'sharpen') {
      const BPM = 0.58; s.time += dt; const beatT = s.time / BPM; const frac = beatT - Math.floor(beatT); const dist = Math.min(frac, 1 - frac) * BPM;
      const cx = W / 2, cy = 112; g.lineStyle(2, 0xffe08a, 1 - frac); g.strokeCircle(cx, cy, 8 + frac * 46); g.lineStyle(1, 0xffffff, 0.8); g.strokeCircle(cx, cy, 8);
      const L = JD(k.A) || JD(k.LEFT), R = JD(k.D) || JD(k.RIGHT); const press = L ? 1 : R ? 2 : 0;
      if (press) { const ok = press !== s.lastAlt; const acc = dist < 0.2 ? clamp(1 - dist / 0.2, 0, 1) : 0; s.good += ok ? acc : acc * 0.4; s.n++; s.lastAlt = press; if (acc > 0.3) this.boom(cx + (press === 1 ? -20 : 20), cy + 10, 4); else this.shake = 2; }
      g.fillStyle(press === 1 ? 0xffffff : 0x6a6a78); g.fillRect(cx - 80, 190, 30, 16); g.fillStyle(0xffffff, 0.8); g.fillRect(cx + 50, 190, 30, 16); g.fillStyle(0x6a6a78); g.fillRect(cx + 50, 190, 30, 16);
      if (L) { g.fillStyle(0xffe08a); g.fillRect(cx - 80, 190, 30, 16); } if (R) { g.fillStyle(0xffe08a); g.fillRect(cx + 50, 190, 30, 16); }
      this.bar(g, barY + 22, Math.min(1, beatT / s.total), 0xd8e8f8); if (beatT >= s.total) this.finishStep(s.good / (s.total - 1));
    }
    if (id === 'polish') {
      s.time += dt; const hold = k.SPACE.isDown; if (hold) { s.fr += 0.55 * dt; s.shine += 0.2 * dt * (1 - s.fr * 0.4); } else s.fr = Math.max(0, s.fr - 0.5 * dt);
      if (s.fr > 1) { s.fr = 0.55; s.shine = Math.max(0, s.shine - 0.12); s.over++; this.shake = 3; this.boom(W / 2, 112, 8); }
      s.shine = clamp(s.shine, 0, 1);
      g.fillStyle(0x1a1410); g.fillRect(40, barY - 6, W - 80, 12); g.fillStyle(0xe8f4ff); g.fillRect(40, barY - 6, (W - 80) * s.shine, 12);
      g.fillStyle(0x1a1410); g.fillRect(40, barY + 12, W - 80, 10); g.fillStyle(s.fr > 0.75 ? 0xe04a30 : 0xe8a040); g.fillRect(40, barY + 12, (W - 80) * s.fr, 10); g.fillStyle(0xe04a30, 0.4); g.fillRect(40 + (W - 80) * 0.75, barY + 12, (W - 80) * 0.25, 10);
      if (hold && Math.random() < 0.4) this.boom(W / 2 + (Math.random() - 0.5) * 50, 112, 1);
      if (s.shine >= 1 || s.time > 10) this.finishStep(s.shine * (1 - 0.12 * s.over));
    }
    if (id === 'assemble') {
      s.time += dt; const T = 7; const dirs: Record<string, Phaser.Input.Keyboard.Key> = { UP: k.UP, DOWN: k.DOWN, LEFT: k.LEFT, RIGHT: k.RIGHT };
      for (let i = 0; i < 5; i++) { const x = W / 2 - 80 + i * 40, y = 206; g.fillStyle(i < this.sp ? 0x4a8a4a : i === this.sp ? 0xc9a23a : 0x2a2018); g.fillRoundedRect(x, y, 32, 32, 4); g.fillStyle(0xfff0c8); const d = this.seq[i]; if (d === 'UP') g.fillTriangle(x + 16, y + 6, x + 6, y + 24, x + 26, y + 24); if (d === 'DOWN') g.fillTriangle(x + 16, y + 26, x + 6, y + 8, x + 26, y + 8); if (d === 'LEFT') g.fillTriangle(x + 6, y + 16, x + 24, y + 6, x + 24, y + 26); if (d === 'RIGHT') g.fillTriangle(x + 26, y + 16, x + 8, y + 6, x + 8, y + 26); }
      for (const [n, key] of Object.entries(dirs)) if (JD(key)) { if (n === this.seq[this.sp]) { this.sp++; this.boom(W / 2, 112, 5); } else { s.err = (s.err ?? 0) + 1; this.shake = 3; } }
      this.bar(g, barY + 40, s.time / T, 0xe8d8b0);
      if (this.sp >= 5) this.finishStep(clamp(0.55 + 0.45 * (1 - s.time / T) - (s.err ?? 0) * 0.1, 0, 1)); else if (s.time >= T) this.finishStep(clamp(this.sp / 5 * 0.6, 0, 1));
    }
    this.drawSparks(dt);
  }
  private cursorOff() { /* reservado */ }
  private bar(g: Phaser.GameObjects.Graphics, y: number, f: number, col: number) { g.fillStyle(0x1a1410); g.fillRect(40, y + 22, W - 80, 4); g.fillStyle(col); g.fillRect(40, y + 22, (W - 80) * clamp(f, 0, 1), 4); }
  private drawSparks(dt: number) {
    const fg = this.fg; for (const p of this.sparks) { p.life -= dt; p.vy += 220 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.sparks = this.sparks.filter((p) => p.life > 0); for (const p of this.sparks) { fg.fillStyle(p.life > 0.4 ? 0xffe890 : p.life > 0.2 ? 0xff9a40 : 0xc04a20); fg.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
    if (this.shake > 0) { this.shake -= dt * 20; this.cameras.main.setScroll((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake); } else this.cameras.main.setScroll(0, 0);
  }
}
void STEP_ORDER;
