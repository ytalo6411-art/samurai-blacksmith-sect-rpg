// Discípulos, treinamento, equipamentos, cultivo e técnicas.
import type { Appearance, Attr, Candidate, Disciple, GameState, Item, Skills, Slot } from '../core/types';
import { ATTR_NAMES, STAGES, SKILL_NAMES, SPECS, TASKS, TECHS, facilityDef, recipeById, specById } from '../core/data';
import { CN_FAMILY, CN_FEMALE, CN_MALE, FAMILY, FEMALE, MALE, NAMED, ORIGINS, TRAITS, regionById } from '../core/worldData';
import { RNG, clamp, hash2, hashStr, uid } from '../core/rng';
import { facLvl, hasTech, philFx } from './crafting';
import { addGold, logMsg } from './economy';
import type { Held } from '../art/characterArt';

export const emptySkills = (): Skills => ({ sword: 0, spear: 0, bow: 0, defense: 0, speed: 0, riding: 0, strategy: 0, teaching: 0, smithing: 0, medicine: 0, spirit: 0 });
export const maxMembers = (S: GameState) => 3 + 3 * facLvl(S, 'dorm');
export const talentLabel = (d: Disciple) => { const p = d.potential + (hash2(hashStr(d.id), 7) - 0.5) * 18; return p < 30 ? 'Medíocre' : p < 52 ? 'Comum' : p < 72 ? 'Promissor' : p < 88 ? 'Talentoso' : 'Prodígio'; };
export const rankName = (d: Disciple) => { const t = Object.values(d.skills).reduce((a, b) => a + b, 0) + d.cult.stage * 40; return t < 40 ? 'Novato' : t < 120 ? 'Discípulo' : t < 240 ? 'Discípulo Avançado' : t < 400 ? 'Instrutor' : 'Mestre'; };

