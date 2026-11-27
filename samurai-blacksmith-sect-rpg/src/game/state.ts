// Estado global do jogo (mutável) + assinatura de mudanças para a UI React + criação de novo jogo.
import type { Appearance, Emblem, FactionState, GameState, Horse, Province } from './core/types';
import { RECIPES } from './core/data';
import { FACTIONS, REGIONS, factionById } from './core/worldData';
import { RNG, rnd32 } from './core/rng';
import { npcItem } from './systems/crafting';
import { genHorse } from './systems/horses';
import { makeNamed, uniform, equipItem } from './systems/people';
import { checkQuests, refreshContracts } from './systems/world';
import { scheduleSave, flushSave, SAVE_VERSION } from './systems/save';

let state: GameState | null = null; let version = 0; const listeners = new Set<() => void>();
export const G = (): GameState => state as GameState;
export const hasState = () => state !== null;
export const getVersion = () => version;
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export interface Toast { id: number; text: string; tone: 'good' | 'bad' | 'info' }
export let toasts: Toast[] = []; let tid = 1;
export function toast(text: string, tone: 'good' | 'bad' | 'info' = 'info'): void { toasts = [...toasts.slice(-3), { id: tid++, text, tone }]; const id = tid - 1; setTimeout(() => { toasts = toasts.filter((t) => t.id !== id); notify(); }, 4200); notify(); }
function notify() { version++; listeners.forEach((f) => f()); }
export function commit(save = true): void {
  if (state) { for (const m of checkQuests(state)) toasts = [...toasts.slice(-3), { id: tid++, text: m, tone: 'good' as const }]; }
  notify(); if (save && state) scheduleSave(() => state);
}
export function setState(s: GameState): void { state = s; notify(); }
export const saveNow = () => flushSave(() => state);

export interface CreateOpts {
  name: string; female: boolean; look: Appearance;
  sect: { name: string; emblem: Emblem; colors: { primary: string; secondary: string; accent: string }; philosophy: string; style: string; specialty: string; rules: string[]; signature: string; architecture: number; patron: string; focus: 'mass' | 'balanced' | 'masterwork' };
}
export function newGame(o: CreateOpts): GameState {
  const seed = rnd32(); const rng = new RNG(seed);
  const factions: Record<string, FactionState> = {}; for (const f of FACTIONS) factions[f.id] = { power: f.power, rel: 0, status: 'neutral', gifts: 0 };
  factions[o.sect.patron] = { ...factions[o.sect.patron], rel: 42, status: 'patron' }; factions.court.rel = Math.max(factions.court.rel, 10);
  const provinces: Record<string, Province> = {}; for (const r of REGIONS) provinces[r.id] = { owner: r.faction, defense: Math.round(18 + r.danger * 11 + factionById(r.faction).power * 0.35), unrest: 10 }; provinces.kasumi.defense = 20;
  const S: GameState = {
    v: SAVE_VERSION, seed, savedAt: Date.now(), day: 1, period: 0, gold: 400 + (o.sect.specialty === 'trade' ? 200 : 0), rep: 0, fame: 0, influence: o.sect.specialty === 'strategy' ? 30 : 0,
    player: {
      name: o.name, female: o.female, look: o.look, smith: { xp: 0, level: 1, skills: { heat: 10, hammer: 10, shape: 10, quench: 10, sharpen: 10, polish: 10, assemble: 10 } },
      cult: { stage: 0, qi: o.sect.specialty === 'spirit' ? 40 : 0, insight: 1 + (o.sect.specialty === 'spirit' ? 2 : 0), techniques: [o.sect.signature], fails: 0 },
      attr: { str: 20, agi: 20, end: 20, int: 20, dis: 20, loy: 0, spi: o.sect.specialty === 'spirit' ? 24 : 15 }, hp: 100, equip: {}, tools: {}, combatXp: 0,
    },
    sect: { name: o.sect.name, emblem: o.sect.emblem, colors: o.sect.colors, philosophy: o.sect.philosophy, style: o.sect.style, specialty: o.sect.specialty, rules: o.sect.rules, signature: o.sect.signature, architecture: o.sect.architecture, prestige: 5, facilities: { forge: 1, dorm: 1, stable: o.sect.specialty === 'horses' ? 1 : 0 }, founded: 1, focus: o.sect.focus, patron: o.sect.patron, production: null },
    materials: { iron_scrap: 8, tamahagane_lo: 2, cedar: 3, hemp: 4, charcoal: 10, bamboo: 2, cotton: 3, herb: o.sect.specialty === 'spirit' ? 12 : 3 }, items: [], disciples: [], horses: [],
    recipes: RECIPES.filter((r) => r.known || (o.sect.specialty === 'forge' && r.id === 'tsurugi')).map((r) => r.id), contracts: [], ledger: [], log: [], quests: [], stats: { crafted: 0, sold: 0, earned: 0, spent: 0, battles: 0, wins: 0, bestQuality: 0, recruited: 0, trained: 0, kills: 0, legends: 0, delivered: 0, tournaments: 0, conquests: 0, breakthroughs: 0, foals: 0 },
    world: { region: 'kasumi', visited: ['kasumi'], provinces, factions, regionRep: { kasumi: 5 }, news: ['O Clã Kurokawa cobiça a capital; as sombras do Lótus Negro se alongam.'], claimed: [] },
    flags: {}, saturation: {}, cand: null, nextSeed: rnd32(), pendingEvent: null, titles: ['Ferreiro Desconhecido'],
  };
  const k = npcItem(S, 'katana', 3, 'kasumi', rnd32(), 'Mestre Ogata (seu mentor)', 20); k.history[0].text = 'Presente de despedida do seu mentor, Mestre Ogata. Imperfeita, mas honesta.'; S.items.push(k); equipItem(S, 'player', k.id);
  const w = npcItem(S, 'wakizashi', 2, 'kasumi', rnd32(), 'Ferreiro de Vila', 5); S.items.push(w);
  const kenji = makeNamed('kenji'); kenji.joined = 1; kenji.look = uniform(S, kenji.look); kenji.task = 'rest'; S.disciples.push(kenji); S.flags.named_kenji = true; S.stats.recruited = 1;
  if (o.sect.specialty === 'horses') { const h: Horse = genHorse(rng, 'kiso', 6); h.born = -400; h.name = 'Hayate'; S.horses.push(h); }
  if (o.sect.specialty === 'forge') S.materials.tamahagane_lo += 3;
  S.log.push({ day: 1, text: `${o.name} funda a ${o.sect.name} no Vale Kasumi com uma oficina, uma katana e um discípulo.`, tone: 'info' });
  refreshContracts(S); checkQuests(S); return S;
}
