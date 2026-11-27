import type { Kind, Material, Recipe, Slot, StepId, DmgType } from './types';

// ───────────────────────── Cores de acabamento ─────────────────────────
export const WRAP_COLORS: Record<string, { n: string; c: string }> = {
  black: { n: 'Preto', c: '#2a2a33' }, white: { n: 'Branco', c: '#e8e4d8' }, red: { n: 'Carmesim', c: '#a8282c' },
  indigo: { n: 'Índigo', c: '#2e3f7a' }, green: { n: 'Verde Pinho', c: '#3c6b45' }, brown: { n: 'Castanho', c: '#6b4528' },
  gold: { n: 'Ouro Velho', c: '#c9a23a' }, purple: { n: 'Glicínia', c: '#5a3a78' },
};
export const LACQUER_COLORS: Record<string, { n: string; c: string }> = {
  black: { n: 'Negro Urushi', c: '#1d1b22' }, vermilion: { n: 'Vermelhão', c: '#b8321f' }, indigo: { n: 'Anil', c: '#27366b' },
  jade: { n: 'Jade', c: '#2e7a63' }, white: { n: 'Marfim', c: '#d8d4c4' }, gold: { n: 'Ouro', c: '#b89030' },
};
export const HAMON_NAMES = ['Suguha (reta)', 'Notare (ondulada)', 'Gunome (dentes)', 'Midare (caótica)', 'Togari (picos)'];
export const GUARD_NAMES = ['Maru (redonda)', 'Kaku (quadrada)', 'Mokko (lobada)', 'Sol Radiante', 'Cruzeta'];
export const HANDLE_NAMES = ['Couro liso', 'Tsukamaki em losangos', 'Espiral', 'Contas de laca'];
export const TIP_NAMES = ['Chū-kissaki', 'Kō-kissaki (curta)', 'Ō-kissaki (longa)'];
export const ORN_NAMES = ['Sem ornamento', 'Sulco (hi)', 'Incrustação de ouro', 'Dragão gravado', 'Flores de ameixeira'];
export const ORN_LEVEL = [0, 1, 8, 14, 20];
export const FX_NAMES: Record<string, string> = { none: '—', ember: 'Brasa Viva', frost: 'Geada Eterna', storm: 'Tempestade', spirit: 'Alma Espectral', sun: 'Sol Nascente', blood: 'Sede Carmesim' };

// ───────────────────────── Materiais ─────────────────────────
const M = (id: string, name: string, kind: Material['kind'], tier: number, price: number, c: [string, string, string], sharp: number, resil: number, wt: number, flex: number, spirit: number, desc: string, fx?: string): Material =>
  ({ id, name, kind, tier, price, c, sharp, resil, wt, flex, spirit, desc, fx });

