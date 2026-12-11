// Board & Stash placement, collision, swap, and merge-lookup logic

import { RELICS, BOARD_SLOTS, MAX_BOARD_WEIGHT, getRelicWeight } from './data.js';

export function getBoardWeight(board) {
  return (board || []).reduce((sum, entry) => sum + getRelicWeight(entry.instance?.id), 0);
}

export function findInstanceByUid(state, uid) {
  for (const e of state.board) {
    if (e.instance.uid === uid) return e.instance;
  }
  for (const s of state.stash) {
    if (s.uid === uid) return s;
  }
  return null;
}

export function removeInstanceEverywhere(state, uid) {
  state.board = state.board.filter((e) => e.instance.uid !== uid);
  state.stash = state.stash.filter((i) => i.uid !== uid);
}

export function findDuplicateRelic(state, relicId, tier, excludeUid = null) {
  if (tier >= 2) return null; // Ouro is max tier
  for (const entry of state.board) {
    if (entry.instance.uid !== excludeUid && entry.instance.id === relicId && entry.instance.tier === tier) {
      return { location: 'board', target: entry.instance };
    }
  }
  for (const inst of state.stash) {
    if (inst.uid !== excludeUid && inst.id === relicId && inst.tier === tier) {
      return { location: 'stash', target: inst };
    }
  }
  return null;
}

export function previewMergeTier(state, relicId, startTier) {
  let currTier = startTier;
  const usedUids = new Set();
  while (currTier < 2) {
    let found = null;
    for (const entry of state.board) {
      if (!usedUids.has(entry.instance.uid) && entry.instance.id === relicId && entry.instance.tier === currTier) {
        found = entry.instance;
        break;
      }
    }
    if (!found) {
      for (const inst of state.stash) {
        if (!usedUids.has(inst.uid) && inst.id === relicId && inst.tier === currTier) {
          found = inst;
          break;
        }
      }
    }
    if (!found) break;
    usedUids.add(found.uid);
    currTier += 1;
  }
  return currTier > startTier ? currTier : null;
}

export function getOverlappingBoardEntries(board, slot, size, ignoreUid = null) {
  const end = slot + size;
  return board.filter((entry) => {
    if (entry.instance.uid === ignoreUid) return false;
    const eStart = entry.slot;
    const eEnd = entry.slot + RELICS[entry.instance.id].size;
    return slot < eEnd && end > eStart;
  });
}

export function findFreeBoardSlot(board, size, preferredSlot = 0) {
  const candidates = [];
  for (let s = 0; s <= BOARD_SLOTS - size; s++) {
    if (getOverlappingBoardEntries(board, s, size).length === 0) {
      candidates.push(s);
    }
  }
  if (candidates.length === 0) return -1;
  candidates.sort((a, b) => Math.abs(a - preferredSlot) - Math.abs(b - preferredSlot) || a - b);
  return candidates[0];
}

export function placeOnBoard(state, instance, rawSlot) {
  const size = RELICS[instance.id].size;
  const slot = Math.max(0, Math.min(BOARD_SLOTS - size, rawSlot));
  if (slot < 0 || slot + size > BOARD_SLOTS) return { ok: false, reason: 'invalid_slot' };

  // Snapshot for atomic rollback if displaced items cannot fit
  const prevBoard = state.board.map((e) => ({ slot: e.slot, instance: e.instance }));
  const prevStash = [...state.stash];

  const originBoardEntry = state.board.find((e) => e.instance.uid === instance.uid);
  const originStashIdx = state.stash.findIndex((i) => i.uid === instance.uid);
  const overlaps = getOverlappingBoardEntries(state.board, slot, size, instance.uid);

  // Remove moving instance & displaced overlaps from current positions
  const displacedIds = new Set(overlaps.map((o) => o.instance.uid));
  displacedIds.add(instance.uid);

  state.board = state.board.filter((e) => !displacedIds.has(e.instance.uid));
  state.stash = state.stash.filter((i) => i.uid !== instance.uid);

  // Place moving instance at target slot
  state.board.push({ slot, instance });

  // Sort displaced items largest-first so 2/3-slot pieces claim contiguous spaces before 1-slot pieces
  const sortedOverlaps = [...overlaps].sort(
    (a, b) => RELICS[b.instance.id].size - RELICS[a.instance.id].size || a.slot - b.slot
  );

  let stashInsertUsed = false;
  for (const ov of sortedOverlaps) {
    const ovSize = RELICS[ov.instance.id].size;

    if (originBoardEntry) {
      // Board -> Board move: prefer swapping onto the freed board slot(s) first!
      const freeSlot = findFreeBoardSlot(state.board, ovSize, originBoardEntry.slot);
      if (freeSlot !== -1) {
        state.board.push({ slot: freeSlot, instance: ov.instance });
        continue;
      }
      if (state.stash.length < 6) {
        state.stash.push(ov.instance);
        continue;
      }
    } else if (originStashIdx !== -1) {
      // Stash -> Board move: swap first displaced piece directly into the vacated stash slot,
      // and spill any extra displaced pieces onto free board slots if stash reaches 6/6!
      if (state.stash.length < 6) {
        if (!stashInsertUsed) {
          const insertAt = Math.min(originStashIdx, state.stash.length);
          state.stash.splice(insertAt, 0, ov.instance);
          stashInsertUsed = true;
        } else {
          state.stash.push(ov.instance);
        }
        continue;
      }
      const freeSlot = findFreeBoardSlot(state.board, ovSize, ov.slot);
      if (freeSlot !== -1) {
        state.board.push({ slot: freeSlot, instance: ov.instance });
        continue;
      }
    } else {
      const freeSlot = findFreeBoardSlot(state.board, ovSize, ov.slot);
      if (freeSlot !== -1) {
        state.board.push({ slot: freeSlot, instance: ov.instance });
        continue;
      }
      if (state.stash.length < 6) {
        state.stash.push(ov.instance);
        continue;
      }
    }

    // Rollback cleanly if impossible
    state.board = prevBoard;
    state.stash = prevStash;
    return { ok: false, reason: 'no_space' };
  }

  if (getBoardWeight(state.board) > MAX_BOARD_WEIGHT) {
    state.board = prevBoard;
    state.stash = prevStash;
    return { ok: false, reason: 'over_weight' };
  }

  state.board.sort((a, b) => a.slot - b.slot);
  return { ok: true };
}

