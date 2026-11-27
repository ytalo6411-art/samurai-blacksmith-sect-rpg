"use client";
import { useMemo, useState } from "react";
import { commit } from "@/game/state";
import type { CraftSel, ForgeJob, Look } from "@/game/core/types";
import { GUARD_NAMES, HAMON_NAMES, HANDLE_NAMES, KIND_NAMES, LACQUER_COLORS, MATERIALS, ORN_LEVEL, ORN_NAMES, RECIPES, STEP_INFO, TIP_NAMES, WRAP_COLORS, matsOf, recipeById } from "@/game/core/data";
import { SPECS } from "@/game/art/weaponArt";
import { RNG } from "@/game/core/rng";
import { autoScores, canCraft, craftItem, estimateQuality, facLvl, hasTech, playerCtx, previewLook } from "@/game/systems/crafting";
import { advancePeriod } from "@/game/systems/day";
import { scrollPrice } from "@/game/systems/economy";
import { bus } from "@/game/phaser/bus";
import { ItemArt, MatIcon } from "../PixelCanvas";
import { Btn, Empty, Msg, Panel, fmt, useGame } from "../kit";
import { ItemDetail } from "./Inventory";
import type { Item } from "@/game/core/types";

function Slider({ label, v, onChange }: { label: string; v: number; onChange: (n: number) => void }) { return <label style={{ fontSize: 12, display: "grid", gridTemplateColumns: "80px 1fr", alignItems: "center" }}>{label}<input type="range" min={0} max={1} step={0.05} value={v} onChange={(e) => onChange(parseFloat(e.target.value))} /></label>; }
function Sel({ label, v, names, onChange, lockFrom }: { label: string; v: number; names: string[]; onChange: (n: number) => void; lockFrom?: (i: number) => boolean }) {
  return <label style={{ fontSize: 12, display: "grid", gridTemplateColumns: "80px 1fr", alignItems: "center" }}>{label}<select value={v} onChange={(e) => onChange(parseInt(e.target.value))}>{names.map((n, i) => <option key={i} value={i} disabled={lockFrom?.(i)}>{n}{lockFrom?.(i) ? " 🔒" : ""}</option>)}</select></label>;
}
function Colors({ label, list, v, onChange, none }: { label: string; list: Record<string, { n: string; c: string }>; v: string | null | undefined; onChange: (k: string | null) => void; none?: boolean }) {
  return <div style={{ fontSize: 12, display: "grid", gridTemplateColumns: "80px 1fr", alignItems: "center" }}>{label}<div style={{ display: "flex", gap: 3 }}>{none && <div title="Sem" onClick={() => onChange(null)} style={{ width: 18, height: 18, border: v === null ? "3px solid #a8322c" : "2px solid #1a100a", cursor: "pointer", background: "repeating-linear-gradient(45deg,#ddd 0 3px,#999 3px 6px)" }} />}{Object.entries(list).map(([k, o]) => <div key={k} title={o.n} onClick={() => onChange(k)} style={{ width: 18, height: 18, background: o.c, border: v === k ? "3px solid #f6e08a" : "2px solid #1a100a", outline: v === k ? "1px solid #000" : "none", cursor: "pointer" }} />)}</div></div>;
}

