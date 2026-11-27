// Mundo vivo: poder político, contratos, missões principais, eventos, diplomacia, campanhas militares e resultados de combate.
import type { CombatDef, CombatResult, Contract, GameState, Item } from '../core/types';
import { MATERIALS, RECIPES, STAGES, recipeById } from '../core/data';
import { ENEMIES, FACTIONS, REGIONS, factionById, regionById } from '../core/worldData';
import { LEGENDS } from '../art/weaponArt';
import { RNG, clamp, hash2, hashStr, rnd32, uid } from '../core/rng';
import { facLvl, hasTech, npcItem, syncWear } from './crafting';
import { addGold, itemSellPrice, holderOf, logMsg, storageCap, storageUsed } from './economy';
import { generateDisciple, makeNamed, maxMembers, power, playerPower, recruit, uniform } from './people';
import { genHorse, horseCap } from './horses';

// ───────────── Posição política ─────────────
export const RANKS = ['Ferreiro Desconhecido', 'Ferreiro de Renome', 'Mestre de Seita', 'Líder de Grande Seita', 'Conselheiro de Senhor', 'Governador de Província', 'Senhor Feudal (Daimyō)', 'Soberano de Reino', 'Governante do Japão (Shōgun)', 'Imperador do Oriente'];
export const RANK_HINT = [
  'Tenha reputação 60 ou fama 40.', 'Dojo, 3 discípulos e a seita fundada.', '10 discípulos, 300 de prestígio e o Quartel-General.', 'Aliança (relação 60+) com um senhor feudal ou a Corte e 100 de influência.',
  'Conquiste 1 província além do seu vale.', 'Controle 3 províncias.', 'Controle 6 províncias (ou vassalos).', 'Controle (ou tenha como vassalos) 9 das 10 províncias do Japão, incluindo a capital.', 'Controle 3 das 4 províncias da China.',
];
export const ownedProvinces = (S: GameState, country?: 'jp' | 'cn') => REGIONS.filter((r) => S.world.provinces[r.id]?.owner === 'player' && (!country || r.country === country));
export function controlled(S: GameState, country: 'jp' | 'cn'): number {
  return REGIONS.filter((r) => r.country === country).filter((r) => { const o = S.world.provinces[r.id].owner; return o === 'player' || S.world.factions[o]?.status === 'vassal'; }).length;
}
export function rankIndex(S: GameState): number {
  const owned = ownedProvinces(S).filter((r) => r.id !== 'kasumi').length; const jpC = controlled(S, 'jp'); const cnC = controlled(S, 'cn');
  const allied = FACTIONS.some((f) => (f.kind === 'lord' || f.kind === 'court') && ['ally', 'patron', 'vassal'].includes(S.world.factions[f.id]?.status) && S.world.factions[f.id].rel >= 60);
  const heianOk = ['player'].includes(S.world.provinces.heian.owner) || S.world.factions[S.world.provinces.heian.owner]?.status === 'vassal';
  const conds = [
    S.rep >= 60 || S.fame >= 40, facLvl(S, 'dojo') >= 1 && S.disciples.length >= 3, S.disciples.length >= 10 && S.sect.prestige >= 300 && facLvl(S, 'hq') >= 1, allied && S.influence >= 100,
    owned >= 1, owned >= 3, owned >= 6 || (owned >= 4 && jpC >= 6), jpC >= 9 && heianOk, cnC >= 3,
  ];
  let r = 0; for (const c of conds) { if (c) r++; else break; } return r;
}

// ───────────── Lendas ─────────────
export function makeLegend(S: GameState, id: string): Item {
  const L = LEGENDS[id]; const seed = hashStr(id) >>> 0; const base = npcItem(S, L.type, 38, S.world.region, seed, 'Mestre Desconhecido', 900);
  const it: Item = { ...base, id: uid('it'), name: L.name, legend: id, grade: 5, look: { ...base.look, ...L.look, legend: id, seed, wood: L.look.wood ?? base.look.wood } as Item['look'] };
  it.stats = { ...it.stats, quality: 97, attack: Math.round(it.stats.attack * 1.45 * 10) / 10, sharpness: 10, resilience: 10, finish: 10, precision: 9, balance: 9, durability: it.stats.maxDurability * 1.2, maxDurability: Math.round(it.stats.maxDurability * 1.2) };
  it.baseValue = 6000; it.maker = { id: 'legend', name: 'Forja Ancestral', level: 40, title: 'Lenda', renown: 999, isPlayer: false };
  it.history = [{ day: 0, text: L.desc }, { day: S.day, text: `Encontrada por ${S.player.name}.` }]; return it;
}

