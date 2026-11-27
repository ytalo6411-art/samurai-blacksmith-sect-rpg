"use client";
import { useMemo, useState } from "react";
import { commit, G } from "@/game/state";
import { FACTIONS, REGIONS, factionById, regionById } from "@/game/core/worldData";
import { Buf, hex, shade } from "@/game/art/pixel";
import { noise2 } from "@/game/core/rng";
import { travel, travelInfo, advancePeriod } from "@/game/systems/day";
import { campaignEstimate, declareWar, fortify, giftFaction, makePeace, pacify, proposeAlliance, provinceTax, runCampaign, tournamentRounds, ownedProvinces, controlled, type Approach } from "@/game/systems/world";
import { addGold } from "@/game/systems/economy";
import { facLvl } from "@/game/systems/crafting";
import { power } from "@/game/systems/people";
import { bus } from "@/game/phaser/bus";
import { ENEMIES } from "@/game/core/worldData";
import type { CombatDef } from "@/game/core/types";
import { PixelBuf } from "./PixelBuf";
import { Bar, Btn, Msg, Panel, Tabs, fmt, f1, useGame } from "../kit";

function drawWorld(): Buf {
  const W = 480, H = 270; const b = new Buf(W, H); const nodes = REGIONS.map((r) => ({ x: r.x, y: r.y, c: r.country }));
  const segs: [number, number, number, number][] = []; for (const a of nodes) for (const c of nodes) if (a !== c && a.c === c.c && Math.hypot(a.x - c.x, a.y - c.y) < 62 && a.x < c.x + 0.1) segs.push([a.x, a.y, c.x, c.y]);
  const segD = (x: number, y: number, s: [number, number, number, number]) => { const dx = s[2] - s[0], dy = s[3] - s[1]; const t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - (s[0] + dx * t), y - (s[1] + dy * t)); };
  const land = new Uint8Array(W * H); const country = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = noise2(x * 0.07, y * 0.07, 3) * 0.8 + noise2(x * 0.2, y * 0.2, 9) * 0.35; let best = 1e9, cc = 0;
    for (const nd of nodes) { const d = Math.hypot(x - nd.x, y - nd.y) / (nd.c === "cn" ? 30 : 24); if (d < best) { best = d; cc = nd.c === "cn" ? 1 : 0; } }
    for (const s of segs) { const d = segD(x, y, s) / 11; if (d < best) best = d; }
    if (best < 0.65 + n * 0.55) { land[y * W + x] = 1; country[y * W + x] = cc; }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let c;
    if (!land[i]) { const w = Math.sin(x * 0.3 + y * 0.5) + Math.sin(y * 0.35 - x * 0.2); c = hex(w > 1.3 ? "#3a70a0" : w < -1.3 ? "#26527a" : "#2e5f8c"); }
    else {
      const h = noise2(x * 0.09, y * 0.09, 21); const jp = country[i] === 0; const base = hex(jp ? "#6a9a58" : "#a8a060");
      c = h > 0.72 ? hex(jp ? "#8a8a8a" : "#9a8a70") : h > 0.58 ? shade(base, -0.25) : h < 0.28 ? shade(base, 0.18) : base; if (h > 0.8) c = hex("#e6eef4");
      const edge = !land[i - 1] || !land[i + 1] || !land[i - W] || !land[i + W]; if (edge) c = hex("#d8c890");
    }
    b.set(x, y, c);
  }
  return b;
}

