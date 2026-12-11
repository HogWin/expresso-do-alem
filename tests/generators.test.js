import { describe, it, expect } from 'vitest';
import { generateWagonMap } from '../src/mapGenerator.js';
import { generateEnemyEncounter } from '../src/enemyGenerator.js';
import { RELICS, RELIC_LIST, MAX_BOARD_WEIGHT, getRelicWeight, getRelicRarity, RARITIES, rollWeightedShopRelics, UNIQUE_RELIC_IDS, getBossReactiveQuote } from '../src/data.js';
import { NARRATIVE_EVENTS, getEventById } from '../src/events.js';

describe('Procedural Generators — Map & Enemy Encounters', () => {
  it('generates valid reachable maps with no double shops and rest/forge before boss', () => {
    for (let i = 1; i <= 50; i++) {
      const wagon = ((i - 1) % 5) + 1;
      const map = generateWagonMap(wagon, i * 1337);
      const bossLayer = map.layers[map.rows - 1];
      expect(bossLayer.length).toBe(1);
      expect(map.nodes[bossLayer[0]].type).toBe('boss');

      // BFS reachability from layer 0
      const visited = new Set(map.layers[0]);
      const queue = [...map.layers[0]];
      while (queue.length > 0) {
        const id = queue.shift();
        for (const nextId of map.nodes[id].edges) {
          if (!visited.has(nextId)) {
            visited.add(nextId);
            queue.push(nextId);
          }
        }
      }
      expect(visited.size).toBe(Object.keys(map.nodes).length);

      // No dead ends and no shop -> shop edges
      for (const node of Object.values(map.nodes)) {
        if (node.row < map.rows - 1) {
          expect(node.edges.length).toBeGreaterThan(0);
        }
        if (node.type === 'shop') {
          for (const targetId of node.edges) {
            expect(map.nodes[targetId].type).not.toBe('shop');
          }
        }
      }

      // Penultimate layer has at least 1 rest or forge
      const penult = map.layers[map.rows - 2];
      expect(penult.some((id) => map.nodes[id].type === 'rest' || map.nodes[id].type === 'forge')).toBe(true);
    }
  });

  it('generates 100 enemy encounters across wagons 1..5 within 5 slots, no overlap, no cursed cards', () => {
    for (let i = 0; i < 100; i++) {
      const wagon = (i % 5) + 1;
      const isElite = i % 2 === 1;
      const enc = generateEnemyEncounter(wagon, isElite);
      const occupied = new Set();

      expect(enc.board.length).toBeGreaterThan(0);
      expect(enc.board.length).toBeLessThanOrEqual(5);
      let totalWeight = 0;
      for (const entry of enc.board) {
        const def = RELICS[entry.id];
        expect(def).toBeDefined();
        expect(def.cursed).toBeFalsy();
        totalWeight += getRelicWeight(def);
        expect(entry.slot).toBeGreaterThanOrEqual(0);
        expect(entry.slot + def.size).toBeLessThanOrEqual(5);
        for (let s = entry.slot; s < entry.slot + def.size; s++) {
          expect(occupied.has(s)).toBe(false);
          occupied.add(s);
        }
      }
      expect(totalWeight).toBeLessThanOrEqual(MAX_BOARD_WEIGHT);

      if (isElite) {
        expect(enc.board.some((e) => Boolean(e.sigil))).toBe(true);
      }
    }
  });

  it('includes all 6 playable archetypes across generated Elites', () => {
    const seen = new Set();
    let seed = 0.01;
    const rng = () => {
      seed = (seed + 0.137) % 1;
      return seed;
    };
    for (let i = 0; i < 60; i++) {
      const enc = generateEnemyEncounter((i % 5) + 1, true, rng);
      if (enc.archetype) seen.add(enc.archetype);
    }
    for (const arch of ['Chama', 'Miasma', 'Tempo', 'Armadura', 'Oculto', 'Relíquia']) {
      expect(seen.has(arch)).toBe(true);
    }
  });

  it('assigns valid rarities to all 30 relics and enforces shop weighting, uniqueness, and bad-luck protection', () => {
    for (const def of RELIC_LIST) {
      const rar = getRelicRarity(def);
      expect(RARITIES[rar]).toBeDefined();
    }

    // Shop excludes already-seen unique relics and never duplicates items
    const seenUniques = Array.from(UNIQUE_RELIC_IDS);
    const offers = rollWeightedShopRelics(5, 4, seenUniques);
    expect(offers.length).toBe(4);
    const ids = new Set(offers.map((d) => d.id));
    expect(ids.size).toBe(4);
    for (const def of offers) {
      expect(seenUniques.includes(def.id)).toBe(false);
    }
    // Bad-luck protection: at least 1 offensive & 1 sustain relic
    expect(offers.some((d) => d.stats?.damage || d.stats?.burn || d.stats?.poison)).toBe(true);
    expect(offers.some((d) => d.stats?.shield || d.stats?.heal)).toBe(true);
  });

  it('provides reactive boss story quotes and includes the 2 new cursed/rare narrative events', () => {
    const q1 = getBossReactiveQuote(1, [{ slot: 0, id: 'frasco_lagrimas', tier: 0 }]);
    expect(q1).not.toBeNull();
    expect(q1.relicId).toBe('frasco_lagrimas');

    const q5 = getBossReactiveQuote(5, [{ slot: 0, id: 'pacto_maquinista', tier: 0 }]);
    expect(q5).not.toBeNull();
    expect(q5.quote.length).toBeGreaterThan(10);

    expect(NARRATIVE_EVENTS.length).toBeGreaterThanOrEqual(8);
    expect(getEventById('confessionario_cinzas')).not.toBeNull();
    expect(getEventById('colecionador_1924')).not.toBeNull();
  });
});

