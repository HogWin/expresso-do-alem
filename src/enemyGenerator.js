// Procedural Enemy Board Generator (Common Duels & Archetype Elites)

import { RELICS, SHOP_RELIC_LIST, BOARD_SLOTS, getRelicWeight, getRelicRarity } from './data.js';

const COMMON_NAMES = [
  'Passageiro Sem Bagagem',
  'Foguista Espectral',
  'Colecionador de Relógios',
  'Condutor de Segunda Classe',
  'Carteiro da Meia-Noite',
  'Músico do Vagão-Salão',
  'Mensageiro da Neblina',
  'Guarda-Freios Esquecido'
];

const ELITE_ARCHETYPES = {
  Chama: {
    name: 'Elite · Inquisidor da Caldeira',
    sigils: ['brasa', 'eco'],
    intro: '“As brasas do forno saltam sobre o mogno. Este passageiro domina o fogo espiritual!”',
    winQuote: '“As cinzas esfriam no carpete. Você merece o espólio deste vagão.”'
  },
  Miasma: {
    name: 'Elite · Boticário do Abismo',
    sigils: ['dreno', 'eco'],
    intro: '“Vapores esmeralda escapam da maleta dele. Seu Miasma ignora qualquer escudo!”',
    winQuote: '“Os frascos se estilhaçam. O ar volta a ficar respirável.”'
  },
  Tempo: {
    name: 'Elite · Cronometrista da Linha',
    sigils: ['pressa', 'geada'],
    intro: '“Engrenagens giram em compasso frenético. Ele acelera o próprio tabuleiro e congela o seu!”',
    winQuote: '“Os ponteiros param de girar. O tempo agora joga a seu favor.”'
  },
  Armadura: {
    name: 'Elite · Comissário Blindado',
    sigils: ['bastiao', 'pressa'],
    intro: '“Malas de ferro e selos dourados formam uma muralha impenetrável diante de você.”',
    winQuote: '“A couraça cede com um estalo metálico. O cofre dele é seu.”'
  },
  Oculto: {
    name: 'Elite · Arquivista da Cabine 13',
    sigils: ['dreno', 'sobrecarga'],
    intro: '“Selos de lacre carmesim flutuam sobre o feltro. Cada disparo dele cresce em poder oculto!”',
    winQuote: '“Os lacres se rompem em silêncio. A Cabine 13 volta a fechar.”'
  },
  Relíquia: {
    name: 'Elite · Maestro do Vagão-Salão',
    sigils: ['eco', 'pressa'],
    intro: '“Sinetas, bússolas e válvulas entram em sintonia. Todo o tabuleiro dele ressoa em uníssono!”',
    winQuote: '“A melodia cessa sobre o mogno. As relíquias reconhecem um novo dono.”'
  }
};

