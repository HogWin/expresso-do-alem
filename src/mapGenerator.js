// Procedural Wagon Map Generator (Inscryption-style Layered DAG with Mulberry32 PRNG)

export const MAP_NODE_TYPES = [
  'shop',
  'altar',
  'forge',
  'rest',
  'treasure',
  'pact',
  'duel',
  'elite',
  'event',
  'boss'
];

export const MAP_NODE_META = {
  shop: {
    type: 'shop',
    icon: '🧳',
    label: 'Mercador',
    desc: 'Carrinho de Bagagens — compre relíquias com Óbolos.'
  },
  altar: {
    type: 'altar',
    icon: '🜂',
    label: 'Altar',
    desc: 'Altar do Picotador — sacrifique uma peça para transferir seu Sigilo.'
  },
  forge: {
    type: 'forge',
    icon: '⚒',
    label: 'Polidor',
    desc: 'Polidor de Latão — aprimore uma relíquia para a próxima raridade.'
  },
  rest: {
    type: 'rest',
    icon: '☕',
    label: 'Chá',
    desc: 'Vagão-Restaurante — +30 Essência Máxima e +5 Óbolos.'
  },
  treasure: {
    type: 'treasure',
    icon: '🎁',
    label: 'Achados',
    desc: 'Achados & Perdidos — +1 Relíquia aleatória e +3 Óbolos.'
  },
  pact: {
    type: 'pact',
    icon: '🎟',
    label: 'Pacto',
    desc: 'Pacto do Bilhete — -1 marca por Relíquia Pesada (⚖3) Prata + 7 Óbolos.'
  },
  duel: {
    type: 'duel',
    icon: '⚔',
    label: 'Duelo',
    desc: 'Passageiro hostil bloqueando o corredor — vença para ganhar Óbolos.'
  },
  elite: {
    type: 'elite',
    icon: '☠',
    label: 'Elite',
    desc: 'Inimigo de arquétipo com Sigilos — alto risco, recompensa elevada + Relíquia extra!'
  },
  event: {
    type: 'event',
    icon: '❓',
    label: 'Mistério',
    desc: 'Encontro misterioso de risco e recompensa na névoa.'
  },
  boss: {
    type: 'boss',
    icon: '👑',
    label: 'Chefe',
    desc: 'Guardião do Vagão — vença para atravessar para o próximo vagão.'
  }
};