export function MapPanel({ onClose, tab: t0, onCombat, onArrive }: { onClose: () => void; tab?: string; onCombat: (d: CombatDef) => void; onArrive: () => void }) {
  const S = useGame(); const [tab, setTab] = useState(t0 ?? "map"); const [sel, setSel] = useState(S.world.region); const [msg, setMsg] = useState<string[]>([]); const [party, setParty] = useState<string[]>([]); const [budget, setBudget] = useState(100); const [ap, setAp] = useState<Approach>("assault");
  const map = useMemo(() => drawWorld(), []); const r = regionById(sel); const pr = S.world.provinces[sel]; const cur = regionById(S.world.region); const ti = travelInfo(S, sel); const sc = 2;
  const A = (e: string | null) => { setMsg(e ? [e] : []); commit(); };
  const go = () => { const g = G(); const res = travel(g, sel); commit(); setMsg(res.text); if (res.ok) { if (res.combat) { onArrive(); setTimeout(() => onCombat(res.combat!), 50); } else setTimeout(onArrive, 900); } };
  const est = pr.owner !== "player" ? campaignEstimate(S, sel, party, budget, ap) : null;
  return (
    <Panel title="Mapa do Oriente" jp="地図" onClose={onClose} w={1060} h={640}>
      <Tabs tabs={[["map", "Mapa e viagem"], ["region", `Região: ${cur.name}`], ["diplomacy", "Diplomacia"], ["campaign", "Campanhas e governo"]]} value={tab} onChange={(t) => { setTab(t); setMsg([]); }} />
      <div className="scrollbox" style={{ flex: 1 }}>
        {tab === "map" && (
          <div style={{ display: "grid", gridTemplateColumns: `${480 * sc}px 1fr`, gap: 12 }}>
            <div style={{ position: "relative", width: 480 * sc, height: 270 * sc, border: "3px solid #3a2618" }}>
              <PixelBuf buf={map} scale={sc} />
              {REGIONS.map((x) => { const owner = S.world.provinces[x.id].owner; const col = owner === "player" ? "#f6e08a" : factionById(owner).color; return <div key={x.id} onClick={() => setSel(x.id)} title={x.name} style={{ position: "absolute", left: x.x * sc - 8, top: x.y * sc - 8, width: 16, height: 16, background: col, border: sel === x.id ? "3px solid #fff" : x.id === S.world.region ? "3px solid #a8322c" : "2px solid #1a100a", cursor: "pointer", transform: "rotate(45deg)", boxShadow: "0 0 0 1px #000" }}><span style={{ position: "absolute", top: 18, left: -30, transform: "rotate(-45deg)", fontSize: 10, color: "#fff", textShadow: "0 1px 2px #000, 0 0 3px #000", whiteSpace: "nowrap", width: 80, textAlign: "center" }}>{x.name.split(" ").slice(-1)[0]}</span></div>; })}
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.45 }}>
              <h3 style={{ fontSize: 19 }}><span className="jp">{r.jp}</span> {r.name}</h3>
              <div>{r.desc}</div><div className="dim" style={{ fontSize: 12 }}>{r.history}</div>
              <div style={{ marginTop: 4 }}>Domínio: <b style={{ color: "#a8322c" }}>{pr.owner === "player" ? "Sua seita" : factionById(pr.owner).name}</b> · Perigo {"★".repeat(r.danger)}{"☆".repeat(5 - r.danger)}</div>
              <div>{r.features.map((f) => <span key={f} className="tag">{({ market: "mercado", board: "contratos", tavern: "estalagem", port: "porto", mine: "minas", ruins: "ruínas", shrine: "santuário", tournament: "torneio", scrolls: "pergaminhos", court: "corte", military: "militar", battlefield: "campo de batalha", horses: "cavalos", master: "mestres" } as Record<string, string>)[f] ?? f}</span>)}</div>
              <hr className="hr" />
              {sel === S.world.region ? <b>Você está aqui.</b> : <>
                <div>Viagem: <b>{ti.days || "—"}</b> dia(s) · custo <b>{ti.cost} ryō</b>{S.horses.length ? " (cavalos aceleram a viagem)" : ""}</div>
                {ti.why && <div className="bad">{ti.why}</div>}
                <div style={{ marginTop: 4 }}><Btn kind="gold" disabled={!ti.ok} onClick={go}>Viajar para {r.name}</Btn></div></>}
              {msg.map((m, i) => <div key={i} style={{ marginTop: 3 }}>{m}</div>)}
              <hr className="hr" /><div style={{ fontSize: 12 }}><b>Notícias:</b>{S.world.news.slice(0, 4).map((n, i) => <div key={i} className="dim">• {n}</div>)}</div>
            </div>
          </div>
        )}
        {tab === "region" && (
          <div style={{ maxWidth: 700, display: "grid", gap: 8 }}>
            <h3>{cur.name}</h3><div style={{ fontSize: 13 }}>{cur.history}</div>
            {cur.features.includes("tournament") && <div className="card"><b>Torneio de {cur.name}</b> — 3 rodadas contra rōnin, samurais e um campeão. Inscrição 50 ryō; prêmio 300+ ryō, fama e prestígio.<div style={{ marginTop: 4 }}><Btn kind="gold" disabled={S.gold < 50 || S.period >= 4} onClick={() => { addGold(S, -50, "Torneios", "Inscrição"); commit(); onCombat(tournamentRounds(S, cur.id)[0]); }}>Inscrever-se e lutar</Btn></div></div>}
            <div className="card"><b>Patrulhar a região</b> — enfrente {cur.enemies.map((e) => ENEMIES[e].name).join(", ")} para ganhar ryō, ki e saque de materiais. Gasta 1 período.<div style={{ marginTop: 4 }}><Btn kind="red" disabled={S.period >= 4} onClick={() => { const en = [0, 1, 2].slice(0, 2 + (Math.random() < 0.5 ? 1 : 0)).map(() => cur.enemies[Math.floor(Math.random() * cur.enemies.length)]); advancePeriod(S, 1); commit(); onCombat({ ctx: "patrol", region: cur.id, enemies: en, title: "Patrulha", allies: S.disciples.filter((d) => d.task === "ally" && !d.injured).map((d) => d.id).slice(0, 2), reward: 8 * cur.danger, danger: cur.danger }); }}>Patrulhar</Btn></div></div>
            <div className="card" style={{ fontSize: 13 }}>Reputação em {cur.name}: <b>{Math.round(S.world.regionRep[cur.id] ?? 0)}</b>. Caminhe pelo mapa da região para coletar recursos, explorar ruínas, falar com mestres e comerciantes. Discípulos com a tarefa <i>Escolta</i> lutam ao seu lado (até 2).</div>
          </div>
        )}
        {tab === "diplomacy" && (
          <div><div style={{ fontSize: 12, marginBottom: 4 }}>Influência: <b>{f1(S.influence)}</b> · Salão de Reuniões nv {facLvl(S, "hall")} (necessário para alianças). Aliados pagam tributo semanal, protetores dão apoio e vassalos contam para sua ascensão.</div><Msg m={msg[0] ?? null} />
            {FACTIONS.map((f) => { const st = S.world.factions[f.id]; const prov = REGIONS.filter((x) => S.world.provinces[x.id].owner === f.id).length; return (
              <div key={f.id} className="card" style={{ display: "grid", gridTemplateColumns: "250px 160px 1fr", gap: 10, alignItems: "center", marginBottom: 3, fontSize: 13 }}>
                <div><b style={{ color: f.color === "#d8d4c4" || f.color === "#e8e4d8" ? "#6a6a5a" : f.color }}>{f.name}</b><br /><span className="dim" style={{ fontSize: 11 }}>{f.desc}</span></div>
                <div style={{ fontSize: 12 }}>{({ neutral: "Neutro", ally: "Aliado", enemy: "Inimigo", vassal: "Vassalo", tributary: "Tributário", patron: "Protetor" })[st.status]} · poder {Math.round(st.power)} · {prov} prov.<Bar v={st.rel + 100} max={200} color={st.rel >= 0 ? "#3c7a62" : "#a8322c"} label={`Relação ${Math.round(st.rel)}`} /></div>
                <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                  <Btn small onClick={() => A(giftFaction(S, f.id, 50))}>Presente 50</Btn><Btn small onClick={() => A(giftFaction(S, f.id, 200))}>Presente 200</Btn>
                  <Btn small kind="jade" onClick={() => { setMsg([proposeAlliance(S, f.id)]); commit(); }}>Aliança</Btn>
                  {st.status === "enemy" ? <Btn small onClick={() => { setMsg([makePeace(S, f.id)]); commit(); }}>Paz (150)</Btn> : st.status !== "vassal" && <Btn small kind="red" onClick={() => { setMsg([declareWar(S, f.id)]); commit(); }}>Guerra</Btn>}
                </div></div>); })}
          </div>
        )}
        {tab === "campaign" && (
          <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 12 }}>
            <div><div style={{ fontSize: 12, marginBottom: 4 }}>Japão: <b>{controlled(S, "jp")}/10</b> controlados · China: <b>{controlled(S, "cn")}/4</b> · Suas províncias: <b>{ownedProvinces(S).length}</b></div>
              {REGIONS.map((x) => { const p = S.world.provinces[x.id]; return <div key={x.id} className="card" onClick={() => setSel(x.id)} style={{ cursor: "pointer", marginBottom: 2, fontSize: 12, background: sel === x.id ? "#c9a23a66" : undefined, display: "flex", justifyContent: "space-between" }}><span><b>{x.name}</b></span><span style={{ color: p.owner === "player" ? "#2e7a4a" : "#a8322c" }}>{p.owner === "player" ? "SUA" : factionById(p.owner).name.replace("Clã ", "")}</span></div>; })}</div>
            <div style={{ fontSize: 13, lineHeight: 1.5 }}>
              <h3>{r.name} <span className="dim" style={{ fontSize: 12 }}>defesa {Math.round(pr.defense)} · agitação {Math.round(pr.unrest)}%</span></h3>
              {pr.owner === "player" ? <div>
                <div>Imposto semanal estimado: <b className="good">{provinceTax(S, sel)} ryō</b></div><div className="dim" style={{ fontSize: 12 }}>Agitação alta causa revoltas; inimigos em guerra podem retomar províncias mal defendidas.</div>
                <div style={{ display: "flex", gap: 6, marginTop: 6 }}><Btn small onClick={() => A(pacify(S, sel))}>Festival e socorro (−25% agitação, 60 ryō)</Btn><Btn small onClick={() => A(fortify(S, sel))}>Fortificar (+15 defesa, 80 ryō)</Btn></div>
              </div> : <div>
                <div>Dono: <b>{factionById(pr.owner).name}</b> (poder {Math.round(S.world.factions[pr.owner]?.power ?? 0)}, relação {Math.round(S.world.factions[pr.owner]?.rel ?? 0)})</div>
                {facLvl(S, "hq") < 1 ? <div className="bad">Construa o Quartel-General para comandar campanhas.</div> : S.world.region !== sel ? <div className="bad">Viaje até {r.name} para liderar a campanha pessoalmente.</div> : <div>
                  <div style={{ marginTop: 4 }}><b>Tropas</b> (discípulos sem ferimentos):</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{S.disciples.map((d) => <label key={d.id} className="card" style={{ fontSize: 12, opacity: d.injured ? 0.4 : 1 }}><input type="checkbox" disabled={d.injured > 0} checked={party.includes(d.id)} onChange={(e) => setParty((p) => (e.target.checked ? [...p, d.id] : p.filter((x) => x !== d.id)))} /> {d.name} <span className="dim">({power(S, d)})</span></label>)}</div>
                  <div style={{ marginTop: 4 }}>Suprimentos: <b>{budget}</b> ryō <input type="range" min={0} max={600} step={25} value={budget} onChange={(e) => setBudget(parseInt(e.target.value))} /></div>
                  <div style={{ display: "flex", gap: 6, margin: "4px 0" }}>{([["assault", "Assalto (+15% poder, mais feridos)"], ["siege", "Cerco (equilibrado)"], ["diplomacy", "Diplomacia (−30%, sem feridos, 20 influência)"]] as const).map(([k, l]) => <div key={k} className="card" onClick={() => setAp(k)} style={{ cursor: "pointer", fontSize: 12, background: ap === k ? "#c9a23a66" : undefined }}>{l}</div>)}</div>
                  {est && <div>Seu poder: <b>{fmt(est.mine)}</b> · Defesa inimiga: <b>{fmt(est.theirs)}</b> · Chance de vitória: <b className={est.chance > 0.55 ? "good" : "bad"}>{Math.round(est.chance * 100)}%</b></div>}
                  <div style={{ marginTop: 6 }}><Btn kind="red" onClick={() => { const res = runCampaign(S, sel, party, budget, ap); setMsg(res.text); commit(); }}>Iniciar campanha</Btn></div>
                </div>}
              </div>}
              {msg.map((m, i) => <div key={i} style={{ marginTop: 3 }}>{m}</div>)}
            </div>
          </div>
        )}
      </div>
      <span style={{ display: "none" }}>{bus ? "" : ""}</span>
    </Panel>
  );
}