export const MATERIALS: Record<string, Material> = Object.fromEntries([
  M('iron_scrap', 'Ferro Bruto', 'metal', 1, 10, ['#8a8f98', '#b7bcc4', '#565b66'], 3, 3, 1.15, 3, 0, 'Sucata de ferro de vila. Barato, impuro e pesado.'),
  M('bronze', 'Bronze Antigo', 'metal', 2, 38, ['#b98a4a', '#e6c07a', '#6e4a22'], 3, 5, 1.1, 4, 1, 'Liga cerimonial; macia, bela e resistente à corrosão.'),
  M('tamahagane_lo', 'Tamahagane Comum', 'metal', 2, 28, ['#a9b4c0', '#e0e8f0', '#5d6877'], 5, 4, 1.0, 5, 0, 'Aço de areia ferrosa fundido em tatara. Bom para começar.'),
  M('tamahagane', 'Tamahagane Refinado', 'metal', 3, 70, ['#bcc8d6', '#f2f7ff', '#66748a'], 6, 6, 1.0, 6, 1, 'Aço de pureza superior, de grão fino e alma firme.'),
  M('black_iron', 'Ferro Negro de Kurogane', 'metal', 3, 85, ['#5b6070', '#8d93a6', '#2f3342'], 5, 8, 1.3, 3, 1, 'Metal denso das minas da montanha. Resistente, porém pesado.'),
  M('ice_steel', 'Aço Glacial', 'metal', 4, 220, ['#a8d8f0', '#eefaff', '#4f86a8'], 8, 6, 0.95, 6, 3, 'Forjado em geadas eternas; frio ao toque e extremamente afiado.', 'frost'),
  M('meteoric', 'Aço Meteórico (Tenkō)', 'metal', 5, 520, ['#a7a3c8', '#e6e2ff', '#55507a'], 9, 7, 1.0, 6, 5, 'Ferro caído do céu, com veios azulados que zumbem ao vento.', 'storm'),
  M('spirit_silver', 'Prata Espiritual', 'metal', 5, 640, ['#cfe8e0', '#ffffff', '#6aa89a'], 7, 6, 0.85, 8, 9, 'Metal que conduz ki como água. Leve e flexível.', 'spirit'),
  M('dragon_steel', 'Aço de Escama de Dragão', 'metal', 6, 1500, ['#d86a50', '#ffd2a0', '#7a2a2a'], 10, 10, 1.05, 7, 8, 'Lenda forjada em vulcões. Brasas dormem sob a superfície.', 'ember'),
  M('cedar', 'Cedro', 'wood', 1, 6, ['#b9824f', '#d9a674', '#7a5230'], 0, 4, 0.8, 5, 0, 'Madeira macia e perfumada. Construção e cabos.'),
  M('hinoki', 'Hinoki', 'wood', 2, 16, ['#e0c48a', '#f4e2b8', '#a98a55'], 0, 5, 0.7, 6, 1, 'Cipreste japonês, leve e nobre.'),
  M('oak', 'Carvalho Vermelho', 'wood', 2, 14, ['#7a5233', '#a8774c', '#4b311e'], 0, 7, 1.0, 3, 0, 'Dura e pesada. Boa para cabos de lança e escudos.'),
  M('bamboo', 'Bambu Curado', 'wood', 1, 8, ['#9fb85a', '#cfe08a', '#667a34'], 0, 4, 0.5, 9, 0, 'Flexível e leve. Essencial para arcos e flautas.'),
  M('ebony', 'Ébano Negro', 'wood', 4, 90, ['#3a2a2a', '#5e4646', '#1c1313'], 0, 8, 1.1, 4, 2, 'Madeira escura e densa do sul.'),
  M('hemp', 'Corda de Cânhamo', 'binding', 1, 5, ['#c9b58a', '#e3d4ae', '#8c7a55'], 0, 3, 0.2, 4, 0, 'Fibras simples e resistentes.'),
  M('cotton', 'Tecido de Algodão', 'binding', 1, 7, ['#e8e4d8', '#ffffff', '#b8b2a0'], 0, 3, 0.2, 6, 0, 'Pano resistente para roupas de treino.'),
  M('leather', 'Couro Curtido', 'binding', 2, 18, ['#8a5a36', '#b07a4c', '#573621'], 0, 5, 0.4, 5, 0, 'Couro de cervo, base de armaduras leves.'),
  M('silk', 'Seda Ito', 'binding', 3, 44, ['#c23a40', '#e8707a', '#7a1f28'], 0, 4, 0.1, 7, 1, 'Cordão de seda trançada, brilhante e firme.'),
  M('lacquered_leather', 'Couro Laqueado', 'binding', 4, 70, ['#3a2f3a', '#6b566b', '#1e1620'], 0, 8, 0.5, 4, 0, 'Couro endurecido em laca, usado nas melhores armaduras.'),
  M('charcoal', 'Carvão Comum', 'fuel', 1, 4, ['#3a3a3f', '#5c5c63', '#1c1c20'], 0, 0, 0, 0, 0, 'Combustível padrão da forja.'),
  M('oak_charcoal', 'Carvão de Carvalho', 'fuel', 2, 14, ['#2e2e34', '#55555e', '#16161a'], 0, 0, 0, 0, 0, 'Queima limpa e estável. Facilita o controle de calor.'),
  M('spirit_coal', 'Carvão Espiritual', 'fuel', 4, 120, ['#2a1e4a', '#7a5ad8', '#150e2a'], 0, 0, 0, 0, 6, 'Arde com chama azulada e ressoa com o ki.'),
  M('lacquer', 'Laca Urushi', 'additive', 2, 22, ['#8a1f14', '#c4452e', '#4a0e08'], 0, 2, 0, 0, 0, 'Verniz que protege contra ferrugem.'),
  M('clay_fine', 'Argila de Yakiba', 'additive', 2, 30, ['#a89070', '#d4be98', '#6c5a42'], 0, 0, 0, 0, 0, 'Argila refinada para têmpera diferencial. Hamon mais nítida.'),
  M('gold_leaf', 'Folha de Ouro', 'additive', 3, 60, ['#d4a830', '#ffe488', '#8a6a14'], 0, 0, 0, 0, 1, 'Para incrustações e acabamentos nobres.'),
  M('jade', 'Jade Imperial', 'additive', 4, 140, ['#4fb88a', '#9aeac6', '#1f6a4c'], 0, 1, 0, 0, 4, 'Pedra serena; harmoniza o espírito do equipamento.'),
  M('spirit_stone', 'Pedra Espiritual', 'additive', 4, 160, ['#7ad8e8', '#d8ffff', '#3a8aa0'], 0, 0, 0, 0, 7, 'Cristal de ki condensado. Infunde a arma (Fluxo de Ki+).'),
  M('herb', 'Ervas Medicinais', 'misc', 1, 8, ['#4a9a52', '#8ad88a', '#1f5a2a'], 0, 0, 0, 0, 1, 'Remédios e preparos de cultivo.'),
  M('ginseng', 'Ginseng de Mil Anos', 'misc', 4, 180, ['#d8b890', '#f4e0c0', '#8a6a40'], 0, 0, 0, 0, 6, 'Raiz rara que fortalece rompimentos de reino.'),
].map((m) => [m.id, m]));

export const MAT_LIST = Object.values(MATERIALS);
export const matsOf = (k: Material['kind']) => MAT_LIST.filter((m) => m.kind === k);

// ───────────────────────── Receitas ─────────────────────────
const BLADE: StepId[] = ['heat', 'hammer', 'shape', 'quench', 'sharpen', 'polish', 'assemble'];
const ARMOR: StepId[] = ['heat', 'hammer', 'shape', 'polish', 'assemble'];
const BOW: StepId[] = ['shape', 'quench', 'polish', 'assemble'];
const LIGHT: StepId[] = ['shape', 'polish', 'assemble'];
const TOOLS: StepId[] = ['heat', 'hammer', 'shape', 'polish'];

