// Ciclo de tempo: períodos, fim de dia, produção da oficina, despesas semanais, viagens e encontros.
import type { CombatDef, CraftSel, GameState } from '../core/types';
import { MATERIAL_ORDER } from './util';
import { MATERIALS, recipeById } from '../core/data';
import { REGIONS, regionById } from '../core/worldData';
import { RNG, clamp } from '../core/rng';
import { STEP_ORDER, autoScores, buildItem, facLvl, hasTech, npcCtx } from './crafting';
import { addGold, logMsg, storageCap, storageUsed, weeklyCosts } from './economy';
import { trainDay, wageOf } from './people';
import { horseDay, travelMult } from './horses';
import { checkQuests, provinceTax, refreshContracts, rollEvent, worldTick } from './world';
import { smithTitle } from '../core/data';

export interface DayReport { day: number; lines: string[]; income: number; expense: number }
let last: DayReport | null = null;
export const lastReport = () => last;

function addMat(S: GameState, id: string, n: number): number { const k = Math.max(0, Math.min(n, storageCap(S) - storageUsed(S))); S.materials[id] = (S.materials[id] ?? 0) + k; return k; }

function produce(S: GameState, lines: string[]): void {
  const prod = S.sect.production; if (!prod) return;
  const smiths = S.disciples.filter((d) => d.task === 'smith' && d.spec === 'smith' && !d.injured).slice(0, facLvl(S, 'forge') + 1); if (!smiths.length) return;
  const r = recipeById(prod.recipe); let made = 0;
  for (const d of smiths) {
    const per = S.sect.focus === 'mass' && r.level <= 4 ? 2 : S.sect.focus === 'masterwork' ? (S.day % 2 === 0 ? 1 : 0) : 1;
    for (let k = 0; k < per; k++) {
      const pick = (kind: string) => MATERIAL_ORDER.filter((id) => MATERIALS[id].kind === kind && (S.materials[id] ?? 0) >= 1).sort((a, b) => MATERIALS[a].price - MATERIALS[b].price)[0];
      const sel: CraftSel = { recipe: r.id, metal: r.need.metal ? prod.metal : undefined, wood: r.need.wood ? pick('wood') : undefined, binding: r.need.binding ? pick('binding') : undefined, fuel: r.need.fuel ? pick('fuel') : undefined, design: {} };
      let ok = true; for (const key of ['metal', 'wood', 'binding', 'fuel'] as const) { const n = r.need[key] ?? 0; if (n > 0 && (!sel[key] || (S.materials[sel[key]!] ?? 0) < n)) ok = false; }
      if (!ok) { lines.push(`Faltam materiais para a produção de ${r.name}.`); return; }
      for (const key of ['metal', 'wood', 'binding', 'fuel'] as const) { const n = r.need[key] ?? 0; if (n > 0) S.materials[sel[key]!] -= n; }
      const lvl = Math.max(1, Math.round(2 + d.skills.smithing * 0.34 + (S.sect.focus === 'masterwork' ? 3 : 0) - (S.sect.focus === 'mass' ? 2 : 0)));
      const seed = Math.floor(Math.random() * 4294967295) >>> 0; const ctx = npcCtx(lvl, S.day, S.world.region, seed, d.cult.stage);
      const it = buildItem(ctx, sel, autoScores(ctx, new RNG(seed), r.steps), { id: d.id, name: d.name, level: lvl, title: smithTitle(lvl), renown: Math.round(S.rep / 2), isPlayer: false });
      it.history[0].text = `Forjada por ${d.name}, ferreiro da seita, em ${S.sect.name}.`; S.items.push(it); made++;
      d.skills.smithing = Math.min(100, d.skills.smithing + 0.35);
    }
  }
  if (made) lines.push(`A oficina produziu ${made}× ${r.name}.`);
}

