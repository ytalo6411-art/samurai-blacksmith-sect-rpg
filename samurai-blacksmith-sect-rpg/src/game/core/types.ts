// Tipos centrais do jogo. Tudo o que é persistido vive em GameState.
export type Kind = 'weapon' | 'armor' | 'helmet' | 'mask' | 'shield' | 'clothes' | 'footwear' | 'accessory' | 'instrument' | 'tool' | 'horsegear';
export type Slot = 'weapon' | 'armor' | 'helmet' | 'mask' | 'shield' | 'clothes' | 'footwear' | 'accessory';
export type DmgType = 'slash' | 'pierce' | 'blunt' | 'spirit';
export type StepId = 'heat' | 'hammer' | 'shape' | 'quench' | 'sharpen' | 'polish' | 'assemble';
export type Equip = Partial<Record<Slot, string>>;

// Características visuais persistentes de um equipamento (a "genética" da arte).
export interface Look {
  seed: number;
  len: number; curve: number; thick: number; wide: number;
  tip: number; steel: string; tone: number; hamon: number;
  guard: number; guardMat: string; handle: number; wrap: string;
  lacquer: string | null; orn: number; wear: number; fx: string;
  rough: number; mark: number; wave: number; style: number; wood: string;
  legend?: string;
}

export interface ItemStats {
  quality: number; attack: number; defense: number;
  sharpness: number; resilience: number; durability: number; maxDurability: number;
  weight: number; balance: number; flexibility: number; precision: number; finish: number;
  hardness: number;
}

export interface Maker { id: string; name: string; level: number; title: string; renown: number; isPlayer: boolean }
export interface HistoryEntry { day: number; text: string }

export interface Item {
  id: string; type: string; kind: Kind; name: string; seed: number;
  mats: { metal?: string; wood?: string; binding?: string; fuel?: string; additive?: string };
  stats: ItemStats; look: Look; maker: Maker; madeDay: number; madeIn: string;
  history: HistoryEntry[]; baseValue: number; grade: number; legend?: string; steps?: number[]; qty?: number;
}

export interface Appearance {
  skin: number; hair: number; hairColor: number; beard: number; eyes: number;
  outfit: number; top: string; bottom: string; sash: string; accent: string;
  armor: number; armorColor: string; head: number; mask: number; extra: number;
  scar: boolean; build: number; emblem: number; named?: string;
}

export interface Skills { sword: number; spear: number; bow: number; defense: number; speed: number; riding: number; strategy: number; teaching: number; smithing: number; medicine: number; spirit: number }
export interface Attr { str: number; agi: number; end: number; int: number; dis: number; loy: number; spi: number }

export interface Disciple {
  id: string; name: string; age: number; female: boolean; origin: string; traits: string[]; story: string;
  look: Appearance; attr: Attr; skills: Skills; potential: number; spec: string | null;
  cult: { stage: number; qi: number }; equip: Equip; task: string; hp: number; injured: number;
  joined: number; xp: number; wage: number; log: string[]; named?: string; teacher?: boolean; mount?: string;
}

export interface Horse {
  id: string; name: string; breed: string; female: boolean; born: number; coat: string; mane: string; marks: number; seed: number;
  stats: { stamina: number; speed: number; carry: number; combat: number; discipline: number; temper: number };
  potential: number; saddle?: string; barding?: string; task: string; pregnant?: { due: number; sire: string; sireName: string };
  sire?: string; dam?: string; history: string[];
}

export interface Contract {
  id: string; kind: 'commission' | 'hunt' | 'supply' | 'military'; title: string; client: string; region: string; text: string;
  req: { type?: string; minQ?: number; minSharp?: number; metal?: string; count?: number; mat?: string; enemy?: string; kind?: Kind };
  reward: number; rep: number; deadline: number; accepted: boolean;
}

export interface Emblem { shape: number; glyph: number; c1: string; c2: string }
export interface Sect {
  name: string; emblem: Emblem; colors: { primary: string; secondary: string; accent: string };
  philosophy: string; style: string; specialty: string; rules: string[]; signature: string; architecture: number;
  prestige: number; facilities: Record<string, number>; founded: number; focus: 'mass' | 'balanced' | 'masterwork';
  patron: string; production: { recipe: string; metal: string } | null;
}

export interface Player {
  name: string; look: Appearance; female: boolean;
  smith: { xp: number; level: number; skills: Record<StepId, number> };
  cult: { stage: number; qi: number; insight: number; techniques: string[]; fails: number };
  attr: Attr; hp: number; equip: Equip; tools: Partial<Record<string, string>>; combatXp: number;
}

export interface LedgerEntry { day: number; cat: string; amt: number; note: string }
export interface LogEntry { day: number; text: string; tone?: 'good' | 'bad' | 'info' }
export interface Candidate { region: string; weekSeed: number; list: Disciple[]; horses: Horse[] }

export interface FactionState { power: number; rel: number; status: 'neutral' | 'ally' | 'enemy' | 'vassal' | 'tributary' | 'patron'; gifts: number }
export interface Province { owner: string; defense: number; unrest: number }
export interface World {
  region: string; visited: string[]; provinces: Record<string, Province>; factions: Record<string, FactionState>;
  regionRep: Record<string, number>; news: string[]; claimed: string[];
}

export interface Stats {
  crafted: number; sold: number; earned: number; spent: number; battles: number; wins: number; bestQuality: number;
  recruited: number; trained: number; kills: number; legends: number; delivered: number; tournaments: number; conquests: number; breakthroughs: number; foals: number;
}

export interface GameState {
  v: number; seed: number; savedAt: number; day: number; period: number; gold: number; rep: number; fame: number; influence: number;
  player: Player; sect: Sect; materials: Record<string, number>; items: Item[]; disciples: Disciple[]; horses: Horse[];
  recipes: string[]; contracts: Contract[]; ledger: LedgerEntry[]; log: LogEntry[]; world: World; quests: string[];
  stats: Stats; flags: Record<string, number | string | boolean>; saturation: Record<string, number>; cand: Candidate | null;
  nextSeed: number; pendingEvent: string | null; titles: string[];
}

export interface Recipe {
  id: string; name: string; kind: Kind; slot?: Slot; level: number; known: boolean; dmg?: DmgType; weapon?: boolean;
  need: { metal?: number; wood?: number; binding?: number; fuel?: number }; steps: StepId[];
  base: { atk: number; def: number; wt: number; dur: number; price: number }; desc: string; cls?: string;
  acc?: { quick?: number; dodge?: number; carry?: number; luck?: number; qi?: number };
}

export interface Material {
  id: string; name: string; kind: 'metal' | 'wood' | 'binding' | 'fuel' | 'additive' | 'misc'; tier: number; price: number;
  c: [string, string, string]; sharp: number; resil: number; wt: number; flex: number; spirit: number; desc: string; fx?: string;
}

export interface CraftSel {
  recipe: string; metal?: string; wood?: string; binding?: string; fuel?: string; additive?: string; design: Partial<Look>;
}

export interface CombatDef {
  ctx: 'hunt' | 'tournament' | 'ambush' | 'duel' | 'patrol' | 'sparring' | 'raid'; region: string; enemies: string[];
  title: string; contract?: string; round?: number; rounds?: number; allies: string[]; reward: number; danger: number; refId?: string;
}
export interface CombatResult { win: boolean; kills: number; hpLeft: number; wear: number; ctx: CombatDef['ctx']; def: CombatDef; fled: boolean }

export interface ForgeJob { sel: CraftSel; manual: boolean }
