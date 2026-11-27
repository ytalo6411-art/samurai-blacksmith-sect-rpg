"use client";
import { useState } from "react";
import { commit } from "@/game/state";
import type { Item, Slot } from "@/game/core/types";
import { FX_NAMES, GUARD_NAMES, HAMON_NAMES, HANDLE_NAMES, KIND_NAMES, MATERIALS, ORN_NAMES, SLOT_NAMES, recipeById, WRAP_COLORS } from "@/game/core/data";
import { holderOf, itemSellPrice, sellItem } from "@/game/systems/economy";
import { equipItem, equipTool, unequip, SLOT_OF } from "@/game/systems/people";
import { repairCost, syncWear } from "@/game/systems/crafting";
import { addGold } from "@/game/systems/economy";
import { regionById } from "@/game/core/worldData";
import { ItemArt } from "../PixelCanvas";
import { Btn, Empty, Grade, ItemSlot, Msg, Panel, Stat, Tabs, fmt, f1, useGame } from "../kit";

export function ItemDetail({ it, actions }: { it: Item; actions?: React.ReactNode }) {
  const s = it.stats; const r = recipeById(it.type); const w = it.kind === "weapon"; const defk = ["armor", "helmet", "mask", "shield", "horsegear"].includes(it.kind);
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div style={{ display: "flex", gap: 10 }}>
        <div className={`slot ${it.grade === 5 ? "fx-grade-5" : ""}`} style={{ width: 64 * 3 + 6, height: 64 * 3 + 6, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ItemArt item={it} scale={3} /></div>
        <div style={{ fontSize: 13, lineHeight: 1.35 }}>
          <h3 className={`grade-${it.grade}`} style={{ fontSize: 18 }}>{it.name}</h3>
          <div><Grade g={it.grade} /> · {KIND_NAMES[it.kind]} · {r.name}</div>
          <div>Fabricante: <b>{it.maker.name}</b> ({it.maker.title}{it.maker.level ? `, nv ${it.maker.level}` : ""})</div>
          <div>Forjada no dia {it.madeDay} em {regionById(it.madeIn).name}</div>
          <div>Valor base: <b>{fmt(it.baseValue)} ryō</b> · Peso {s.weight} kg</div>
          {it.look.fx !== "none" && <div className="tag" style={{ background: "#c9a23a55" }}>{FX_NAMES[it.look.fx]}</div>}
          {it.legend && <div className="tag" style={{ background: "#c9a23a" }}>Modelo lendário exclusivo</div>}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px 14px" }}>
        <Stat label="Qualidade" v={s.quality} max={100} color="#c9a23a" />
        {w && <Stat label="Ataque" v={s.attack} max={60} color="#a8322c" />}{defk && <Stat label="Defesa" v={s.defense} max={40} color="#2e5aa8" />}
        {w && r.cls !== "bow" && <Stat label="Afiação" v={s.sharpness} />}<Stat label="Resistência" v={s.resilience} /><Stat label="Flexibilidade" v={s.flexibility} /><Stat label="Equilíbrio" v={s.balance} /><Stat label="Precisão" v={s.precision} /><Stat label="Acabamento" v={s.finish} />
        <Stat label="Durabilidade" v={s.durability} max={Math.max(s.maxDurability, 1)} color="#3c7a62" />
      </div>
      <div style={{ fontSize: 12 }}>Durabilidade {Math.round(s.durability)}/{Math.round(s.maxDurability)} · Têmpera {Math.round(s.hardness * 100)}% · Materiais: {Object.values(it.mats).filter(Boolean).map((m) => MATERIALS[m as string]?.name).join(", ") || "—"}</div>
      {w && <div style={{ fontSize: 12 }} className="dim">Hamon: {HAMON_NAMES[it.look.hamon % 5]} · Guarda: {GUARD_NAMES[it.look.guard % 5]} · Cabo: {HANDLE_NAMES[it.look.handle % 4]} ({WRAP_COLORS[it.look.wrap]?.n}) · {ORN_NAMES[it.look.orn]} · Assinatura #{it.look.mark + 1} · Semente {it.seed.toString(16)}</div>}
      <div className="scrollbox card" style={{ maxHeight: 80, fontSize: 12 }}>{it.history.map((h, i) => <div key={i}>Dia {h.day}: {h.text}</div>)}</div>
      {actions}
    </div>
  );
}

export function InventoryPanel({ onClose }: { onClose: () => void }) {
  const S = useGame(); const [sel, setSel] = useState<string | null>(null); const [tab, setTab] = useState("all"); const [err, setErr] = useState<string | null>(null); const [who, setWho] = useState("player");
  const items = S.items.filter((i) => tab === "all" || (tab === "weapon" ? i.kind === "weapon" : tab === "armor" ? ["armor", "helmet", "mask", "shield"].includes(i.kind) : tab === "wear" ? ["clothes", "footwear", "accessory"].includes(i.kind) : ["instrument", "tool", "horsegear"].includes(i.kind))).sort((a, b) => b.grade - a.grade || b.stats.quality - a.stats.quality);
  const it = S.items.find((i) => i.id === sel); const holder = it ? holderOf(S, it.id) : null; const slot = it ? SLOT_OF(it) : null;
  const here = regionById(S.world.region).features.includes("market");
  const act = (fn: () => string | null | void) => { const e = fn(); setErr(e ?? null); commit(); };
  const slots: Slot[] = ["weapon", "armor", "helmet", "mask", "shield", "clothes", "footwear", "accessory"];
  return (
    <Panel title="Inventário" jp="持ち物" onClose={onClose} w={1100}>
      <div style={{ display: "grid", gridTemplateColumns: "230px 1fr 470px", gap: 12, flex: 1, minHeight: 0 }}>
        <div className="scrollbox">
          <h4>Equipado — {S.player.name}</h4>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 6, marginTop: 4 }}>
            {slots.map((sl) => { const id = S.player.equip[sl]; const e = id ? S.items.find((i) => i.id === id) : undefined; return <div key={sl} style={{ fontSize: 11 }}>{SLOT_NAMES[sl]}{e ? <ItemSlot it={e} size={92} sel={sel === e.id} onClick={() => setSel(e.id)} equipped /> : <div className="slot" style={{ height: 92, display: "flex", alignItems: "center", justifyContent: "center", color: "#6a5a4a" }}>vazio</div>}</div>; })}
          </div>
          <h4 style={{ marginTop: 8 }}>Ferramentas da oficina</h4>
          {(["hammer", "tongs", "whetstone", "bellows", "anvil"] as const).map((k) => { const id = S.player.tools[k]; const e = id ? S.items.find((i) => i.id === id) : undefined; return <div key={k} style={{ fontSize: 12 }}>{({ hammer: "Martelo", tongs: "Tenazes", whetstone: "Pedra de amolar", bellows: "Fole", anvil: "Bigorna" })[k]}: {e ? <a style={{ cursor: "pointer", textDecoration: "underline" }} onClick={() => setSel(e.id)}>{e.name} ({Math.round(e.stats.quality)})</a> : <span className="dim">nenhuma</span>}</div>; })}
        </div>
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
          <Tabs tabs={[["all", "Tudo"], ["weapon", "Armas"], ["armor", "Armaduras"], ["wear", "Trajes e acessórios"], ["other", "Outros"]]} value={tab} onChange={setTab} />
          <div className="scrollbox" style={{ display: "flex", flexWrap: "wrap", gap: 5, alignContent: "flex-start", flex: 1 }}>
            {items.length ? items.map((i) => <ItemSlot key={i.id} it={i} sel={sel === i.id} onClick={() => { setSel(i.id); setErr(null); }} equipped={!!holderOf(S, i.id)} />) : <Empty>Nenhum item. Forje algo na oficina!</Empty>}
          </div>
        </div>
        <div className="scrollbox">
          {it ? <ItemDetail it={it} actions={
            <div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
                {slot && <>
                  <select value={who} onChange={(e) => setWho(e.target.value)}><option value="player">{S.player.name}</option>{S.disciples.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
                  <Btn small kind="jade" onClick={() => act(() => equipItem(S, who, it.id))}>Equipar</Btn>
                  {holder && <Btn small onClick={() => act(() => { for (const sl of slots) { if (S.player.equip[sl] === it.id) unequip(S, "player", sl); for (const d of S.disciples) if (d.equip[sl] === it.id) unequip(S, d.id, sl); } })}>Desequipar</Btn>}
                </>}
                {it.kind === "tool" && <Btn small kind="jade" onClick={() => act(() => equipTool(S, it.id))}>Usar na oficina</Btn>}
                <Btn small onClick={() => act(() => { const c = repairCost(it); if (c <= 0) return "Em perfeito estado."; if (S.gold < c) return "Ryō insuficiente."; addGold(S, -c, "Manutenção de equipamentos", it.name); it.stats.durability = it.stats.maxDurability; it.stats.maxDurability = Math.round(it.stats.maxDurability * 0.985); it.stats.durability = it.stats.maxDurability; syncWear(it); return null; })}>Reparar ({repairCost(it)} ryō)</Btn>
                <Btn small kind="gold" disabled={!here || !!holder} onClick={() => act(() => { const e = sellItem(S, it.id); if (!e) setSel(null); return e; })} title={here ? "" : "Sem mercado aqui"}>Vender ({fmt(itemSellPrice(S, it))} ryō)</Btn>
              </div>
              <Msg m={err} />
              {holder && <div style={{ fontSize: 12 }} className="dim">Em uso: {holder.replace("player:", "você · ")}</div>}
            </div>
          } /> : <Empty>Selecione um item para ver sua história, atributos e aparência única.<div style={{ fontSize: 12, marginTop: 6 }}>Cada arma tem uma semente própria: a aparência é permanente, e só o desgaste muda com o uso.</div></Empty>}
        </div>
      </div>
      <span style={{ display: "none" }}>{f1(0)}</span>
    </Panel>
  );
}