interface RO { slot?: Slot; dmg?: DmgType; cls?: string; acc?: Recipe['acc'] }
const R = (id: string, name: string, kind: Kind, level: number, known: boolean, need: Recipe['need'], steps: StepId[], atk: number, def: number, wt: number, dur: number, price: number, desc: string, o: RO = {}): Recipe =>
  ({ id, name, kind, level, known, need, steps, base: { atk, def, wt, dur, price }, desc, weapon: kind === 'weapon', slot: o.slot ?? (kind === 'weapon' ? 'weapon' : (['armor', 'helmet', 'mask', 'shield', 'clothes', 'footwear', 'accessory'].includes(kind) ? (kind as Slot) : undefined)), dmg: o.dmg, cls: o.cls, acc: o.acc });

export const RECIPES: Recipe[] = [
  R('katana', 'Katana', 'weapon', 1, true, { metal: 4, wood: 1, binding: 1, fuel: 2 }, BLADE, 22, 0, 1.1, 100, 90, 'A lâmina curva do samurai. Cortes rápidos e precisos.', { dmg: 'slash', cls: 'sword' }),
  R('wakizashi', 'Wakizashi', 'weapon', 1, true, { metal: 3, wood: 1, binding: 1, fuel: 1 }, BLADE, 15, 0, 0.7, 85, 55, 'Espada curta, ágil, ideal para combate próximo.', { dmg: 'slash', cls: 'sword' }),
  R('tanto', 'Tantō', 'weapon', 1, true, { metal: 2, wood: 1, binding: 1, fuel: 1 }, BLADE, 9, 0, 0.35, 70, 30, 'Adaga cerimonial. Perfura armaduras com estocadas.', { dmg: 'pierce', cls: 'sword' }),
  R('yari', 'Yari', 'weapon', 1, true, { metal: 3, wood: 3, binding: 1, fuel: 1 }, BLADE, 24, 0, 1.6, 105, 100, 'Lança de infantaria. Alcance longo e estocadas letais.', { dmg: 'pierce', cls: 'spear' }),
  R('tsurugi', 'Tsurugi (Ken)', 'weapon', 3, false, { metal: 4, wood: 1, binding: 1, fuel: 2 }, BLADE, 20, 0, 1.0, 105, 100, 'Espada reta de dois gumes, de uso ritual e guerreiro.', { dmg: 'slash', cls: 'sword' }),
  R('naginata', 'Naginata', 'weapon', 5, false, { metal: 4, wood: 3, binding: 1, fuel: 2 }, BLADE, 26, 0, 1.8, 110, 140, 'Alabarda de lâmina curva. Golpes em arco contra vários inimigos.', { dmg: 'slash', cls: 'spear' }),
  R('yumi', 'Yumi', 'weapon', 4, false, { wood: 4, binding: 2 }, BOW, 20, 0, 0.9, 80, 120, 'Arco assimétrico de bambu e madeira. Ataque à distância.', { dmg: 'pierce', cls: 'bow' }),
  R('nodachi', 'Nodachi', 'weapon', 9, false, { metal: 7, wood: 1, binding: 2, fuel: 3 }, BLADE, 34, 0, 2.6, 120, 220, 'Espada gigante de campo de batalha. Lenta e devastadora.', { dmg: 'slash', cls: 'sword' }),
  R('jian', 'Jian', 'weapon', 8, false, { metal: 4, wood: 1, binding: 1, fuel: 2 }, BLADE, 19, 0, 0.9, 90, 95, 'Espada reta chinesa de dois gumes, leve e elegante.', { dmg: 'slash', cls: 'sword' }),
  R('haramaki', 'Haramaki', 'armor', 1, true, { metal: 2, binding: 3, fuel: 1 }, ARMOR, 0, 8, 3, 90, 70, 'Colete leve de placas e couro. Mobilidade total.'),
  R('do_maru', 'Dō-maru', 'armor', 5, false, { metal: 5, binding: 4, fuel: 2 }, ARMOR, 0, 16, 8, 100, 190, 'Armadura envolvente de lamelas laqueadas.'),
  R('lamellar', 'Armadura de Escamas', 'armor', 11, false, { metal: 7, binding: 5, fuel: 2 }, ARMOR, 0, 21, 10, 105, 360, 'Escamas sobrepostas ao estilo continental.'),
  R('o_yoroi', 'Ō-yoroi', 'armor', 10, false, { metal: 9, binding: 6, fuel: 3 }, ARMOR, 0, 26, 14, 120, 480, 'A grande armadura dos generais: ombreiras largas e saiotes.'),
  R('jingasa', 'Jingasa', 'helmet', 1, true, { metal: 1, binding: 1, fuel: 1 }, ARMOR, 0, 4, 0.6, 60, 35, 'Chapéu de guerra de ferro leve.'),
  R('kabuto', 'Kabuto', 'helmet', 6, false, { metal: 3, binding: 2, fuel: 1 }, ARMOR, 0, 9, 2.2, 90, 140, 'Elmo com crista (maedate) e protetor de nuca.'),
  R('menpo', 'Menpō', 'mask', 7, false, { metal: 2, binding: 1, fuel: 1 }, ARMOR, 0, 5, 0.8, 80, 110, 'Máscara facial de guerra com expressão feroz.'),
  R('tate', 'Tate (Escudo)', 'shield', 8, false, { metal: 2, wood: 4, binding: 1, fuel: 1 }, ARMOR, 0, 12, 5, 110, 130, 'Escudo de campo de batalha, pintado com o brasão.'),
  R('keikogi', 'Keikogi', 'clothes', 1, true, { binding: 3 }, LIGHT, 0, 2, 1, 50, 25, 'Roupa de treino confortável.'),
  R('hakama_set', 'Conjunto Hakama', 'clothes', 4, false, { binding: 4 }, LIGHT, 0, 3, 1.2, 55, 60, 'Traje cerimonial de calças largas e haori.'),
  R('waraji', 'Waraji', 'footwear', 1, true, { binding: 2 }, LIGHT, 0, 1, 0.3, 40, 10, 'Sandálias de palha trançada.', { acc: { quick: 2 } }),
  R('geta', 'Geta', 'footwear', 3, false, { wood: 2, binding: 1 }, LIGHT, 0, 1, 0.6, 45, 20, 'Tamancos de madeira elevados.'),
  R('boots', 'Botas de Viagem', 'footwear', 7, false, { binding: 3 }, LIGHT, 0, 3, 0.9, 70, 70, 'Botas de couro para longas marchas.', { acc: { carry: 5 } }),
  R('hachimaki', 'Hachimaki', 'accessory', 1, true, { binding: 1 }, LIGHT, 0, 0, 0.1, 30, 12, 'Faixa de cabeça de foco e determinação.', { acc: { qi: 2 } }),
  R('omamori', 'Omamori', 'accessory', 3, false, { binding: 1 }, LIGHT, 0, 0, 0.1, 30, 40, 'Amuleto bordado de proteção e sorte.', { acc: { luck: 4 } }),
  R('saya', 'Saya (Bainha)', 'accessory', 3, false, { wood: 2, binding: 1 }, LIGHT, 0, 0, 0.4, 70, 50, 'Bainha laqueada. Protege a lâmina do desgaste.', { acc: { quick: 3 } }),
  R('jade_pendant', 'Pingente de Jade', 'accessory', 6, false, { binding: 1 }, LIGHT, 0, 0, 0.1, 40, 150, 'Colar de jade que serena o ki.', { acc: { qi: 6 } }),
  R('shakuhachi', 'Shakuhachi', 'instrument', 3, false, { wood: 2 }, LIGHT, 0, 0, 0.4, 40, 60, 'Flauta de bambu dos monges errantes.'),
  R('shamisen', 'Shamisen', 'instrument', 7, false, { wood: 3, binding: 2 }, LIGHT, 0, 0, 1.2, 50, 110, 'Alaúde de três cordas das casas de chá.'),
  R('biwa', 'Biwa', 'instrument', 10, false, { wood: 4, binding: 2 }, LIGHT, 0, 0, 1.6, 55, 160, 'Alaúde dos bardos que cantam epopeias.'),
  R('smith_hammer', 'Martelo de Ferreiro', 'tool', 4, false, { metal: 3, wood: 1, fuel: 1 }, TOOLS, 0, 0, 2, 150, 80, 'Melhora a precisão do martelamento e da modelagem.'),
  R('tongs', 'Tenazes', 'tool', 4, false, { metal: 2, fuel: 1 }, TOOLS, 0, 0, 1, 150, 60, 'Controle superior do aquecimento.'),
  R('whetstone', 'Pedra de Amolar', 'tool', 2, false, { metal: 1, wood: 1 }, LIGHT, 0, 0, 0.8, 150, 50, 'Afiação e polimento melhores.'),
  R('bellows', 'Fole Duplo', 'tool', 5, false, { wood: 2, binding: 3 }, LIGHT, 0, 0, 3, 150, 90, 'Calor estável e abafador de têmpera.'),
  R('anvil', 'Bigorna Mestra', 'tool', 8, false, { metal: 10, fuel: 2 }, TOOLS, 0, 0, 30, 200, 260, 'Bigorna que melhora todas as etapas da forja.'),
  R('saddle', 'Kura (Sela)', 'horsegear', 3, false, { wood: 2, binding: 3 }, LIGHT, 0, 0, 3, 80, 90, 'Sela de guerra com estribos de ferro.', { acc: { carry: 12 } }),
  R('barding', 'Armadura de Cavalo', 'horsegear', 12, false, { metal: 6, binding: 5, fuel: 2 }, ARMOR, 0, 18, 12, 110, 300, 'Proteção completa para a montaria de guerra.'),
];
export const recipeById = (id: string): Recipe => RECIPES.find((r) => r.id === id) ?? RECIPES[0];
export const SLOT_NAMES: Record<Slot, string> = { weapon: 'Arma', armor: 'Armadura', helmet: 'Capacete', mask: 'Máscara', shield: 'Escudo', clothes: 'Roupa', footwear: 'Calçado', accessory: 'Acessório' };
export const KIND_NAMES: Record<Kind, string> = { weapon: 'Arma', armor: 'Armadura', helmet: 'Capacete', mask: 'Máscara', shield: 'Escudo', clothes: 'Roupa', footwear: 'Calçado', accessory: 'Acessório', instrument: 'Instrumento', tool: 'Ferramenta', horsegear: 'Arreio' };
export const STEP_INFO: Record<StepId, { name: string; hint: string }> = {
  heat: { name: 'Aquecimento', hint: 'Segure ESPAÇO para soprar o fole e mantenha o metal na faixa dourada.' },
  hammer: { name: 'Martelamento', hint: 'Pressione ESPAÇO quando o anel se alinhar ao alvo. Golpes certeiros purificam o aço.' },
  shape: { name: 'Modelagem', hint: 'Use ← → (ou o mouse) para manter o cursor dentro da zona-guia.' },
  quench: { name: 'Têmpera', hint: 'Escolha o meio (1 água, 2 óleo, 3 morna) e pressione ESPAÇO no brilho ideal.' },
  sharpen: { name: 'Afiação', hint: 'Alterne A e D (ou ← →) no ritmo do metrônomo.' },
  polish: { name: 'Polimento', hint: 'Segure ESPAÇO para polir, mas solte antes que o atrito superaqueça.' },
  assemble: { name: 'Montagem', hint: 'Repita a sequência de setas para encaixar guarda, cabo e acabamentos.' },
};

