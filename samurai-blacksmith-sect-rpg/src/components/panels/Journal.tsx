"use client";
import { useState } from "react";
import { commit } from "@/game/state";
import { MAIN_QUESTS, RANKS, rankIndex } from "@/game/systems/world";
import { ledgerSummary, weeklyCosts } from "@/game/systems/economy";
import { sleep, advancePeriod, type DayReport } from "@/game/systems/day";
import { bus } from "@/game/phaser/bus";
import { Btn, Empty, Panel, Tabs, fmt, useGame } from "../kit";

export function JournalPanel({ onClose }: { onClose: () => void }) {
  const S = useGame(); const [tab, setTab] = useState("quests"); const sum = ledgerSummary(S, 30); const wc = weeklyCosts(S);
  return (
    <Panel title="Diário" jp="日記" onClose={onClose} w={950}>
      <Tabs tabs={[["quests", "Missões da lenda"], ["log", "Registro"], ["economy", "Economia"], ["world", "Notícias do mundo"]]} value={tab} onChange={setTab} />
      <div className="scrollbox" style={{ flex: 1 }}>
        {tab === "quests" && <div><div style={{ fontSize: 13, marginBottom: 6 }}>Posto atual: <b>{RANKS[rankIndex(S)]}</b></div>{MAIN_QUESTS.map((q) => { const done = S.quests.includes(q.id); return <div key={q.id} className="card" style={{ marginBottom: 3, opacity: done ? 0.6 : 1, background: done ? "#2e7a4a22" : undefined, fontSize: 13 }}><b>{done ? "✓ " : "○ "}{q.title}</b> — {q.desc} <span className="dim">{q.gold ? `· ${fmt(q.gold)} ryō` : ""}{q.fame ? ` · fama +${q.fame}` : ""}{q.insight ? ` · percepção +${q.insight}` : ""}</span></div>; })}</div>}
        {tab === "log" && <div style={{ fontSize: 13 }}>{[...S.log].reverse().map((l, i) => <div key={i} className={l.tone === "good" ? "good" : l.tone === "bad" ? "bad" : ""}>Dia {l.day}: {l.text}</div>)}{!S.log.length && <Empty>Nada registrado.</Empty>}</div>}
        {tab === "economy" && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, fontSize: 13 }}>
          <div><h4>Entradas (30 dias): <span className="good">{fmt(sum.totalIn)}</span></h4>{Object.entries(sum.inc).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k} style={{ display: "flex", justifyContent: "space-between" }}><span>{k}</span><b className="good">+{fmt(v)}</b></div>)}</div>
          <div><h4>Saídas (30 dias): <span className="bad">{fmt(sum.totalOut)}</span></h4>{Object.entries(sum.exp).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k} style={{ display: "flex", justifyContent: "space-between" }}><span>{k}</span><b className="bad">−{fmt(v)}</b></div>)}</div>
          <div className="card" style={{ gridColumn: "1 / -1" }}>Despesa fixa semanal: <b>{fmt(wc.total)}</b> ryō — manutenção {wc.upkeep} · salários {wc.wages} · alimentação {wc.food} · cavalos {wc.horses}. Saldo: <b>{fmt(S.gold)}</b> ryō. Cobrado no dia 7, 14, 21… Dívidas derrubam a lealdade.</div>
        </div>}
        {tab === "world" && <div style={{ fontSize: 13 }}>{S.world.news.map((n, i) => <div key={i}>• {n}</div>)}{!S.world.news.length && <Empty>Sem notícias.</Empty>}</div>}
      </div>
    </Panel>
  );
}

export function RestPanel({ onClose, onSleep }: { onClose: () => void; onSleep: (r: DayReport) => void }) {
  const S = useGame(); const wc = weeklyCosts(S); const training = S.disciples.filter((d) => d.task !== "rest" && d.task !== "ally" && !d.injured).length;
  return (
    <Panel title="Descanso" jp="休息" onClose={onClose} w={560} h={330}>
      <p style={{ fontSize: 14, lineHeight: 1.5 }}>Dia <b>{S.day}</b>, período {S.period + 1}/4. Ao dormir, os discípulos treinam, a oficina produz, os cavalos crescem, contratos vencem e as despesas semanais são cobradas (próxima em {7 - (S.day % 7)} dia(s): <b>{fmt(wc.total)}</b> ryō).</p>
      <div style={{ fontSize: 13 }}>Discípulos em treino: <b>{training}</b> · Saldo: <b>{fmt(S.gold)}</b> ryō</div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
        <Btn kind="gold" onClick={() => { const r = sleep(S); commit(); onSleep(r); }}>Dormir até amanhecer</Btn>
        <Btn disabled={S.period >= 3} onClick={() => { const r = advancePeriod(S, 1); commit(); if (r) bus.emit("dayreport", r); onClose(); }}>Passar um período</Btn>
      </div>
    </Panel>
  );
}
