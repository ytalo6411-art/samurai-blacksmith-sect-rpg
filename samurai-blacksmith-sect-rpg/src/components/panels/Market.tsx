"use client";
import { useState } from "react";
import { commit, G } from "@/game/state";
import { MATERIALS, MAT_LIST, RECIPES, recipeById } from "@/game/core/data";
import { regionById } from "@/game/core/worldData";
import { buyMat, buyScroll, buyShopItem, canBuyMat, demand, itemSellPrice, matPrice, scrollPrice, sellItem, sellMat, shopStock, storageCap, storageUsed, holderOf } from "@/game/systems/economy";
import { acceptContract, completeContract, contractsHere, huntDef, matchItems } from "@/game/systems/world";
import type { CombatDef } from "@/game/core/types";
import { MatIcon } from "../PixelCanvas";
import { Btn, Empty, ItemSlot, Msg, Panel, Tabs, fmt, f1, useGame } from "../kit";
import { ItemDetail } from "./Inventory";

export function MarketPanel({ onClose, tab: t0, onCombat }: { onClose: () => void; tab?: string; onCombat: (d: CombatDef) => void }) {
  const S = useGame(); const [tab, setTab] = useState(t0 ?? "materials"); const [msg, setMsg] = useState<string | null>(null); const [sel, setSel] = useState<string | null>(null);
  const reg = regionById(S.world.region); const A = (e: string | null) => { setMsg(e); commit(); };
  const stock = shopStock(S); const e = stock.find((x) => x.id === sel);
  const mine = S.contracts.filter((c) => c.accepted); const here = contractsHere(S);
  const sells = MAT_LIST.filter((m) => canBuyMat(S, m.id)); const owned = MAT_LIST.filter((m) => (S.materials[m.id] ?? 0) > 0);
  return (
    <Panel title={`Mercado — ${reg.name}`} jp="市場" onClose={onClose} w={1100}>
      <Tabs tabs={[["materials", "Materiais"], ["shop", "Loja do mercador"], ["sell", "Vender equipamentos"], ["contracts", `Contratos (${here.length} novos · ${mine.length} ativos)`], ["scrolls", "Pergaminhos de receitas"]]} value={tab} onChange={(t) => { setTab(t); setMsg(null); }} />
      <div style={{ fontSize: 12 }}>Ryō: <b>{fmt(S.gold)}</b> · Depósito: <b>{storageUsed(S)}/{storageCap(S)}</b> · Reputação local: {Math.round(S.world.regionRep[S.world.region] ?? 0)}</div><Msg m={msg} />
      <div className="scrollbox" style={{ flex: 1, marginTop: 4 }}>
        {tab === "materials" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div><h4>Comprar ({reg.name})</h4>{sells.map((m) => <div key={m.id} className="card" style={{ display: "grid", gridTemplateColumns: "26px 1fr auto auto", gap: 6, alignItems: "center", marginBottom: 2, fontSize: 13 }}><MatIcon id={m.id} /><span title={m.desc}><b>{m.name}</b> <span className="dim">T{m.tier}</span></span><b>{matPrice(S, m.id)} ryō</b><span style={{ display: "flex", gap: 3 }}>{[1, 5, 10].map((n) => <Btn key={n} small onClick={() => A(buyMat(S, m.id, n))}>+{n}</Btn>)}</span></div>)}</div>
            <div><h4>Seu estoque</h4>{owned.length ? owned.map((m) => <div key={m.id} className="card" style={{ display: "grid", gridTemplateColumns: "26px 1fr auto auto", gap: 6, alignItems: "center", marginBottom: 2, fontSize: 13 }}><MatIcon id={m.id} /><span><b>{m.name}</b> ×{S.materials[m.id]}</span><span className="dim">{Math.round(matPrice(S, m.id) * 0.5)} ryō</span><span style={{ display: "flex", gap: 3 }}>{[1, 5].map((n) => <Btn key={n} small disabled={(S.materials[m.id] ?? 0) < n} onClick={() => A(sellMat(S, m.id, n))}>−{n}</Btn>)}</span></div>) : <Empty>Estoque vazio.</Empty>}</div>
          </div>
        )}
        {tab === "shop" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 440px", gap: 10 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignContent: "flex-start" }}>{stock.length ? stock.map((x) => <div key={x.id} style={{ opacity: x.sold ? 0.35 : 1 }}><ItemSlot it={x.item} size={84} scale={1} sel={sel === x.id} onClick={() => setSel(x.id)} /><div style={{ fontSize: 11, textAlign: "center" }}>{fmt(x.price)} ryō</div></div>) : <Empty>Esta região não tem loja.</Empty>}</div>
            <div>{e ? <ItemDetail it={e.item} actions={<div><Btn kind="gold" disabled={e.sold || S.gold < e.price} onClick={() => A(buyShopItem(S, e.id))}>{e.sold ? "Vendido" : `Comprar por ${fmt(e.price)} ryō`}</Btn></div>} /> : <Empty>Selecione uma peça. O estoque muda toda semana e reflete artesãos de nível variado — compare com o seu trabalho.</Empty>}</div>
          </div>
        )}
        {tab === "sell" && (
          <div><div style={{ fontSize: 12, marginBottom: 4 }}>Preço = valor × demanda local × reputação × condição. Vender muitas peças do mesmo tipo derruba a demanda (saturação). Peças equipadas não são vendidas.</div>
            {S.items.filter((i) => !holderOf(S, i.id)).sort((a, b) => b.baseValue - a.baseValue).map((it) => <div key={it.id} className="card" style={{ display: "grid", gridTemplateColumns: "76px 1fr 140px 110px", gap: 8, alignItems: "center", marginBottom: 3 }}><ItemSlot it={it} size={70} /><div style={{ fontSize: 13 }}><b className={`grade-${it.grade}`}>{it.name}</b><br />Q {f1(it.stats.quality)} · {it.maker.name}</div><div style={{ fontSize: 12 }}>Demanda ×{f1(demand(S, it.type))}<br />Valor base {fmt(it.baseValue)}</div><Btn kind="gold" disabled={!reg.features.includes("market")} onClick={() => A(sellItem(S, it.id))}>Vender {fmt(itemSellPrice(S, it))}</Btn></div>)}
            {!S.items.length && <Empty>Sem itens para vender.</Empty>}
          </div>
        )}
        {tab === "contracts" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div><h4>Quadro de {reg.name}</h4>{here.length ? here.map((c) => <div key={c.id} className="card" style={{ marginBottom: 4, fontSize: 13 }}><b>{c.title}</b> <span className="tag">{c.kind}</span><br />{c.text}<br />Prazo: dia {c.deadline} · Recompensa: <b className="good">{fmt(c.reward)} ryō</b> · +{c.rep} rep<div style={{ marginTop: 3 }}><Btn small kind="jade" onClick={() => A(acceptContract(S, c.id))}>Aceitar</Btn></div></div>) : <Empty>Nenhum contrato novo aqui.</Empty>}</div>
            <div><h4>Contratos ativos</h4>{mine.length ? mine.map((c) => { const ok = c.kind === "supply" ? (S.materials[c.req.mat!] ?? 0) >= (c.req.count ?? 1) : c.kind === "hunt" ? true : matchItems(S, c).length >= (c.req.count ?? 1); return <div key={c.id} className="card" style={{ marginBottom: 4, fontSize: 13 }}><b>{c.title}</b> — {regionById(c.region).name}<br />{c.text}<br />Prazo: dia {c.deadline} · <b className="good">{fmt(c.reward)} ryō</b><div style={{ marginTop: 3, display: "flex", gap: 4 }}>{c.kind === "hunt" ? <Btn small kind="red" disabled={S.world.region !== c.region} onClick={() => onCombat(huntDef(G(), c))}>Combater alvos</Btn> : <Btn small kind="gold" disabled={!ok || S.world.region !== c.region} onClick={() => A(completeContract(S, c.id))}>Entregar</Btn>}{S.world.region !== c.region && <span className="dim" style={{ fontSize: 11 }}>vá a {regionById(c.region).name}</span>}</div></div>; }) : <Empty>Nenhum contrato aceito.</Empty>}</div>
          </div>
        )}
        {tab === "scrolls" && (
          <div>{reg.features.includes("scrolls") ? RECIPES.filter((r) => !S.recipes.includes(r.id)).map((r) => <div key={r.id} className="card" style={{ display: "grid", gridTemplateColumns: "1fr 100px 130px", gap: 8, alignItems: "center", marginBottom: 3, fontSize: 13 }}><span><b>{r.name}</b> — {r.desc}</span><span>Nível {r.level}</span><Btn small kind="gold" onClick={() => A(buyScroll(S, r.id))}>{fmt(scrollPrice(r.level))} ryō</Btn></div>) : <Empty>Os livreiros de cidades maiores (Mizuho, Heian, Kurogane, Yuki, Jiangnan, Chang&apos;an) vendem pergaminhos de receitas.</Empty>}{RECIPES.every((r) => S.recipes.includes(r.id)) && <Empty>Você conhece todas as receitas.</Empty>}</div>
        )}
      </div>
      <span style={{ display: "none" }}>{MATERIALS.iron_scrap.name}{recipeById("katana").name}</span>
    </Panel>
  );
}