function pickOne(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function rollTier(wagon, isElite, rng) {
  const r = rng();
  if (isElite) {
    if (wagon <= 1) return r < 0.45 ? 1 : 0;
    if (wagon === 2) return r < 0.70 ? 1 : 0;
    if (wagon === 3) return r < 0.20 ? 2 : r < 0.85 ? 1 : 0;
    if (wagon === 4) return r < 0.42 ? 2 : 1;
    return r < 0.65 ? 2 : 1;
  }
  if (wagon <= 1) return 0;
  if (wagon === 2) return r < 0.25 ? 1 : 0;
  if (wagon === 3) return r < 0.48 ? 1 : 0;
  if (wagon === 4) return r < 0.12 ? 2 : r < 0.75 ? 1 : 0;
  return r < 0.42 ? 2 : 1;
}

/**
 * Generates a valid enemy encounter object (compatible with PASSENGERS / CombatEngine).
 * Strictly enforces: 0 <= slot, slot + size <= 8, and zero overlapping pieces.
 */
export function generateEnemyEncounter(wagon, isElite = false, rng = Math.random) {
  const safeWagon = Math.max(1, Math.min(5, Math.floor(wagon || 1)));
  const archetypeKeys = Object.keys(ELITE_ARCHETYPES);
  const archetype = isElite ? pickOne(archetypeKeys, rng) : null;

  const targetSlots = isElite
    ? Math.min(8, 4 + safeWagon) // V1: 5, V2: 6, V3: 7, V4: 8, V5: 8
    : Math.min(8, 3 + safeWagon); // V1: 4, V2: 5, V3: 6, V4: 7, V5: 8

  const maxPieceWeight = safeWagon === 1 && !isElite ? 2 : 3;

  // Build candidate pool (never include cursed cards; scale rarity curve by wagon)
  const allowUnique = isElite ? safeWagon >= 2 : safeWagon >= 3;
  const allowRare = isElite ? true : safeWagon >= 2;
  const allAllowed = SHOP_RELIC_LIST.filter((r) => {
    if (getRelicWeight(r) > maxPieceWeight) return false;
    const rar = getRelicRarity(r);
    if (rar === 'unique' && !allowUnique) return false;
    if (rar === 'rare' && !allowRare) return false;
    return true;
  });
  const themedPool = archetype
    ? allAllowed.filter((r) => r.tag === archetype)
    : allAllowed;
  const supportPool = archetype
    ? allAllowed.filter((r) => r.tag === 'Tempo' || r.tag === 'Oculto' || r.tag === 'Relíquia')
    : allAllowed;

  const chosenDefs = [];
  let usedWeight = 0;
  let guard = 0;

  while (usedWeight < targetSlots && chosenDefs.length < BOARD_SLOTS && guard < 40) {
    guard++;
    const remaining = targetSlots - usedWeight;
    const preferThemed = archetype && rng() < 0.75;
    let candidates = (preferThemed ? themedPool : supportPool).filter((r) => getRelicWeight(r) <= remaining);
    if (candidates.length === 0) {
      candidates = allAllowed.filter((r) => getRelicWeight(r) <= remaining);
    }
    if (candidates.length === 0) break;

    const picked = pickOne(candidates, rng);
    chosenDefs.push(picked);
    usedWeight += getRelicWeight(picked);
  }

  // Fallback safety if empty
  if (chosenDefs.length === 0) {
    chosenDefs.push(RELICS.relogio_bolso, RELICS.isqueiro_latao);
    usedWeight = 2;
  }

  // Center the chosen 1-slot pieces on the 5-slot board without overlap
  const startOffset = Math.max(0, Math.floor((BOARD_SLOTS - chosenDefs.length) / 2));
  const board = [];
  let cursor = startOffset;

  for (const def of chosenDefs) {
    if (cursor >= BOARD_SLOTS) break;
    board.push({
      slot: cursor,
      id: def.id,
      tier: rollTier(safeWagon, isElite, rng),
      sigil: null
    });
    cursor += def.size;
  }

  // Elites guarantee at least 1 engraved sigil (2 on Wagons 4-5)
  if (isElite && board.length > 0) {
    const archMeta = ELITE_ARCHETYPES[archetype];
    const sigilCount = safeWagon >= 4 && board.length >= 2 ? 2 : 1;
    const indices = board.map((_, idx) => idx);
    for (let k = 0; k < sigilCount && indices.length > 0; k++) {
      const pickIdx = Math.floor(rng() * indices.length);
      const boardIdx = indices.splice(pickIdx, 1)[0];
      board[boardIdx].sigil = archMeta.sigils[k % archMeta.sigils.length];
    }
  } else if (safeWagon >= 4 && board.length > 0 && rng() < 0.4) {
    const target = pickOne(board, rng);
    target.sigil = RELICS[target.id].defaultSigil;
  }

  const hp = isElite
    ? Math.round(88 + safeWagon * 42)
    : Math.round(68 + safeWagon * 34);

  const rewardObols = isElite
    ? 6 + safeWagon * 2
    : 3 + safeWagon;

  if (isElite) {
    const archMeta = ELITE_ARCHETYPES[archetype];
    return {
      name: archMeta.name,
      hp,
      rewardObols,
      intro: archMeta.intro,
      winQuote: archMeta.winQuote,
      isElite: true,
      archetype,
      board
    };
  }

  const romans = ['I', 'II', 'III', 'IV', 'V'];
  const commonName = pickOne(COMMON_NAMES, rng);
  return {
    name: `${commonName} · Vagão ${romans[safeWagon - 1]}`,
    hp,
    rewardObols,
    intro: `“${commonName} ergue a maleta no meio do corredor. Mostre que suas lembranças são mais fortes.”`,
    winQuote: '“O adversário recua para a neblina. O caminho pelo itinerário está livre.”',
    isElite: false,
    archetype: null,
    board
  };
}