// ───────────── Contratos ─────────────
const CLIENTS = ['Mercador Sōta', 'Capitão Ishikawa', 'Dama Kikuyo', 'Velho Jirōbei', 'Monge Ryōkan', 'Lorde Hoshino (emissário)', 'Estalajadeira Oume', 'Ronin Kagemaru', 'Oficial Tachibana', 'Cortesã Shizuka'];
export function refreshContracts(S: GameState): void {
  S.contracts = S.contracts.filter((c) => c.accepted && c.deadline >= S.day);
  const wk = Math.floor((S.day - 1) / 7);
  for (const r of REGIONS) {
    if (!r.features.includes('board') && !r.features.includes('military')) continue;
    const rng = new RNG(hashStr(r.id) ^ (wk * 104729) ^ S.seed); const n = rng.int(1, 3);
    for (let i = 0; i < n; i++) S.contracts.push(genContract(S, r.id, rng, `${r.id}_${wk}_${i}`));
  }
}
function genContract(S: GameState, regionId: string, rng: RNG, id: string): Contract {
  const r = regionById(regionId); const kind = rng.weighted(['commission', 'hunt', 'supply', 'military'] as const, (k) => (k === 'military' ? (r.features.includes('military') ? 3 : 0) : k === 'hunt' ? 2 : k === 'commission' ? 4 : 2));
  const client = rng.pick(CLIENTS); const lvl = Math.max(1, Math.floor(S.player.smith.level * 0.8) + rng.int(-1, 4));
  const known = RECIPES.filter((x) => (x.kind === 'weapon' || x.kind === 'armor' || x.kind === 'helmet' || x.kind === 'shield') && x.level <= Math.max(3, S.player.smith.level + 2));
  const base: Contract = { id, kind, title: '', client, region: regionId, text: '', req: {}, reward: 0, rep: 1, deadline: S.day + rng.int(10, 24), accepted: false };
  if (kind === 'commission') {
    const rec = rng.pick(known); const minQ = clamp(25 + lvl * 3 + rng.int(0, 15), 25, 92); const pr = rec.base.price * (0.35 + Math.pow(minQ / 55, 2.2));
    base.req = { type: rec.id, minQ, minSharp: rec.kind === 'weapon' && rec.cls !== 'bow' && rng.chance(0.5) ? Math.min(8, 2 + Math.floor(minQ / 14)) : undefined };
    base.reward = Math.round(pr * 1.7 + 20); base.rep = 2 + Math.floor(minQ / 30); base.title = `Encomenda: ${rec.name}`; base.text = `${client} deseja ${rec.name} de qualidade ${minQ}+${base.req.minSharp ? ` e afiação ${base.req.minSharp}+` : ''}.`;
  } else if (kind === 'military') {
    const rec = rng.pick(known.filter((x) => x.kind === 'weapon' || x.kind === 'armor')); const minQ = clamp(35 + lvl * 2, 35, 85); const cnt = rng.int(2, 4);
    base.req = { type: rec.id, minQ, count: cnt }; base.reward = Math.round(rec.base.price * (0.35 + Math.pow(minQ / 55, 2.2)) * cnt * 1.55 + 60); base.rep = 6; base.title = `Contrato militar: ${cnt}× ${rec.name}`; base.text = `${client} precisa equipar tropas: ${cnt}× ${rec.name} (qualidade ${minQ}+).`;
  } else if (kind === 'supply') {
    const mat = rng.pick(r.sells.filter((m) => MATERIALS[m] && MATERIALS[m].tier <= 4 && MATERIALS[m].kind !== 'additive')); const n = rng.int(4, 12);
    base.req = { mat, count: n }; base.reward = Math.round(MATERIALS[mat].price * n * 1.55); base.rep = 1; base.title = `Suprimento: ${n}× ${MATERIALS[mat].name}`; base.text = `${client} paga bem por ${n}× ${MATERIALS[mat].name}.`;
  } else {
    const en = rng.pick(r.enemies); const e = ENEMIES[en]; const n = rng.int(2, 3 + Math.floor(r.danger / 2));
    base.req = { enemy: en, count: n }; base.reward = Math.round((e.gold * n + 20) * 1.6); base.rep = 3; base.title = `Caçada: ${n}× ${e.name}`; base.text = `${client} pede que elimine ${n}× ${e.name} nos arredores de ${r.name}.`;
  }
  return base;
}
export const contractsHere = (S: GameState) => S.contracts.filter((c) => c.region === S.world.region && !c.accepted && c.deadline >= S.day);
export function acceptContract(S: GameState, id: string): string | null { const c = S.contracts.find((x) => x.id === id); if (!c) return 'Indisponível.'; if (S.contracts.filter((x) => x.accepted).length >= 6) return 'Muitos contratos ativos.'; c.accepted = true; return null; }
export function matchItems(S: GameState, c: Contract): Item[] {
  return S.items.filter((it) => !holderOf(S, it.id) && (!c.req.type || it.type === c.req.type) && it.stats.quality >= (c.req.minQ ?? 0) && it.stats.sharpness >= (c.req.minSharp ?? 0) && !it.legend);
}
export function completeContract(S: GameState, id: string): string | null {
  const c = S.contracts.find((x) => x.id === id && x.accepted); if (!c) return 'Contrato inexistente.';
  if (c.kind === 'hunt') return 'Vá até o local e cace os alvos (use a ação "Combater").';
  if (S.world.region !== c.region) return `Entregue em ${regionById(c.region).name}.`;
  if (c.kind === 'supply') { const m = c.req.mat!; if ((S.materials[m] ?? 0) < (c.req.count ?? 1)) return 'Materiais insuficientes.'; S.materials[m] -= c.req.count ?? 1; }
  else { const need = c.req.count ?? 1; const ms = matchItems(S, c); if (ms.length < need) return `Você precisa de ${need} item(ns) adequado(s) no inventário (${ms.length} disponíveis).`; const used = ms.sort((a, b) => a.stats.quality - b.stats.quality).slice(0, need).map((i) => i.id); S.items = S.items.filter((i) => !used.includes(i.id)); }
  finishContract(S, c); return null;
}
function finishContract(S: GameState, c: Contract): void {
  addGold(S, c.reward, 'Contratos', c.title); S.rep += c.rep; S.world.regionRep[c.region] = (S.world.regionRep[c.region] ?? 0) + c.rep; S.stats.delivered++; S.fame += c.kind === 'military' ? 4 : 1;
  if (c.kind === 'military') S.influence += 8; S.contracts = S.contracts.filter((x) => x.id !== c.id); logMsg(S, `Contrato concluído: ${c.title} (+${c.reward} ryō).`, 'good');
}
export function huntDef(S: GameState, c: Contract): CombatDef {
  const n = c.req.count ?? 2; const en: string[] = Array.from({ length: n }, () => c.req.enemy!);
  return { ctx: 'hunt', region: c.region, enemies: en, title: c.title, contract: c.id, allies: S.disciples.filter((d) => d.task === 'ally' && !d.injured).map((d) => d.id).slice(0, 2), reward: 0, danger: regionById(c.region).danger };
}

