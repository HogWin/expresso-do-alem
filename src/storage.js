// Pure localStorage persistence & validation for Expresso do Além (v1 -> v2 migration)

import { RELICS, SIGILS, BOARD_SLOTS } from './data.js';
import { MAP_NODE_TYPES } from './mapGenerator.js';
import { getEventById } from './events.js';
import { getWagonModifierById } from './wagonModifiers.js';

export const SAVE_STORAGE_KEY = 'expresso_do_alem_save_v1';

const VALID_MAP_NODE_TYPES = new Set(MAP_NODE_TYPES);
const VALID_DUEL_MODES = new Set(['duel', 'elite', 'boss']);

function isValidWagonMap(wagonMap) {
  if (!wagonMap || typeof wagonMap !== 'object') return false;
  if (!Number.isInteger(wagonMap.wagon) || wagonMap.wagon < 1 || wagonMap.wagon > 5) return false;
  if (!Number.isInteger(wagonMap.rows) || wagonMap.rows < 2 || wagonMap.rows > 10) return false;
  if (!Array.isArray(wagonMap.layers) || wagonMap.layers.length !== wagonMap.rows) return false;
  if (!wagonMap.nodes || typeof wagonMap.nodes !== 'object') return false;

  const allIds = new Set();
  for (let r = 0; r < wagonMap.layers.length; r++) {
    const layer = wagonMap.layers[r];
    if (!Array.isArray(layer) || layer.length === 0) return false;
    for (const id of layer) {
      if (typeof id !== 'string' || !wagonMap.nodes[id]) return false;
      allIds.add(id);
    }
  }

  for (const id of allIds) {
    const node = wagonMap.nodes[id];
    if (!node || node.id !== id) return false;
    if (!Number.isInteger(node.row) || !Number.isInteger(node.col)) return false;
    if (!VALID_MAP_NODE_TYPES.has(node.type)) return false;
    if (typeof node.visited !== 'boolean') return false;
    if (!Array.isArray(node.edges)) return false;
    for (const targetId of node.edges) {
      if (typeof targetId !== 'string' || !allIds.has(targetId)) return false;
    }
  }

  return true;
}

function isValidEnemyDef(enemy) {
  if (!enemy || typeof enemy !== 'object') return false;
  if (typeof enemy.name !== 'string' || !enemy.name.length) return false;
  if (typeof enemy.hp !== 'number' || enemy.hp <= 0) return false;
  if (typeof enemy.rewardObols !== 'number' || enemy.rewardObols < 0) return false;
  if (!Array.isArray(enemy.board) || enemy.board.length === 0) return false;

  const occupied = new Set();
  for (const entry of enemy.board) {
    if (!entry || typeof entry !== 'object') return false;
    const def = RELICS[entry.id];
    if (!def) return false;
    if (!Number.isInteger(entry.slot) || entry.slot < 0 || entry.slot >= BOARD_SLOTS) return false;
    if (entry.slot + def.size > BOARD_SLOTS) return false;
    if (!Number.isInteger(entry.tier) || entry.tier < 0 || entry.tier > 2) return false;
    if (entry.sigil !== null && entry.sigil !== undefined && !(typeof entry.sigil === 'string' && SIGILS[entry.sigil])) {
      return false;
    }
    for (let s = entry.slot; s < entry.slot + def.size; s++) {
      if (occupied.has(s)) return false;
      occupied.add(s);
    }
  }
  return true;
}

export function saveRunState(state) {
  if (!state || state.phase === 'title' || state.phase === 'gameover') return;
  try {
    const persistedPhase = state.phase === 'combat' ? 'duel_prep' : state.phase;
    const payload = {
      version: 2,
      savedAt: Date.now(),
      phase: persistedPhase,
      wagon: state.wagon,
      hour: state.hour,
      obols: state.obols,
      ticketNotches: state.ticketNotches,
      maxTicketNotches: state.maxTicketNotches,
      maxHp: state.maxHp,
      combatSpeed: state.combatSpeed,
      board: state.board.map((e) => ({
        slot: e.slot,
        instance: { ...e.instance }
      })),
      stash: state.stash.map((inst) => ({ ...inst })),
      altarSacrificeUid: persistedPhase === 'altar' ? state.altarSacrificeUid : null,
      starterChoices: persistedPhase === 'starter' ? state.starterChoices : null,
      shopOffers: persistedPhase === 'shop' ? state.shopOffers : null,
      corridorSafeUnlocked: Boolean(state.corridorSafeUnlocked),
      wagonMap: state.wagonMap || null,
      currentNodeId: state.currentNodeId || null,
      mapSeed: state.mapSeed ?? null,
      activeDuelMode: VALID_DUEL_MODES.has(state.activeDuelMode) ? state.activeDuelMode : 'boss',
      seenEvents: Array.isArray(state.seenEvents) ? [...state.seenEvents] : [],
      seenUniqueRelics: Array.isArray(state.seenUniqueRelics) ? [...state.seenUniqueRelics] : [],
      wagonModifier: state.wagonModifier || null,
      currentEnemy: persistedPhase === 'duel_prep' ? (state.currentEnemy || null) : null,
      activeEventId: persistedPhase === 'event' ? (state.activeEventId || null) : null,
      corridorFlags: state.corridorFlags ? { ...state.corridorFlags } : null,
      nextDuelBuff: state.nextDuelBuff ? { ...state.nextDuelBuff } : null
    };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode restrictions gracefully
  }
}

