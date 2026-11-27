"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Appearance } from "@/game/core/types";
import { ARCHITECTURES, PHILOSOPHIES, RULES, SIGNATURES, SPECIALTIES, STYLES, techById } from "@/game/core/data";
import { FACTIONS } from "@/game/core/worldData";
import { HAIR, HAIR_NAMES, OUTFIT_NAMES, EMBLEM_GLYPHS, EMBLEM_SHAPES } from "@/game/art/characterArt";
import { buildingSprite } from "@/game/art/worldArt";
import { newGame, setState } from "@/game/state";
import { CharArt, EmblemArt } from "./PixelCanvas";
import { Btn } from "./kit";

const PRIMARY = ["#2e3f7a", "#a8282c", "#3c6b45", "#5a3a78", "#2a2a33", "#c8602a", "#e8e4d8", "#2a7a8a"];
const SECOND = ["#2a2a33", "#e8e4d8", "#5a3e2a", "#3a3a5a", "#2a4a3a"];
const ACCENT = ["#c9a23a", "#e8e4d8", "#a8282c", "#78d8ff", "#f6b8cc"];
const SKINS = ["#f4d2b0", "#e8b890", "#d49a70", "#b87a52", "#8a5a3a", "#f8e0c8"];

function Pick({ label, value, n, names, onChange }: { label: string; value: number; n: number; names?: string[]; onChange: (v: number) => void }) {
  return <div style={{ display: "grid", gridTemplateColumns: "100px 24px 1fr 24px", alignItems: "center", gap: 4, fontSize: 13 }}>
    <span>{label}</span><Btn small onClick={() => onChange((value + n - 1) % n)}>‹</Btn><span style={{ textAlign: "center" }}>{names?.[value] ?? `#${value + 1}`}</span><Btn small onClick={() => onChange((value + 1) % n)}>›</Btn>
  </div>;
}
function Swatches({ list, value, onChange }: { list: string[]; value: string; onChange: (c: string) => void }) {
  return <div style={{ display: "flex", gap: 4 }}>{list.map((c) => <div key={c} onClick={() => onChange(c)} style={{ width: 22, height: 22, background: c, border: value === c ? "3px solid #f6e08a" : "2px solid #1a100a", cursor: "pointer", outline: value === c ? "1px solid #000" : "none" }} />)}</div>;
}
function BuildingView({ arch, primary, accent, shape, glyph }: { arch: number; primary: string; accent: string; shape: number; glyph: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const A = [{ roof: "#5a5a68", wall: "#e8dcc0", accent: "#8a3a2a" }, { roof: "#2a2a33", wall: "#e8d4b8", accent: "#a8322c" }, { roof: "#4a4038", wall: "#c8b898", accent: "#4a3226" }, { roof: "#2e5a98", wall: "#e8e4d0", accent: "#2e7a63" }][arch];
    const b = buildingSprite("dojo", 2, { ...A, roof: A.roof }, { shape, glyph, c1: primary, c2: accent }, primary, accent, 3); const c = ref.current; if (!c) return; c.width = b.w * 2; c.height = b.h * 2;
    const ctx = c.getContext("2d")!; ctx.imageSmoothingEnabled = false; ctx.drawImage(b.toCanvas(), 0, 0, c.width, c.height);
  }, [arch, primary, accent, shape, glyph]);
  return <canvas ref={ref} style={{ imageRendering: "pixelated" }} />;
}

