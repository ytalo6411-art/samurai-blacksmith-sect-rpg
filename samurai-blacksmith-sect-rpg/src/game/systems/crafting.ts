// Pipeline único de fabricação: seleção de materiais + desempenho nas etapas + experiência do ferreiro => item único e persistente.
import type { CraftSel, GameState, Item, ItemStats, Look, Maker, StepId } from '../core/types';
import { MATERIALS, ORN_LEVEL, PHILOSOPHIES, RECIPES, RULES, recipeById, smithTitle, smithXpFor, type Fx } from '../core/data';
import { RNG, clamp, hash2, hashStr, rnd32, uid } from '../core/rng';

export const STEP_ORDER: StepId[] = ['heat', 'hammer', 'shape', 'quench', 'sharpen', 'polish', 'assemble'];
export const hasTech = (S: GameState, id: string) => S.player.cult.techniques.includes(id);
export const facLvl = (S: GameState, id: string) => S.sect.facilities[id] ?? 0;
export function philFx(S: GameState): Required<Fx> {
  const t: Required<Fx> = { quality: 0, loy: 0, qi: 0, price: 0, train: 0, dur: 0, power: 0, dis: 0, rep: 0, cost: 0, recruit: 0 };
  const add = (f: Fx) => { for (const k of Object.keys(f) as (keyof Fx)[]) t[k] += f[k] ?? 0; };
  const p = PHILOSOPHIES.find((x) => x.id === S.sect.philosophy); if (p) add(p.fx);
  for (const r of S.sect.rules) { const d = RULES.find((x) => x.id === r); if (d) add(d.fx); }
  if (S.sect.specialty === 'trade') t.price += 0.06; if (S.sect.specialty === 'forge') t.quality += 2; if (S.sect.specialty === 'spirit') t.qi += 0.15; if (S.sect.specialty === 'warriors') t.train += 0.08;
  return t;
}
export interface BuildCtx {
  day: number; region: string; level: number; stage: number; seed: number; forge: number; qCap: number; philQ: number; philDur: number;
  skill: (s: StepId) => number; tool: (s: StepId) => number; tech: (id: string) => boolean; medium?: 'water' | 'oil' | 'warm'; allowSpirit: boolean;
}
export function toolBonus(S: GameState, step: StepId): number {
  const get = (k: string) => { const id = S.player.tools[k]; const it = id ? S.items.find((i) => i.id === id) : undefined; return it ? it.stats.quality / 100 * (it.stats.durability / Math.max(1, it.stats.maxDurability) > 0.2 ? 1 : 0.4) : 0; };
  const m: Record<StepId, number> = {
    heat: get('tongs') * 0.1 + get('bellows') * 0.06, hammer: get('hammer') * 0.12, shape: get('hammer') * 0.06, quench: get('bellows') * 0.05,
    sharpen: get('whetstone') * 0.12, polish: get('whetstone') * 0.08, assemble: 0,
  };
  return m[step] + get('anvil') * 0.06;
}
export const qualityCap = (S: GameState) => Math.min(99, 62 + 1.3 * S.player.smith.level + (S.player.tools.anvil ? 3 : 0) + (S.player.tools.hammer ? 2 : 0));
export function makerOf(S: GameState): Maker { return { id: 'player', name: S.player.name, level: S.player.smith.level, title: smithTitle(S.player.smith.level), renown: Math.round(S.rep), isPlayer: true }; }
export function playerCtx(S: GameState, seed: number): BuildCtx {
  const f = philFx(S);
  return {
    day: S.day, region: S.world.region, level: S.player.smith.level, stage: S.player.cult.stage, seed, forge: facLvl(S, 'forge'), qCap: qualityCap(S), philQ: f.quality, philDur: f.dur,
    skill: (s) => S.player.smith.skills[s] / 100, tool: (s) => toolBonus(S, s), tech: (id) => hasTech(S, id), allowSpirit: S.player.cult.stage >= 2,
  };
}
export function npcCtx(level: number, day: number, region: string, seed: number, stage = 0): BuildCtx {
  const sk = clamp(0.06 + level / 36, 0.05, 1);
  return { day, region, level, stage, seed, forge: Math.floor(level / 10), qCap: 62 + 1.3 * level, philQ: 0, philDur: 0, skill: () => sk, tool: () => 0.02 * Math.min(4, level / 8), tech: (id) => (level >= 16 && (id === 'f_fold' || id === 'f_clay')) || (stage >= 4 && id === 'f_soul'), allowSpirit: stage >= 2 };
}
export function autoScores(ctx: BuildCtx, rng: RNG, steps: StepId[]): Record<StepId, number> {
  const out = {} as Record<StepId, number>;
  for (const s of STEP_ORDER) out[s] = clamp(ctx.skill(s) * 0.9 + 0.05 + rng.range(-0.12, 0.1), 0.05, 1);
  void steps; return out;
}
export const gradeOf = (q: number) => (q < 30 ? 0 : q < 50 ? 1 : q < 68 ? 2 : q < 82 ? 3 : q < 92 ? 4 : 5);

