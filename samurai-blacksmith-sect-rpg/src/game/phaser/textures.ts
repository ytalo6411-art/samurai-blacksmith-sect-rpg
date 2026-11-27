import Phaser from 'phaser';
import type { Appearance, Horse, Item } from '../core/types';
import { Buf } from '../art/pixel';
import { buildSheet, frameName, sheetFrameOrder, type Held } from '../art/characterArt';
import { drawHorse } from '../art/horseArt';
import { renderGear } from '../art/gearArt';
import { hashStr } from '../core/rng';
import type { RGB } from '../art/pixel';

export function addBuf(scene: Phaser.Scene, key: string, buf: Buf): string {
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, buf.toCanvas());
  return key;
}
export function prop(scene: Phaser.Scene, key: string, make: () => Buf): string { if (!scene.textures.exists(key)) scene.textures.addCanvas(key, make().toCanvas()); return key; }

export function charKey(scene: Phaser.Scene, look: Appearance, held: Held | null, scab: RGB | null): string {
  const sig = JSON.stringify([look, held ? [held.type, held.look.seed, held.look.steel, held.look.wrap, held.look.guardMat, held.look.len, held.look.wood] : 0, scab]);
  const key = 'ch_' + hashStr(sig).toString(36);
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.addCanvas(key, buildSheet(look, held, scab).toCanvas())!;
    for (let d = 0; d < 3; d++) sheetFrameOrder.forEach(([a, f], i) => tex.add(frameName(a, f, d), 0, i * 24, d * 32, 24, 32));
  }
  return key;
}
export function horseKey(scene: Phaser.Scene, h: Horse, items: Item[]): string {
  const sd = h.saddle ? items.find((i) => i.id === h.saddle) : undefined; const br = h.barding ? items.find((i) => i.id === h.barding) : undefined;
  const key = 'hs_' + hashStr(JSON.stringify([h.breed, h.coat, h.mane, h.marks, h.seed, sd?.look, br?.look])).toString(36);
  if (!scene.textures.exists(key)) {
    const names: [string, 'idle' | 'walk', number][] = [['idle0', 'idle', 0], ['idle1', 'idle', 1], ['walk0', 'walk', 0], ['walk1', 'walk', 1], ['walk2', 'walk', 2], ['walk3', 'walk', 3]];
    const sheet = new Buf(40 * 6, 32);
    names.forEach(([, a, f], i) => sheet.blit(drawHorse({ breed: h.breed, coat: h.coat, mane: h.mane, marks: h.marks, seed: h.seed }, a, f, { saddle: sd?.look, barding: br?.look }), i * 40, 0));
    const tex = scene.textures.addCanvas(key, sheet.toCanvas())!; names.forEach(([n], i) => tex.add(n, 0, i * 40, 0, 40, 32));
  }
  return key;
}
export function itemKey(scene: Phaser.Scene, it: Item, size = 64, stage?: 'billet' | 'blade' | 'done', heat = 0, frame = 0, sheath = true): string {
  const key = `it_${it.id}_${size}_${stage ?? 'd'}_${Math.round(heat * 20)}_${frame}_${Math.round(it.look.wear * 10)}`;
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, renderGear(it.look, it.type, it.kind, { size, stage, heat, frame, sheath }).toCanvas());
  return key;
}
export function snapCam(cam: Phaser.Cameras.Scene2D.Camera): void { cam.roundPixels = true; }
