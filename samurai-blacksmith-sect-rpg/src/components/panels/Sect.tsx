"use client";
import { useState } from "react";
import { commit } from "@/game/state";
import { FACILITIES, PHILOSOPHIES, RECIPES, RULES, SPECIALTIES, STYLES, facilityCost, facilityDef, techById, MATERIALS, matsOf, recipeById } from "@/game/core/data";
import { FACTIONS, factionById } from "@/game/core/worldData";
import { facLvl, philFx } from "@/game/systems/crafting";
import { addGold, logMsg, weeklyCosts } from "@/game/systems/economy";
import { maxMembers } from "@/game/systems/people";
import { EmblemArt } from "../PixelCanvas";
import { Btn, Msg, Panel, Tabs, fmt, useGame } from "../kit";

const woodStock = (S: ReturnType<typeof useGame>) => (S.materials.cedar ?? 0) + (S.materials.hinoki ?? 0) + (S.materials.oak ?? 0);
function takeWood(S: ReturnType<typeof useGame>, n: number) { for (const id of ["cedar", "oak", "hinoki"]) { const k = Math.min(n, S.materials[id] ?? 0); S.materials[id] -= k; n -= k; } }

export function SectPanel({ onClose, tab: t0 }: { onClose: () => void; tab?: string }) {
  const S = useGame(); const [tab, setTab] = useState(t0 ?? "identity"); const [msg, setMsg] = useState<string | null>(null);
  const sc = S.sect; const costs = weeklyCosts(S); const f = philFx(S);
  const build = (id: string) => {
    const lv = facLvl(S, id); const def = facilityDef(id); const c = facilityCost(id, lv);
    if (lv >= def.max) return setMsg("Nível máximo."); for (const [k, v] of Object.entries(def.need ?? {})) if (facLvl(S, k) < v) return setMsg(`Exige ${facilityDef(k).name} nv ${v}.`);
    if (S.gold < c.gold) return setMsg("Ryō insuficiente."); if (woodStock(S) < c.wood) return setMsg(`Madeira insuficiente (${woodStock(S)}/${c.wood}). Compre cedro no mercado.`);
    addGold(S, -c.gold, "Construção", `${def.name} nv ${lv + 1}`); takeWood(S, c.wood); sc.facilities[id] = lv + 1; sc.prestige += 3 * (lv + 1); logMsg(S, `${def.name} ${lv ? "melhorado para" : "construído —"} nv ${lv + 1}.`, "good"); setMsg(null); commit();
  };
  const smiths = S.disciples.filter((d) => d.spec === "smith"); const cap = facLvl(S, "forge") + 1;
  const prodRecipes = RECIPES.filter((r) => S.recipes.includes(r.id) && r.need.metal && (r.kind === "weapon" || r.kind === "armor" || r.kind === "helmet"));
  const [pr, setPr] = useState(sc.production?.recipe ?? "katana"); const [pm, setPm] = useState(sc.production?.metal ?? "iron_scrap");
  return (
    <Panel title={sc.name} jp="門派" onClose={onClose} w={1000}>
      <Tabs tabs={[["identity", "Identidade"], ["facilities", "Instalações"], ["production", "Produção da oficina"]]} value={tab} onChange={setTab} />
      <div className="scrollbox" style={{ flex: 1 }}>
        {tab === "identity" && (
          <div style={{ display: "grid", gridTemplateColumns: "180px 1fr 1fr", gap: 14 }}>
            <div style={{ textAlign: "center" }}><div style={{ background: "#2a1e16", padding: 10, border: "2px solid #1a100a" }}><EmblemArt shape={sc.emblem.shape} glyph={sc.emblem.glyph} c1={sc.emblem.c1} c2={sc.emblem.c2} size={24} scale={6} /></div><h3 style={{ marginTop: 6 }}>{sc.name}</h3><div style={{ fontSize: 12 }}>Fundada no dia {sc.founded}</div>
              <div style={{ display: "flex", gap: 3, justifyContent: "center", marginTop: 4 }}>{Object.values(sc.colors).map((c) => <div key={c} style={{ width: 22, height: 22, background: c, border: "2px solid #1a100a" }} />)}</div></div>
            <div style={{ fontSize: 13, lineHeight: 1.55 }}>
              <h4>Filosofia</h4><b>{PHILOSOPHIES.find((p) => p.id === sc.philosophy)?.name}</b> — {PHILOSOPHIES.find((p) => p.id === sc.philosophy)?.desc}
              <h4 style={{ marginTop: 6 }}>Estilo e especialidade</h4>{STYLES.find((s) => s.id === sc.style)?.name} · {SPECIALTIES.find((s) => s.id === sc.specialty)?.name}
              <h4 style={{ marginTop: 6 }}>Regras internas</h4>{sc.rules.map((r) => <div key={r}>• <b>{RULES.find((x) => x.id === r)?.name}</b> — {RULES.find((x) => x.id === r)?.desc}</div>)}
              <h4 style={{ marginTop: 6 }}>Técnica exclusiva</h4>{techById(sc.signature)?.name}
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.55 }}>
              <h4>Situação</h4>Prestígio <b>{fmt(sc.prestige)}</b> · Discípulos <b>{S.disciples.length}/{maxMembers(S)}</b> · Cavalos <b>{S.horses.length}</b><br />Despesa semanal: <b className="bad">{fmt(costs.total)} ryō</b> <span className="dim">(manutenção {costs.upkeep}, salários {costs.wages}, comida {costs.food}, cavalos {costs.horses})</span>
              <h4 style={{ marginTop: 6 }}>Modificadores ativos</h4>
              {Object.entries(f).filter(([, v]) => v).map(([k, v]) => <span key={k} className="tag">{k} {v > 0 ? "+" : ""}{Math.round((v as number) * (Math.abs(v as number) < 1 && k !== "quality" ? 100 : 1))}{k !== "quality" ? "%" : ""}</span>)}
              <h4 style={{ marginTop: 6 }}>Protetor</h4>{factionById(sc.patron).name} (relação {Math.round(S.world.factions[sc.patron]?.rel ?? 0)})
              <h4 style={{ marginTop: 6 }}>Aliados e vassalos</h4>{FACTIONS.filter((x) => ["ally", "vassal", "patron"].includes(S.world.factions[x.id].status)).map((x) => <div key={x.id}>• {x.name} ({S.world.factions[x.id].status})</div>)}
            </div>
          </div>
        )}
        {tab === "facilities" && (
          <div>
            <div style={{ fontSize: 12, marginBottom: 4 }}>Madeira em estoque (cedro, carvalho, hinoki): <b>{woodStock(S)}</b> · Ryō: <b>{fmt(S.gold)}</b></div><Msg m={msg} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))", gap: 8 }}>
              {FACILITIES.map((d) => { const lv = facLvl(S, d.id); const c = facilityCost(d.id, lv); const miss = Object.entries(d.need ?? {}).filter(([k, v]) => facLvl(S, k) < v); return (
                <div key={d.id} className="card" style={{ background: lv ? "#c9a23a22" : undefined }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><b><span className="jp">{d.jp}</span> {d.name}</b><span>nv {lv}/{d.max}</span></div>
                  <div style={{ fontSize: 12 }}>{d.desc}</div><div style={{ fontSize: 12, color: "#2e7a4a" }}>{d.effect}</div>
                  <div style={{ fontSize: 12 }}>Manutenção: {d.upkeep * Math.max(1, lv)} ryō/sem {miss.length ? <span className="bad"> · exige {miss.map(([k, v]) => `${facilityDef(k).name} ${v}`).join(", ")}</span> : ""}</div>
                  {lv < d.max && <div style={{ marginTop: 3, display: "flex", gap: 6, alignItems: "center" }}><Btn small kind="gold" onClick={() => build(d.id)}>{lv ? "Melhorar" : "Construir"}</Btn><span style={{ fontSize: 12 }}>{fmt(c.gold)} ryō + {c.wood} madeira</span></div>}
                </div>); })}
            </div>
          </div>
        )}
        {tab === "production" && (
          <div style={{ display: "grid", gap: 8, maxWidth: 640 }}>
            <p style={{ fontSize: 13, lineHeight: 1.5 }}>Discípulos <b>especialistas em Ferreiro</b> com a tarefa "Servir na Forja" produzem equipamentos todo dia, consumindo materiais do depósito. Capacidade: <b>{cap}</b> ferreiros (nível da oficina + 1). Atualmente: <b>{smiths.length}</b> ferreiros na seita.</p>
            <div className="card">
              <b>Foco da oficina</b>
              <div style={{ display: "flex", gap: 6, marginTop: 4 }}>{([["mass", "Produção em massa", "2 peças/dia de receitas simples, qualidade menor"], ["balanced", "Equilibrada", "1 peça/dia"], ["masterwork", "Obras-primas", "1 peça a cada 2 dias, qualidade maior"]] as const).map(([k, n, d]) => <div key={k} className="card" onClick={() => { sc.focus = k; commit(); }} style={{ cursor: "pointer", flex: 1, fontSize: 12, background: sc.focus === k ? "#c9a23a66" : undefined }}><b>{n}</b><br />{d}</div>)}</div>
            </div>
            <div className="card">
              <b>Ordem permanente</b>
              <div style={{ display: "flex", gap: 8, marginTop: 4, flexWrap: "wrap" }}>
                <select value={pr} onChange={(e) => setPr(e.target.value)}>{prodRecipes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
                <select value={pm} onChange={(e) => setPm(e.target.value)}>{matsOf("metal").map((m) => <option key={m.id} value={m.id}>{m.name} ({S.materials[m.id] ?? 0})</option>)}</select>
                <Btn kind="jade" onClick={() => { sc.production = { recipe: pr, metal: pm }; commit(); }}>Definir</Btn><Btn onClick={() => { sc.production = null; commit(); }}>Cancelar</Btn>
              </div>
              <div style={{ fontSize: 12, marginTop: 4 }}>{sc.production ? <>Produzindo: <b>{recipeById(sc.production.recipe).name}</b> com <b>{MATERIALS[sc.production.metal].name}</b>. Madeira, amarração e combustível são escolhidos automaticamente do estoque (os mais baratos).</> : "Nenhuma ordem ativa."}</div>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
