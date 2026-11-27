// Cavalos: geração, compra/venda, criação, treinamento e valor de mercado.
import type { GameState, Horse } from '../core/types';
import { BREEDS, COATS, MANES } from '../art/horseArt';
import { regionById } from '../core/worldData';
import { RNG, clamp, hash2, hashStr, uid } from '../core/rng';
import { facLvl, philFx } from './crafting';
import { addGold, logMsg } from './economy';

const HN_M = ['Raiden', 'Kaze', 'Tsubasa', 'Hayate', 'Kuro', 'Shiro', 'Akatsuki', 'Ryūjin', 'Yamabiko', 'Tetsu'];
const HN_F = ['Sakura', 'Yuki', 'Hoshi', 'Tsuki', 'Kasumi', 'Akane', 'Mizore', 'Kiri', 'Nami', 'Ayame'];
export const horseCap = (S: GameState) => facLvl(S, 'stable') * 2;
export const ageYears = (S: GameState, h: Horse) => Math.max(0, Math.floor((S.day - h.born) / 60) + 2);
export const isFoal = (S: GameState, h: Horse) => S.day - h.born < 30 && h.born > 0;
export const HORSE_TASKS = [
  { id: 'rest', name: 'Pastar', stat: null as keyof Horse['stats'] | null }, { id: 'stamina', name: 'Treino de resistência', stat: 'stamina' as const }, { id: 'speed', name: 'Treino de velocidade', stat: 'speed' as const },
  { id: 'discipline', name: 'Adestramento', stat: 'discipline' as const }, { id: 'combat', name: 'Treino de guerra', stat: 'combat' as const }, { id: 'carry', name: 'Treino de carga', stat: 'carry' as const },
];