const NOUNS = ['da Névoa', 'do Corvo', 'da Garça', 'do Tigre', 'da Lua Cinzenta', 'do Orvalho', 'do Trovão Distante', 'da Cerejeira', 'da Montanha', 'do Vento Norte', 'do Crisântemo', 'da Carpa', 'do Pinheiro Solitário', 'da Aurora', 'do Silêncio', 'da Raposa', 'do Rio Escuro', 'da Fênix', 'do Bambu', 'da Neve Fina'];
const FXN: Record<string, string> = { ember: 'da Brasa Viva', frost: 'da Geada Eterna', storm: 'da Tempestade', spirit: 'do Espírito Errante', sun: 'do Sol Nascente', blood: 'da Sede Carmesim' };
function nameFor(recipeName: string, grade: number, fx: string, rng: RNG): string {
  const noun = fx !== 'none' && grade >= 3 && rng.chance(0.7) ? FXN[fx] : rng.pick(NOUNS);
  const pre = grade === 0 ? 'Tosca ' : '';
  return `${pre}${recipeName} ${noun}`.replace('Tosca Katana', 'Katana tosca').replace(/^Tosca /, '');
}

export function makeLook(sel: CraftSel, ctx: BuildCtx, eff: Record<StepId, number>, rng: RNG, seed: number, grade: number): Look {
  const r = recipeById(sel.recipe); const d = sel.design;
  const vis = (eff.shape + eff.hammer + eff.polish) / 3;
  const maxOrn = ORN_LEVEL.reduce((m, l, i) => (ctx.level >= l ? i : m), 0);
  const metal = sel.metal ? MATERIALS[sel.metal] : undefined;
  let fx = 'none';
  if (grade >= 3 && metal?.fx) fx = metal.fx;
  if (grade >= 3 && sel.additive === 'spirit_stone' && ctx.tech('f_spirit') && ctx.allowSpirit) fx = metal?.fx ?? 'spirit';
  if (grade >= 5 && sel.additive === 'gold_leaf' && fx === 'none') fx = 'sun';
  const cross = sel.recipe === 'tsurugi' || sel.recipe === 'jian';
  return {
    seed, len: d.len ?? 0.3 + rng.next() * 0.4, curve: d.curve ?? 0.3 + rng.next() * 0.5, thick: d.thick ?? rng.next(), wide: d.wide ?? 0.3 + rng.next() * 0.4,
    tip: d.tip ?? rng.int(0, 2), steel: sel.metal ?? 'iron_scrap', tone: clamp(0.12 + eff.polish * 0.9, 0, 1), hamon: d.hamon ?? rng.int(0, 4),
    guard: d.guard ?? (cross ? 4 : rng.int(0, 3)), guardMat: d.guardMat ?? rng.pick(['iron_scrap', 'bronze', 'black_iron']), handle: d.handle ?? rng.int(0, 3),
    wrap: d.wrap ?? rng.pick(['black', 'white', 'red', 'indigo', 'green', 'brown', 'gold', 'purple']),
    lacquer: 'lacquer' in d ? (d.lacquer ?? null) : rng.chance(0.75) ? rng.pick(['black', 'vermilion', 'indigo', 'jade', 'white', 'gold']) : null,
    orn: Math.min(d.orn ?? 0, maxOrn), wear: 0, fx, rough: clamp((0.86 - vis) * 1.8, 0, 1), mark: hashStr(String(r.id) + seed) % 4, wave: 0,
    style: d.style ?? rng.int(0, 3), wood: sel.wood ?? 'cedar',
  };
}