export default function Creation({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const [name, setName] = useState("Haruki");
  const [female, setFemale] = useState(false);
  const [look, setLook] = useState<Appearance>({ skin: 1, hair: 0, hairColor: 0, beard: 0, eyes: 0, outfit: 2, top: "#6b4528", bottom: "#2a2a33", sash: "#c9a23a", accent: "#a8282c", armor: 0, armorColor: "#6a6a78", head: 1, mask: 0, extra: 0, scar: false, build: 1, emblem: 0 });
  const [sectName, setSectName] = useState("Escola do Aço Silencioso");
  const [shape, setShape] = useState(2); const [glyph, setGlyph] = useState(2);
  const [c1, setC1] = useState(PRIMARY[0]); const [c2, setC2] = useState(SECOND[0]); const [c3, setC3] = useState(ACCENT[0]);
  const [phil, setPhil] = useState("steel"); const [style, setStyle] = useState("katana"); const [spec, setSpec] = useState("forge");
  const [rules, setRules] = useState<string[]>(["craft", "rigid"]); const [sig, setSig] = useState(SIGNATURES[0]); const [arch, setArch] = useState(0);
  const [patron, setPatron] = useState("hoshino"); const [focus, setFocus] = useState<"mass" | "balanced" | "masterwork">("balanced");
  const L = (k: keyof Appearance, v: number | string | boolean) => setLook((l) => ({ ...l, [k]: v }));
  const preview = useMemo(() => ({ ...look, top: look.outfit === 2 ? look.top : c1, sash: c3 }), [look, c1, c3]);
  const toggleRule = (id: string) => setRules((r) => (r.includes(id) ? r.filter((x) => x !== id) : r.length >= 2 ? [r[1], id] : [...r, id]));
  const start = () => {
    const S = newGame({ name: name.trim() || "Ferreiro", female, look: { ...look, top: look.outfit === 2 ? look.top : c1, sash: c3 }, sect: { name: sectName.trim() || "Seita Sem Nome", emblem: { shape, glyph, c1, c2: c3 }, colors: { primary: c1, secondary: c2, accent: c3 }, philosophy: phil, style, specialty: spec, rules, signature: sig, architecture: arch, patron, focus } });
    setState(S); onDone();
  };
  return (
    <div className="stage" style={{ alignItems: "stretch", padding: 12, overflow: "auto" }}>
      <div className="paper scrollbox" style={{ width: "min(1100px, 100%)", margin: "0 auto", padding: 14, maxHeight: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ fontSize: 24 }}><span className="jp">創設</span> Funde sua lenda</h2><div style={{ display: "flex", gap: 6 }}><Btn onClick={onBack}>Voltar</Btn><Btn kind="gold" onClick={start}>Iniciar a jornada ▶</Btn></div></div>
        <hr className="hr" />
        <div style={{ display: "grid", gridTemplateColumns: "minmax(280px, 340px) 1fr", gap: 16 }}>
          <div className="card">
            <h3 style={{ marginBottom: 6 }}>O Ferreiro</h3>
            <div style={{ display: "flex", justifyContent: "center", background: "#2a1e16", padding: 8, border: "2px solid #1a100a" }}><CharArt look={preview} scale={8} walk /></div>
            <div style={{ display: "grid", gap: 4, marginTop: 8 }}>
              <label style={{ fontSize: 13 }}>Nome <input type="text" value={name} maxLength={18} onChange={(e) => setName(e.target.value)} style={{ width: 150 }} /></label>
              <div style={{ display: "flex", gap: 6 }}><Btn small kind={!female ? "gold" : ""} onClick={() => { setFemale(false); L("hair", 0); }}>Homem</Btn><Btn small kind={female ? "gold" : ""} onClick={() => { setFemale(true); setLook((l) => ({ ...l, hair: 2, beard: 0 })); }}>Mulher</Btn></div>
              <Pick label="Pele" value={look.skin} n={6} names={SKINS.map((_, i) => `Tom ${i + 1}`)} onChange={(v) => L("skin", v)} />
              <Pick label="Cabelo" value={look.hair} n={8} names={HAIR_NAMES} onChange={(v) => L("hair", v)} />
              <Pick label="Cor do cabelo" value={look.hairColor} n={8} names={HAIR.map((_, i) => `Tom ${i + 1}`)} onChange={(v) => L("hairColor", v)} />
              <Pick label="Barba" value={look.beard} n={5} names={["Nenhuma", "Rala", "Bigode", "Cavanhaque", "Cheia"]} onChange={(v) => L("beard", v)} />
              <Pick label="Traje" value={look.outfit} n={6} names={OUTFIT_NAMES} onChange={(v) => L("outfit", v)} />
              <Pick label="Cabeça" value={look.head} n={5} names={["Nada", "Hachimaki", "Chapéu de palha", "Elmo", "Eboshi"]} onChange={(v) => L("head", v)} />
              <Pick label="Olhos" value={look.eyes} n={4} names={["Escuros", "Azuis", "Verdes", "Âmbar"]} onChange={(v) => L("eyes", v)} />
              <label style={{ fontSize: 13 }}><input type="checkbox" checked={look.scar} onChange={(e) => L("scar", e.target.checked)} /> Cicatriz</label>
            </div>
          </div>
          <div className="card" style={{ display: "grid", gap: 8 }}>
            <h3>A Seita</h3>
            <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ fontSize: 13 }}>Nome <input type="text" value={sectName} maxLength={28} onChange={(e) => setSectName(e.target.value)} style={{ width: 240 }} /></label>
              <div style={{ background: "#2a1e16", padding: 6, border: "2px solid #1a100a" }}><EmblemArt shape={shape} glyph={glyph} c1={c1} c2={c3} size={24} scale={4} /></div>
              <div style={{ background: "#3c7a3a55", padding: 4 }}><BuildingView arch={arch} primary={c1} accent={c3} shape={shape} glyph={glyph} /></div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              <Pick label="Forma" value={shape} n={6} names={EMBLEM_SHAPES} onChange={setShape} />
              <Pick label="Símbolo" value={glyph} n={9} names={EMBLEM_GLYPHS} onChange={setGlyph} />
              <Pick label="Arquitetura" value={arch} n={4} names={ARCHITECTURES} onChange={setArch} />
              <div style={{ fontSize: 13, display: "grid", gap: 3 }}><div>Cor principal <Swatches list={PRIMARY} value={c1} onChange={setC1} /></div></div>
              <div style={{ fontSize: 13 }}>Cor secundária <Swatches list={SECOND} value={c2} onChange={setC2} /></div>
              <div style={{ fontSize: 13 }}>Cor de destaque <Swatches list={ACCENT} value={c3} onChange={setC3} /></div>
            </div>
            <div><b style={{ fontSize: 13 }}>Filosofia</b><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 4 }}>{PHILOSOPHIES.map((p) => <div key={p.id} className="card" onClick={() => setPhil(p.id)} style={{ cursor: "pointer", background: phil === p.id ? "#c9a23a55" : undefined, fontSize: 12 }}><b>{p.name}</b><br />{p.desc}</div>)}</div></div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div><b style={{ fontSize: 13 }}>Estilo de combate</b>{STYLES.map((s) => <div key={s.id} className="card" onClick={() => setStyle(s.id)} style={{ cursor: "pointer", fontSize: 12, marginTop: 2, background: style === s.id ? "#c9a23a55" : undefined }}><b>{s.name}</b> — {s.desc}</div>)}</div>
              <div><b style={{ fontSize: 13 }}>Especialidade principal</b>{SPECIALTIES.map((s) => <div key={s.id} className="card" onClick={() => setSpec(s.id)} style={{ cursor: "pointer", fontSize: 12, marginTop: 2, background: spec === s.id ? "#c9a23a55" : undefined }}><b>{s.name}</b> — {s.desc}</div>)}</div>
            </div>
            <div><b style={{ fontSize: 13 }}>Regras internas (escolha até 2)</b><div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 4 }}>{RULES.map((r) => <div key={r.id} className="card" onClick={() => toggleRule(r.id)} style={{ cursor: "pointer", fontSize: 12, background: rules.includes(r.id) ? "#c9a23a55" : undefined }}><b>{r.name}</b> — {r.desc}</div>)}</div></div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              <div><b style={{ fontSize: 13 }}>Técnica exclusiva inicial</b>{SIGNATURES.map((s) => <div key={s} className="card" onClick={() => setSig(s)} style={{ cursor: "pointer", fontSize: 12, marginTop: 2, background: sig === s ? "#c9a23a55" : undefined }}><b>{techById(s)?.name}</b><br />{techById(s)?.desc}</div>)}</div>
              <div><b style={{ fontSize: 13 }}>Relação diplomática inicial (protetor)</b>{FACTIONS.filter((f) => f.kind === "lord" && f.country === "jp").map((f) => <div key={f.id} className="card" onClick={() => setPatron(f.id)} style={{ cursor: "pointer", fontSize: 12, marginTop: 2, background: patron === f.id ? "#c9a23a55" : undefined }}><b style={{ color: f.color === "#d8d4c4" ? "#6a6a5a" : f.color }}>{f.name}</b><br />{f.desc}</div>)}</div>
              <div><b style={{ fontSize: 13 }}>Foco da oficina</b>{([["mass", "Produção em massa", "Muitas peças baratas."], ["balanced", "Equilibrada", "Um pouco de tudo."], ["masterwork", "Obras-primas", "Menos peças, mais refinadas."]] as const).map(([k, n, d]) => <div key={k} className="card" onClick={() => setFocus(k)} style={{ cursor: "pointer", fontSize: 12, marginTop: 2, background: focus === k ? "#c9a23a55" : undefined }}><b>{n}</b> — {d}</div>)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
