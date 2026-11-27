"use client";
import { useState } from "react";
import { commit } from "@/game/state";
import { BREEDS, COATS, MANES } from "@/game/art/horseArt";
import { HORSE_TASKS, ageYears, breed, buyHorse, horseCap, horseValue, isFoal, marketHorses, sellHorse } from "@/game/systems/horses";
import { holderOf } from "@/game/systems/economy";
import { regionById } from "@/game/core/worldData";
import type { Horse } from "@/game/core/types";
import { HorseView } from "../PixelCanvas";
import { Btn, Empty, ItemSlot, Msg, Panel, Stat, Tabs, fmt, f1, useGame } from "../kit";

function Stats({ h }: { h: Horse }) {
  return <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 14px" }}><Stat label="Resistência" v={h.stats.stamina} /><Stat label="Velocidade" v={h.stats.speed} /><Stat label="Carga" v={h.stats.carry} /><Stat label="Combate" v={h.stats.combat} /><Stat label="Disciplina" v={h.stats.discipline} color="#3c7a62" /><Stat label="Temperamento" v={h.stats.temper} color="#e08a30" /></div>;
}
export function StablePanel({ onClose, tab: t0 }: { onClose: () => void; tab?: string }) {
  const S = useGame(); const [tab, setTab] = useState(t0 ?? "horses"); const [sel, setSel] = useState<string | null>(S.horses[0]?.id ?? null); const [msg, setMsg] = useState<string | null>(null); const [mare, setMare] = useState(""); const [stal, setStal] = useState("");
  const h = S.horses.find((x) => x.id === sel); const A = (e: string | null) => { setMsg(e); commit(); }; const mk = marketHorses(S); const gear = S.items.filter((i) => i.kind === "horsegear" && !holderOf(S, i.id));
  const Card = ({ x, buy }: { x: Horse; buy?: boolean }) => <div className="card" style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 8, marginBottom: 4, alignItems: "center" }}><HorseView h={x} scale={3} /><div style={{ fontSize: 13 }}><b>{x.name}</b> · {BREEDS[x.breed].name}<br />{x.female ? "Égua" : "Garanhão"} · {COATS[x.coat].n} · crina {MANES[x.mane].n.toLowerCase()} · {ageYears(S, x)} anos<br /><Stats h={x} />{buy && <Btn small kind="gold" onClick={() => A(buyHorse(S, x))}>Comprar ({fmt(horseValue(S, x) * 1.25)} ryō)</Btn>}</div></div>;
  return (
    <Panel title={`Estrebaria (${S.horses.length}/${horseCap(S)})`} jp="厩" onClose={onClose} w={1050}>
      <Tabs tabs={[["horses", "Cavalos da seita"], ["breed", "Criação"], ["market", "Mercado de cavalos"]]} value={tab} onChange={setTab} />
      <Msg m={msg} />
      <div className="scrollbox" style={{ flex: 1 }}>
        {tab === "horses" && (horseCap(S) === 0 ? <Empty>Construa a Estrebaria (painel da Seita) para abrigar cavalos.</Empty> : <div style={{ display: "grid", gridTemplateColumns: "230px 1fr", gap: 12 }}>
          <div>{S.horses.map((x) => <div key={x.id} className="card" onClick={() => setSel(x.id)} style={{ cursor: "pointer", marginBottom: 3, background: sel === x.id ? "#c9a23a66" : undefined, fontSize: 12 }}><b>{x.name}</b> {x.pregnant && "🤰"} {isFoal(S, x) && "(potro)"}<br />{BREEDS[x.breed].name}</div>)}{!S.horses.length && <Empty>Nenhum cavalo. Compre no mercado de cavalos.</Empty>}</div>
          <div>{h ? <div style={{ display: "grid", gap: 6 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}><div className="slot" style={{ padding: 8 }}><HorseView h={h} items={S.items} scale={6} /></div><div style={{ fontSize: 13, lineHeight: 1.4 }}><h3 style={{ fontSize: 19 }}>{h.name}</h3>{BREEDS[h.breed].name} — {BREEDS[h.breed].desc}<br />{h.female ? "Égua" : "Garanhão"} · {COATS[h.coat].n} · {ageYears(S, h)} anos · Potencial {h.potential}<br />Valor de mercado: <b>{fmt(horseValue(S, h))} ryō</b>{h.pregnant && <><br />Prenha de {h.pregnant.sireName} (parto no dia {h.pregnant.due})</>}</div></div>
            <Stats h={h} />
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <select value={h.task} onChange={(e) => { h.task = e.target.value; commit(); }}>{HORSE_TASKS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
              <select value={S.disciples.find((d) => d.mount === h.id)?.id ?? ""} onChange={(e) => { for (const d of S.disciples) if (d.mount === h.id) d.mount = undefined; const d = S.disciples.find((x) => x.id === e.target.value); if (d) d.mount = h.id; commit(); }}><option value="">Sem cavaleiro</option>{S.disciples.map((d) => <option key={d.id} value={d.id}>Montaria de {d.name}</option>)}</select>
              <Btn small kind="red" onClick={() => { if (confirm(`Vender ${h.name}?`)) { A(sellHorse(S, h.id)); setSel(null); } }}>Vender</Btn>
            </div>
            <div><b style={{ fontSize: 12 }}>Selas e armaduras de cavalo (inventário):</b><div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {[h.saddle, h.barding].map((id) => { const it = id ? S.items.find((i) => i.id === id) : undefined; return it ? <div key={it.id}><ItemSlot it={it} size={64} equipped /><Btn small onClick={() => { if (it.type === "saddle") h.saddle = undefined; else h.barding = undefined; commit(); }}>Tirar</Btn></div> : null; })}
              {gear.map((it) => <ItemSlot key={it.id} it={it} size={64} onClick={() => { if (it.type === "saddle") h.saddle = it.id; else h.barding = it.id; commit(); }} />)}{!gear.length && !h.saddle && !h.barding && <span className="dim" style={{ fontSize: 12 }}>Forje uma Kura (sela) ou Armadura de Cavalo na oficina.</span>}</div></div>
            <div className="dim" style={{ fontSize: 12 }}>O treino diário eleva a estatística escolhida até o teto do potencial. Disciplina baixa e temperamento alto deixam o cavalo imprevisível no combate. Cavalos rápidos reduzem os dias de viagem.</div>
          </div> : <Empty>Selecione um cavalo.</Empty>}</div></div>)}
        {tab === "breed" && (
          <div style={{ display: "grid", gap: 8, maxWidth: 640 }}><p style={{ fontSize: 13, lineHeight: 1.5 }}>Cruze uma égua e um garanhão (3+ anos). A gestação dura 20 dias e o potro herda a média dos atributos, com mutações e traços de pelagem de ambos. O potro precisa de 30 dias para poder treinar. Custo: 40 ryō.</p>
            <div style={{ display: "flex", gap: 8 }}><select value={mare} onChange={(e) => setMare(e.target.value)}><option value="">Égua…</option>{S.horses.filter((x) => x.female && !x.pregnant).map((x) => <option key={x.id} value={x.id}>{x.name} ({BREEDS[x.breed].name})</option>)}</select><select value={stal} onChange={(e) => setStal(e.target.value)}><option value="">Garanhão…</option>{S.horses.filter((x) => !x.female).map((x) => <option key={x.id} value={x.id}>{x.name} ({BREEDS[x.breed].name})</option>)}</select><Btn kind="gold" onClick={() => A(breed(S, mare, stal))}>Cruzar</Btn></div>
            {S.horses.filter((x) => x.pregnant).map((x) => <div key={x.id} className="card" style={{ fontSize: 13 }}>{x.name} está prenha de {x.pregnant!.sireName} — parto no dia {x.pregnant!.due}.</div>)}</div>
        )}
        {tab === "market" && (mk.length ? <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>{mk.map((x) => <Card key={x.id} x={x} buy />)}</div> : <Empty>{regionById(S.world.region).breeds.length ? "Todos os cavalos desta semana foram vendidos." : "Não há comerciantes de cavalos nesta região. Procure Ōshū, Mizuho, Heian, Gobi…"}</Empty>)}
      </div>
      <span style={{ display: "none" }}>{f1(0)}</span>
    </Panel>
  );
}