// ───────────────────────── Instalações ─────────────────────────
export interface FacilityDef { id: string; name: string; jp: string; desc: string; max: number; gold: number; wood: number; upkeep: number; effect: string; need?: Record<string, number> }
export const FACILITIES: FacilityDef[] = [
  { id: 'forge', name: 'Oficina de Ferreiro', jp: '鍛冶場', desc: 'Onde a lenda começa. Cada nível aumenta a capacidade de produção e o bônus de qualidade.', max: 5, gold: 250, wood: 4, upkeep: 6, effect: '+3% qualidade/nível · ferreiros produzindo = nível+1' },
  { id: 'dojo', name: 'Dojo', jp: '道場', desc: 'Treino de espada, lança, arco e defesa.', max: 5, gold: 180, wood: 6, upkeep: 5, effect: '+15% treino marcial/nível' },
  { id: 'dorm', name: 'Dormitórios', jp: '寮', desc: 'Abrigo para discípulos.', max: 5, gold: 140, wood: 5, upkeep: 4, effect: 'Capacidade: 3 + 3/nível discípulos' },
  { id: 'library', name: 'Biblioteca', jp: '書庫', desc: 'Estratégia, ensino e pesquisa de técnicas.', max: 4, gold: 220, wood: 5, upkeep: 4, effect: '+20% estudo · +1 percepção a cada nível ímpar', need: { dojo: 1 } },
  { id: 'traininghall', name: 'Sala de Treinamento', jp: '修練場', desc: 'Condicionamento do corpo: força, resistência e agilidade.', max: 4, gold: 200, wood: 5, upkeep: 5, effect: '+20% condicionamento/nível', need: { dojo: 1 } },
  { id: 'stable', name: 'Estrebaria', jp: '厩', desc: 'Criação, treino e abrigo de cavalos.', max: 4, gold: 260, wood: 6, upkeep: 7, effect: 'Capacidade: 2 cavalos/nível · +20% treino equestre' },
  { id: 'depot', name: 'Depósito de Materiais', jp: '倉', desc: 'Armazena matéria-prima. Sem espaço, nada é comprado.', max: 5, gold: 120, wood: 4, upkeep: 2, effect: 'Capacidade: 40 + 40/nível materiais' },
  { id: 'garden', name: 'Jardim Medicinal', jp: '薬草園', desc: 'Cultiva ervas e acelera a cura.', max: 4, gold: 160, wood: 2, upkeep: 3, effect: 'Produz ervas/dia · cura mais rápida', need: { dorm: 1 } },
  { id: 'meditation', name: 'Sala de Meditação', jp: '瞑想殿', desc: 'Cultivo de ki e rompimento de reinos.', max: 4, gold: 300, wood: 4, upkeep: 3, effect: '+25% ki/nível · +5% rompimento/nível', need: { dojo: 1 } },
  { id: 'field', name: 'Campo de Treinamento', jp: '練兵場', desc: 'Combate em grupo, montaria e formação de tropas.', max: 4, gold: 200, wood: 3, upkeep: 4, effect: '+15% montaria/estratégia · +5% poder de campanha', need: { dojo: 1 } },
  { id: 'hall', name: 'Salão de Reuniões', jp: '大広間', desc: 'Diplomacia e alianças.', max: 3, gold: 450, wood: 8, upkeep: 8, effect: '+influência/dia · permite alianças', need: { dojo: 2 } },
  { id: 'masters', name: 'Residências dos Mestres', jp: '師範館', desc: 'Hospeda mestres residentes que ensinam sua especialidade.', max: 3, gold: 600, wood: 8, upkeep: 6, effect: 'Mestres residentes: 1/nível (+25% treino na área)', need: { dojo: 2, dorm: 2 } },
  { id: 'hq', name: 'Quartel-General', jp: '本陣', desc: 'Comando militar e administração de territórios.', max: 3, gold: 1200, wood: 14, upkeep: 15, effect: 'Campanhas · governar províncias · +prestígio', need: { hall: 1, dojo: 2 } },
];
export const facilityDef = (id: string) => FACILITIES.find((f) => f.id === id)!;
export const facilityCost = (id: string, lvl: number) => { const f = facilityDef(id); const m = Math.pow(1.85, lvl); return { gold: Math.round(f.gold * m), wood: Math.round(f.wood * m) }; };