export function randomLook(rng: RNG, female: boolean, sectColors?: { primary: string; secondary: string; accent: string }): Appearance {
  const cols = ['#2e3f7a', '#3c6b45', '#6b4528', '#5a3a78', '#a8282c', '#4a5a6a', '#8a8a7a'];
  return {
    skin: rng.int(0, 5), hair: female ? rng.pick([2, 5, 6, 7, 0]) : rng.pick([0, 1, 2, 3, 4, 7]), hairColor: rng.weighted([0, 1, 2, 3, 5, 6, 7], (c) => (c < 3 ? 6 : 1)), beard: female ? 0 : rng.weighted([0, 1, 2, 3, 4], (b) => (b === 0 ? 5 : 1)), eyes: rng.weighted([0, 1, 2, 3], (e) => (e === 0 ? 6 : 1)),
    outfit: 0, top: sectColors?.primary ?? rng.pick(cols), bottom: sectColors?.secondary ?? '#2a2a33', sash: sectColors?.accent ?? '#c9a23a', accent: sectColors?.accent ?? rng.pick(['#c9a23a', '#a8282c', '#e8e4d8']),
    armor: 0, armorColor: '#6a6a78', head: 0, mask: 0, extra: 0, scar: rng.chance(0.1), build: rng.int(0, 2), emblem: 0,
  };
}
export function generateDisciple(rng: RNG, o: { country?: 'jp' | 'cn'; region?: string; boost?: number; female?: boolean } = {}): Disciple {
  const cn = o.country === 'cn'; const female = o.female ?? rng.chance(0.4);
  const given = female ? rng.pick(cn ? CN_FEMALE : FEMALE) : rng.pick(cn ? CN_MALE : MALE); const fam = rng.pick(cn ? CN_FAMILY : FAMILY);
  const name = cn ? `${fam} ${given}` : `${given} ${fam}`;
  const origin = rng.pick(ORIGINS); const b = o.boost ?? 0;
  const potential = clamp(Math.round(50 + rng.gauss() * 24 + b), 8, 100);
  const base = (k: string) => clamp(Math.round(12 + rng.next() * 16 + (origin.bias[k] ?? 0) + potential * 0.08 + b * 0.2), 4, 90);
  const attr: Attr = { str: base('str'), agi: base('agi'), end: base('end'), int: base('int'), dis: base('dis') + rng.int(0, 10), loy: clamp(30 + (origin.bias.loy ?? 0) + rng.int(0, 25), 5, 95), spi: base('spi') };
  const traits = rng.shuffle(TRAITS.map((t) => t.id)).slice(0, 2);
  const skills = emptySkills(); const main = rng.pick(['sword', 'spear', 'bow', 'defense', 'speed'] as (keyof Skills)[]); skills[main] = rng.int(2, 12 + Math.round(b * 0.3));
  const age = rng.int(14, 34);
  return {
    id: uid('d'), name, age, female, origin: origin.name, traits, story: `${origin.name}${o.region ? ` de ${regionById(o.region).name}` : ''}. ${rng.pick(['Sonha em vingar a família.', 'Procura um mestre digno.', 'Quer provar seu valor.', 'Foge de um passado difícil.', 'Busca honra e um prato de comida.', 'Ouviu falar da sua oficina e veio a pé.'])}`,
    look: randomLook(rng, female), attr, skills, potential, spec: null, cult: { stage: 0, qi: 0 }, equip: {}, task: 'rest', hp: 100, injured: 0, joined: 0, xp: 0, wage: 0, log: [],
  };
}
export function makeNamed(id: string): Disciple {
  const n = NAMED[id]; const rng = new RNG(hashStr(id)); const d = generateDisciple(rng, { female: n.female });
  const look = { ...randomLook(rng, n.female), ...n.look } as Appearance; look.named = id;
  const skills = { ...emptySkills(), ...(n.skills as Partial<Skills>) } as Skills;
  return { ...d, id: 'named_' + id, name: n.name, female: n.female, age: n.age, story: n.story, look, attr: n.attr as unknown as Attr, skills, potential: n.potential, traits: n.traits, origin: ORIGINS.find((o) => o.id === n.origin)?.name ?? 'Andarilho', named: id, spec: n.spec ?? null, teacher: false, cult: { stage: id === 'genzo' ? 2 : id === 'hanako' ? 1 : 0, qi: 0 } };
}
export function genCandidates(S: GameState, regionId: string): Candidate {
  const wk = Math.floor((S.day - 1) / 7);
  if (S.cand && S.cand.region === regionId && S.cand.weekSeed === wk) return S.cand;
  const r = regionById(regionId); const rng = new RNG(hashStr(regionId) ^ (wk * 7919) ^ S.seed);
  const n = 2 + (rng.chance(0.5 + philFx(S).recruit) ? 1 : 0) + (S.sect.rules.includes('open') ? 1 : 0) + (r.features.includes('tavern') ? 1 : 0);
  const list: Disciple[] = [];
  const boost = Math.min(20, S.sect.prestige / 40 + S.fame / 60);
  for (let i = 0; i < n; i++) { const d = generateDisciple(rng, { country: r.country, region: regionId, boost }); list.push(d); }
  const flag = (k: string) => S.flags[k] === true;
  if (regionId === 'heian' && S.fame >= 25 && !flag('named_hanako')) list.unshift(makeNamed('hanako'));
  if (regionId === 'kurogane' && S.player.smith.level >= 4 && !flag('named_genzo')) list.unshift(makeNamed('genzo'));
  return { region: regionId, weekSeed: wk, list, horses: [] };
}
export const recruitCost = (d: Disciple) => d.named === 'kenji' ? 0 : Math.round(15 + d.potential * 0.6 + Object.values(d.skills).reduce((a, b) => a + b, 0) * 0.8 + (d.named ? 60 : 0));
export function uniform(S: GameState, a: Appearance): Appearance {
  return { ...a, top: S.sect.colors.primary, bottom: S.sect.colors.secondary, sash: S.sect.colors.accent, accent: S.sect.colors.accent, emblem: 1 + (S.sect.emblem.shape % 3) };
}
export function recruit(S: GameState, d: Disciple): string | null {
  if (S.disciples.length >= maxMembers(S)) return 'Sem vagas nos dormitórios. Melhore os Dormitórios.';
  const c = recruitCost(d); if (S.gold < c) return 'Ryō insuficiente para o presente de admissão.';
  if (c) addGold(S, -c, 'Recrutamento', d.name);
  d.joined = S.day; d.look = d.named === 'hanako' ? { ...d.look, emblem: 1 } : uniform(S, d.look); d.task = 'rest'; d.attr.loy = Math.max(d.attr.loy, 35);
  if (d.named) { S.flags['named_' + d.named] = true; if (d.named === 'genzo') { d.look.top = '#4a3226'; d.look.sash = S.sect.colors.accent; } }
  S.disciples.push(d); S.stats.recruited++; S.sect.prestige += 2;
  if (S.cand) S.cand.list = S.cand.list.filter((x) => x.id !== d.id);
  logMsg(S, `${d.name} juntou-se à seita. ${d.story}`, 'good'); return null;
}
export function dismiss(S: GameState, id: string): void { const d = S.disciples.find((x) => x.id === id); if (!d) return; S.disciples = S.disciples.filter((x) => x.id !== id); logMsg(S, `${d.name} deixou a seita.`, 'info'); }

