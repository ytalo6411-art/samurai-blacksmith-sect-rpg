"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Game } from "phaser";
import { G, commit, hasState, saveNow, setState, toasts, toast } from "@/game/state";
import { bus, ui } from "@/game/phaser/bus";
import { loadBest, deleteSave } from "@/game/systems/save";
import { applyCombatResult, rankIndex, RANKS, eventById } from "@/game/systems/world";
import { sleep, type DayReport } from "@/game/systems/day";
import { STAGES } from "@/game/core/data";
import { regionById } from "@/game/core/worldData";
import type { CombatDef, CombatResult, GameState, Item } from "@/game/core/types";
import { LEGENDS, renderWeapon } from "@/game/art/weaponArt";
import { ItemArt, EmblemArt } from "./PixelCanvas";
import { Btn, fmt, useGame, Grade, f1 } from "./kit";
import Creation from "./Creation";
import { InventoryPanel } from "./panels/Inventory";
import { CharacterPanel } from "./panels/Character";
import { CraftPanel } from "./panels/Craft";
import { SectPanel } from "./panels/Sect";
import { DisciplesPanel } from "./panels/Disciples";
import { MarketPanel } from "./panels/Market";
import { StablePanel } from "./panels/Stable";
import { MapPanel } from "./panels/MapPanel";
import { JournalPanel, RestPanel } from "./panels/Journal";

type Screen = "title" | "create" | "play";
interface ForgeState { index: number; total: number; name: string; hint: string; phase: string; rating: string; scores: number[]; pickMedium?: boolean; medium?: string }
const PERIODS = ["Manhã", "Meio-dia", "Entardecer", "Noite"];

export default function GameShell() {
  const [screen, setScreen] = useState<Screen>("title"); const [saved, setSaved] = useState<GameState | null>(null); const [checking, setChecking] = useState(true);
  useEffect(() => { loadBest().then((s) => { setSaved(s); setChecking(false); }); }, []);
  if (screen === "create") return <Creation onBack={() => setScreen("title")} onDone={() => setScreen("play")} />;
  if (screen === "play" && hasState()) return <Playing onExit={() => setScreen("title")} />;
  return <Title checking={checking} saved={saved} onNew={() => setScreen("create")} onContinue={() => { if (saved) { setState(saved); setScreen("play"); } }} onDelete={async () => { await deleteSave(); setSaved(null); }} />;
}

function Title({ saved, checking, onNew, onContinue, onDelete }: { saved: GameState | null; checking: boolean; onNew: () => void; onContinue: () => void; onDelete: () => void }) {
  const petals = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ l: (i * 37) % 100, d: 7 + (i % 7) * 1.7, de: -(i % 11) * 1.3 })), []);
  const bufs = useMemo(() => Object.entries(LEGENDS).slice(0, 3).map(([id, l]) => ({ look: { seed: 7, len: 0.6, curve: 0.5, thick: 0.5, wide: 0.5, tip: 0, steel: "tamahagane", tone: 1, hamon: 1, guard: 0, guardMat: "bronze", handle: 1, wrap: "red", lacquer: "black", orn: 2, wear: 0, fx: "none", rough: 0, mark: 0, wave: 0, style: 0, wood: "cedar", ...l.look, legend: id }, type: l.type, kind: "weapon" as const })), []);
  void renderWeapon;
  return (
    <div className="stage" style={{ flexDirection: "column", gap: 10, background: "radial-gradient(ellipse at 50% 30%, #4a2a22 0%, #1c1210 60%, #0c0806 100%)" }}>
      {petals.map((p, i) => <div key={i} className="petal" style={{ left: `${p.l}%`, animationDuration: `${p.d}s`, animationDelay: `${p.de}s` }} />)}
      <div style={{ display: "flex", gap: 0, alignItems: "flex-end", marginBottom: -10 }}>{bufs.map((b, i) => <div key={i} className="fx-grade-5" style={{ marginLeft: i ? -40 : 0 }}><ItemArt item={b} look={b.look} scale={i === 1 ? 5 : 4} sheath={false} /></div>)}</div>
      <div className="jp" style={{ color: "#f6e08a", fontSize: 54, letterSpacing: 8, textShadow: "4px 4px 0 #6a1a14, 0 0 22px #c9a23a66" }}>鉄の道</div>
      <div style={{ color: "#f1e4c4", fontSize: 28, textShadow: "3px 3px 0 #000", fontFamily: "'DotGothic16'" }}>TETSU NO MICHI</div>
      <div style={{ color: "#c8b88a", fontSize: 15, marginBottom: 10 }}>Ferreiro e Mestre de Samurais — do martelo ao trono</div>
      <div className="paper-dark" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8, width: 320 }}>
        <Btn kind="gold" onClick={onNew}>Nova jornada</Btn>
        <Btn kind="jade" disabled={!saved} onClick={onContinue}>{checking ? "Procurando salvamento…" : saved ? `Continuar — ${saved.sect.name} (dia ${saved.day})` : "Nenhum salvamento"}</Btn>
        {saved && <Btn small kind="red" onClick={() => { if (confirm("Apagar o salvamento?")) onDelete(); }}>Apagar salvamento</Btn>}
        <div style={{ fontSize: 12, color: "#c8b88a", lineHeight: 1.4 }}>Salvamento automático em PostgreSQL + navegador. Controles: WASD mover · E interagir · I inventário · C ficha · O seita · T discípulos · M mapa · J diário.</div>
      </div>
    </div>
  );
}