// ───────────────────────── Seita ─────────────────────────
export interface Fx { quality?: number; loy?: number; qi?: number; price?: number; train?: number; dur?: number; power?: number; dis?: number; rep?: number; cost?: number; recruit?: number }
export const PHILOSOPHIES: { id: string; name: string; desc: string; fx: Fx }[] = [
  { id: 'steel', name: 'Caminho do Aço', desc: 'A alma está na forja. Cada martelada é uma meditação.', fx: { quality: 4 } },
  { id: 'honor', name: 'Caminho da Honra', desc: 'Lealdade acima de tudo. Discípulos fiéis e reputação sólida.', fx: { loy: 0.3, rep: 0.2 } },
  { id: 'wind', name: 'Caminho do Vento', desc: 'Liberdade e velocidade. Treino mais rápido, menos disciplina.', fx: { train: 0.1, power: 0.05 } },
  { id: 'lotus', name: 'Caminho do Lótus', desc: 'Serenidade e ki. O espírito guia a lâmina.', fx: { qi: 0.25 } },
  { id: 'mountain', name: 'Caminho da Montanha', desc: 'Imutável e resistente. Equipamentos duram mais.', fx: { dur: 0.2, dis: 0.2 } },
  { id: 'merchant', name: 'Caminho do Comércio', desc: 'Prosperidade sustenta a tradição. Melhores preços.', fx: { price: 0.1, cost: -0.08 } },
];
export const RULES: { id: string; name: string; desc: string; fx: Fx }[] = [
  { id: 'rigid', name: 'Disciplina Rígida', desc: '+disciplina, −lealdade.', fx: { dis: 0.3, loy: -0.1 } },
  { id: 'open', name: 'Portas Abertas', desc: 'Mais candidatos, treino menos focado.', fx: { recruit: 0.3, train: -0.05 } },
  { id: 'silence', name: 'Voto de Silêncio', desc: '+ki, −influência social.', fx: { qi: 0.15, rep: -0.1 } },
  { id: 'tithe', name: 'Dízimo dos Discípulos', desc: 'Discípulos pagam mensalidade; lealdade cai.', fx: { cost: -0.1, loy: -0.1 } },
  { id: 'frugal', name: 'Vida Frugal', desc: 'Menores despesas, treino mais lento.', fx: { cost: -0.15, train: -0.05 } },
  { id: 'duel', name: 'Duelos de Honra', desc: 'Poder maior, risco de ferimentos.', fx: { power: 0.1 } },
  { id: 'craft', name: 'Todo Discípulo Forja', desc: 'Qualidade maior, disciplina exigida.', fx: { quality: 2, dis: 0.1 } },
  { id: 'charity', name: 'Caridade aos Vilarejos', desc: 'Reputação maior, custo maior.', fx: { rep: 0.3, cost: 0.08 } },
];
export const STYLES: { id: string; name: string; cls: string; desc: string }[] = [
  { id: 'katana', name: 'Escola da Espada Única', cls: 'sword', desc: 'Foco na katana: precisão, saque e corte.' },
  { id: 'spear', name: 'Escola da Lança do Dragão', cls: 'spear', desc: 'Alcance, estocadas e controle do espaço.' },
  { id: 'bow', name: 'Escola do Arco Celeste', cls: 'bow', desc: 'Kyūdō e mira espiritual.' },
  { id: 'shield', name: 'Escola do Escudo Imóvel', cls: 'defense', desc: 'Defesa absoluta e contra-ataque.' },
  { id: 'wind', name: 'Escola do Vento Cortante', cls: 'speed', desc: 'Velocidade, esquivas e golpes múltiplos.' },
  { id: 'cavalry', name: 'Escola da Cavalaria Trovão', cls: 'riding', desc: 'Combate montado e cargas devastadoras.' },
];
export const SPECIALTIES: { id: string; name: string; desc: string }[] = [
  { id: 'forge', name: 'Forja', desc: 'Armas e armaduras exclusivas. Receitas extras.' },
  { id: 'warriors', name: 'Guerreiros', desc: 'Treino marcial acelerado.' },
  { id: 'horses', name: 'Cavalos', desc: 'Estrebaria barata e bons cavalos.' },
  { id: 'spirit', name: 'Artes Espirituais', desc: 'Ki e técnicas espirituais.' },
  { id: 'trade', name: 'Comércio', desc: 'Melhores preços e contratos.' },
  { id: 'strategy', name: 'Estratégia', desc: 'Campanhas militares e diplomacia.' },
];
export const ARCHITECTURES = ['Pinho e Telhas Cinzas', 'Laca Vermelha e Telhas Negras', 'Pedra e Madeira Escura', 'Bambu e Telhas Azuis'];
export const SIGNATURES = ['b_crescent', 'b_wind', 's_breath'];

