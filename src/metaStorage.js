// Persistent Meta-Progression Storage (Travel Journal & Unlockable Starter Kits)
// Stored separately from run save (`expresso_do_alem_save_v1`) so clearSavedRun() never wipes it.

export const META_STORAGE_KEY = 'expresso_do_alem_meta_v1';

export const STARTER_KITS = [
  {
    id: 'padrao',
    name: 'Kit Padrão',
    subtitle: 'Equilibrado · Tempo & Chama',
    unlockHint: 'Desbloqueado por padrão',
    relicIds: ['relogio_bolso', 'chave_quarto13', 'isqueiro_latao']
  },
  {
    id: 'alquimista',
    name: 'Kit do Alquimista',
    subtitle: 'Miasma & Sustentação',
    unlockHint: 'Vença o Chefe do Vagão II',
    relicIds: ['frasco_lagrimas', 'bilhete_dourado', 'bussola_quebrada']
  },
  {
    id: 'foguista',
    name: 'Kit do Foguista',
    subtitle: 'Chama & Agressão Rápida',
    unlockHint: 'Vença o Vagão IV ou complete 1 viagem',
    relicIds: ['isqueiro_latao', 'lamina_latao', 'relogio_bolso']
  }
];

function createDefaultMeta() {
  return {
    version: 1,
    totalRuns: 0,
    victories: 0,
    bestWagonReached: 1,
    totalDuelsWon: 0,
    discoveredRelics: [],
    defeatedBosses: [],
    cardsWonWith: [],
    unlockedKits: ['padrao'],
    selectedKitId: 'padrao'
  };
}

export function loadMetaProgress() {
  const base = createDefaultMeta();
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return base;

    const unlocked = Array.isArray(data.unlockedKits)
      ? Array.from(new Set(['padrao', ...data.unlockedKits.filter((k) => typeof k === 'string')]))
      : ['padrao'];
    const selected = typeof data.selectedKitId === 'string' && unlocked.includes(data.selectedKitId)
      ? data.selectedKitId
      : 'padrao';

    return {
      version: 1,
      totalRuns: Number.isInteger(data.totalRuns) && data.totalRuns >= 0 ? data.totalRuns : 0,
      victories: Number.isInteger(data.victories) && data.victories >= 0 ? data.victories : 0,
      bestWagonReached: Number.isInteger(data.bestWagonReached) && data.bestWagonReached >= 1
        ? Math.min(5, data.bestWagonReached)
        : 1,
      totalDuelsWon: Number.isInteger(data.totalDuelsWon) && data.totalDuelsWon >= 0 ? data.totalDuelsWon : 0,
      discoveredRelics: Array.isArray(data.discoveredRelics)
        ? Array.from(new Set(data.discoveredRelics.filter((id) => typeof id === 'string')))
        : [],
      defeatedBosses: Array.isArray(data.defeatedBosses)
        ? Array.from(new Set(data.defeatedBosses.filter((n) => typeof n === 'string')))
        : [],
      cardsWonWith: Array.isArray(data.cardsWonWith)
        ? Array.from(new Set(data.cardsWonWith.filter((id) => typeof id === 'string')))
        : [],
      unlockedKits: unlocked,
      selectedKitId: selected
    };
  } catch {
    return base;
  }
}

export function saveMetaProgress(meta) {
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota or private-mode restrictions gracefully
  }
}

export function setSelectedKit(kitId) {
  const meta = loadMetaProgress();
  if (meta.unlockedKits.includes(kitId)) {
    meta.selectedKitId = kitId;
    saveMetaProgress(meta);
  }
  return meta;
}

export function recordRunStart() {
  const meta = loadMetaProgress();
  meta.totalRuns += 1;
  saveMetaProgress(meta);
  return meta;
}

export function recordRelicDiscovered(relicId) {
  if (!relicId || typeof relicId !== 'string') return;
  const meta = loadMetaProgress();
  if (!meta.discoveredRelics.includes(relicId)) {
    meta.discoveredRelics.push(relicId);
    saveMetaProgress(meta);
  }
}

export function recordDuelVictory({ wagon = 1, isBoss = false, bossName = null } = {}) {
  const meta = loadMetaProgress();
  meta.totalDuelsWon += 1;
  const reached = isBoss ? Math.min(5, wagon + 1) : wagon;
  if (reached > meta.bestWagonReached) {
    meta.bestWagonReached = reached;
  }
  if (isBoss && bossName && !meta.defeatedBosses.includes(bossName)) {
    meta.defeatedBosses.push(bossName);
  }
  if (isBoss && wagon >= 2 && !meta.unlockedKits.includes('alquimista')) {
    meta.unlockedKits.push('alquimista');
  }
  if (isBoss && wagon >= 4 && !meta.unlockedKits.includes('foguista')) {
    meta.unlockedKits.push('foguista');
  }
  saveMetaProgress(meta);
  return meta;
}

export function recordRunVictory(winningRelicIds = []) {
  const meta = loadMetaProgress();
  meta.victories += 1;
  meta.bestWagonReached = 5;
  if (Array.isArray(winningRelicIds)) {
    for (const id of winningRelicIds) {
      if (typeof id === 'string' && !meta.cardsWonWith.includes(id)) {
        meta.cardsWonWith.push(id);
      }
    }
  }
  if (!meta.unlockedKits.includes('alquimista')) meta.unlockedKits.push('alquimista');
  if (!meta.unlockedKits.includes('foguista')) meta.unlockedKits.push('foguista');
  saveMetaProgress(meta);
  return meta;
}