function Playing({ onExit }: { onExit: () => void }) {
  const S = useGame(); const [panel, setPanel] = useState<{ name: string; tab?: string } | null>(null); const [prompt, setPrompt] = useState<string | null>(null); const [mode, setMode] = useState<"world" | "forge" | "combat">("world");
  const [report, setReport] = useState<DayReport | null>(null); const [evResult, setEvResult] = useState<string | null>(null); const [forge, setForge] = useState<ForgeState | null>(null);
  const [forgeDone, setForgeDone] = useState<{ item: Item; notes: string[]; report: DayReport | null } | null>(null); const [combatRes, setCombatRes] = useState<{ text: string; next?: CombatDef; res: CombatResult } | null>(null);
  const evo = S.pendingEvent ? eventById(S.pendingEvent) : null;
  const open = useCallback((name: string, tab?: string) => { if (ui.mode !== "world") return; setPanel({ name, tab }); }, []);
  useEffect(() => { ui.blocking = !!panel || !!evo || !!report || !!evResult || !!combatRes || !!forgeDone; }, [panel, evo, report, evResult, combatRes, forgeDone]);
  useEffect(() => {
    const offs = [bus.on("panel", (n: string, t?: string) => open(n, t)), bus.on("prompt", (p: string | null) => setPrompt(p)), bus.on("mode", (m: "world" | "forge" | "combat") => { setMode(m); if (m !== "forge") setForge(null); }), bus.on("dayreport", (r: DayReport) => setReport(r)),
      bus.on("forge:step", (s: ForgeState) => setForge(s)), bus.on("forge:done", (d: { item: Item; notes: string[]; report: DayReport | null }) => { setForgeDone(d); }),
      bus.on("combat:end", (res: CombatResult) => { const g = G(); const r = applyCombatResult(g, res); commit(); setCombatRes({ ...r, res }); })];
    return () => offs.forEach((f) => f());
  }, [open]);
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "SELECT") return;
      if (e.key === "Escape") { if (panel) setPanel(null); return; }
      if (ui.mode !== "world" || evo || report || evResult || combatRes) return;
      const k = e.key.toLowerCase(); const m: Record<string, string> = { i: "inventory", c: "character", o: "sect", t: "disciples", m: "map", j: "journal" };
      if (m[k]) setPanel((p) => (p?.name === m[k] ? null : { name: m[k] }));
    };
    window.addEventListener("keydown", kd); const vis = () => { if (document.hidden) saveNow(); }; document.addEventListener("visibilitychange", vis); window.addEventListener("beforeunload", saveNow);
    return () => { window.removeEventListener("keydown", kd); document.removeEventListener("visibilitychange", vis); window.removeEventListener("beforeunload", saveNow); };
  }, [panel, evo, report, evResult, combatRes]);
  const close = () => setPanel(null);
  const chooseEvent = (i: number) => { const g = G(); const ev = eventById(g.pendingEvent!)!; const msg = ev.choices[i].run(g); g.pendingEvent = null; commit(); setEvResult(msg); };
  const afterEvent = () => { setEvResult(null); const g = G(); if (g.flags.nextCombat) { const def = JSON.parse(String(g.flags.nextCombat)) as CombatDef; delete g.flags.nextCombat; bus.emit("combat:start", def); } };
  const rank = rankIndex(S); const stage = S.player.cult.stage;
  return (
    <>
      <GameCanvas />
      {mode === "world" && (
        <div className="hud">
          <div className="paper-dark" style={{ padding: "4px 10px", display: "flex", gap: 14, alignItems: "center", fontSize: 14 }}>
            <EmblemArt shape={S.sect.emblem.shape} glyph={S.sect.emblem.glyph} c1={S.sect.emblem.c1} c2={S.sect.emblem.c2} size={24} scale={1} />
            <div><b className="jp" style={{ color: "#f6e08a" }}>{S.player.name}</b> · {RANKS[rank]}<div style={{ fontSize: 11, opacity: 0.8 }}>{STAGES[stage].name} · {S.sect.name}</div></div>
            <div>Dia <b>{S.day}</b> · {PERIODS[Math.min(3, S.period)]}</div>
            <div style={{ color: S.gold < 0 ? "#ff8a7a" : "#f6e08a" }}><b>{fmt(S.gold)}</b> ryō</div>
            <div title="Reputação / Fama / Influência / Prestígio" style={{ fontSize: 12 }}>Rep {fmt(S.rep)} · Fama {fmt(S.fame)} · Inf {fmt(S.influence)} · Prest {fmt(S.sect.prestige)}</div>
            <div style={{ fontSize: 12 }}>{regionById(S.world.region).name}</div>
          </div>
          <div style={{ display: "flex", gap: 4, alignItems: "flex-start", flexWrap: "wrap", justifyContent: "flex-end" }}>
            {([["inventory", "Inventário (I)"], ["character", "Ficha (C)"], ["sect", "Seita (O)"], ["disciples", "Discípulos (T)"], ["map", "Mapa (M)"], ["journal", "Diário (J)"]] as const).map(([k, l]) => <Btn key={k} onClick={() => open(k)}>{l}</Btn>)}
            <Btn kind="jade" onClick={() => open("rest")}>Descansar</Btn>
            <Btn small onClick={() => { saveNow(); toast("Jogo salvo.", "good"); }}>Salvar</Btn>
            <Btn small onClick={() => { saveNow(); onExit(); window.location.reload(); }}>Menu</Btn>
          </div>
        </div>
      )}
      {mode === "world" && prompt && !panel && <div className="prompt">{prompt}</div>}
      {mode === "forge" && forge && <ForgeOverlay f={forge} done={forgeDone} />}
      {mode === "combat" && !combatRes && <div className="prompt" style={{ bottom: 10, fontSize: 12 }}>WASD mover · Mouse mirar · Clique/J golpe · Botão direito/K golpe pesado · Espaço esquivar · Shift bloquear (aparar no tempo certo) · 1–4 técnicas · Esc recuar</div>}
      <div className="toastbox">{toasts.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.text}</div>)}</div>
      {panel && mode === "world" && !evo && !report && (
        panel.name === "inventory" ? <InventoryPanel onClose={close} /> : panel.name === "character" ? <CharacterPanel onClose={close} tab={panel.tab} /> :
        panel.name === "craft" ? <CraftPanel onClose={close} onForge={(job) => { close(); bus.emit("forge:start", job); }} /> : panel.name === "sect" ? <SectPanel onClose={close} tab={panel.tab} /> :
        panel.name === "disciples" ? <DisciplesPanel onClose={close} tab={panel.tab} /> : panel.name === "market" ? <MarketPanel onClose={close} tab={panel.tab} onCombat={(d) => { close(); bus.emit("combat:start", d); }} /> :
        panel.name === "stable" ? <StablePanel onClose={close} tab={panel.tab} /> : panel.name === "map" ? <MapPanel onClose={close} tab={panel.tab} onCombat={(d) => { close(); bus.emit("combat:start", d); }} onArrive={() => { close(); bus.emit("world:start", G().world.region); }} /> :
        panel.name === "journal" ? <JournalPanel onClose={close} /> : panel.name === "rest" ? <RestPanel onClose={close} onSleep={(r) => { close(); setReport(r); }} /> : null
      )}
      {evo && mode === "world" && !report && !evResult && (
        <div className="overlay"><div className="paper" style={{ width: "min(92vw, 560px)", padding: 18 }}>
          <h2 style={{ fontSize: 22 }}>{evo.title}</h2><p style={{ lineHeight: 1.5 }}>{evo.text(S)}</p>
          <div style={{ display: "grid", gap: 6 }}>{evo.choices.map((c, i) => <Btn key={i} onClick={() => chooseEvent(i)}>{c.label}</Btn>)}</div>
        </div></div>
      )}
      {evResult && <div className="overlay"><div className="paper" style={{ width: "min(92vw, 480px)", padding: 18 }}><p style={{ lineHeight: 1.5 }}>{evResult}</p><Btn kind="gold" onClick={afterEvent}>Continuar</Btn></div></div>}
      {report && !evo && (
        <div className="overlay"><div className="paper" style={{ width: "min(92vw, 540px)", padding: 18 }}>
          <h2 style={{ fontSize: 22 }}><span className="jp">暁</span> Amanhece — Dia {report.day}</h2>
          <div style={{ fontSize: 13, margin: "6px 0" }}>Entradas: <b className="good">+{fmt(report.income)}</b> · Saídas: <b className="bad">−{fmt(report.expense)}</b> ryō</div>
          <div className="scrollbox" style={{ maxHeight: 240, fontSize: 13 }}>{report.lines.length ? report.lines.map((l, i) => <div key={i}>• {l}</div>) : <div className="dim">Um dia tranquilo.</div>}</div>
          <div style={{ marginTop: 10 }}><Btn kind="gold" onClick={() => { setReport(null); bus.emit("refresh"); bus.emit("world:start", G().world.region); }}>Começar o dia</Btn></div>
        </div></div>
      )}
      {forgeDone && <ForgeResult d={forgeDone} onClose={() => { const rep = forgeDone.report; setForgeDone(null); setForge(null); bus.emit("scene:go", "World", { region: G().world.region }); if (rep) setReport(rep); }} />}
      {combatRes && (
        <div className="overlay"><div className="paper" style={{ width: "min(92vw, 480px)", padding: 18 }}>
          <h2 style={{ fontSize: 22 }}>{combatRes.res.win ? "Vitória" : combatRes.res.fled ? "Recuo" : "Derrota"}</h2><p>{combatRes.text}</p>
          <div style={{ fontSize: 12 }}>Inimigos derrotados: {combatRes.res.kills} · Desgaste do equipamento: {f1(combatRes.res.wear)}</div>
          <div style={{ marginTop: 10 }}><Btn kind="gold" onClick={() => { const n = combatRes.next; setCombatRes(null); if (n && combatRes.res.win) bus.emit("combat:start", n); else bus.emit("scene:go", "World", { region: G().world.region }); }}>{combatRes.next && combatRes.res.win ? "Próxima rodada ▶" : "Continuar"}</Btn></div>
        </div></div>
      )}
    </>
  );
}

