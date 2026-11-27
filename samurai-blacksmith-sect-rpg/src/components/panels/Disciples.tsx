"use client";
import { useState } from "react";
import { commit } from "@/game/state";
import { ATTR_NAMES, SKILL_NAMES, SPECS, STAGES, TASKS, specById } from "@/game/core/data";
import { TRAITS } from "@/game/core/worldData";
import { breakthrough, dismiss, equipItem, genCandidates, growthMult, maxMembers, power, promote, rankName, recruit, recruitCost, resolveLook, setTeacher, talentLabel, taskAllowed, wageOf } from "@/game/systems/people";
import type { Disciple } from "@/game/core/types";
import { holderOf } from "@/game/systems/economy";
import { CharArt } from "../PixelCanvas";
import { Btn, Empty, Msg, Panel, Stat, Tabs, fmt, f1, useGame, ItemSlot } from "../kit";

function Detail({ d }: { d: Disciple }) {
  const S = useGame(); const [msg, setMsg] = useState<string | null>(null); const { look, held, scab } = resolveLook(S, d.look, d.equip); const free = S.items.filter((i) => ["weapon", "armor", "helmet", "mask", "shield", "clothes"].includes(i.kind) && !holderOf(S, i.id));
  const A = (e: string | null) => { setMsg(e); commit(); };
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div style={{ display: "flex", gap: 12 }}>
        <div style={{ background: "#2a1e16", padding: 8, border: "2px solid #1a100a" }}><CharArt look={look} held={held} scab={scab} scale={7} /></div>
        <div style={{ fontSize: 13, lineHeight: 1.4 }}>
          <h3 style={{ fontSize: 19 }}>{d.name}{d.named && <span className="tag" style={{ background: "#c9a23a" }}>personagem única</span>}</h3>
          <div>{d.female ? "Mulher" : "Homem"}, {d.age} anos · {d.origin}</div><div><b>{rankName(d)}</b>{d.spec && <> · {specById(d.spec)?.name}</>} · {STAGES[d.cult.stage].name}</div>
          <div>Talento: <b>{talentLabel(d)}</b> · Poder <b>{power(S, d)}</b> · Salário {wageOf(S, d)}/sem</div>
          <div>{d.traits.map((t) => <span key={t} className="tag" title={TRAITS.find((x) => x.id === t)?.desc}>{TRAITS.find((x) => x.id === t)?.name}</span>)}{d.injured > 0 && <span className="tag bad">ferido ({d.injured}d)</span>}{d.teacher && <span className="tag good">mestre residente</span>}</div>
          <div className="dim" style={{ fontSize: 12 }}>{d.story}</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 14px" }}>
        {(["str", "agi", "end", "int", "dis", "loy", "spi"] as const).map((k) => <Stat key={k} label={ATTR_NAMES[k]} v={d.attr[k]} max={100} color={k === "loy" ? "#a8322c" : "#3c7a62"} />)}
        {Object.entries(d.skills).filter(([, v]) => v > 0.5).map(([k, v]) => <Stat key={k} label={SKILL_NAMES[k]} v={v} max={100} color="#c9a23a" />)}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <select value={d.task} onChange={(e) => { const er = taskAllowed(S, d, e.target.value); if (er) setMsg(er); else { d.task = e.target.value; setMsg(null); } commit(); }}>
          <option value="ally">Escolta (acompanha em combates)</option>{TASKS.map((t) => <option key={t.id} value={t.id}>{t.name}{taskAllowed(S, d, t.id) ? " 🔒" : ""}{t.cost ? ` (−${t.cost}/dia)` : ""}</option>)}
        </select>
        {SPECS.filter((s) => d.skills[s.skill] >= s.min && d.spec !== s.id).slice(0, 4).map((s) => <Btn key={s.id} small kind="gold" onClick={() => A(promote(S, d, s.id))} title={s.desc}>Promover: {s.name}</Btn>)}
        {d.spec && <Btn small onClick={() => A(setTeacher(S, d, !d.teacher))}>{d.teacher ? "Tirar da residência" : "Mestre residente"}</Btn>}
        <Btn small kind="jade" disabled={d.cult.qi < STAGES[d.cult.stage].qi} onClick={() => { setMsg(breakthrough(S, d.id)); commit(); }}>Rompimento ({Math.floor(d.cult.qi)}/{STAGES[d.cult.stage].qi} ki)</Btn>
        <Btn small kind="red" onClick={() => { if (confirm(`Dispensar ${d.name}?`)) { dismiss(S, d.id); commit(); } }}>Dispensar</Btn>
      </div>
      <div style={{ fontSize: 12 }}>Taxa de aprendizado hoje: ×{f1(d.task === "rest" || d.task === "ally" ? 0 : growthMult(S, d, d.task))} · disciplina e talento ambos contribuem: quem tem pouco talento evolui pela dedicação.</div>
      <Msg m={msg} />
      <div><b style={{ fontSize: 12 }}>Equipar do inventário:</b><div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
        {Object.entries(d.equip).map(([sl, id]) => { const it = S.items.find((i) => i.id === id); return it ? <ItemSlot key={sl} it={it} size={56} equipped /> : null; })}
        {free.slice(0, 14).map((it) => <ItemSlot key={it.id} it={it} size={56} onClick={() => A(equipItem(S, d.id, it.id))} />)}</div></div>
      {d.log.length > 0 && <div className="card scrollbox" style={{ maxHeight: 70, fontSize: 12 }}>{d.log.slice(-6).map((l, i) => <div key={i}>{l}</div>)}</div>}
    </div>
  );
}

