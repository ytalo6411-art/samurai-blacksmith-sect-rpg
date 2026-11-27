// Salvamento persistente: localStorage (instantâneo) + PostgreSQL via /api/save (durável).
import type { GameState } from '../core/types';

const KEY = 'ferreiro_samurai_save_v1';
export const SAVE_VERSION = 1;

export function saveLocal(S: GameState): void {
  try { S.savedAt = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* cota cheia */ }
}
export function loadLocal(): GameState | null {
  try { const t = localStorage.getItem(KEY); return t ? (JSON.parse(t) as GameState) : null; } catch { return null; }
}
export async function saveRemote(S: GameState): Promise<boolean> {
  try { const r = await fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: 'main', data: S }) }); return r.ok; } catch { return false; }
}
export async function loadRemote(): Promise<GameState | null> {
  try { const r = await fetch('/api/save?slot=main', { cache: 'no-store' }); const j = (await r.json()) as { data: GameState | null }; return j.data ?? null; } catch { return null; }
}
export async function deleteSave(): Promise<void> {
  try { localStorage.removeItem(KEY); await fetch('/api/save?slot=main', { method: 'DELETE' }); } catch { /* ignora */ }
}
export async function loadBest(): Promise<GameState | null> {
  const l = loadLocal(); const r = await loadRemote();
  const best = l && r ? ((l.savedAt ?? 0) >= (r.savedAt ?? 0) ? l : r) : l ?? r;
  return best ? migrate(best) : null;
}
export function migrate(S: GameState): GameState {
  S.flags = S.flags ?? {}; S.titles = S.titles ?? []; S.saturation = S.saturation ?? {}; S.contracts = S.contracts ?? [];
  S.cand = S.cand ?? null; S.pendingEvent = S.pendingEvent ?? null; S.horses = S.horses ?? []; S.quests = S.quests ?? [];
  S.world.claimed = S.world.claimed ?? []; S.world.news = S.world.news ?? []; S.v = SAVE_VERSION;
  return S;
}
let timer: ReturnType<typeof setTimeout> | null = null; let lastRemote = 0;
export function scheduleSave(get: () => GameState | null): void {
  const S = get(); if (S) saveLocal(S);
  if (timer) return;
  timer = setTimeout(() => { timer = null; const s = get(); if (s && Date.now() - lastRemote > 2500) { lastRemote = Date.now(); void saveRemote(s); } }, 3000);
}
export function flushSave(get: () => GameState | null): void { const s = get(); if (s) { saveLocal(s); void saveRemote(s); } }