export function loadSavedRun() {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (
      !data ||
      (data.version !== 1 && data.version !== 2) ||
      !Array.isArray(data.board) ||
      !Array.isArray(data.stash)
    ) {
      return null;
    }
    if (data.ticketNotches <= 0 || data.wagon < 1 || data.wagon > 5) {
      return null;
    }

    const isValidInstance = (inst) => {
      if (!inst || typeof inst !== 'object') return false;
      if (!RELICS[inst.id]) return false;
      if (!Number.isInteger(inst.tier) || inst.tier < 0 || inst.tier > 2) return false;
      if (inst.sigil !== null && !(typeof inst.sigil === 'string' && SIGILS[inst.sigil])) return false;
      return true;
    };

    const occupiedSlots = new Set();
    for (const entry of data.board) {
      if (!entry || !isValidInstance(entry.instance)) return null;
      const size = RELICS[entry.instance.id].size;
      if (!Number.isInteger(entry.slot) || entry.slot < 0 || entry.slot >= BOARD_SLOTS) return null;
      if (entry.slot + size > BOARD_SLOTS) return null;
      for (let s = entry.slot; s < entry.slot + size; s++) {
        if (occupiedSlots.has(s)) return null;
        occupiedSlots.add(s);
      }
    }
    for (const inst of data.stash) {
      if (!isValidInstance(inst)) return null;
    }
    if (data.starterChoices !== null && data.starterChoices !== undefined) {
      if (!Array.isArray(data.starterChoices)) return null;
      for (const inst of data.starterChoices) {
        if (!isValidInstance(inst)) return null;
      }
    }
    if (data.shopOffers !== null && data.shopOffers !== undefined) {
      if (!Array.isArray(data.shopOffers)) return null;
      for (const offer of data.shopOffers) {
        if (!offer || !isValidInstance(offer.inst)) return null;
      }
    }

    // Migrate v1 saves safely
    if (data.version === 1) {
      return {
        ...data,
        version: 2,
        wagonMap: null,
        currentNodeId: null,
        mapSeed: null,
        activeDuelMode: 'boss',
        seenEvents: [],
        wagonModifier: null,
        currentEnemy: null,
        activeEventId: null
      };
    }

    // Validate v2 map & Phase 4 fields
    if (data.wagonMap !== null && data.wagonMap !== undefined) {
      if (!isValidWagonMap(data.wagonMap)) return null;
      if (data.currentNodeId !== null && data.currentNodeId !== undefined) {
        if (typeof data.currentNodeId !== 'string' || !data.wagonMap.nodes[data.currentNodeId]) {
          return null;
        }
      }
    } else if (data.currentNodeId !== null && data.currentNodeId !== undefined) {
      return null;
    }

    if (data.seenEvents !== undefined && data.seenEvents !== null) {
      if (!Array.isArray(data.seenEvents) || !data.seenEvents.every((id) => typeof id === 'string')) {
        return null;
      }
    }
    if (data.seenUniqueRelics !== undefined && data.seenUniqueRelics !== null) {
      if (!Array.isArray(data.seenUniqueRelics) || !data.seenUniqueRelics.every((id) => typeof id === 'string')) {
        return null;
      }
    }
    if (data.wagonModifier !== undefined && data.wagonModifier !== null) {
      if (typeof data.wagonModifier !== 'string' || !getWagonModifierById(data.wagonModifier)) {
        return null;
      }
    }
    if (data.currentEnemy !== undefined && data.currentEnemy !== null) {
      if (!isValidEnemyDef(data.currentEnemy)) return null;
    }
    if (data.activeEventId !== undefined && data.activeEventId !== null) {
      if (typeof data.activeEventId !== 'string' || !getEventById(data.activeEventId)) {
        return null;
      }
    }
    if (data.corridorFlags !== undefined && data.corridorFlags !== null && typeof data.corridorFlags !== 'object') {
      return null;
    }
    if (data.nextDuelBuff !== undefined && data.nextDuelBuff !== null && typeof data.nextDuelBuff !== 'object') {
      return null;
    }

    return data;
  } catch {
    return null;
  }
}

export function clearSavedRun() {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
