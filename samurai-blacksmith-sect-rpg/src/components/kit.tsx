"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import { G, getVersion, subscribe } from "@/game/state";
import type { GameState, Item } from "@/game/core/types";
import { GRADE_NAMES } from "@/game/core/data";
import { ItemArt } from "./PixelCanvas";

export function useGame(): GameState {
  useSyncExternalStore(subscribe, getVersion, getVersion);
  return G();
}
export const fmt = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

export function Panel({ title, jp, onClose, children, w = 900, h = 560 }: { title: string; jp?: string; onClose: () => void; children: ReactNode; w?: number; h?: number }) {
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="paper" style={{ width: `min(96vw, ${w}px)`, height: `min(92vh, ${h}px)`, display: "flex", flexDirection: "column" }}>
        <div className="title-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 12px" }}>
          <h2 style={{ fontSize: 20 }}>{jp && <span className="jp" style={{ opacity: 0.7, marginRight: 8 }}>{jp}</span>}{title}</h2>
          <button className="btn red small" onClick={onClose}>Fechar (Esc)</button>
        </div>
        <div style={{ flex: 1, minHeight: 0, padding: "10px 14px", display: "flex", flexDirection: "column" }}>{children}</div>
      </div>
    </div>
  );
}
export function Tabs({ tabs, value, onChange }: { tabs: [string, string][]; value: string; onChange: (v: string) => void }) {
  return <div style={{ display: "flex", borderBottom: "2px solid #5a3e2a", marginBottom: 8, flexWrap: "wrap" }}>{tabs.map(([k, l]) => <div key={k} className={`tab ${value === k ? "on" : ""}`} onClick={() => onChange(k)}>{l}</div>)}</div>;
}
export function Btn({ children, onClick, disabled, kind = "", small, title }: { children: ReactNode; onClick?: () => void; disabled?: boolean; kind?: string; small?: boolean; title?: string }) {
  return <button className={`btn ${kind} ${small ? "small" : ""}`} disabled={disabled} onClick={onClick} title={title}>{children}</button>;
}
export function Bar({ v, max, color = "#a8322c", label }: { v: number; max: number; color?: string; label?: string }) {
  const p = Math.max(0, Math.min(1, v / Math.max(1, max)));
  return <div title={label}><div className="bar"><i style={{ width: `${p * 100}%`, background: color }} /></div></div>;
}
export function Stat({ label, v, max = 10, color = "#a8322c" }: { label: string; v: number; max?: number; color?: string }) {
  return <div style={{ display: "grid", gridTemplateColumns: "86px 1fr 34px", alignItems: "center", gap: 6, fontSize: 13 }}><span>{label}</span><Bar v={v} max={max} color={color} /><b style={{ textAlign: "right" }}>{f1(v)}</b></div>;
}
export const Grade = ({ g }: { g: number }) => <span className={`grade-${g}`}>{GRADE_NAMES[g]}</span>;
export function ItemSlot({ it, sel, onClick, equipped, scale = 1, size = 70 }: { it: Item; sel?: boolean; onClick?: () => void; equipped?: boolean; scale?: number; size?: number }) {
  return (
    <div className={`slot ${sel ? "sel" : ""}`} style={{ width: size, height: size, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={onClick} title={`${it.name} — ${GRADE_NAMES[it.grade]}`}>
      <ItemArt item={it} scale={scale} sheath={false} />
      {equipped && <span className="tag" style={{ position: "absolute", top: 1, left: 1, background: "#c9a23a", color: "#2a1e16" }}>E</span>}
      <span style={{ position: "absolute", right: 3, bottom: 1, fontSize: 11, color: "#f6e8c4", textShadow: "0 1px 0 #000" }}>{Math.round(it.stats.quality)}</span>
    </div>
  );
}
export const Empty = ({ children }: { children: ReactNode }) => <div className="dim" style={{ padding: 20, textAlign: "center" }}>{children}</div>;
export function Msg({ m }: { m: string | null }) { return m ? <div className="bad" style={{ fontSize: 13, marginTop: 4 }}>{m}</div> : null; }