export function buildItem(ctx: BuildCtx, sel: CraftSel, scoresIn: Partial<Record<StepId, number>>, maker: Maker): Item {
  const r = recipeById(sel.recipe); const rng = new RNG(ctx.seed ^ 0x51ed);
  const eff = {} as Record<StepId, number>;
  const techB = (s: StepId) => (s === 'hammer' && ctx.tech('f_rhythm') ? 0.04 : 0) + (s === 'heat' && ctx.tech('f_sense') ? 0.05 : 0) + (s === 'quench' && ctx.tech('f_clay') ? 0.06 : 0) + (ctx.forge * 0.01);
  for (const s of STEP_ORDER) {
    const perf = scoresIn[s] ?? ctx.skill(s) * 0.85 + 0.08;
    eff[s] = clamp(0.58 * perf + 0.42 * ctx.skill(s) + ctx.tool(s) + techB(s), 0.05, 1);
  }
  const used = r.steps.length ? r.steps : STEP_ORDER;
  const effAvg = used.reduce((a, s) => a + eff[s], 0) / used.length;
  const metal = sel.metal ? MATERIALS[sel.metal] : undefined; const wood = sel.wood ? MATERIALS[sel.wood] : undefined; const bind = sel.binding ? MATERIALS[sel.binding] : undefined;
  const fuel = sel.fuel ? MATERIALS[sel.fuel] : undefined; const add = sel.additive ? MATERIALS[sel.additive] : undefined;
  const prim = metal ?? wood ?? bind ?? MATERIALS.iron_scrap;
  const matQ = metal ? (metal.sharp + metal.resil + metal.flex * 0.5) / 25 : ((prim.resil + prim.flex) / 20 + prim.tier * 0.05);
  const extra = (bind ? bind.tier * 0.006 : 0) + (fuel ? fuel.tier * 0.01 : 0) + (sel.additive === 'clay_fine' ? 0.03 : 0) + (sel.additive === 'spirit_stone' && ctx.tech('f_spirit') ? 0.04 : 0) + (sel.additive === 'jade' ? 0.015 : 0);
  let q = 100 * (0.34 * clamp(matQ, 0, 1) + 0.66 * effAvg + extra) + (ctx.tech('f_fold') ? 6 : 0) + (ctx.tech('f_sense') ? 4 : 0) + ctx.forge * 1.5 + ctx.philQ;
  const cap = ctx.tech('f_soul') ? 100 : Math.min(91, ctx.qCap);
  q = clamp(q, 5, cap);
  const grade = gradeOf(q);
  const medium = ctx.medium ?? 'oil'; const mBias = medium === 'water' ? 0.2 : medium === 'warm' ? -0.2 : 0;
  const hardness = clamp(0.5 + mBias + (eff.quench - 0.5) * 0.4 + ((metal?.sharp ?? 5) - 5) * 0.03, 0.1, 1);
  const lvl = (x: number) => Math.max(1, Math.min(10, Math.round(1 + 9 * clamp(x, 0, 1))));
  const isBlade = r.kind === 'weapon' && r.dmg !== undefined && r.cls !== 'bow';
  const sharpness = isBlade ? lvl(0.3 * ((metal?.sharp ?? 4) / 10) + 0.4 * eff.sharpen + 0.15 * hardness + 0.15 * eff.quench) : r.kind === 'weapon' ? lvl(0.5 * eff.shape + 0.3 * ((prim.flex) / 10) + 0.2 * eff.polish) : 0;
  const resilience = lvl(0.4 * (prim.resil / 10) + 0.3 * eff.hammer + 0.15 * eff.heat + 0.15 * (1 - hardness * 0.6));
  const flexibility = lvl(0.45 * (prim.flex / 10) + 0.35 * (1 - hardness) + 0.2 * eff.heat);
  const wtMult = (metal?.wt ?? wood?.wt ?? 1) * (0.92 + 0.16 * rng.next());
  const weight = Math.round(r.base.wt * wtMult * 100) / 100;
  const balance = lvl(0.45 * eff.shape + 0.4 * eff.assemble + 0.15 - Math.max(0, weight - r.base.wt * 1.25) * 0.05);
  const precision = lvl(0.35 * ((balance - 1) / 9) + 0.3 * eff.polish + 0.35 * eff.shape);
  const finish = lvl(eff.polish * (0.8 + 0.2 * eff.assemble));
  const maxDur = Math.round(r.base.dur * (0.6 + (resilience / 10) * 0.7) * (1 + q / 200) * (1 + ctx.philDur));
  const attack = r.base.atk ? Math.round(r.base.atk * (0.55 + 0.9 * q / 100) * (0.8 + 0.4 * sharpness / 10) * 10) / 10 : 0;
  const defense = r.base.def ? Math.round(r.base.def * (0.55 + 0.9 * q / 100) * (0.8 + 0.4 * resilience / 10) * 10) / 10 : 0;
  const stats: ItemStats = { quality: Math.round(q * 10) / 10, attack, defense, sharpness, resilience, durability: maxDur, maxDurability: maxDur, weight, balance, flexibility, precision, finish, hardness: Math.round(hardness * 100) / 100 };
  const look = makeLook(sel, ctx, eff, new RNG(ctx.seed ^ 0xabc1), ctx.seed, grade);
  const baseValue = Math.max(2, Math.round(r.base.price * (0.35 + Math.pow(q / 55, 2.2)) * (1 + 0.28 * (prim.tier - 1)) * (1 + maker.renown / 600) * [0.6, 0.9, 1.1, 1.5, 2.4, 6][grade]));
  const region = ctx.region;
  const item: Item = {
    id: uid('it'), type: r.id, kind: r.kind, name: nameFor(r.name, grade, look.fx, new RNG(ctx.seed ^ 0x77)), seed: ctx.seed, mats: { metal: sel.metal, wood: sel.wood, binding: sel.binding, fuel: sel.fuel, additive: sel.additive },
    stats, look, maker, madeDay: ctx.day, madeIn: region, history: [], baseValue, grade, steps: STEP_ORDER.map((s) => Math.round(eff[s] * 100)),
  };
  item.history.push({ day: ctx.day, text: `Forjada por ${maker.name} (${maker.title}${maker.level ? `, nv ${maker.level}` : ''}) usando ${[sel.metal, sel.wood].filter(Boolean).map((m) => MATERIALS[m!].name).join(' + ') || 'materiais simples'}${add ? ` e ${add.name}` : ''}.` });
  if (grade >= 4) item.history.push({ day: ctx.day, text: grade === 5 ? 'Uma lâmina destinada à lenda — o aço parece ouvir quem a segura.' : 'Obra-prima: o ferreiro sabe que superou a si mesmo.' });
  return item;
}