// ───────────── Missões principais ─────────────
export interface MainQuest { id: string; title: string; desc: string; check: (S: GameState) => boolean; gold?: number; rep?: number; insight?: number; fame?: number; prestige?: number }
export const MAIN_QUESTS: MainQuest[] = [
  { id: 'q_forge1', title: 'Primeiro Aço', desc: 'Forje seu primeiro equipamento.', check: (S) => S.stats.crafted >= 1, gold: 40 },
  { id: 'q_sale1', title: 'Primeira Venda', desc: 'Venda um equipamento a um mercador.', check: (S) => S.stats.sold >= 1, gold: 40, rep: 1 },
  { id: 'q_dojo', title: 'O Dojo Aberto', desc: 'Construa um Dojo para treinar guerreiros.', check: (S) => facLvl(S, 'dojo') >= 1, gold: 60, prestige: 5 },
  { id: 'q_disc3', title: 'Uma Escola Nasce', desc: 'Tenha 3 discípulos na seita.', check: (S) => S.disciples.length >= 3, gold: 80, rep: 3, prestige: 8 },
  { id: 'q_q70', title: 'Orgulho do Ferreiro', desc: 'Forje um equipamento de qualidade 70+.', check: (S) => S.stats.bestQuality >= 70, insight: 1, rep: 4, fame: 5 },
  { id: 'q_lv5', title: 'Mãos Calejadas', desc: 'Alcance o nível 5 de ferreiro.', check: (S) => S.player.smith.level >= 5, gold: 120 },
  { id: 'q_stage1', title: 'Corpo Temperado', desc: 'Rompa para o reino Corpo Temperado.', check: (S) => S.player.cult.stage >= 1, gold: 100, prestige: 10 },
  { id: 'q_horse', title: 'Quatro Cascos', desc: 'Tenha um cavalo na estrebaria.', check: (S) => S.horses.length >= 1, gold: 60 },
  { id: 'q_heian', title: 'Rumo à Capital', desc: 'Visite Heian-kyō.', check: (S) => S.world.visited.includes('heian'), rep: 4, fame: 5, gold: 80 },
  { id: 'q_disc6', title: 'Grande Família Marcial', desc: 'Tenha 6 discípulos e 100 de prestígio.', check: (S) => S.disciples.length >= 6 && S.sect.prestige >= 100, gold: 250, fame: 10 },
  { id: 'q_legend', title: 'Obra Lendária', desc: 'Forje (ou encontre) uma arma lendária.', check: (S) => S.stats.legends >= 1, fame: 40, insight: 2, gold: 500 },
  { id: 'q_conquer1', title: 'Primeira Bandeira', desc: 'Conquiste sua primeira província.', check: (S) => S.stats.conquests >= 1, fame: 30, gold: 400 },
  { id: 'q_gov', title: 'Governador', desc: 'Seja Governador de Província.', check: (S) => rankIndex(S) >= 5, fame: 50, gold: 800, insight: 2 },
  { id: 'q_daimyo', title: 'Senhor Feudal', desc: 'Torne-se Daimyō.', check: (S) => rankIndex(S) >= 6, fame: 90, gold: 2000, insight: 3 },
  { id: 'q_shogun', title: 'O Novo Shōgun', desc: 'Unifique o Japão.', check: (S) => rankIndex(S) >= 8, fame: 200, gold: 8000, insight: 5 },
  { id: 'q_emperor', title: 'Imperador do Oriente', desc: 'Conquiste a China e una o Oriente.', check: (S) => rankIndex(S) >= 9, fame: 500, gold: 20000, insight: 8 },
];
export function checkQuests(S: GameState): string[] {
  const out: string[] = [];
  for (const q of MAIN_QUESTS) if (!S.quests.includes(q.id) && q.check(S)) {
    S.quests.push(q.id); if (q.gold) addGold(S, q.gold, 'Missões', q.title); S.rep += q.rep ?? 0; S.fame += q.fame ?? 0; S.player.cult.insight += q.insight ?? 0; S.sect.prestige += q.prestige ?? 0;
    const m = `Missão cumprida: ${q.title}${q.gold ? ` (+${q.gold} ryō)` : ''}`; logMsg(S, m, 'good'); out.push(m);
  }
  const ri = rankIndex(S); const t = RANKS[ri]; if (!S.titles.includes(t)) { S.titles.push(t); out.push(`Novo posto: ${t}`); logMsg(S, `Seu posto agora é: ${t}.`, 'good'); }
  return out;
}