export function createMulberry32(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng(arr, rng) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickWeighted(entries, rng) {
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * total;
  for (const [val, w] of entries) {
    r -= w;
    if (r <= 0) return val;
  }
  return entries[entries.length - 1][0];
}

/**
 * Generates a 6-layer (row 0..5) non-chaotic DAG for `wagonNumber` (1..5).
 * Every node is guaranteed reachable from row 0 and leads to the single 'boss' node at row 5.
 */
export function generateWagonMap(wagonNumber, seed = Date.now()) {
  const safeSeed = (Math.floor(Number(seed)) >>> 0) || 1;
  const rng = createMulberry32(safeSeed);
  const rows = 6; // 0..4 + 5 (boss)

  // Determine layer widths: row 0 = 3, rows 1..4 = 2..4, row 5 = 1 (boss)
  const widths = [3];
  for (let r = 1; r < rows - 1; r++) {
    widths.push(2 + Math.floor(rng() * 3)); // 2, 3, or 4
  }
  widths.push(1);

  const layers = [];
  const nodes = {};

  for (let r = 0; r < rows; r++) {
    const layerIds = [];
    for (let c = 0; c < widths[r]; c++) {
      const id = `w${wagonNumber}_r${r}_c${c}`;
      layerIds.push(id);
      nodes[id] = {
        id,
        row: r,
        col: c,
        type: r === rows - 1 ? 'boss' : 'event',
        edges: [],
        visited: false
      };
    }
    layers.push(layerIds);
  }

  // Build monotonic, non-chaotic edges between consecutive layers
  for (let r = 0; r < rows - 1; r++) {
    const curr = layers[r];
    const next = layers[r + 1];
    const currLen = curr.length;
    const nextLen = next.length;

    if (nextLen === 1) {
      for (const id of curr) {
        nodes[id].edges.push(next[0]);
      }
      continue;
    }

    // Track incoming connections on `next` and monotonic ceiling to avoid messy crossings
    const inDegree = new Array(nextLen).fill(0);
    let maxAssignedIdx = 0;

    for (let i = 0; i < currLen; i++) {
      const ideal = Math.round((i / Math.max(1, currLen - 1)) * (nextLen - 1));
      const primaryIdx = Math.max(maxAssignedIdx, Math.min(nextLen - 1, ideal));
      nodes[curr[i]].edges.push(next[primaryIdx]);
      inDegree[primaryIdx]++;
      maxAssignedIdx = primaryIdx;

      // Optional second branch to an adjacent target without crossing previous primary
      if (rng() < 0.48) {
        const altCandidates = [];
        if (primaryIdx + 1 < nextLen) altCandidates.push(primaryIdx + 1);
        if (primaryIdx - 1 >= 0 && i > 0) altCandidates.push(primaryIdx - 1);
        if (altCandidates.length > 0) {
          const altIdx = altCandidates[Math.floor(rng() * altCandidates.length)];
          if (!nodes[curr[i]].edges.includes(next[altIdx])) {
            nodes[curr[i]].edges.push(next[altIdx]);
            inDegree[altIdx]++;
          }
        }
      }
    }

    // Guarantee every node in `next` has at least 1 incoming edge (no orphan nodes)
    for (let j = 0; j < nextLen; j++) {
      if (inDegree[j] === 0) {
        const idealParent = Math.round((j / Math.max(1, nextLen - 1)) * (currLen - 1));
        const parentId = curr[Math.max(0, Math.min(currLen - 1, idealParent))];
        if (!nodes[parentId].edges.includes(next[j])) {
          nodes[parentId].edges.push(next[j]);
          inDegree[j]++;
        }
      }
    }

    // Sort edges by column for tidy visual rendering
    for (const id of curr) {
      nodes[id].edges.sort((a, b) => nodes[a].col - nodes[b].col);
    }
  }

  // Assign node types with distribution rules
  // Row 0: balanced opening choices (shop, treasure, duel)
  const openingTypes = shuffleWithRng(['shop', 'treasure', 'duel'], rng);
  layers[0].forEach((id, idx) => {
    nodes[id].type = openingTypes[idx % openingTypes.length];
  });

  // Intermediate rows (1..4)
  let pactCount = 0;
  let eliteCount = 0;
  for (let r = 1; r < rows - 1; r++) {
    const isPenultimate = r === rows - 2;
    const allowElite = r >= 2 && !isPenultimate && eliteCount < 2;
    const weights = isPenultimate
      ? [
          ['rest', 26],
          ['forge', 26],
          ['altar', 18],
          ['shop', 14],
          ['event', 10],
          ['duel', 6]
        ]
      : [
          ['duel', 22],
          ['elite', allowElite ? 16 : 0],
          ['event', 20],
          ['shop', 14],
          ['altar', 13],
          ['forge', 11],
          ['treasure', 8],
          ['rest', 7],
          ['pact', pactCount < 1 ? 7 : 0]
        ];

    for (const id of layers[r]) {
      const picked = pickWeighted(weights, rng);
      if (picked === 'pact') pactCount++;
      if (picked === 'elite') eliteCount++;
      nodes[id].type = picked;
    }

    // Guarantee at least 1 'rest' or 'forge' on the penultimate layer before 'boss'
    if (isPenultimate) {
      const hasPrep = layers[r].some((id) => nodes[id].type === 'rest' || nodes[id].type === 'forge');
      if (!hasPrep) {
        const pickId = layers[r][Math.floor(rng() * layers[r].length)];
        nodes[pickId].type = rng() < 0.5 ? 'rest' : 'forge';
      }
    }
  }

  // Guarantee at least 1 'elite' node in the middle of the wagon (row 2 or 3)
  if (eliteCount === 0 && rows >= 5) {
    const eliteRow = rng() < 0.5 ? 2 : 3;
    const candidateIds = layers[eliteRow].filter((id) => nodes[id].type !== 'shop');
    const chosenId = (candidateIds.length > 0 ? candidateIds : layers[eliteRow])[
      Math.floor(rng() * (candidateIds.length > 0 ? candidateIds.length : layers[eliteRow].length))
    ];
    nodes[chosenId].type = 'elite';
  }

  // Enforce rule: never two directly connected 'shop' nodes
  const shopFallbacks = ['event', 'duel', 'altar', 'forge'];
  for (let r = 0; r < rows - 2; r++) {
    for (const id of layers[r]) {
      const u = nodes[id];
      if (u.type !== 'shop') continue;
      for (const targetId of u.edges) {
        const v = nodes[targetId];
        if (v.type === 'shop') {
          v.type = shopFallbacks[Math.floor(rng() * shopFallbacks.length)];
        }
      }
    }
  }

  // Re-verify penultimate layer prep rule in case anti-shop pass touched nothing relevant
  const penultIds = layers[rows - 2];
  if (!penultIds.some((id) => nodes[id].type === 'rest' || nodes[id].type === 'forge')) {
    nodes[penultIds[0]].type = 'rest';
  }

  return {
    wagon: wagonNumber,
    seed: safeSeed,
    rows,
    layers,
    nodes
  };
}

/**
 * Returns the array of node IDs the player can click next.
 * If `currentNodeId` is null, all nodes on layer 0 are reachable.
 */
export function getReachableNodeIds(wagonMap, currentNodeId) {
  if (!wagonMap || !Array.isArray(wagonMap.layers) || wagonMap.layers.length === 0) {
    return [];
  }
  if (!currentNodeId) {
    return [...wagonMap.layers[0]];
  }
  const curr = wagonMap.nodes?.[currentNodeId];
  if (!curr || !Array.isArray(curr.edges)) return [];
  return [...curr.edges];
}
