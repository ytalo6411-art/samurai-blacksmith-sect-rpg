"use client";
import { useState } from "react";
import { commit } from "@/game/state";
import { ATTR_NAMES, PATH_NAMES, SMITH_STEP_NAMES, STAGES, TECHS, smithTitle, smithXpFor, type TechPath } from "@/game/core/data";
import { breakthrough, breakthroughChance, breakthroughCost, learnTech, meditateAction, playerMaxHp, playerMaxQi, playerPower } from "@/game/systems/people";
import { facLvl, hasTech, qualityCap } from "@/game/systems/crafting";
import { advancePeriod } from "@/game/systems/day";
import { MATERIALS } from "@/game/core/data";
import { resolveLook } from "@/game/systems/people";
import { RANKS, RANK_HINT, rankIndex } from "@/game/systems/world";
import { bus } from "@/game/phaser/bus";
import { CharArt } from "../PixelCanvas";
import { Bar, Btn, Msg, Panel, Stat, Tabs, fmt, f1, useGame } from "../kit";
import type { StepId } from "@/game/core/types";

export function CharacterPanel({ onClose, tab: t0 }: { onClose: () => void; tab?: string }) {
  const S = useGame(); const [tab, setTab] = useState(t0 ?? "sheet"); const [msg, setMsg] = useState<string | null>(null);
  const p = S.player; const c = p.cult; const st = STAGES[c.stage]; const { look, held, scab } = resolveLook(S, p.look, p.equip);
  const cost = breakthroughCost(c.stage); const ready = c.qi >= st.qi; const rank = rankIndex(S);
  return (
    <Panel title="Ficha do Mestre" jp="修行" onClose={onClose} w={1000}>
      <Tabs tabs={[["sheet", "Ficha"], ["cultivation", "Cultivo e técnicas"], ["smith", "Ferraria"], ["rank", "Posto e conquistas"]]} value={tab} onChange={setTab} />
      <div className="scrollbox" style={{ flex: 1 }}>
        {tab === "sheet" && (
          <div style={{ display: "grid", gridTemplateColumns: "220px 1fr 1fr", gap: 14 }}>
            <div style={{ textAlign: "center" }}><div style={{ background: "#2a1e16", padding: 8, border: "2px solid #1a100a" }}><CharArt look={look} held={held} scab={scab} scale={9} /></div><h3 style={{ marginTop: 6 }}>{p.name}</h3><div style={{ fontSize: 13 }}>{smithTitle(p.smith.level)} · {st.name}</div></div>
            <div style={{ display: "grid", gap: 3, alignContent: "start" }}>
              <h4>Atributos</h4>
              {(["str", "agi", "end", "int", "dis", "spi"] as const).map((k) => <Stat key={k} label={ATTR_NAMES[k]} v={p.attr[k]} max={100} color="#3c7a62" />)}
              <div style={{ fontSize: 13, marginTop: 6 }}>Vida máx. <b>{playerMaxHp(S)}</b> · Ki máx. <b>{playerMaxQi(S)}</b> · Poder <b>{playerPower(S)}</b></div>
              <div style={{ fontSize: 13 }}>Experiência de combate <b>{fmt(p.combatXp)}</b></div>
            </div>
            <div style={{ display: "grid", gap: 3, alignContent: "start" }}>
              <h4>Registro</h4>
              <div style={{ fontSize: 13, lineHeight: 1.6 }}>Equipamentos forjados: <b>{S.stats.crafted}</b><br />Melhor qualidade: <b>{f1(S.stats.bestQuality)}</b><br />Vendidos: <b>{S.stats.sold}</b><br />Ryō ganhos / gastos: <b>{fmt(S.stats.earned)}</b> / <b>{fmt(S.stats.spent)}</b><br />Combates: <b>{S.stats.wins}/{S.stats.battles}</b> vitórias · {S.stats.kills} abates<br />Torneios vencidos: <b>{S.stats.tournaments}</b><br />Armas lendárias: <b>{S.stats.legends}</b><br />Províncias conquistadas: <b>{S.stats.conquests}</b><br />Potros nascidos: <b>{S.stats.foals}</b></div>
            </div>
          </div>
        )}
        {tab === "cultivation" && (
          <div>
            <div className="card" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div><h3>{st.name} <span className="dim" style={{ fontSize: 13 }}>({c.stage + 1}/{STAGES.length})</span></h3>
                <div style={{ fontSize: 13 }}>Ki: {Math.floor(c.qi)} / {st.qi}</div><Bar v={c.qi} max={st.qi} color="#58a0e8" />
                <div style={{ fontSize: 12, marginTop: 4 }}>Cada reino desbloqueia: {STAGES[Math.min(c.stage + 1, STAGES.length - 1)].unlock.join(" · ")}</div>
                <div style={{ fontSize: 12, marginTop: 4 }}>Percepção disponível: <b>{c.insight}</b></div></div>
              <div>
                <h4>Rompimento para {STAGES[Math.min(c.stage + 1, STAGES.length - 1)].name}</h4>
                <div style={{ fontSize: 12 }}>{Object.entries(cost).map(([m, n]) => <span key={m} className="tag" style={{ color: (S.materials[m] ?? 0) >= n ? "#2e7a4a" : "#a8322c" }}>{MATERIALS[m]?.name} {S.materials[m] ?? 0}/{n}</span>)}</div>
                <div style={{ fontSize: 12 }}>Chance de sucesso: <b>{Math.round(breakthroughChance(S, p.attr.dis, c.stage) * 100)}%</b> (disciplina, Sala de Meditação nv {facLvl(S, "meditation")})</div>
                <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                  <Btn kind="gold" disabled={!ready || c.stage >= STAGES.length - 1} onClick={() => { setMsg(breakthrough(S, "player")); commit(); }}>Tentar rompimento</Btn>
                  <Btn kind="jade" disabled={S.period >= 4} onClick={() => { setMsg(meditateAction(S)); const r = advancePeriod(S, 1); commit(); if (r) bus.emit("dayreport", r); }}>Meditar (1 período)</Btn>
                </div>
                <Msg m={msg} />
              </div>
            </div>
            <h3 style={{ margin: "10px 0 4px" }}>Técnicas (percepção: {c.insight})</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              {(["forge", "blade", "spirit"] as TechPath[]).map((path) => (
                <div key={path}><h4 style={{ color: "#a8322c" }}>{PATH_NAMES[path]}</h4>
                  {TECHS.filter((t) => t.path === path).map((t) => { const known = hasTech(S, t.id); const lock = c.stage < t.stage || (t.req && !hasTech(S, t.req)); return (
                    <div key={t.id} className="card" style={{ marginTop: 4, opacity: known || !lock ? 1 : 0.55, background: known ? "#c9a23a44" : undefined, fontSize: 12 }}>
                      <b>{t.name}</b> {t.active && <span className="tag">ativa · {t.active.qi} ki</span>} <span className="tag">reino {c.stage >= t.stage ? "✓" : STAGES[t.stage].name}</span><br />{t.desc}
                      {!known && <div style={{ marginTop: 3 }}><Btn small kind="gold" disabled={!!lock || c.insight < t.cost} onClick={() => { setMsg(learnTech(S, t.id)); commit(); }}>Aprender ({t.cost})</Btn></div>}
                    </div>); })}
                </div>
              ))}
            </div>
          </div>
        )}
        {tab === "smith" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div><h3>{smithTitle(p.smith.level)} — nível {p.smith.level}</h3><div style={{ fontSize: 13 }}>Experiência {Math.floor(p.smith.xp)}/{smithXpFor(p.smith.level)}</div><Bar v={p.smith.xp} max={smithXpFor(p.smith.level)} color="#c9a23a" />
              <div style={{ fontSize: 13, marginTop: 8 }}>Teto de qualidade atual: <b>{Math.round(qualityCap(S))}</b> (sobe com o nível, bigorna e martelo{hasTech(S, "f_soul") ? "; Alma da Lâmina remove o teto" : ""}).</div>
              <p style={{ fontSize: 13, lineHeight: 1.5 }}>A experiência influencia cada etapa (42%), mas o seu desempenho na forja manual (58%) e as ferramentas, materiais e técnicas permitem superar a falta de anos de ofício.</p></div>
            <div style={{ display: "grid", gap: 3 }}>{(Object.keys(p.smith.skills) as StepId[]).map((k) => <Stat key={k} label={SMITH_STEP_NAMES[k]} v={p.smith.skills[k]} max={100} color="#c9a23a" />)}</div>
          </div>
        )}
        {tab === "rank" && (
          <div>
            <h3>Posto atual: {RANKS[rank]}</h3>
            {RANKS.map((r, i) => <div key={r} className="card" style={{ marginTop: 3, background: i <= rank ? "#c9a23a44" : undefined, opacity: i <= rank ? 1 : 0.7, fontSize: 13 }}><b>{i <= rank ? "✓ " : ""}{r}</b>{i > 0 && <span className="dim"> — {RANK_HINT[i - 1]}</span>}</div>)}
          </div>
        )}
      </div>
    </Panel>
  );
}