// ───────────── Eventos ─────────────
export interface GEvent { id: string; title: string; text: (S: GameState) => string; cond: (S: GameState) => boolean; choices: { label: string; run: (S: GameState) => string }[] }
const rr = (S: GameState, k: number) => new RNG(S.seed ^ S.day * 977 ^ k);
const addMat = (S: GameState, id: string, n: number) => { const room = Math.max(0, storageCap(S) - storageUsed(S)); const k = Math.min(n, room); S.materials[id] = (S.materials[id] ?? 0) + k; return k; };
export const EVENTS: GEvent[] = [
  { id: 'master', title: 'Mestre Itinerante', text: () => 'Um velho ferreiro de passagem observa sua oficina com olhar crítico e se oferece para compartilhar um segredo de ofício.', cond: (S) => S.day > 3,
    choices: [
      { label: 'Aprender sua técnica (30 ryō)', run: (S) => { if (S.gold < 30) return 'Você não tem ryō para o chá e a hospedagem.'; addGold(S, -30, 'Eventos', 'Mestre itinerante'); for (const k of Object.keys(S.player.smith.skills) as (keyof typeof S.player.smith.skills)[]) S.player.smith.skills[k] = Math.min(100, S.player.smith.skills[k] + 3); S.player.cult.insight += 1; return 'Suas habilidades de forja melhoraram em todas as etapas (+3) e você ganhou 1 de percepção.'; } },
      { label: 'Pedir uma receita esquecida', run: (S) => { const un = RECIPES.filter((r) => !S.recipes.includes(r.id) && r.level <= S.player.smith.level + 4); if (!un.length) return 'Ele sorri: você já conhece tudo o que ele sabia.'; const r = rr(S, 1).pick(un); S.recipes.push(r.id); return `Receita aprendida: ${r.name}!`; } },
      { label: 'Agradecer e dispensar', run: () => 'Ele parte sem dizer palavra.' },
    ] },
  { id: 'raid', title: 'Bandidos no Vale!', text: () => 'Um bando de saqueadores surge na estrada, de olho em sua oficina e nos estoques.', cond: (S) => S.day > 8,
    choices: [
      { label: 'Defender o vale (combate)', run: (S) => { const def: CombatDef = { ctx: 'raid', region: 'kasumi', enemies: ['bandit', 'bandit', 'ronin'], title: 'Defesa do Vale', allies: S.disciples.filter((d) => !d.injured).slice(0, 2).map((d) => d.id), reward: 60, danger: 1 }; S.flags.nextCombat = JSON.stringify(def); return 'Você empunha sua arma!'; } },
      { label: 'Pagar tributo (60 ryō)', run: (S) => { if (S.gold < 60) { S.rep -= 2; return 'Sem ryō! Eles levam o que podem. (−2 reputação)'; } addGold(S, -60, 'Eventos', 'Tributo a bandidos'); return 'Os bandidos se vão. Você sente o gosto amargo da derrota.'; } },
    ] },
  { id: 'merchant', title: 'Mercador com Excesso de Carga', text: () => 'Um mercador precisa vender depressa e oferece 8 unidades de material com 40% de desconto.', cond: () => true,
    choices: [
      { label: 'Comprar aço (Tamahagane Comum)', run: (S) => { const c = Math.round(MATERIALS.tamahagane_lo.price * 8 * 0.6); if (S.gold < c) return 'Você não tem ryō suficiente.'; if (storageCap(S) - storageUsed(S) < 8) return 'Seu depósito não tem espaço para a carga.'; addGold(S, -c, 'Materiais', 'Oferta do mercador'); const k = addMat(S, 'tamahagane_lo', 8); return `Comprou ${k} unidades de Tamahagane Comum por ${c} ryō.`; } },
      { label: 'Comprar couro e seda', run: (S) => { const c = Math.round((MATERIALS.leather.price * 4 + MATERIALS.silk.price * 4) * 0.6); if (S.gold < c) return 'Você não tem ryō suficiente.'; if (storageCap(S) - storageUsed(S) < 8) return 'Seu depósito não tem espaço para a carga.'; addGold(S, -c, 'Materiais', 'Oferta do mercador'); addMat(S, 'leather', 4); addMat(S, 'silk', 4); return `Comprou 4 couros e 4 sedas por ${c} ryō.`; } },
      { label: 'Recusar', run: () => 'O mercador segue viagem.' },
    ] },
  { id: 'stray', title: 'Cavalo Perdido', text: () => 'Um cavalo sem dono pasta perto do portão, ainda com resto de rédea.', cond: (S) => facLvl(S, 'stable') > 0 && S.horses.length < horseCap(S),
    choices: [
      { label: 'Acolhê-lo na estrebaria', run: (S) => { const r = rr(S, 3); const h = genHorse(r, r.pick(['kiso', 'dosanko', 'misaki']), 5); h.born = S.day - 200; h.history.push(`Dia ${S.day}: encontrado vagando perto da seita.`); S.horses.push(h); return `${h.name} agora faz parte da estrebaria.`; } },
      { label: 'Deixar partir', run: () => 'O cavalo desaparece na névoa.' },
    ] },
  { id: 'dispute', title: 'Briga no Dojo', text: (S) => { const a = S.disciples[0], b = S.disciples[1]; return `${a?.name ?? 'Um discípulo'} e ${b?.name ?? 'outro'} trocaram insultos, e o dojo ficou em silêncio.`; }, cond: (S) => S.disciples.length >= 2,
    choices: [
      { label: 'Punir com rigor', run: (S) => { for (const d of S.disciples.slice(0, 2)) { d.attr.dis += 3; d.attr.loy -= 4; } return 'A disciplina melhorou, mas a lealdade abalou.'; } },
      { label: 'Mediar com sabedoria', run: (S) => { for (const d of S.disciples.slice(0, 2)) d.attr.loy += 3; S.sect.prestige += 2; return 'Ambos se reconciliam e te respeitam mais.'; } },
      { label: 'Ignorar', run: (S) => { for (const d of S.disciples.slice(0, 2)) d.attr.loy -= 2; return 'A tensão fica no ar.'; } },
    ] },
  { id: 'festival', title: 'Festival da Colheita', text: () => 'Vilarejos próximos preparam um festival. Há espaço para uma barraca ou uma doação.', cond: () => true,
    choices: [
      { label: 'Doar 40 ryō ao festival', run: (S) => { if (S.gold < 40) return 'Sem ryō.'; addGold(S, -40, 'Eventos', 'Doação'); S.rep += 6; S.sect.prestige += 3; return 'O povo te abençoa. (+6 reputação)'; } },
      { label: 'Montar uma barraca de lâminas', run: (S) => { const r = rr(S, 4); const g = r.int(50, 130) + S.disciples.length * 8; addGold(S, g, 'Eventos', 'Festival'); return `Vendeu pequenas facas e amuletos: +${g} ryō.`; } },
    ] },
  { id: 'lord', title: 'Inspeção do Senhor', text: () => 'Um emissário de um senhor feudal visita sua oficina para avaliar seu trabalho.', cond: (S) => S.fame >= 12,
    choices: [
      { label: 'Presentear com sua melhor arma', run: (S) => { const w = S.items.filter((i) => i.kind === 'weapon' && !holderOf(S, i.id) && !i.legend).sort((a, b) => b.stats.quality - a.stats.quality)[0]; if (!w) return 'Você não tem nenhuma arma para oferecer.'; S.items = S.items.filter((i) => i.id !== w.id); const fid = Object.entries(S.world.factions).find(([, f]) => f.status === 'patron')?.[0] ?? 'court'; S.world.factions[fid].rel = clamp(S.world.factions[fid].rel + 15 + w.grade * 3, -100, 100); S.influence += 10 + w.grade * 4; return `${w.name} encantou o emissário. ${factionById(fid).name} te estima mais (+influência).`; } },
      { label: 'Servir chá e conversar', run: (S) => { const fid = Object.entries(S.world.factions).find(([, f]) => f.status === 'patron')?.[0] ?? 'court'; S.world.factions[fid].rel += 3; S.influence += 3; return 'Uma conversa agradável — nada mais.'; } },
    ] },
  { id: 'oldforge', title: 'Forja Esquecida', text: () => 'Ao limpar um canto do depósito, você encontra um rolo de papel com anotações de um antigo ferreiro.', cond: (S) => S.day > 5,
    choices: [
      { label: 'Estudar as anotações', run: (S) => { const un = RECIPES.filter((r) => !S.recipes.includes(r.id) && r.level <= S.player.smith.level + 3); if (un.length) { const r = rr(S, 6).pick(un); S.recipes.push(r.id); return `As anotações revelam a receita de ${r.name}!`; } S.player.smith.xp += 40; return 'Nada novo, mas as notas rendem 40 de experiência.'; } },
    ] },
  { id: 'plague', title: 'Febre no Dormitório', text: () => 'Alguns discípulos amanheceram com febre alta.', cond: (S) => S.disciples.length >= 3,
    choices: [
      { label: 'Usar 3 ervas medicinais', run: (S) => { if ((S.materials.herb ?? 0) < 3) return 'Você não tem ervas! Nada a fazer.'; S.materials.herb -= 3; return 'As ervas curaram a febre antes que se espalhasse.'; } },
      { label: 'Deixar que descansem', run: (S) => { for (const d of S.disciples.slice(0, Math.ceil(S.disciples.length / 2))) d.injured = Math.max(d.injured, 3); return 'Vários discípulos ficam de cama por alguns dias.'; } },
    ] },
  { id: 'rival', title: 'Desafio de Seita Rival', text: () => 'Um espadachim de uma seita rival bate ao portão e exige um duelo de honra.', cond: (S) => S.sect.prestige >= 15,
    choices: [
      { label: 'Aceitar o duelo (combate)', run: (S) => { const def: CombatDef = { ctx: 'duel', region: S.world.region, enemies: ['champion'], title: 'Duelo de Honra', allies: [], reward: 120, danger: 3 }; S.flags.nextCombat = JSON.stringify(def); return 'O duelo começa!'; } },
      { label: 'Recusar educadamente', run: (S) => { S.sect.prestige = Math.max(0, S.sect.prestige - 5); return 'Alguns riem do portão fechado. (−5 prestígio)'; } },
    ] },
  { id: 'talent', title: 'Jovem Talento no Portão', text: () => 'Um jovem de olhar firme pede para ser aceito, sem exigir nada.', cond: (S) => S.disciples.length < maxMembers(S) && S.day > 6,
    choices: [
      { label: 'Aceitar na seita', run: (S) => { const d = generateDisciple(rr(S, 9), { boost: 14 + S.fame / 20 }); d.look = uniform(S, d.look); const e = recruit(S, { ...d }); return e ?? `${d.name} agora é seu discípulo.`; } },
      { label: 'Recusar', run: () => 'O jovem se despede com respeito.' },
    ] },
  { id: 'ancient', title: 'Relíquia no Penhor', text: () => 'Um viajante exausto oferece uma lâmina antiga e extraordinária por 400 ryō — "ela não é minha para guardar".', cond: (S) => S.fame >= 60 && S.stats.legends < 3,
    choices: [
      { label: 'Comprar a relíquia (400 ryō)', run: (S) => { if (S.gold < 400) return 'Você não tem ryō suficiente.'; const ids = Object.keys(LEGENDS).filter((id) => !S.items.some((i) => i.legend === id)); if (!ids.length) return 'Ele já havia vendido tudo.'; addGold(S, -400, 'Relíquias', 'Arma lendária'); const it = makeLegend(S, rr(S, 11).pick(ids)); S.items.push(it); S.stats.legends++; S.fame += 25; return `Você adquiriu ${it.name}!`; } },
      { label: 'Recusar', run: () => 'A lâmina some com o viajante.' },
    ] },
];
export const eventById = (id: string) => EVENTS.find((e) => e.id === id);
export function rollEvent(S: GameState): void {
  if (S.pendingEvent) return; const r = rr(S, 13); if (!r.chance(0.2)) return;
  const pool = EVENTS.filter((e) => e.cond(S) && S.flags['ev_last_' + e.id] !== S.day - 0 && (Number(S.flags['ev_last_' + e.id] ?? -99) < S.day - 12));
  if (!pool.length) return; const e = r.pick(pool); S.flags['ev_last_' + e.id] = S.day; S.pendingEvent = e.id;
}