export const SPECS: { id: string; name: string; skill: keyof import('./types').Skills; min: number; desc: string }[] = [
  { id: 'katana_master', name: 'Mestre da Katana', skill: 'sword', min: 40, desc: '+20% de poder com espadas.' },
  { id: 'spear_expert', name: 'Especialista em Lança', skill: 'spear', min: 40, desc: '+20% de poder com lanças.' },
  { id: 'archer', name: 'Arqueiro', skill: 'bow', min: 40, desc: '+20% de poder com arcos.' },
  { id: 'defender', name: 'Combatente Defensivo', skill: 'defense', min: 40, desc: 'Reduz baixas em campanhas.' },
  { id: 'swift', name: 'Espadachim Veloz', skill: 'speed', min: 40, desc: '+15% de poder e esquiva.' },
  { id: 'cavalier', name: 'Cavaleiro', skill: 'riding', min: 40, desc: '+25% de poder montado.' },
  { id: 'strategist', name: 'Estrategista', skill: 'strategy', min: 40, desc: '+10% de poder da campanha.' },
  { id: 'instructor', name: 'Instrutor', skill: 'teaching', min: 40, desc: '+10% treino para todos (se residente).' },
  { id: 'smith', name: 'Ferreiro', skill: 'smithing', min: 35, desc: 'Pode produzir equipamentos na oficina.' },
  { id: 'physician', name: 'Médico', skill: 'medicine', min: 40, desc: 'Cura mais rápida na seita.' },
  { id: 'spirit_master', name: 'Mestre Espiritual', skill: 'spirit', min: 40, desc: '+ki para todos e golpes espirituais.' },
];
export const specById = (id: string | null) => SPECS.find((s) => s.id === id);

