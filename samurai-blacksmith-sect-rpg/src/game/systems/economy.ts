// Economia: preços de mercado por região/semana/demanda/reputação, compra e venda, despesas.
import type { GameState, Item } from '../core/types';
import { FACILITIES, MATERIALS, RECIPES, recipeById, facilityDef } from '../core/data';
import { regionById } from '../core/worldData';
import { hash2, hashStr } from '../core/rng';
import { facLvl, npcItem, philFx } from './crafting';

export const week = (S: GameState) => Math.floor((S.day - 1) / 7);
export const storageCap = (S: GameState) => 40 + 40 * facLvl(S, 'depot');
export const storageUsed = (S: GameState) => Object.values(S.materials).reduce((a, b) => a + b, 0);

export function addGold(S: GameState, amt: number, cat: string, note: string): void {
  S.gold += amt; S.ledger.push({ day: S.day, cat, amt, note }); if (S.ledger.length > 400) S.ledger.shift();
  if (amt > 0) S.stats.earned += amt; else S.stats.spent -= amt;
}
export function logMsg(S: GameState, text: string, tone: 'good' | 'bad' | 'info' = 'info'): void { S.log.push({ day: S.day, text, tone }); if (S.log.length > 120) S.log.shift(); }

export function matPrice(S: GameState, id: string, region = S.world.region): number {
  const m = MATERIALS[id]; const r = regionById(region);
  const f = 0.85 + 0.3 * hash2(week(S), hashStr(id), S.seed);
  const local = r.resource.includes(id) ? 0.8 : 1;
  return Math.max(1, Math.round(m.price * r.mult * f * local * (1 - philFx(S).cost * 0.5)));
}
export const canBuyMat = (S: GameState, id: string, region = S.world.region) => regionById(region).sells.includes(id);
export function buyMat(S: GameState, id: string, qty: number): string | null {
  if (!canBuyMat(S, id)) return 'Não vendido aqui.';
  const cost = matPrice(S, id) * qty; if (S.gold < cost) return 'Ryō insuficiente.';
  if (storageUsed(S) + qty > storageCap(S)) return 'Depósito cheio. Construa/melhore o Depósito de Materiais.';
  addGold(S, -cost, 'Materiais', `${qty}× ${MATERIALS[id].name}`); S.materials[id] = (S.materials[id] ?? 0) + qty; return null;
}
export function sellMat(S: GameState, id: string, qty: number): string | null {
  if ((S.materials[id] ?? 0) < qty) return 'Quantidade insuficiente.';
  const gain = Math.round(matPrice(S, id) * 0.5 * qty); S.materials[id] -= qty; addGold(S, gain, 'Venda de materiais', `${qty}× ${MATERIALS[id].name}`); return null;
}
export function demand(S: GameState, type: string, region = S.world.region): number {
  const r = regionById(region);
  let d = 0.8 + 0.6 * hash2(week(S), hashStr(type + region), S.seed);
  const rec = recipeById(type);
  const war = Object.values(S.world.provinces).filter((p) => p.unrest > 40).length;
  if (rec.kind === 'weapon' || rec.kind === 'armor' || rec.kind === 'helmet' || rec.kind === 'shield') d += war * 0.04 + (r.features.includes('battlefield') || r.features.includes('military') ? 0.25 : 0);
  if (rec.kind === 'instrument' && (r.features.includes('court') || r.features.includes('tavern'))) d += 0.2;
  if (rec.cls === 'bow' && r.features.includes('battlefield')) d += 0.1;
  return d * (1 - Math.min(0.5, (S.saturation[type] ?? 0) * 0.07));
}
export function holderOf(S: GameState, itemId: string): string | null {
  for (const [k, v] of Object.entries(S.player.equip)) if (v === itemId) return `player:${k}`;
  for (const t of Object.values(S.player.tools)) if (t === itemId) return 'player:tool';
  for (const d of S.disciples) for (const v of Object.values(d.equip)) if (v === itemId) return d.name;
  for (const h of S.horses) if (h.saddle === itemId || h.barding === itemId) return h.name;
  return null;
}
export function itemSellPrice(S: GameState, it: Item, region = S.world.region): number {
  const r = regionById(region); const rep = 1 + Math.min(0.4, S.rep / 1500) + Math.min(0.2, (S.world.regionRep[region] ?? 0) / 800) + philFx(S).price;
  const cond = 0.4 + 0.6 * (it.stats.durability / Math.max(1, it.stats.maxDurability));
  return Math.max(1, Math.round(it.baseValue * 0.82 * demand(S, it.type, region) * rep * cond * (0.9 + 0.1 * r.mult) * (it.kind === 'tool' ? 0.8 : 1)));
}
export function sellItem(S: GameState, id: string): string | null {
  const it = S.items.find((i) => i.id === id); if (!it) return 'Item não encontrado.';
  if (holderOf(S, id)) return 'Item equipado — desequipe antes de vender.';
  if (!regionById(S.world.region).features.includes('market')) return 'Não há mercado aqui.';
  const p = itemSellPrice(S, it); S.items = S.items.filter((i) => i.id !== id);
  addGold(S, p, 'Venda de equipamentos', it.name); S.stats.sold++; S.saturation[it.type] = (S.saturation[it.type] ?? 0) + 1;
  S.rep += it.grade >= 3 ? 0.8 : 0.1; S.world.regionRep[S.world.region] = (S.world.regionRep[S.world.region] ?? 0) + (it.grade >= 2 ? 1 : 0.2);
  logMsg(S, `Vendeu ${it.name} por ${p} ryō.`, 'good'); return null;
}
export interface ShopEntry { id: string; item: Item; price: number; sold: boolean }
export function shopStock(S: GameState, region = S.world.region): ShopEntry[] {
  const r = regionById(region); if (!r.features.includes('market')) return [];
  const level = 3 + r.danger * 3 + (r.features.includes('court') ? 6 : 0) + (r.features.includes('mine') ? 3 : 0);
  const out: ShopEntry[] = []; const w = week(S);
  for (let i = 0; i < 7; i++) {
    const h = hash2(w, hashStr(region), S.seed + i * 17); const rec = RECIPES[Math.floor(h * RECIPES.length)];
    const seed = Math.floor(hash2(i, w, hashStr(region) ^ S.seed) * 4294967295) >>> 0; const id = `shop_${region}_${w}_${i}`;
    const it = npcItem(S, rec.id, level + Math.floor(hash2(i, w, 3) * 8), region, seed, ['Mestre Takumi', 'Oficina Hayashi', 'Ferreiro Gorō', 'Armeiro Itō', 'Ferraria do Porto'][i % 5], 40);
    it.id = id; out.push({ id, item: it, price: Math.round(it.baseValue * 1.45 * (1 - philFx(S).price)), sold: !!S.flags['bought_' + id] });
  }
  return out;
}
export function buyShopItem(S: GameState, id: string): string | null {
  const e = shopStock(S).find((x) => x.id === id); if (!e || e.sold) return 'Indisponível.';
  if (S.gold < e.price) return 'Ryō insuficiente.';
  addGold(S, -e.price, 'Compra de equipamentos', e.item.name); const it: Item = JSON.parse(JSON.stringify(e.item)); it.id = id + '_' + S.day; it.history.push({ day: S.day, text: `Comprada por ${S.player.name} em ${regionById(S.world.region).name}.` });
  S.items.push(it); S.flags['bought_' + id] = true; return null;
}
export const scrollPrice = (lvl: number) => Math.round(70 * Math.pow(lvl, 1.35));
export function buyScroll(S: GameState, rid: string): string | null {
  const r = recipeById(rid); if (S.recipes.includes(rid)) return 'Receita já conhecida.';
  const p = scrollPrice(r.level); if (S.gold < p) return 'Ryō insuficiente.';
  addGold(S, -p, 'Pergaminhos', `Receita: ${r.name}`); S.recipes.push(rid); logMsg(S, `Aprendeu a receita ${r.name}.`, 'good'); return null;
}
export function weeklyCosts(S: GameState) {
  const f = philFx(S); const mult = Math.max(0.5, 1 + f.cost);
  const upkeep = Math.round(Object.entries(S.sect.facilities).reduce((a, [id, l]) => a + (l > 0 ? facilityDef(id).upkeep * l : 0), 0) * mult);
  const wages = Math.round(S.disciples.reduce((a, d) => a + d.wage, 0) * mult);
  const food = Math.round((S.disciples.length + 1) * 7 * mult); const horses = Math.round(S.horses.length * 7 * 1.2 * mult);
  const tithe = S.sect.rules.includes('tithe') ? -Math.round(S.disciples.length * 4) : 0;
  return { upkeep, wages, food, horses, tithe, total: upkeep + wages + food + horses + tithe };
}
export function ledgerSummary(S: GameState, days = 30) {
  const inc: Record<string, number> = {}, exp: Record<string, number> = {};
  for (const e of S.ledger) { if (e.day < S.day - days) continue; if (e.amt >= 0) inc[e.cat] = (inc[e.cat] ?? 0) + e.amt; else exp[e.cat] = (exp[e.cat] ?? 0) - e.amt; }
  return { inc, exp, totalIn: Object.values(inc).reduce((a, b) => a + b, 0), totalOut: Object.values(exp).reduce((a, b) => a + b, 0) };
}
void FACILITIES;