// ───────── equipamentos ─────────
export const SLOT_OF = (it: Item): Slot | null => (['weapon', 'armor', 'helmet', 'mask', 'shield', 'clothes', 'footwear', 'accessory'] as string[]).includes(it.kind) ? (it.kind as Slot) : null;
export function equipItem(S: GameState, who: string, itemId: string): string | null {
  const it = S.items.find((i) => i.id === itemId); if (!it) return 'Item não encontrado.'; const slot = SLOT_OF(it); if (!slot) return 'Este item não pode ser vestido.';
  const holder = (id: string) => { for (const d of S.disciples) for (const [k, v] of Object.entries(d.equip)) if (v === id) delete d.equip[k as Slot]; for (const [k, v] of Object.entries(S.player.equip)) if (v === id) delete S.player.equip[k as Slot]; };
  holder(itemId);
  if (who === 'player') S.player.equip[slot] = itemId; else { const d = S.disciples.find((x) => x.id === who); if (!d) return 'Discípulo inexistente.'; d.equip[slot] = itemId; }
  it.history.push({ day: S.day, text: `Passou a ser usada por ${who === 'player' ? S.player.name : S.disciples.find((x) => x.id === who)?.name}.` }); return null;
}
export function unequip(S: GameState, who: string, slot: Slot): void { if (who === 'player') delete S.player.equip[slot]; else { const d = S.disciples.find((x) => x.id === who); if (d) delete d.equip[slot]; } }
export function equipTool(S: GameState, itemId: string): string | null {
  const it = S.items.find((i) => i.id === itemId); if (!it || it.kind !== 'tool') return 'Não é uma ferramenta.';
  const key = it.type === 'smith_hammer' ? 'hammer' : it.type; S.player.tools[key] = itemId; return null;
}
export function resolveLook(S: GameState, base: Appearance, equip: Partial<Record<Slot, string>>): { look: Appearance; held: Held | null; scab: [number, number, number] | null } {
  const A: Appearance = { ...base }; const get = (s: Slot) => (equip[s] ? S.items.find((i) => i.id === equip[s]) : undefined);
  const ar = get('armor'); if (ar) { A.armor = ar.type === 'haramaki' ? 1 : ar.type === 'o_yoroi' ? 3 : 2; A.armorColor = ar.look.lacquer ? ({ black: '#1d1b22', vermilion: '#b8321f', indigo: '#27366b', jade: '#2e7a63', white: '#d8d4c4', gold: '#b89030' } as Record<string, string>)[ar.look.lacquer] : '#6a6a78'; }
  const he = get('helmet'); if (he) A.head = he.type === 'kabuto' ? 3 : 2; else { const acc = get('accessory'); if (acc?.type === 'hachimaki') A.head = 1; }
  const ma = get('mask'); if (ma) A.mask = [3, 1, 1, 2][ma.look.style % 4];
  const cl = get('clothes'); if (cl) { const m: Record<string, string> = { black: '#2a2a33', white: '#e8e4d8', red: '#a8282c', indigo: '#2e3f7a', green: '#3c6b45', brown: '#6b4528', gold: '#c9a23a', purple: '#5a3a78' }; A.top = m[cl.look.wrap] ?? A.top; }
  const w = get('weapon'); const held: Held | null = w ? { type: w.type, look: w.look } : null;
  let scab: [number, number, number] | null = null;
  if (w && w.look.lacquer && recipeById(w.type).cls === 'sword') { const c = ({ black: [29, 27, 34], vermilion: [184, 50, 31], indigo: [39, 54, 107], jade: [46, 122, 99], white: [216, 212, 196], gold: [184, 144, 48] } as Record<string, [number, number, number]>)[w.look.lacquer]; scab = c ?? null; }
  return { look: A, held, scab };
}