// ───────────────────────── Cultivo ─────────────────────────
export interface StageDef { name: string; qi: number; unlock: string[] }
export const STAGES: StageDef[] = [
  { name: 'Corpo Mortal', qi: 100, unlock: ['Forja básica', 'Técnicas iniciais'] },
  { name: 'Corpo Temperado', qi: 300, unlock: ['Têmpera de argila', 'Golpes pesados reforçados', 'Mestres residentes'] },
  { name: 'Fluxo de Ki', qi: 800, unlock: ['Pedras Espirituais na forja', 'Técnicas espirituais', 'Meditação profunda'] },
  { name: 'Núcleo Espiritual', qi: 2000, unlock: ['Forja Espiritual (fx raros)', 'Discípulos especialistas espirituais', 'Cargas de ki'] },
  { name: 'Alma da Lâmina', qi: 5000, unlock: ['Armas Lendárias (qualidade 92+)', 'Dar nome a lâminas sagradas'] },
  { name: 'Grão-Mestre', qi: 12000, unlock: ['Escola de Grande Seita', 'Aura do Mestre'] },
  { name: 'Transcendente', qi: 30000, unlock: ['Comando de exércitos espirituais', 'Forja de relíquias'] },
  { name: 'Imortal Marcial', qi: 99999, unlock: ['Ápice do cultivo'] },
];

export type TechPath = 'forge' | 'blade' | 'spirit';
export interface TechDef { id: string; name: string; path: TechPath; cost: number; stage: number; req?: string; desc: string; active?: { cd: number; qi: number; cls?: string[] } }
export const TECHS: TechDef[] = [
  { id: 'f_rhythm', name: 'Martelo Rítmico', path: 'forge', cost: 1, stage: 0, desc: 'Janelas de martelamento 20% maiores.' },
  { id: 'f_fold', name: 'Dobra de Aço', path: 'forge', cost: 2, stage: 1, req: 'f_rhythm', desc: '+6 qualidade; 25% de chance de poupar 1 metal.' },
  { id: 'f_clay', name: 'Têmpera de Argila (Yaki-ire)', path: 'forge', cost: 2, stage: 1, desc: 'Têmpera mais tolerante e hamon refinada.' },
  { id: 'f_sense', name: 'Olhar do Ferreiro', path: 'forge', cost: 3, stage: 2, req: 'f_clay', desc: 'Faixa de aquecimento ideal ampliada e +4 qualidade.' },
  { id: 'f_spirit', name: 'Forja Espiritual', path: 'forge', cost: 4, stage: 3, req: 'f_sense', desc: 'Permite infundir Pedras Espirituais e efeitos raros.' },
  { id: 'f_soul', name: 'Alma da Lâmina', path: 'forge', cost: 6, stage: 4, req: 'f_spirit', desc: 'Remove o teto de qualidade: armas lendárias e nomeação.' },
  { id: 'b_wind', name: 'Passo do Vento', path: 'blade', cost: 1, stage: 0, desc: 'Investida veloz com imagens residuais. Tecla de técnica.', active: { cd: 4, qi: 8 } },
  { id: 'b_crescent', name: 'Corte Crescente', path: 'blade', cost: 1, stage: 0, desc: 'Onda de lâmina em arco que viaja à frente.', active: { cd: 3.5, qi: 10, cls: ['sword'] } },
  { id: 'b_dragon', name: 'Dragão Ascendente', path: 'blade', cost: 2, stage: 1, desc: 'Estocada espiral com cauda de ki.', active: { cd: 5, qi: 14, cls: ['spear'] } },
  { id: 'b_rain', name: 'Chuva de Flechas', path: 'blade', cost: 2, stage: 1, desc: 'Cinco flechas em leque.', active: { cd: 5, qi: 14, cls: ['bow'] } },
  { id: 'b_iaido', name: 'Iai Relâmpago', path: 'blade', cost: 3, stage: 2, req: 'b_crescent', desc: 'Saque instantâneo: linha de corte atravessando inimigos.', active: { cd: 6, qi: 16, cls: ['sword'] } },
  { id: 'b_whirl', name: 'Redemoinho de Aço', path: 'blade', cost: 3, stage: 2, desc: 'Giro em 360° com a arma.', active: { cd: 7, qi: 18, cls: ['spear', 'sword'] } },
  { id: 's_breath', name: 'Respiração Profunda', path: 'spirit', cost: 1, stage: 0, desc: '+15% ki ganho e regeneração de ki em combate.' },
  { id: 's_heal', name: 'Mãos de Cura', path: 'spirit', cost: 2, stage: 2, req: 's_breath', desc: 'Recupera vida usando ki.', active: { cd: 10, qi: 24 } },
  { id: 's_lotus', name: 'Lótus Espiritual', path: 'spirit', cost: 3, stage: 2, req: 's_breath', desc: 'Anel de pétalas de ki que fere ao redor.', active: { cd: 8, qi: 22 } },
  { id: 's_guard', name: 'Escudo de Ki', path: 'spirit', cost: 3, stage: 3, req: 's_lotus', desc: 'Barreira que absorve dano por alguns segundos.', active: { cd: 12, qi: 26 } },
  { id: 's_thunder', name: 'Golpe do Trovão', path: 'spirit', cost: 4, stage: 3, req: 's_lotus', desc: 'Raio espiritual cai sobre o inimigo mais próximo.', active: { cd: 9, qi: 28 } },
  { id: 's_aura', name: 'Aura do Mestre', path: 'spirit', cost: 5, stage: 5, req: 's_thunder', desc: 'Discípulos treinam 10% mais rápido e lutam melhor.' },
];
export const techById = (id: string) => TECHS.find((t) => t.id === id);
export const PATH_NAMES: Record<TechPath, string> = { forge: 'Caminho da Forja', blade: 'Caminho da Lâmina', spirit: 'Caminho do Espírito' };