export function DisciplesPanel({ onClose, tab: t0 }: { onClose: () => void; tab?: string }) {
  const S = useGame(); const [tab, setTab] = useState(t0 === "recruit" ? "recruit" : "roster"); const [sel, setSel] = useState<string | null>(S.disciples[0]?.id ?? null); const [msg, setMsg] = useState<string | null>(null); const [cs, setCs] = useState<string | null>(null);
  const cand = genCandidates(S, S.world.region); S.cand = cand; const d = S.disciples.find((x) => x.id === sel); const c = cand.list.find((x) => x.id === cs) ?? cand.list[0];
  return (
    <Panel title="Discípulos" jp="弟子" onClose={onClose} w={1100}>
      <Tabs tabs={[["roster", `Discípulos (${S.disciples.length}/${maxMembers(S)})`], ["train", "Programa de treino"], ["recruit", "Recrutar nesta região"]]} value={tab} onChange={setTab} />
      {tab === "roster" && <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 12, flex: 1, minHeight: 0 }}>
        <div className="scrollbox">{S.disciples.length ? S.disciples.map((x) => { const { look } = resolveLook(S, x.look, x.equip); return <div key={x.id} className="card" onClick={() => setSel(x.id)} style={{ cursor: "pointer", display: "flex", gap: 6, alignItems: "center", marginBottom: 3, background: sel === x.id ? "#c9a23a66" : undefined }}><CharArt look={look} scale={2} /><div style={{ fontSize: 12 }}><b>{x.name}</b><br />{rankName(x)} · {TASKS.find((t) => t.id === x.task)?.name ?? "Escolta"}</div></div>; }) : <Empty>Nenhum discípulo. Recrute na estalagem.</Empty>}</div>
        <div className="scrollbox">{d ? <Detail d={d} /> : <Empty>Selecione um discípulo.</Empty>}</div>
      </div>}
      {tab === "train" && <div className="scrollbox" style={{ flex: 1 }}>
        <div style={{ fontSize: 12, marginBottom: 6 }}>Defina o programa diário de cada discípulo. O treino exige instalações, consome ryō e rende mais com mestres residentes, talento e disciplina. Em recuperação, discípulos feridos não treinam.</div>
        {S.disciples.map((x) => <div key={x.id} className="card" style={{ display: "grid", gridTemplateColumns: "200px 260px 1fr", gap: 8, alignItems: "center", marginBottom: 3, fontSize: 13 }}>
          <b>{x.name}</b><select value={x.task} onChange={(e) => { const er = taskAllowed(S, x, e.target.value); if (er) setMsg(er); else { x.task = e.target.value; setMsg(null); } commit(); }}><option value="ally">Escolta (combate)</option>{TASKS.map((t) => <option key={t.id} value={t.id}>{t.name}{taskAllowed(S, x, t.id) ? " 🔒" : ""}</option>)}</select>
          <span className="dim">{Object.entries(x.skills).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${SKILL_NAMES[k]} ${Math.floor(v)}`).join(" · ")} · lealdade {Math.round(x.attr.loy)} · {x.injured ? `ferido ${x.injured}d` : `HP ${Math.round(x.hp)}`}</span></div>)}
        <Msg m={msg} />
      </div>}
      {tab === "recruit" && <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 12, flex: 1, minHeight: 0 }}>
        <div className="scrollbox"><div style={{ fontSize: 12, marginBottom: 4 }}>Candidatos em <b>{S.world.region}</b> (renovam semanalmente). O talento exibido é uma impressão do olhar do mestre — pode enganar.</div>
          {cand.list.length ? cand.list.map((x) => <div key={x.id} className="card" onClick={() => setCs(x.id)} style={{ cursor: "pointer", display: "flex", gap: 6, alignItems: "center", marginBottom: 3, background: c?.id === x.id ? "#c9a23a66" : undefined }}><CharArt look={x.look} scale={2} /><div style={{ fontSize: 12 }}><b>{x.name}</b>{x.named && " ★"}<br />{x.age} anos · {talentLabel(x)}</div></div>) : <Empty>Ninguém procura mestre agora. Volte na próxima semana ou visite outra região.</Empty>}</div>
        <div className="scrollbox">{c ? <div style={{ display: "grid", gap: 6 }}>
          <div style={{ display: "flex", gap: 12 }}><div style={{ background: "#2a1e16", padding: 8, border: "2px solid #1a100a" }}><CharArt look={c.look} scale={7} /></div>
            <div style={{ fontSize: 13, lineHeight: 1.4 }}><h3 style={{ fontSize: 19 }}>{c.name}</h3>{c.female ? "Mulher" : "Homem"}, {c.age} anos · {c.origin}<br />Talento: <b>{talentLabel(c)}</b><br />{c.traits.map((t) => <span key={t} className="tag">{TRAITS.find((x) => x.id === t)?.name}</span>)}<br /><span className="dim">{c.story}</span></div></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 14px" }}>{(["str", "agi", "end", "int", "dis", "spi"] as const).map((k) => <Stat key={k} label={ATTR_NAMES[k]} v={c.attr[k]} max={100} color="#3c7a62" />)}{Object.entries(c.skills).filter(([, v]) => v > 0).map(([k, v]) => <Stat key={k} label={SKILL_NAMES[k]} v={v} max={100} color="#c9a23a" />)}</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}><Btn kind="gold" onClick={() => { setMsg(recruit(S, c)); commit(); }}>Aceitar na seita ({fmt(recruitCost(c))} ryō)</Btn><span style={{ fontSize: 12 }}>Vagas: {maxMembers(S) - S.disciples.length}</span></div><Msg m={msg} />
        </div> : null}</div>
      </div>}
    </Panel>
  );
}