// ───────── poder e atributos ─────────
export function gearTotals(S: GameState, equip: Partial<Record<Slot, string>>) {
  let atk = 0, def = 0, weapon: Item | undefined, wt = 0;
  for (const [slot, id] of Object.entries(equip)) { const it = S.items.find((i) => i.id === id); if (!it) continue; const ok = it.stats.durability > 0 ? (0.5 + 0.5 * it.stats.durability / it.stats.maxDurability) : 0.3; atk += it.stats.attack * ok; def += it.stats.defense * ok; wt += it.stats.weight; if (slot === 'weapon') weapon = it; }
  return { atk, def, weapon, wt };
}
export const clsSkill = (cls?: string): keyof Skills => (cls === 'spear' ? 'spear' : cls === 'bow' ? 'bow' : 'sword');
export function power(S: GameState, d: Disciple): number {
  const g = gearTotals(S, d.equip); const cls = g.weapon ? recipeById(g.weapon.type).cls : undefined; const sk = d.skills[clsSkill(cls)];
  const spec = specById(d.spec); let sb = 0; if (spec) { if (spec.id === 'katana_master' && cls === 'sword') sb += 0.2; if (spec.id === 'spear_expert' && cls === 'spear') sb += 0.2; if (spec.id === 'archer' && cls === 'bow') sb += 0.2; if (spec.id === 'swift') sb += 0.15; if (spec.id === 'cavalier' && d.mount) sb += 0.25; if (spec.id === 'strategist') sb += 0.1; }
  const mount = d.mount ? 1 + (d.skills.riding / 200) : 1;
  const p = (sk * 1.1 + d.skills.defense * 0.5 + d.skills.speed * 0.4 + (d.attr.str + d.attr.agi + d.attr.end) * 0.25 + d.cult.stage * 18 + 8) * (1 + g.atk / 120 + g.def / 250) * (1 + sb + philFx(S).power + (d.traits.includes('brave') ? 0.1 : 0) + (hasTech(S, 's_aura') ? 0.1 : 0)) * mount;
  return Math.round(p * (d.injured > 0 ? 0.5 : 1));
}
export const playerMaxHp = (S: GameState) => 80 + S.player.attr.end * 2 + S.player.cult.stage * 30 + Math.floor(S.player.combatXp / 80) * 4;
export const playerMaxQi = (S: GameState) => Math.round(30 + S.player.attr.spi * 3 + S.player.cult.stage * 25);
export function playerPower(S: GameState): number {
  const g = gearTotals(S, S.player.equip); const a = S.player.attr;
  return Math.round(((a.str + a.agi + a.end) * 0.6 + S.player.cult.stage * 22 + 14 + S.player.combatXp / 40) * (1 + g.atk / 110 + g.def / 240));
}

