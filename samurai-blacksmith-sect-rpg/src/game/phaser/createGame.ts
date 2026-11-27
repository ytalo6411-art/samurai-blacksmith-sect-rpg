import Phaser from 'phaser';
import { W, H, bus } from './bus';
import { WorldScene } from './WorldScene';
import { ForgeScene } from './ForgeScene';
import { CombatScene } from './CombatScene';

export function createGame(parent: HTMLElement): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: W, height: H, backgroundColor: '#14100e', pixelArt: true, antialias: false, roundPixels: true, disableContextMenu: true,
    scale: { mode: Phaser.Scale.NONE, zoom: 3 }, input: { keyboard: true, mouse: true, touch: false, gamepad: false }, fps: { target: 60 }, audio: { noAudio: true },
    scene: [], banner: false,
  });
  game.scene.add('World', WorldScene, false); game.scene.add('Forge', ForgeScene, false); game.scene.add('Combat', CombatScene, false);
  const go = (name: string, data?: unknown) => { for (const s of game.scene.getScenes(true)) game.scene.stop(s.scene.key); game.scene.start(name, data as object); };
  const offs = [bus.on('scene:go', go), bus.on('forge:start', (job: unknown) => go('Forge', job)), bus.on('combat:start', (def: unknown) => go('Combat', def)), bus.on('world:start', (region?: string) => go('World', { region }))];
  game.events.once('destroy', () => offs.forEach((f) => f()));
  game.events.once('ready', () => go('World', {}));
  return game;
}