export function genHorse(rng: RNG, breed: string, q = 0): Horse {
  const br = BREEDS[breed]; const female = rng.chance(0.5);
  const coats = breed === 'reiba' ? ['spirit', 'white'] : breed === 'ferghana' ? ['palomino', 'chestnut', 'white', 'black'] : Object.keys(COATS).filter((c) => c !== 'spirit');
  const coat = rng.pick(coats); const potential = clamp(Math.round(50 + rng.gauss() * 22 + q), 10, 100);
  const j = (b: number) => clamp(Math.round(b + rng.gauss() * 1.3 + potential * 0.01), 1, 10);
  return {
    id: uid('h'), name: rng.pick(female ? HN_F : HN_M), breed, female, born: 0, coat, mane: breed === 'reiba' ? 'blue' : rng.pick(coat === 'white' || coat === 'grey' ? ['white', 'black'] : coat === 'palomino' ? ['gold', 'white'] : ['black', 'brown']),
    marks: rng.int(0, 3), seed: rng.int(1, 99999), stats: { stamina: j(br.base.stamina), speed: j(br.base.speed), carry: j(br.base.carry), combat: j(br.base.combat), discipline: j(br.base.discipline), temper: j(br.base.temper) },
    potential, task: 'rest', history: [],
  };
}
export function horseValue(S: GameState, h: Horse): number {
  const br = BREEDS[h.breed]; const s = h.stats; const sum = s.stamina + s.speed + s.carry + s.combat + s.discipline + (11 - s.temper) * 0.5;
  const age = ageYears(S, h); const ageF = age < 3 ? 0.55 : age > 16 ? 0.55 : 1;
  return Math.round(br.price * (0.45 + sum / 38) * ageF * (h.pregnant ? 1.2 : 1) * (1 + (h.potential - 50) / 250));
}
export function marketHorses(S: GameState, regionId = S.world.region): Horse[] {
  const r = regionById(regionId); if (!r.breeds.length) return []; const wk = Math.floor((S.day - 1) / 7); const rng = new RNG(hashStr(regionId) ^ wk * 31 ^ S.seed);
  const out: Horse[] = []; const n = 2 + (r.features.includes('horses') ? 2 : 0);
  for (let i = 0; i < n; i++) { const h = genHorse(rng, rng.pick(r.breeds), r.features.includes('horses') ? 8 : 0); h.id = `mh_${regionId}_${wk}_${i}`; h.born = -rng.int(60, 600); out.push(h); }
  return out.filter((h) => !S.flags['bought_' + h.id]);
}
export function buyHorse(S: GameState, h: Horse): string | null {
  if (S.horses.length >= horseCap(S)) return 'Sem baias livres. Construa/melhore a Estrebaria.';
  const p = Math.round(horseValue(S, h) * 1.25); if (S.gold < p) return 'Ryō insuficiente.';
  addGold(S, -p, 'Cavalos', `Compra: ${h.name}`); const c: Horse = JSON.parse(JSON.stringify(h)); c.id = uid('h'); c.history.push(`Dia ${S.day}: comprado em ${regionById(S.world.region).name}.`);
  S.horses.push(c); S.flags['bought_' + h.id] = true; return null;
}
export function sellHorse(S: GameState, id: string): string | null {
  const h = S.horses.find((x) => x.id === id); if (!h) return 'Cavalo não encontrado.';
  const p = Math.round(horseValue(S, h) * 0.85); S.horses = S.horses.filter((x) => x.id !== id); for (const d of S.disciples) if (d.mount === id) d.mount = undefined;
  addGold(S, p, 'Cavalos', `Venda: ${h.name}`); return null;
}
export function breed(S: GameState, mareId: string, stallionId: string): string | null {
  const m = S.horses.find((x) => x.id === mareId), s = S.horses.find((x) => x.id === stallionId); if (!m || !s || !m.female || s.female) return 'Selecione uma égua e um garanhão.';
  if (m.pregnant) return 'A égua já está prenha.'; if (ageYears(S, m) < 3 || ageYears(S, s) < 3) return 'Cavalos jovens demais.';
  if (S.horses.length >= horseCap(S)) return 'Sem baias livres para um potro.'; if (S.gold < 40) return 'A cobertura custa 40 ryō em feno e cuidados.';
  addGold(S, -40, 'Cavalos', 'Criação'); m.pregnant = { due: S.day + 20, sire: s.id, sireName: s.name }; logMsg(S, `${m.name} foi coberta por ${s.name}.`, 'info'); return null;
}
function foal(S: GameState, m: Horse): void {
  const s = S.horses.find((x) => x.id === m.pregnant!.sire); const rng = new RNG(S.seed ^ S.day * 131 ^ hashStr(m.id));
  const breed = s && rng.chance(0.5) ? s.breed : m.breed; const f = genHorse(rng, breed);
  const mix = (a: number, b: number) => clamp(Math.round((a + b) / 2 + rng.gauss() * 1.1), 1, 10);
  if (s) { for (const k of Object.keys(f.stats) as (keyof Horse['stats'])[]) f.stats[k] = mix(m.stats[k], s.stats[k]); f.potential = clamp(Math.round((m.potential + s.potential) / 2 + rng.gauss() * 8), 10, 100); f.coat = rng.chance(0.5) ? s.coat : m.coat; f.mane = rng.chance(0.5) ? s.mane : m.mane; f.sire = s.id; }
  f.dam = m.id; f.born = S.day; f.history.push(`Dia ${S.day}: nasceu na estrebaria (filho de ${m.name}${s ? ' e ' + s.name : ''}).`);
  S.horses.push(f); m.pregnant = undefined; S.stats.foals++; logMsg(S, `${m.name} deu à luz um potro: ${f.name} (${COATS[f.coat].n}, crina ${MANES[f.mane].n.toLowerCase()}).`, 'good');
}
export function horseDay(S: GameState, lines: string[]): void {
  for (const h of [...S.horses]) {
    if (h.pregnant && S.day >= h.pregnant.due && S.horses.length < horseCap(S) + 1) { foal(S, h); lines.push(`${h.name} deu à luz.`); }
    const t = HORSE_TASKS.find((x) => x.id === h.task); if (!t?.stat || isFoal(S, h)) continue;
    const stat = t.stat; const gain = (0.06 + (h.potential / 100) * 0.1 + (h.stats.discipline / 10) * 0.03) * (1 + 0.2 * facLvl(S, 'stable') + philFx(S).train);
    const cur = h.stats[stat]; const ceil = 5 + (h.potential / 100) * 5 + 0.8; const nv = Math.min(10, cur + gain * Math.max(0, 1 - cur / ceil) * (h.pregnant ? 0.5 : 1)); h.stats[stat] = Math.round(nv * 100) / 100;
    if (stat === 'combat' && h.stats.temper > 1 && hash2(S.day, hashStr(h.id)) > 0.9) h.stats.temper = Math.max(1, h.stats.temper - 0.2);
  }
}
export const bestSpeed = (S: GameState) => S.horses.reduce((m, h) => (isFoal(S, h) ? m : Math.max(m, h.stats.speed + h.stats.stamina * 0.5)), 0);
export const travelMult = (S: GameState) => 1 + bestSpeed(S) * 0.045;