// ───────── treinamento ─────────
const TASK_SPEC: Record<string, string> = { sword: 'katana_master', spear: 'spear_expert', bow: 'archer', defense: 'defender', speed: 'swift', riding: 'cavalier', strategy: 'strategist', teaching: 'instructor', smith: 'smith', medicine: 'physician', meditate: 'spirit_master' };
export function taskAllowed(S: GameState, d: Disciple, taskId: string): string | null {
  if (taskId === 'ally') return null;
  const t = TASKS.find((x) => x.id === taskId); if (!t) return 'Tarefa inválida.';
  for (const [f, l] of Object.entries(t.need ?? {})) if (facLvl(S, f) < l) return `Exige ${facilityDef(f).name} nv ${l}.`;
  if (taskId === 'riding' && S.horses.length === 0) return 'Exige ao menos um cavalo.';
  void d; return null;
}
export function growthMult(S: GameState, d: Disciple, taskId: string): number {
  const t = TASKS.find((x) => x.id === taskId)!; const f = philFx(S);
  let m = 1 + f.train; const need = t.need ?? {};
  if (need.dojo) m *= 1 + 0.15 * facLvl(S, 'dojo'); if (need.library) m *= 1 + 0.2 * facLvl(S, 'library'); if (need.traininghall) m *= 1 + 0.2 * facLvl(S, 'traininghall');
  if (need.stable) m *= 1 + 0.2 * facLvl(S, 'stable'); if (need.meditation) m *= 1 + 0.25 * facLvl(S, 'meditation'); if (need.garden) m *= 1 + 0.15 * facLvl(S, 'garden');
  const teachers = S.disciples.filter((x) => x.teacher && x.id !== d.id && x.spec);
  for (const tc of teachers) { if (tc.spec === TASK_SPEC[taskId]) m *= 1.25; if (tc.spec === 'instructor') m *= 1.1; }
  if (hasTech(S, 's_aura')) m *= 1.1; m *= 1 + 0.08 * S.player.cult.stage;
  if (d.traits.includes('ambitious')) m *= 1.1; if (d.traits.includes('lazy')) m *= 0.85; if (d.traits.includes('stubborn')) m *= 0.92; if (d.traits.includes('curious') && (taskId === 'strategy' || taskId === 'teaching')) m *= 1.2;
  return m;
}
export function trainDay(S: GameState, d: Disciple, lines: string[]): void {
  if (d.injured > 0) { d.injured -= 1 + Math.floor(facLvl(S, 'garden') / 2) + (S.disciples.some((x) => x.spec === 'physician') ? 1 : 0); d.hp = Math.min(100, d.hp + 6); if (d.injured <= 0) { d.injured = 0; lines.push(`${d.name} se recuperou dos ferimentos.`); } return; }
  const t = TASKS.find((x) => x.id === d.task) ?? TASKS[0];
  if (d.task === 'rest' || d.task === 'ally') { if (d.task === 'ally') d.skills.sword = Math.min(100, d.skills.sword + 0.2); d.hp = Math.min(100, d.hp + 20); d.attr.loy = clamp(d.attr.loy + (d.traits.includes('lazy') ? 0.6 : 0.2), 0, 100); return; }
  if (taskAllowed(S, d, d.task)) { d.task = 'rest'; return; }
  if (t.cost && S.gold < t.cost) { lines.push(`Sem ryō para o treino de ${d.name}.`); return; }
  if (t.cost) addGold(S, -t.cost, 'Treinamento', `${d.name}: ${t.name}`);
  const base = 1 + (d.potential / 100) * 1.2 + (d.attr.dis / 100) * 1.0; const m = growthMult(S, d, d.task);
  if (t.skill) { const k = t.skill; const before = d.skills[k]; d.skills[k] = Math.min(100, before + base * m * 1.35 * (1 - before / 130)); if (Math.floor(before / 25) < Math.floor(d.skills[k] / 25) && d.skills[k] >= 25) { lines.push(`${d.name} alcançou ${Math.floor(d.skills[k])} em ${SKILL_NAMES[k]}!`); d.log.push(`Dia ${S.day}: ${SKILL_NAMES[k]} ${Math.floor(d.skills[k])}.`); } }
  if (t.attr) { const g = base * m * 0.38; d.attr.str = Math.min(99, d.attr.str + g); d.attr.agi = Math.min(99, d.attr.agi + g * 0.7); d.attr.end = Math.min(99, d.attr.end + g * 0.9); }
  if (d.task === 'meditate') { d.attr.dis = Math.min(99, d.attr.dis + base * m * 0.25); d.attr.spi = Math.min(99, d.attr.spi + base * m * 0.22); }
  else d.attr.dis = Math.min(99, d.attr.dis + 0.06 + (d.traits.includes('stubborn') ? 0.05 : 0));
  const qi = (1 + (d.task === 'meditate' ? 6 + d.attr.spi * 0.2 : 0)) * (1 + philFx(S).qi + facLvl(S, 'meditation') * 0.1); d.cult.qi += qi;
  d.xp += 1; d.hp = Math.max(30, d.hp - 3); S.stats.trained++; d.attr.loy = clamp(d.attr.loy + (d.traits.includes('loyal') ? 0.35 : 0.1) + philFx(S).loy * 0.2 - (d.traits.includes('ambitious') ? 0.15 : 0), 0, 100);
  if (d.traits.includes('honorable')) S.rep += 0.02;
}
export function wageOf(S: GameState, d: Disciple): number { const tot = Object.values(d.skills).reduce((a, b) => a + b, 0); if (tot < 30 && !d.named) return 0; return 2 + Math.round(power(S, d) / 28) + (d.spec ? 3 : 0) + (d.named === 'genzo' ? 6 : 0); }
export function promote(S: GameState, d: Disciple, specId: string): string | null {
  const sp = specById(specId); if (!sp) return 'Especialização inválida.';
  if (d.skills[sp.skill] < sp.min) return `Exige ${SKILL_NAMES[sp.skill]} ${sp.min}.`;
  if (specId === 'spirit_master' && d.cult.stage < 2) return 'Exige o reino Fluxo de Ki.';
  d.spec = specId; d.log.push(`Dia ${S.day}: tornou-se ${sp.name}.`); logMsg(S, `${d.name} tornou-se ${sp.name}!`, 'good'); S.sect.prestige += 5; return null;
}
export function setTeacher(S: GameState, d: Disciple, on: boolean): string | null {
  if (!on) { d.teacher = false; return null; } if (!d.spec) return 'Só especialistas podem ser mestres residentes.';
  const cap = facLvl(S, 'masters'); if (S.disciples.filter((x) => x.teacher).length >= cap) return cap ? 'Todas as residências estão ocupadas.' : 'Construa as Residências dos Mestres.';
  d.teacher = true; return null;
}

