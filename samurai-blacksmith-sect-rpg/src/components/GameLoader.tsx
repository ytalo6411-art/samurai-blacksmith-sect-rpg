"use client";
import dynamic from "next/dynamic";

const GameShell = dynamic(() => import("./GameShell"), { ssr: false, loading: () => <div className="stage jp" style={{ color: "#f6e08a" }}>鍛冶 — carregando a forja…</div> });

export default function GameLoader() {
  return <GameShell />;
}