function ForgeOverlay({ f, done }: { f: { index: number; total: number; name: string; hint: string; phase: string; rating: string; scores: number[]; pickMedium?: boolean }; done: unknown }) {
  return (
    <div style={{ position: "fixed", top: 8, left: 8, zIndex: 40, width: 330 }} className="paper-dark">
      <div style={{ padding: 8 }}>
        <div style={{ display: "flex", gap: 3, marginBottom: 6 }}>{Array.from({ length: f.total }).map((_, i) => <div key={i} style={{ flex: 1, height: 8, background: f.scores[i] >= 0 ? (f.scores[i] >= 70 ? "#6ac060" : f.scores[i] >= 40 ? "#e8c040" : "#d0584a") : i === f.index ? "#f6e08a" : "#4a3a2a", border: "1px solid #000" }} />)}</div>
        <h3 style={{ color: "#f6e08a", fontSize: 18 }}>{f.index + 1 <= f.total ? `${f.index + 1}/${f.total} · ${f.name}` : "Obra concluída"}</h3>
        <div style={{ fontSize: 13, margin: "4px 0", lineHeight: 1.35 }}>{f.hint}</div>
        {f.phase === "result" && <div style={{ color: "#f6e08a", fontSize: 18 }}>{f.rating}</div>}
        {f.pickMedium && <div style={{ display: "flex", gap: 4, margin: "4px 0" }}>{([["water", "1 · Água fria"], ["oil", "2 · Óleo"], ["warm", "3 · Água morna"]] as const).map(([k, l]) => <Btn small key={k} onClick={() => bus.emit("forge:medium", k)}>{l}</Btn>)}</div>}
        {!done && <div style={{ marginTop: 6 }}><Btn small onClick={() => bus.emit("forge:auto")}>Concluir automaticamente (Esc)</Btn></div>}
      </div>
    </div>
  );
}
function ForgeResult({ d, onClose }: { d: { item: Item; notes: string[] }; onClose: () => void }) {
  const it = d.item; const s = it.stats;
  return (
    <div className="overlay" style={{ background: "#0006", alignItems: "flex-end", paddingBottom: 12 }}>
      <div className="paper" style={{ width: "min(94vw, 700px)", padding: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div><h2 style={{ fontSize: 22 }} className={`grade-${it.grade}`}>{it.name}</h2><Grade g={it.grade} /> · {it.maker.name} ({it.maker.title}){d.notes.map((n, i) => <div key={i} className="good" style={{ fontSize: 13 }}>★ {n}</div>)}<div style={{ marginTop: 8 }}><Btn kind="gold" onClick={onClose}>Guardar no inventário</Btn></div></div>
        <div style={{ fontSize: 13, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 12px" }}>
          <span>Qualidade <b>{f1(s.quality)}</b></span><span>Afiação <b>{s.sharpness}/10</b></span><span>Resistência <b>{s.resilience}/10</b></span><span>Durabilidade <b>{Math.round(s.maxDurability)}</b></span><span>Peso <b>{s.weight} kg</b></span><span>Equilíbrio <b>{s.balance}/10</b></span><span>Flexibilidade <b>{s.flexibility}/10</b></span><span>Precisão <b>{s.precision}/10</b></span><span>Acabamento <b>{s.finish}/10</b></span><span>Valor <b>{fmt(it.baseValue)} ryō</b></span>
        </div>
      </div>
    </div>
  );
}

function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null); const gameRef = useRef<Game | null>(null);
  useEffect(() => {
    let dead = false; let onResize: (() => void) | null = null;
    (async () => {
      try { await document.fonts.load('10px "Pixelify Sans"'); await document.fonts.load('20px "DotGothic16"'); } catch { /* ignora */ }
      const { createGame } = await import("@/game/phaser/createGame"); if (dead || !ref.current) return;
      const game = createGame(ref.current); gameRef.current = game;
      onResize = () => { const z = Math.max(1, Math.floor(Math.min(window.innerWidth / 480, window.innerHeight / 270))); game.scale.setZoom(z); };
      onResize(); window.addEventListener("resize", onResize);
    })();
    return () => { dead = true; if (onResize) window.removeEventListener("resize", onResize); gameRef.current?.destroy(true); gameRef.current = null; };
  }, []);
  return <div className="stage"><div ref={ref} /></div>;
}