// ───────── cultivo ─────────
export function breakthroughCost(stage: number) {
  const c: Record<string, number> = { herb: 4 + 3 * stage }; if (stage >= 2) c.spirit_stone = stage - 1; if (stage >= 3) c.ginseng = stage - 2; if (stage >= 5) c.dragon_steel = 1; return c;
}
export function breakthroughChance(S: GameState, dis: number, stage: number) { return clamp(0.55 + dis * 0.003 + facLvl(S, 'meditation') * 0.05 - stage * 0.06, 0.15, 0.95); }
export function breakthrough(S: GameState, who: string): string {
  const isP = who === 'player'; const d = isP ? null : S.disciples.find((x) => x.id === who); const cult = isP ? S.player.cult : d!.cult; const dis = isP ? S.player.attr.dis : d!.attr.dis;
  const st = cult.stage; if (st >= STAGES.length - 1) return 'Você alcançou o ápice do cultivo.';
  if (cult.qi < STAGES[st].qi) return `Precisa de ${STAGES[st].qi} de ki (tem ${Math.floor(cult.qi)}).`;
  const cost = breakthroughCost(st); for (const [m, n] of Object.entries(cost)) if ((S.materials[m] ?? 0) < n) return `Faltam materiais: ${m} ×${n}.`;
  for (const [m, n] of Object.entries(cost)) S.materials[m] -= n;
  const name = isP ? S.player.name : d!.name;
  if (Math.random() < breakthroughChance(S, dis, st)) {
    cult.stage++; cult.qi = 0; S.stats.breakthroughs++;
    if (isP) { S.player.cult.insight += 2 + cult.stage; for (const k of ['str', 'agi', 'end', 'int', 'spi'] as const) S.player.attr[k] += 3; S.sect.prestige += 10 * cult.stage; S.fame += 8 * cult.stage; }
    else { for (const k of ['str', 'agi', 'end', 'spi'] as const) d!.attr[k] += 2; S.sect.prestige += 4; d!.log.push(`Dia ${S.day}: alcançou ${STAGES[cult.stage].name}.`); }
    const msg = `${name} rompeu para o reino ${STAGES[cult.stage].name}!`; logMsg(S, msg, 'good'); return msg;
  }
  cult.qi = Math.floor(cult.qi * 0.55); if (!isP) d!.injured = 3; else S.player.cult.fails++;
  const msg = `${name} falhou no rompimento. O ki se dispersou.`; logMsg(S, msg, 'bad'); return msg;
}
export function meditateAction(S: GameState): string {
  const hall = facLvl(S, 'meditation'); const f = philFx(S);
  const gain = (8 + S.player.attr.spi * 0.8) * (hall ? 1 + 0.25 * hall : 0.5) * (1 + f.qi + (hasTech(S, 's_breath') ? 0.15 : 0));
  S.player.cult.qi += gain; S.player.attr.dis += 0.15; S.player.attr.spi += 0.12; return `Meditou e absorveu ${Math.round(gain)} de ki.`;
}
export function learnTech(S: GameState, id: string): string | null {
  const t = TECHS.find((x) => x.id === id); if (!t) return 'Técnica inexistente.'; const c = S.player.cult;
  if (c.techniques.includes(id)) return 'Já aprendida.'; if (c.stage < t.stage) return `Exige o reino ${STAGES[t.stage].name}.`;
  if (t.req && !c.techniques.includes(t.req)) return 'Exige uma técnica anterior.'; if (c.insight < t.cost) return `Exige ${t.cost} pontos de percepção.`;
  c.insight -= t.cost; c.techniques.push(id); logMsg(S, `Aprendeu a técnica ${t.name}.`, 'good'); return null;
}
export const attrLabel = (k: string) => ATTR_NAMES[k];
void SPECS;
