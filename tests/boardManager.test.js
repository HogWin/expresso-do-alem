import { describe, it, expect } from 'vitest';
import { createRelicInstance } from '../src/data.js';
import {
  placeOnBoard,
  previewMergeTier,
  findDuplicateRelic
} from '../src/boardManager.js';

describe('boardManager — Atomic Placement Rollback & Cascade Merge Preview', () => {
  it('rolls back atomically when board (5 slots) and stash (6 slots) are completely full', () => {
    // Fill all 5 board slots with 1-slot items + 6 stash items
    const state = {
      board: Array.from({ length: 5 }, (_, slot) => ({
        slot,
        instance: createRelicInstance('relogio_bolso', 0)
      })),
      stash: Array.from({ length: 6 }, () => createRelicInstance('isqueiro_latao', 0))
    };

    const snapshotBoardUids = state.board.map((e) => e.instance.uid);
    const snapshotStashUids = state.stash.map((i) => i.uid);

    // Trying to place a brand-new 2-slot item onto a completely full board+stash must fail and rollback
    const incoming = createRelicInstance('gramofone', 0);
    const res = placeOnBoard(state, incoming, 0);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('no_space');
    expect(state.board.map((e) => e.instance.uid)).toEqual(snapshotBoardUids);
    expect(state.stash.map((i) => i.uid)).toEqual(snapshotStashUids);
  });

  it('previews cascade merge Bronze + Bronze -> Prata + Prata -> Ouro', () => {
    const bronzeCopy = createRelicInstance('relogio_bolso', 0);
    const silverCopy = createRelicInstance('relogio_bolso', 1);
    const state = {
      board: [{ slot: 0, instance: bronzeCopy }],
      stash: [silverCopy]
    };

    const dup = findDuplicateRelic(state, 'relogio_bolso', 0);
    expect(dup).not.toBeNull();
    expect(dup.target.uid).toBe(bronzeCopy.uid);

    // Acquiring another Bronze cascades: Bronze + Bronze -> Prata, Prata + Prata -> Ouro (tier 2)
    const resultingTier = previewMergeTier(state, 'relogio_bolso', 0);
    expect(resultingTier).toBe(2);
  });

  it('enforces MAX_BOARD_WEIGHT (8) when placing heavy 1-slot relics', () => {
    const state = {
      board: [
        { slot: 0, instance: createRelicInstance('locomotiva_miniatura', 0) }, // weight 3
        { slot: 1, instance: createRelicInstance('bau_acorrentado', 0) },      // weight 3
        { slot: 2, instance: createRelicInstance('gramofone', 0) }             // weight 2 (total = 8)
      ],
      stash: []
    };

    // Board has free physical slots (3..7), but weight is already 8/8 -> must reject and rollback
    const extra = createRelicInstance('isqueiro_latao', 0); // weight 1
    const res = placeOnBoard(state, extra, 3);
    expect(res.ok).toBe(false);
    expect(res.reason).toBe('over_weight');
    expect(state.board.length).toBe(3);
  });
});