// ───────────── Diplomacia ─────────────
export function giftFaction(S: GameState, fid: string, amt: number): string | null {
  if (S.gold < amt) return 'Ryō insuficiente.'; const f = S.world.factions[fid]; addGold(S, -amt, 'Diplomacia', `Presente a ${factionById(fid).name}`);
  f.rel = clamp(f.rel + amt / 12 / (1 + f.gifts * 0.15), -100, 100); f.gifts++; S.influence += amt / 40; return null;
}
export function proposeAlliance(S: GameState, fid: string): string {
  const f = S.world.factions[fid]; if (facLvl(S, 'hall') < 1) return 'Exige o Salão de Reuniões.'; if (f.status === 'ally' || f.status === 'patron') return 'Já são aliados.';
  if (f.rel < 45) return 'A confiança ainda é pouca (relação 45+).'; if (S.influence < 25) return 'Exige 25 de influência.'; S.influence -= 25;
  if (Math.random() < 0.4 + f.rel / 200 + Math.min(0.2, S.fame / 500)) { f.status = 'ally'; f.rel = Math.max(f.rel, 60); S.sect.prestige += 8; logMsg(S, `Aliança firmada com ${factionById(fid).name}!`, 'good'); return 'Aliança firmada!'; }
  f.rel -= 5; return 'A proposta foi recusada, desta vez.';
}
export function declareWar(S: GameState, fid: string): string { const f = S.world.factions[fid]; f.status = 'enemy'; f.rel = Math.min(f.rel, -50); logMsg(S, `Guerra declarada a ${factionById(fid).name}.`, 'bad'); return 'Guerra declarada.'; }
export function makePeace(S: GameState, fid: string): string { const f = S.world.factions[fid]; if (f.status !== 'enemy') return 'Não estão em guerra.'; if (S.gold < 150) return 'A paz custa 150 ryō em presentes.'; addGold(S, -150, 'Diplomacia', 'Paz'); f.status = 'neutral'; f.rel = Math.max(f.rel, -10); return 'Trégua selada.'; }
export function pacify(S: GameState, rid: string): string | null { if (S.gold < 60) return 'Ryō insuficiente.'; addGold(S, -60, 'Governo', 'Festival e socorro'); S.world.provinces[rid].unrest = Math.max(0, S.world.provinces[rid].unrest - 25); return null; }
export function fortify(S: GameState, rid: string): string | null { if (S.gold < 80) return 'Ryō insuficiente.'; addGold(S, -80, 'Governo', 'Fortificação'); S.world.provinces[rid].defense += 15; return null; }