// ───────────────────────── Treinamento ─────────────────────────
export interface TaskDef { id: string; name: string; desc: string; need?: Record<string, number>; cost: number; skill?: keyof import('./types').Skills; attr?: keyof import('./types').Attr; cls?: string }
export const TASKS: TaskDef[] = [
  { id: 'rest', name: 'Descanso', desc: 'Recupera vida e ânimo.', cost: 0 },
  { id: 'sword', name: 'Treino de Espada', desc: 'Kenjutsu no dojo.', need: { dojo: 1 }, cost: 2, skill: 'sword', cls: 'sword' },
  { id: 'spear', name: 'Treino de Lança', desc: 'Sōjutsu no dojo.', need: { dojo: 1 }, cost: 2, skill: 'spear', cls: 'spear' },
  { id: 'bow', name: 'Treino de Arco', desc: 'Kyūdō no campo.', need: { dojo: 1 }, cost: 2, skill: 'bow', cls: 'bow' },
  { id: 'defense', name: 'Treino Defensivo', desc: 'Postura, bloqueios e escudo.', need: { dojo: 1 }, cost: 2, skill: 'defense' },
  { id: 'speed', name: 'Treino de Velocidade', desc: 'Passos e esquivas.', need: { dojo: 1 }, cost: 2, skill: 'speed' },
  { id: 'body', name: 'Condicionamento', desc: 'Força, resistência e agilidade.', need: { traininghall: 1 }, cost: 3, attr: 'str' },
  { id: 'riding', name: 'Equitação', desc: 'Treina montaria com um cavalo.', need: { stable: 1 }, cost: 3, skill: 'riding' },
  { id: 'strategy', name: 'Estudo de Estratégia', desc: 'Sun Tzu e táticas.', need: { library: 1 }, cost: 3, skill: 'strategy' },
  { id: 'teaching', name: 'Prática de Ensino', desc: 'Aprende a ensinar.', need: { library: 1 }, cost: 2, skill: 'teaching' },
  { id: 'medicine', name: 'Medicina de Ervas', desc: 'Cura e preparos.', need: { garden: 1 }, cost: 2, skill: 'medicine' },
  { id: 'meditate', name: 'Meditação', desc: 'Cultiva ki e disciplina.', need: { meditation: 1 }, cost: 3, skill: 'spirit', attr: 'dis' },
  { id: 'smith', name: 'Servir na Forja', desc: 'Pratica ferraria. Se for ferreiro, produz equipamentos.', need: { forge: 1 }, cost: 2, skill: 'smithing' },
];
export const SKILL_NAMES: Record<string, string> = { sword: 'Espada', spear: 'Lança', bow: 'Arco', defense: 'Defesa', speed: 'Velocidade', riding: 'Equitação', strategy: 'Estratégia', teaching: 'Ensino', smithing: 'Ferraria', medicine: 'Medicina', spirit: 'Espírito' };
export const ATTR_NAMES: Record<string, string> = { str: 'Força', agi: 'Agilidade', end: 'Resistência', int: 'Inteligência', dis: 'Disciplina', loy: 'Lealdade', spi: 'Espírito' };
export const SMITH_STEP_NAMES: Record<StepId, string> = { heat: 'Aquecimento', hammer: 'Martelo', shape: 'Modelagem', quench: 'Têmpera', sharpen: 'Afiação', polish: 'Polimento', assemble: 'Montagem' };
export const GRADE_NAMES = ['Rústico', 'Comum', 'Fino', 'Raro', 'Obra-Prima', 'Lendário'];
export const GRADE_COLORS = ['#8c8478', '#d8d0bc', '#7fc08a', '#6aa8e8', '#c98adf', '#f0b840'];
export const smithTitle = (lvl: number) => lvl < 5 ? 'Aprendiz' : lvl < 10 ? 'Ferreiro de Vila' : lvl < 15 ? 'Ferreiro Hábil' : lvl < 22 ? 'Mestre Ferreiro' : lvl < 30 ? 'Grão-Mestre' : 'Ferreiro Lendário';
export const smithXpFor = (lvl: number) => Math.round(40 * Math.pow(lvl, 1.55));