export function CraftPanel({ onClose, onForge }: { onClose: () => void; onForge: (job: ForgeJob) => void }) {
  const S = useGame(); const [rid, setRid] = useState("katana"); const [sel, setSel] = useState<Record<string, string | undefined>>({}); const [design, setDesign] = useState<Partial<Look>>({}); const [err, setErr] = useState<string | null>(null); const [made, setMade] = useState<Item | null>(null); const [notes, setNotes] = useState<string[]>([]);
  const r = recipeById(rid); const known = RECIPES.filter((x) => S.recipes.includes(x.id));
  const pickBest = (kind: "metal" | "wood" | "binding" | "fuel") => { const owned = matsOf(kind).filter((m) => (S.materials[m.id] ?? 0) >= (r.need[kind] ?? 1)); return sel[kind] && (S.materials[sel[kind]!] ?? 0) >= (r.need[kind] ?? 1) ? sel[kind] : owned.sort((a, b) => a.price - b.price)[0]?.id; };
  const cs: CraftSel = { recipe: rid, metal: r.need.metal ? pickBest("metal") : undefined, wood: r.need.wood ? pickBest("wood") : undefined, binding: r.need.binding ? pickBest("binding") : undefined, fuel: r.need.fuel ? pickBest("fuel") : undefined, additive: sel.additive, design };
  const lk = useMemo(() => previewLook(S, cs), [S.nextSeed, JSON.stringify(cs), S.player.smith.level]); // eslint-disable-line react-hooks/exhaustive-deps
  const est = estimateQuality(S, cs); const why = canCraft(S, cs); const sp = SPECS[rid]; const D = (k: keyof Look, v: number | string | null) => setDesign((d) => ({ ...d, [k]: v }));
  const g = (k: keyof Look) => (design[k] ?? lk[k]) as number; const isW = r.kind === "weapon"; const lvl = S.player.smith.level;
  const quick = () => { const e = canCraft(S, cs); if (e) { setErr(e); return; } const ctx = playerCtx(S, 1); const sc = autoScores(ctx, new RNG(Math.floor(Math.random() * 1e9)), r.steps); const out = craftItem(S, cs, sc); const rep = advancePeriod(S, 1); commit(); if (rep) bus.emit("dayreport", rep); setMade(out.item); setNotes(out.notes); setErr(null); };
  const opts = (kind: "metal" | "wood" | "binding" | "fuel") => matsOf(kind).filter((m) => (S.materials[m.id] ?? 0) > 0);
  return (
    <Panel title="Oficina de Ferreiro" jp="鍛冶" onClose={onClose} w={1180}>
      <div style={{ display: "grid", gridTemplateColumns: "190px 300px 1fr", gap: 12, flex: 1, minHeight: 0 }}>
        <div className="scrollbox">
          {(["weapon", "armor", "helmet", "mask", "shield", "clothes", "footwear", "accessory", "instrument", "tool", "horsegear"] as const).map((k) => { const l = known.filter((x) => x.kind === k); if (!l.length) return null; return <div key={k}><div style={{ fontSize: 11, color: "#a8322c", marginTop: 4 }}>{KIND_NAMES[k]}s</div>{l.map((x) => <div key={x.id} className="card" onClick={() => { setRid(x.id); setDesign({}); setMade(null); setErr(null); }} style={{ cursor: "pointer", fontSize: 12, marginTop: 2, background: rid === x.id ? "#c9a23a66" : undefined, opacity: lvl >= x.level ? 1 : 0.5 }}><b>{x.name}</b> <span className="dim">nv {x.level}</span></div>)}</div>; })}
          <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Receitas novas: pergaminhos nos mercados das cidades ({fmt(scrollPrice(5))}+ ryō), ruínas e mestres itinerantes.</div>
        </div>
        <div className="scrollbox" style={{ display: "grid", gap: 4, alignContent: "start" }}>
          <h3>{r.name} <span className="dim" style={{ fontSize: 12 }}>nv {r.level}</span></h3><div style={{ fontSize: 12 }}>{r.desc}</div>
          <h4 style={{ marginTop: 4 }}>Materiais</h4>
          {(["metal", "wood", "binding", "fuel"] as const).map((k) => r.need[k] ? (
            <label key={k} style={{ fontSize: 12, display: "grid", gridTemplateColumns: "92px 1fr", alignItems: "center" }}>{({ metal: "Metal", wood: "Madeira", binding: "Amarração", fuel: "Combustível" })[k]} ×{r.need[k]}
              <select value={cs[k] ?? ""} onChange={(e) => setSel((s) => ({ ...s, [k]: e.target.value }))}>{opts(k).filter((m) => (S.materials[m.id] ?? 0) >= (r.need[k] ?? 1)).map((m) => <option key={m.id} value={m.id}>{m.name} ({S.materials[m.id]})</option>)}{!opts(k).some((m) => (S.materials[m.id] ?? 0) >= (r.need[k] ?? 1)) && <option value="">— sem estoque —</option>}</select></label>) : null)}
          <label style={{ fontSize: 12, display: "grid", gridTemplateColumns: "92px 1fr", alignItems: "center" }}>Aditivo<select value={sel.additive ?? ""} onChange={(e) => setSel((s) => ({ ...s, additive: e.target.value || undefined }))}><option value="">— nenhum —</option>{opts("additive" as never).filter((m) => m.id !== "spirit_stone" || hasTech(S, "f_spirit")).map((m) => <option key={m.id} value={m.id}>{m.name} ({S.materials[m.id]})</option>)}</select></label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{[cs.metal, cs.wood, cs.binding, cs.fuel, cs.additive].filter(Boolean).map((m) => <span key={m} className="tag"><MatIcon id={m!} scale={1} /> {MATERIALS[m!].name}</span>)}</div>
          <h4 style={{ marginTop: 6 }}>Projeto visual</h4>
          {isW && r.cls !== "bow" && <>
            <Slider label="Comprimento" v={g("len")} onChange={(n) => D("len", n)} />
            {sp && sp.amp > 0 && <Slider label="Curvatura" v={g("curve")} onChange={(n) => D("curve", n)} />}
            <Slider label="Largura" v={g("wide")} onChange={(n) => D("wide", n)} /><Slider label="Espessura" v={g("thick")} onChange={(n) => D("thick", n)} />
            {(rid === "yari") ? <Sel label="Ponta" v={g("tip") % 4} names={["Suyari (reta)", "Jūmonji (cruz)", "Kama (foice)", "Sasaho (folha)"]} onChange={(n) => D("tip", n)} /> : <Sel label="Ponta" v={g("tip") % 3} names={TIP_NAMES} onChange={(n) => D("tip", n)} />}
            {sp?.edge === 1 && rid !== "yari" && <Sel label="Hamon" v={g("hamon") % 5} names={HAMON_NAMES} onChange={(n) => D("hamon", n)} />}
            <Sel label="Guarda" v={g("guard") % 5} names={GUARD_NAMES} onChange={(n) => D("guard", n)} />
          </>}
          {isW && r.cls === "bow" && <Slider label="Curvatura" v={g("curve")} onChange={(n) => D("curve", n)} />}
          {!isW && <Sel label="Estilo" v={g("style") % 4} names={["Variante I", "Variante II", "Variante III", "Variante IV"]} onChange={(n) => D("style", n)} />}
          {isW && <Sel label="Cabo" v={g("handle") % 4} names={HANDLE_NAMES} onChange={(n) => D("handle", n)} />}
          <Colors label={isW ? "Amarração" : "Cor"} list={WRAP_COLORS} v={(design.wrap ?? lk.wrap) as string} onChange={(k) => D("wrap", k)} />
          <Colors label={isW ? "Bainha" : "Laca"} list={LACQUER_COLORS} v={"lacquer" in design ? design.lacquer : lk.lacquer} onChange={(k) => D("lacquer", k)} none />
          {isW && r.cls !== "bow" && <label style={{ fontSize: 12, display: "grid", gridTemplateColumns: "80px 1fr", alignItems: "center" }}>Metal guarda<select value={(design.guardMat ?? lk.guardMat) as string} onChange={(e) => D("guardMat", e.target.value)}><option value="iron_scrap">Ferro</option><option value="bronze">Bronze</option><option value="black_iron">Ferro Negro</option><option value="spirit_silver">Prata espiritual</option></select></label>}
          <Sel label="Ornamento" v={g("orn")} names={ORN_NAMES} onChange={(n) => D("orn", n)} lockFrom={(i) => lvl < ORN_LEVEL[i]} />
          <div className="dim" style={{ fontSize: 11 }}>Ornamentos refinados exigem nível de ferreiro maior (8 · 14 · 20). A semente do item é fixada ao forjar: a aparência final nunca muda.</div>
        </div>
        <div className="scrollbox" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {made ? (
            <div><h3 className="good">Forjado!</h3>{notes.map((n, i) => <div key={i} className="good" style={{ fontSize: 13 }}>★ {n}</div>)}<ItemDetail it={made} actions={<Btn onClick={() => setMade(null)}>Nova peça</Btn>} /></div>
          ) : (
            <>
              <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <div className="slot" style={{ width: 64 * 4 + 8, height: 64 * 4 + 8, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><ItemArt look={lk} item={{ look: lk, type: rid, kind: r.kind }} scale={4} /></div>
                <div style={{ fontSize: 13, lineHeight: 1.5 }}>
                  <b>Qualidade estimada: {est.lo}–{est.hi}</b> <span className="dim">(teto {est.cap})</span><br />
                  Ferreiro nv {lvl} · Oficina nv {facLvl(S, "forge")}<br />
                  Etapas: {r.steps.map((s) => STEP_INFO[s].name).join(" → ")}<br />
                  <span className="dim">A prévia mostra o projeto com acabamento médio; imperfeições e brilho dependem das suas etapas.</span>
                </div>
              </div>
              <Msg m={err ?? why} />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Btn kind="gold" disabled={!!why} onClick={() => onForge({ sel: cs, manual: true })}>⚒ Forjar manualmente (minijogos)</Btn>
                <Btn kind="jade" disabled={!!why} onClick={quick}>Forja rápida (usa a sua habilidade)</Btn>
              </div>
              <div className="dim" style={{ fontSize: 12 }}>Forja manual: aquecer, martelar, modelar, temperar, afiar, polir e montar — cada etapa afeta atributos diferentes. Forja rápida: resultado médio baseado nas suas habilidades. Ambas consomem 1 período do dia.</div>
              {S.items.filter((i) => i.type === rid).length > 0 && <Empty>Você possui {S.items.filter((i) => i.type === rid).length} item(ns) deste tipo.</Empty>}
            </>
          )}
        </div>
      </div>
    </Panel>
  );
}