export function endDay(S: GameState): DayReport {
  const lines: string[] = []; const g0 = S.gold; let inc = 0, exp = 0; const l0 = S.ledger.length;
  S.day++; S.period = 0;
  for (const k of Object.keys(S.saturation)) { S.saturation[k] *= 0.85; if (S.saturation[k] < 0.2) delete S.saturation[k]; }
  for (const d of S.disciples) trainDay(S, d, lines);
  produce(S, lines);
  const gl = facLvl(S, 'garden'); if (gl > 0) { const k = addMat(S, 'herb', gl); if (k) lines.push(`O jardim rendeu ${k} ervas.`); }
  horseDay(S, lines);
  S.player.cult.qi += 1 + S.player.cult.stage; if (facLvl(S, 'hall') > 0) S.influence += 0.5 * facLvl(S, 'hall');
  if (facLvl(S, 'library') > 0 && S.day % 15 === 0) { const g = Math.ceil(facLvl(S, 'library') / 2); S.player.cult.insight += g; lines.push(`Estudos na biblioteca: +${g} percepção.`); }
  if (hasTech(S, 's_aura')) S.sect.prestige += 0.1;
  for (const c of S.contracts.filter((x) => x.accepted && x.deadline < S.day)) { S.rep -= 2; lines.push(`Contrato expirado: ${c.title} (−2 reputação).`); logMsg(S, `Contrato expirado: ${c.title}.`, 'bad'); }
  S.contracts = S.contracts.filter((c) => c.deadline >= S.day);
  if (S.day % 7 === 0) {
    for (const d of S.disciples) d.wage = wageOf(S, d);
    const c = weeklyCosts(S);
    if (c.upkeep) addGold(S, -c.upkeep, 'Manutenção da seita', 'Instalações'); if (c.wages) addGold(S, -c.wages, 'Salários', 'Mestres e veteranos'); if (c.food) addGold(S, -c.food, 'Alimentação', 'Semana'); if (c.horses) addGold(S, -c.horses, 'Cavalos', 'Ração e cuidados'); if (c.tithe) addGold(S, -c.tithe, 'Mensalidades', 'Dízimo dos discípulos');
    let tax = 0; for (const r of REGIONS) if (S.world.provinces[r.id].owner === 'player' && r.id !== 'kasumi') tax += provinceTax(S, r.id);
    for (const f of Object.values(S.world.factions)) { if (f.status === 'ally') tax += 8; if (f.status === 'patron') tax += 12; if (f.status === 'vassal') tax += 15; }
    if (tax) { addGold(S, tax, 'Impostos e tributos', 'Províncias e aliados'); lines.push(`Impostos e tributos: +${tax} ryō.`); }
    lines.push(`Despesas semanais: −${c.total} ryō.`);
    if (S.gold < 0) { lines.push('Você está em dívida! Os discípulos murmuram.'); for (const d of S.disciples) d.attr.loy = clamp(d.attr.loy - 4, 0, 100); }
    for (const d of [...S.disciples]) if (d.attr.loy < 8 && !d.named) { S.disciples = S.disciples.filter((x) => x.id !== d.id); lines.push(`${d.name} abandonou a seita.`); logMsg(S, `${d.name} abandonou a seita por falta de lealdade.`, 'bad'); }
    refreshContracts(S);
  }
  if (S.day % 30 === 0) worldTick(S);
  rollEvent(S);
  for (const e of S.ledger.slice(l0)) { if (e.amt > 0) inc += e.amt; else exp -= e.amt; }
  void g0; for (const q of checkQuests(S)) lines.push(q);
  last = { day: S.day, lines, income: inc, expense: exp }; return last;
}
export function advancePeriod(S: GameState, n = 1): DayReport | null { S.period += n; let rep: DayReport | null = null; while (S.period >= 4) rep = endDay(S); return rep; }
export function sleep(S: GameState): DayReport { S.period = 0; return endDay(S); }
export function passDays(S: GameState, n: number): string[] { const out: string[] = []; for (let i = 0; i < n; i++) out.push(...endDay(S).lines); return out; }

// ───────── viagens ─────────
export function travelInfo(S: GameState, to: string): { ok: boolean; why?: string; days: number; cost: number } {
  const a = regionById(S.world.region), b = regionById(to);
  if (a.id === b.id) return { ok: false, why: 'Você já está aqui.', days: 0, cost: 0 };
  if (a.country !== b.country) {
    if (!(a.features.includes('port') && b.features.includes('port'))) return { ok: false, why: 'O mar só se cruza entre portos.', days: 0, cost: 0 };
    if (S.fame < 60) return { ok: false, why: 'Capitães só levam viajantes de renome (fama 60).', days: 0, cost: 0 };
    return { ok: S.gold >= 120, why: S.gold < 120 ? 'Passagem: 120 ryō.' : undefined, days: 7, cost: 120 };
  }
  const days = Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / (26 * travelMult(S)))); const cost = days * 3;
  return { ok: S.gold >= cost, why: S.gold < cost ? `Faltam ${cost - S.gold} ryō para a viagem.` : undefined, days, cost };
}
export function arrive(S: GameState, to: string, lines: string[]): void {
  S.world.region = to; S.cand = null; const r = regionById(to);
  if (!S.world.visited.includes(to)) { S.world.visited.push(to); S.fame += 2 + r.danger; S.world.regionRep[to] = (S.world.regionRep[to] ?? 0) + 1; lines.push(`Primeira visita a ${r.name}! (+fama)`); }
}
export function travel(S: GameState, to: string): { ok: boolean; text: string[]; combat?: CombatDef } {
  const inf = travelInfo(S, to); if (!inf.ok) return { ok: false, text: [inf.why ?? 'Impossível viajar.'] };
  const r = regionById(to); const text: string[] = []; addGold(S, -inf.cost, 'Viagens', `Para ${r.name}`);
  const dayLines = passDays(S, inf.days); arrive(S, to, text); text.unshift(`Viagem de ${inf.days} dia(s) até ${r.name}.`); text.push(...dayLines.slice(-3));
  let combat: CombatDef | undefined;
  if (Math.random() < 0.28 + r.danger * 0.06) {
    const roll = Math.random();
    if (roll < 0.45) { const pool = r.enemies; combat = { ctx: 'ambush', region: to, enemies: Array.from({ length: 2 + (Math.random() < 0.4 ? 1 : 0) }, () => pool[Math.floor(Math.random() * pool.length)]), title: 'Emboscada na Estrada', allies: S.disciples.filter((d) => d.task === 'ally' && !d.injured).map((d) => d.id).slice(0, 2), reward: 10 + r.danger * 8, danger: r.danger }; text.push('Emboscada! Inimigos bloqueiam a estrada.'); }
    else if (roll < 0.62) { const g = 20 + Math.round(Math.random() * 30) * r.danger; S.player.cult.qi += g; text.push(`Um santuário à beira do caminho: você meditou e ganhou ${g} de ki.`); }
    else if (roll < 0.82) { const m = r.resource[0] ?? 'iron_scrap'; const k = addMat(S, m, 2 + Math.floor(Math.random() * 3)); text.push(`Você encontrou ${k}× ${MATERIALS[m].name} na trilha.`); }
    else { S.rep += 1; text.push('Um viajante elogiou seu trabalho em todas as estalagens da estrada. (+1 reputação)'); }
  }
  void STEP_ORDER; return { ok: true, text, combat };
}
