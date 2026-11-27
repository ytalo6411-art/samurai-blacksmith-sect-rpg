// Barramento de eventos entre Phaser (cenas) e React (UI) + estado de UI visível para as cenas.
type Fn = (...a: any[]) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
class Bus {
  private m = new Map<string, Set<Fn>>();
  on(e: string, f: Fn): () => void { if (!this.m.has(e)) this.m.set(e, new Set()); this.m.get(e)!.add(f); return () => { this.m.get(e)?.delete(f); }; }
  emit(e: string, ...a: unknown[]): void { this.m.get(e)?.forEach((f) => f(...a)); }
}
export const bus = new Bus();
export const ui = { blocking: false, mode: 'world' as 'world' | 'forge' | 'combat' };
export const W = 480, H = 270;