export function canCraft(S: GameState, sel: CraftSel): string | null {
  const r = recipeById(sel.recipe);
  if (!S.recipes.includes(r.id)) return 'Receita desconhecida.';
  if (S.player.smith.level < r.level) return `Exige nível de ferreiro ${r.level}.`;
  if (facLvl(S, 'forge') < 1) return 'Você precisa de uma oficina.';
  const need: [string, 'metal' | 'wood' | 'binding' | 'fuel'][] = [['metal', 'metal'], ['wood', 'wood'], ['binding', 'binding'], ['fuel', 'fuel']];
  for (const [k] of need) { const n = r.need[k as 'metal'] ?? 0; if (n > 0) { const id = sel[k as 'metal']; if (!id) return `Escolha um material: ${k === 'metal' ? 'metal' : k === 'wood' ? 'madeira' : k === 'binding' ? 'amarração' : 'combustível'}.`; if ((S.materials[id] ?? 0) < n) return `Faltam ${MATERIALS[id].name} (precisa ${n}).`; } }
  if (sel.additive) { if ((S.materials[sel.additive] ?? 0) < 1) return 'Sem o aditivo escolhido.'; if (sel.additive === 'spirit_stone' && S.player.cult.stage < 2) return 'Pedras Espirituais exigem o reino Fluxo de Ki.'; }
  if (r.id === 'jade_pendant' && sel.additive !== 'jade') return 'O pingente exige Jade como aditivo.';
  if (S.period >= 4) return 'Já é noite. Descanse.';
  return null;
}
export function consumeMats(S: GameState, sel: CraftSel): void {
  const r = recipeById(sel.recipe);
  for (const k of ['metal', 'wood', 'binding', 'fuel'] as const) { const n = r.need[k] ?? 0; const id = sel[k]; if (n > 0 && id) { let use = n; if (k === 'metal' && hasTech(S, 'f_fold') && Math.random() < 0.25) use = Math.max(1, n - 1); S.materials[id] -= use; } }
  if (sel.additive) S.materials[sel.additive] -= 1;
}
export function gainSmith(S: GameState, steps: StepId[], eff: Partial<Record<StepId, number>>, item: Item): string[] {
  const out: string[] = []; const sm = S.player.smith;
  for (const s of steps) { const g = 0.5 + (eff[s] ?? 0.5) * 1.2; sm.skills[s] = Math.min(100, sm.skills[s] + g * (1 - sm.skills[s] / 130)); }
  sm.xp += recipeById(item.type).level * 4 + 8 + Math.round(item.stats.quality / 10);
  while (sm.xp >= smithXpFor(sm.level) && sm.level < 40) { sm.xp -= smithXpFor(sm.level); sm.level++; for (const s of Object.keys(sm.skills) as StepId[]) sm.skills[s] = Math.min(100, sm.skills[s] + 1.5); out.push(`Nível de ferreiro ${sm.level}: ${smithTitle(sm.level)}!`); }
  return out;
}
export function craftItem(S: GameState, sel: CraftSel, scores: Partial<Record<StepId, number>>, medium?: 'water' | 'oil' | 'warm'): { item: Item; notes: string[] } {
  const r = recipeById(sel.recipe); const seed = S.nextSeed; S.nextSeed = rnd32();
  consumeMats(S, sel);
  const ctx = playerCtx(S, seed); ctx.medium = medium;
  const item = buildItem(ctx, sel, scores, makerOf(S));
  S.items.push(item); S.stats.crafted++; S.stats.bestQuality = Math.max(S.stats.bestQuality, item.stats.quality);
  if (item.grade === 5) { S.stats.legends++; S.fame += 30; }
  const notes = gainSmith(S, r.steps, Object.fromEntries(STEP_ORDER.map((s, i) => [s, (item.steps?.[i] ?? 50) / 100])), item);
  S.player.cult.qi += 2 + item.grade * 3; S.rep += item.grade >= 3 ? item.grade - 1 : 0.2; S.fame += item.grade >= 4 ? 4 : 0;
  return { item, notes };
}
export function previewLook(S: GameState, sel: CraftSel): Look {
  const ctx = playerCtx(S, S.nextSeed); const eff = {} as Record<StepId, number>;
  for (const s of STEP_ORDER) eff[s] = clamp(0.58 * (ctx.skill(s) * 0.9 + 0.1) + 0.42 * ctx.skill(s) + ctx.tool(s), 0.05, 1);
  return makeLook(sel, ctx, eff, new RNG(ctx.seed ^ 0xabc1), ctx.seed, 2);
}
export function estimateQuality(S: GameState, sel: CraftSel): { lo: number; hi: number; cap: number } {
  const ctx = playerCtx(S, 1); const r = recipeById(sel.recipe);
  const sk = STEP_ORDER.reduce((a, s) => a + ctx.skill(s), 0) / 7;
  const metal = sel.metal ? MATERIALS[sel.metal] : undefined; const prim = metal ?? (sel.wood ? MATERIALS[sel.wood] : MATERIALS.iron_scrap);
  const matQ = metal ? (metal.sharp + metal.resil + metal.flex * 0.5) / 25 : ((prim.resil + prim.flex) / 20 + prim.tier * 0.05);
  const f = (perf: number) => 100 * (0.34 * clamp(matQ, 0, 1) + 0.66 * clamp(0.58 * perf + 0.42 * sk + 0.03, 0, 1)) + (ctx.tech('f_fold') ? 6 : 0) + (ctx.tech('f_sense') ? 4 : 0) + ctx.forge * 1.5 + ctx.philQ;
  void r; const cap = ctx.tech('f_soul') ? 100 : Math.min(91, ctx.qCap);
  return { lo: Math.round(Math.min(cap, f(sk * 0.8))), hi: Math.round(Math.min(cap, f(1))), cap: Math.round(cap) };
}
export function npcItem(S: Pick<GameState, 'day'>, recipeId: string, level: number, region: string, seed: number, makerName = 'Artesão anônimo', renown = 0): Item {
  const rng = new RNG(seed); const r = recipeById(recipeId);
  const tier = level < 6 ? ['iron_scrap', 'tamahagane_lo'] : level < 14 ? ['tamahagane_lo', 'tamahagane', 'black_iron', 'bronze'] : level < 24 ? ['tamahagane', 'black_iron', 'ice_steel', 'meteoric'] : ['meteoric', 'spirit_silver', 'dragon_steel', 'ice_steel'];
  const woods = level < 8 ? ['cedar', 'bamboo', 'oak'] : ['hinoki', 'oak', 'ebony', 'bamboo'];
  const binds = level < 8 ? ['hemp', 'cotton', 'leather'] : ['silk', 'leather', 'lacquered_leather'];
  const sel: CraftSel = { recipe: recipeId, metal: r.need.metal ? rng.pick(tier) : undefined, wood: r.need.wood ? rng.pick(woods) : undefined, binding: r.need.binding ? rng.pick(binds) : undefined, fuel: r.need.fuel ? 'charcoal' : undefined, design: { orn: level >= 8 ? rng.int(0, 2) : 0 } };
  const ctx = npcCtx(level, S.day, region, seed);
  const scores = autoScores(ctx, rng, r.steps);
  return buildItem(ctx, sel, scores, { id: 'npc_' + makerName, name: makerName, level, title: smithTitle(level), renown, isPlayer: false });
}
export const syncWear = (it: Item) => { it.look.wear = clamp(1 - it.stats.durability / Math.max(1, it.stats.maxDurability), 0, 0.95); };
export const repairCost = (it: Item) => Math.round(it.baseValue * 0.14 * (1 - it.stats.durability / Math.max(1, it.stats.maxDurability))) + (it.stats.durability < it.stats.maxDurability ? 2 : 0);
export function ensureRecipe(S: GameState, id: string): boolean { if (S.recipes.includes(id)) return false; S.recipes.push(id); return true; }
export const unknownRecipes = (S: GameState) => RECIPES.filter((r) => !S.recipes.includes(r.id));
void hash2;