// ───────────── Campanhas ─────────────
export type Approach = 'assault' | 'siege' | 'diplomacy';
export function campaignEstimate(S: GameState, rid: string, party: string[], budget: number, ap: Approach) {
  const pr = S.world.provinces[rid]; const fac = S.world.factions[pr.owner];
  const members = S.disciples.filter((d) => party.includes(d.id) && !d.injured);
  const mult = ap === 'assault' ? 1.15 : ap === 'siege' ? 1.0 : 0.7 + Math.max(0, (fac?.rel ?? 0)) / 250;
  const mine = (members.reduce((a, d) => a + power(S, d), 0) + playerPower(S) + budget / 8) * mult * (1 + 0.05 * facLvl(S, 'field')) * (1 + (members.some((d) => d.spec === 'strategist') ? 0.1 : 0) + (S.player.cult.stage >= 5 ? 0.1 : 0));
  const theirs = pr.defense * (0.8 + (fac?.power ?? 20) / 60) * (1 - Math.max(0, fac?.rel ?? 0) * 0.002) * (1 + pr.unrest / 300);
  return { mine: Math.round(mine), theirs: Math.round(theirs), chance: clamp(0.5 + (mine / Math.max(1, theirs) - 1) * 0.55, 0.05, 0.95), members };
}
export function runCampaign(S: GameState, rid: string, party: string[], budget: number, ap: Approach): { win: boolean; text: string[] } {
  const pr = S.world.provinces[rid]; const r = regionById(rid); const text: string[] = [];
  if (facLvl(S, 'hq') < 1) return { win: false, text: ['Exige o Quartel-General.'] }; if (pr.owner === 'player') return { win: false, text: ['Você já controla esta província.'] };
  if (S.world.region !== rid) return { win: false, text: ['Você precisa estar presente na província para comandar a campanha.'] };
  if (S.gold < budget) return { win: false, text: ['Ryō insuficiente para os suprimentos.'] }; if (ap === 'diplomacy' && S.influence < 20) return { win: false, text: ['A via diplomática custa 20 de influência.'] };
  const f = S.world.factions[pr.owner]; if (f && (f.status === 'ally' || f.status === 'patron')) { f.status = 'neutral'; f.rel -= 40; text.push(`Você rompeu a aliança com ${factionById(pr.owner).name}.`); }
  const est = campaignEstimate(S, rid, party, budget, ap); addGold(S, -budget, 'Campanhas', `Campanha em ${r.name}`); if (ap === 'diplomacy') S.influence -= 20;
  const win = Math.random() < est.chance; const injChance = ap === 'assault' ? 0.6 : ap === 'siege' ? 0.3 : 0;
  for (const d of est.members) { if (Math.random() < (win ? injChance : 0.7) * (d.spec === 'defender' ? 0.5 : 1)) { d.injured = 3 + Math.floor(Math.random() * 6); text.push(`${d.name} foi ferido em batalha.`); } d.skills.strategy = Math.min(100, d.skills.strategy + 1.5); d.skills.sword = Math.min(100, d.skills.sword + 1); d.xp += 3; }
  if (win) {
    const old = pr.owner; pr.owner = 'player'; pr.defense = Math.round(est.theirs * 0.45); pr.unrest = 30 + (ap === 'assault' ? 20 : 0); S.stats.conquests++; S.sect.prestige += 25; S.fame += 20; S.influence += 15;
    if (f) { f.power = Math.max(2, f.power - 8); f.rel = clamp(f.rel - (ap === 'diplomacy' ? 5 : 30), -100, 100); if (!REGIONS.some((x) => S.world.provinces[x.id].owner === old)) { f.status = ap === 'diplomacy' || f.rel > -60 ? 'vassal' : 'enemy'; f.power = 5; text.push(`${factionById(old).name} perdeu seu último território e ${f.status === 'vassal' ? 'jurou vassalagem a você' : 'foge para o exílio'}.`); } }
    S.world.news.unshift(`Dia ${S.day}: ${S.player.name} tomou ${r.name} de ${factionById(old).name}.`); text.unshift(`Vitória! ${r.name} agora é sua província.`); logMsg(S, `Província conquistada: ${r.name}.`, 'good');
  } else { S.sect.prestige = Math.max(0, S.sect.prestige - 10); S.fame = Math.max(0, S.fame - 3); text.unshift(`Derrota em ${r.name}. Suas tropas recuam.`); logMsg(S, `Derrota na campanha de ${r.name}.`, 'bad'); }
  return { win, text };
}
export function worldTick(S: GameState): void {
  const rng = new RNG(S.seed ^ S.day * 31337);
  const ai = FACTIONS.filter((f) => S.world.factions[f.id].power > 6 && S.world.factions[f.id].status !== 'vassal');
  for (let k = 0; k < 2; k++) {
    const a = rng.pick(ai); const fa = S.world.factions[a.id]; const tgts = REGIONS.filter((r) => { const o = S.world.provinces[r.id].owner; return o !== a.id && o !== 'player' && factionById(o).country === a.country && ai.some((x) => x.id === o); });
    if (!tgts.length) continue; const t = rng.pick(tgts); const pr = S.world.provinces[t.id]; const def = S.world.factions[pr.owner];
    if (fa.power * rng.range(0.7, 1.3) > def.power * rng.range(0.8, 1.4) + pr.defense * 0.3 && rng.chance(0.4)) {
      const old = pr.owner; pr.owner = a.id; pr.defense = Math.round(pr.defense * 0.8); fa.power += 3; def.power = Math.max(3, def.power - 4);
      S.world.news.unshift(`Dia ${S.day}: ${a.name} tomou ${t.name} de ${factionById(old).name}.`);
    }
  }
  for (const f of FACTIONS) { const st = S.world.factions[f.id]; if (st.status === 'vassal') continue; st.power = clamp(st.power + rng.range(-1.5, 2), 4, 140); if (st.rel > 0) st.rel -= 1; else if (st.rel < 0 && st.status !== 'enemy') st.rel += 1; }
  for (const r of REGIONS) { const pr = S.world.provinces[r.id]; if (pr.owner === 'player') { pr.unrest = clamp(pr.unrest + rng.range(-4, 6) + (r.id === 'kasumi' ? -10 : 0), 0, 100); const enemies = Object.entries(S.world.factions).filter(([, f]) => f.status === 'enemy'); if (r.id !== 'kasumi' && enemies.length && rng.chance(0.25)) { const [eid, ef] = rng.pick(enemies); if (ef.power * rng.range(0.6, 1.2) > pr.defense * 1.1) { pr.owner = eid; S.world.news.unshift(`Dia ${S.day}: ${factionById(eid).name} retomou ${r.name}!`); logMsg(S, `${r.name} foi perdida para ${factionById(eid).name}!`, 'bad'); } else logMsg(S, `Você repeliu um ataque de ${factionById(eid).name} em ${r.name}.`, 'good'); } else if (pr.unrest > 80 && r.id !== 'kasumi' && rng.chance(0.3)) { pr.owner = 'free'; S.world.news.unshift(`Dia ${S.day}: Revolta em ${r.name}! A província se declarou livre.`); logMsg(S, `Revolta em ${r.name}: província perdida.`, 'bad'); } } }
  S.world.news = S.world.news.slice(0, 14);
}
export const provinceTax = (S: GameState, rid: string) => { const r = regionById(rid); const pr = S.world.provinces[rid]; return Math.round((25 + 12 * r.danger + (r.features.includes('market') ? 15 : 0)) * (1 - pr.unrest / 150)); };

// ───────────── Torneios e combates ─────────────
export function tournamentRounds(S: GameState, region: string): CombatDef[] {
  const r = regionById(region); const d = r.danger + 1;
  const sets: string[][] = [['ronin', 'bandit'], ['samurai', 'ninja'], ['champion']]; if (d >= 5) sets[2] = ['champion', 'oni'];
  return sets.map((en, i) => ({ ctx: 'tournament' as const, region, enemies: en, title: `Torneio — Rodada ${i + 1}/3`, round: i + 1, rounds: 3, allies: [], reward: 60 + i * 80, danger: d }));
}
export function applyCombatResult(S: GameState, res: CombatResult): { text: string; next?: CombatDef } {
  const def = res.def; S.stats.battles++;
  const wpn = S.player.equip.weapon ? S.items.find((i) => i.id === S.player.equip.weapon) : undefined;
  if (wpn) { wpn.stats.durability = Math.max(0, wpn.stats.durability - res.wear); syncWear(wpn); }
  const ar = S.player.equip.armor ? S.items.find((i) => i.id === S.player.equip.armor) : undefined; if (ar) { ar.stats.durability = Math.max(0, ar.stats.durability - res.wear * 0.5); syncWear(ar); }
  if (res.fled) return { text: 'Você recuou da luta.' };
  const exp = def.enemies.reduce((a, e) => a + (ENEMIES[e]?.exp ?? 5), 0); const gold = def.enemies.reduce((a, e) => a + (ENEMIES[e]?.gold ?? 8), 0);
  for (const id of def.allies) { const d = S.disciples.find((x) => x.id === id); if (d) { d.xp += 2; d.skills.sword = Math.min(100, d.skills.sword + (res.win ? 1.2 : 0.4)); if (!res.win) d.injured = 3; d.attr.loy += res.win ? 1 : 0; } }
  if (!res.win) { const lost = Math.min(S.gold, Math.round(10 + S.gold * 0.1)); if (lost) addGold(S, -lost, 'Derrotas', 'Saque após derrota'); S.stats.kills += res.kills; S.player.combatXp += Math.round(exp * 0.2); return { text: `Você foi derrotado e perdeu ${lost} ryō.` }; }
  S.stats.wins++; S.stats.kills += res.kills; S.player.combatXp += exp; S.player.cult.qi += exp * (hasTech(S, 's_breath') ? 0.7 : 0.5); S.fame += Math.ceil(exp / 20);
  let text = `Vitória! +${exp} exp`; const total = gold + def.reward;
  if (def.ctx === 'tournament') {
    if ((def.round ?? 1) < (def.rounds ?? 3)) { addGold(S, def.reward, 'Torneios', def.title); const all = tournamentRounds(S, def.region); return { text: `${text} · +${def.reward} ryō. Próxima rodada!`, next: all[(def.round ?? 1)] }; }
    const prize = 300 + def.danger * 60; addGold(S, prize + def.reward, 'Torneios', 'Campeão do torneio'); S.stats.tournaments++; S.fame += 15; S.rep += 6; S.sect.prestige += 12; return { text: `CAMPEÃO DO TORNEIO! Prêmio: ${prize + def.reward} ryō.` };
  }
  if (def.ctx === 'hunt' && def.contract) { const c = S.contracts.find((x) => x.id === def.contract); if (c) { finishContract(S, c); return { text: `${text} · Contrato concluído: +${c.reward} ryō.` }; } }
  if (total) addGold(S, total, def.ctx === 'raid' ? 'Defesa' : 'Combate', def.title);
  if (def.ctx === 'patrol' || def.ctx === 'ambush') { const rng = new RNG(rnd32()); if (rng.chance(0.5)) { const m = rng.pick(['iron_scrap', 'leather', 'hemp', 'charcoal', 'herb', 'oak']); const k = addMat(S, m, rng.int(1, 3)); if (k) text += ` · saque: ${k}× ${MATERIALS[m].name}`; } }
  if (def.ctx === 'duel') { S.sect.prestige += 15; S.fame += 6; }
  S.world.regionRep[def.region] = (S.world.regionRep[def.region] ?? 0) + 1;
  return { text: `${text} · +${total} ryō` };
}
export const stageName = (n: number) => STAGES[n]?.name ?? '';
void hash2; void recipeById; void makeNamed; void itemSellPrice;
