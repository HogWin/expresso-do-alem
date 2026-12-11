// Relics, Sigils, Passengers, and Events for Expresso do Além

export const TIERS = ['Bronze', 'Prata', 'Ouro'];
export const BOARD_SLOTS = 5;
export const MAX_BOARD_WEIGHT = 8;

export const RARITIES = {
  common:   { id: 'common',   label: 'Comum',      color: '#c9b89c' },
  uncommon: { id: 'uncommon', label: 'Incomum',    color: '#7dd3fc' },
  rare:     { id: 'rare',     label: 'Rara',       color: '#c084fc' },
  unique:   { id: 'unique',   label: 'Única',      color: '#fbbf24' },
  cursed:   { id: 'cursed',   label: 'Amaldiçoada', color: '#f472b6' }
};

export const UNIQUE_RELIC_IDS = new Set([
  'locomotiva_miniatura',
  'relogio_carrilhao',
  'orgao_tubos',
  'vitrola_imperial',
  'pacto_maquinista'
]);

export function getRelicWeight(defOrId) {
  const def = typeof defOrId === 'string' ? RELICS[defOrId] : defOrId;
  return def?.weight || 1;
}

export function getRelicRarity(defOrId) {
  const def = typeof defOrId === 'string' ? RELICS[defOrId] : defOrId;
  if (!def) return 'common';
  if (def.rarity && RARITIES[def.rarity]) return def.rarity;
  if (def.cursed) return 'cursed';
  if (UNIQUE_RELIC_IDS.has(def.id)) return 'unique';
  const w = def.weight || 1;
  if (w >= 3 || (def.cost || 0) >= 8) return 'rare';
  if (w === 2 || (def.cost || 0) >= 5) return 'uncommon';
  return 'common';
}

export function getRelicRarityMeta(defOrId) {
  return RARITIES[getRelicRarity(defOrId)] || RARITIES.common;
}

const SHOP_RARITY_WEIGHTS_BY_WAGON = {
  1: { common: 60, uncommon: 34, rare: 6,  unique: 0  },
  2: { common: 38, uncommon: 42, rare: 16, unique: 4  },
  3: { common: 22, uncommon: 38, rare: 28, unique: 12 },
  4: { common: 14, uncommon: 30, rare: 36, unique: 20 },
  5: { common: 10, uncommon: 24, rare: 38, unique: 28 }
};

export function rollWeightedShopRelics(wagon = 1, count = 4, seenUniqueRelics = [], rng = Math.random) {
  const safeWagon = Math.max(1, Math.min(5, Math.floor(wagon || 1)));
  const weights = SHOP_RARITY_WEIGHTS_BY_WAGON[safeWagon] || SHOP_RARITY_WEIGHTS_BY_WAGON[1];
  const seenSet = new Set(Array.isArray(seenUniqueRelics) ? seenUniqueRelics : []);

  const pool = SHOP_RELIC_LIST.filter((def) => {
    const rar = getRelicRarity(def);
    if (rar === 'unique' && seenSet.has(def.id)) return false;
    return true;
  });

  const picked = [];
  const pickedIds = new Set();

  const pickWeightedFrom = (candidates) => {
    if (candidates.length === 0) return null;
    let totalW = 0;
    const weighted = candidates.map((def) => {
      const rar = getRelicRarity(def);
      const w = Math.max(1, weights[rar] ?? 10);
      totalW += w;
      return { def, w };
    });
    let roll = rng() * totalW;
    for (const entry of weighted) {
      roll -= entry.w;
      if (roll <= 0) return entry.def;
    }
    return weighted[weighted.length - 1].def;
  };

  while (picked.length < count) {
    const remaining = pool.filter((d) => !pickedIds.has(d.id));
    if (remaining.length === 0) break;
    const chosen = pickWeightedFrom(remaining);
    if (!chosen) break;
    picked.push(chosen);
    pickedIds.add(chosen.id);
  }

  // Bad-luck protection: guarantee at least 1 offensive AND 1 sustain/shield relic when count >= 2
  const isOffensive = (d) => Boolean(d.stats?.damage || d.stats?.burn || d.stats?.poison);
  const isSustain = (d) => Boolean(d.stats?.shield || d.stats?.heal);

  if (picked.length >= 2 && !picked.some(isOffensive)) {
    const offCandidates = pool.filter((d) => !pickedIds.has(d.id) && isOffensive(d));
    const rep = pickWeightedFrom(offCandidates);
    if (rep) {
      pickedIds.delete(picked[picked.length - 1].id);
      picked[picked.length - 1] = rep;
      pickedIds.add(rep.id);
    }
  }

  if (picked.length >= 3 && !picked.some(isSustain)) {
    const susCandidates = pool.filter((d) => !pickedIds.has(d.id) && isSustain(d));
    const rep = pickWeightedFrom(susCandidates);
    if (rep) {
      const replaceIdx = picked.findIndex((d, idx) => idx > 0 && !isSustain(d) && (picked.filter(isOffensive).length > 1 || !isOffensive(d)));
      const idx = replaceIdx >= 0 ? replaceIdx : picked.length - 1;
      pickedIds.delete(picked[idx].id);
      picked[idx] = rep;
      pickedIds.add(rep.id);
    }
  }

  return picked;
}

export const SIGILS = {
  pressa: {
    id: 'pressa',
    name: 'Sigilo da Engrenagem',
    glyph: '⚙',
    color: '#ffe066',
    desc: 'Ao ativar, concede 1.6s de Pressa ao vizinho da direita.'
  },
  brasa: {
    id: 'brasa',
    name: 'Sigilo da Brasa',
    glyph: '🜂',
    color: '#ff7b39',
    desc: 'Ao ativar, aplica +4 Chama Espiritual ao oponente.'
  },
  geada: {
    id: 'geada',
    name: 'Sigilo do Inverno',
    glyph: '❄',
    color: '#6fd6ff',
    desc: 'Na 1ª ativação do duelo, Congela um item inimigo por 2.0s.'
  },
  dreno: {
    id: 'dreno',
    name: 'Sigilo Sanguessuga',
    glyph: '🩸',
    color: '#ff6b8b',
    desc: 'Ao ativar, restaura +9 da sua Essência.'
  },
  eco: {
    id: 'eco',
    name: 'Sigilo do Eco',
    glyph: '👁',
    color: '#d8b4fe',
    desc: 'Dispara +1 vez adicional (Multicast) ao ativar!'
  },
  bastiao: {
    id: 'bastiao',
    name: 'Sigilo do Bastião',
    glyph: '🛡',
    color: '#9ec5fe',
    desc: 'Ao ativar, concede +14 de Escudo.'
  },
  sobrecarga: {
    id: 'sobrecarga',
    name: 'Sigilo da Sobrecarga',
    glyph: '⚡',
    color: '#ff9f1c',
    desc: 'Reduz o cooldown base em 15%, mas causa 4 de dano à sua Essência ao ativar.'
  },
  espelho: {
    id: 'espelho',
    name: 'Sigilo do Espelho',
    glyph: '◈',
    color: '#72efdd',
    desc: 'Ao ativar, causa 50% do Escudo ganho por esta peça como Dano ao oponente.'
  },
  sifao: {
    id: 'sifao',
    name: 'Sigilo do Sifão',
    glyph: '🌀',
    color: '#c77dff',
    desc: 'Ao ativar, drena 0.6s de carga de um item inimigo e carrega seu vizinho da direita em +0.6s.'
  }
};

export const TAG_SYNERGIES = {
  Tempo: {
    tag: 'Tempo',
    icon: '⏱',
    color: '#ffe066',
    tiers: [
      { min: 2, label: '2+', desc: 'Itens de Tempo começam o duelo com 1.2s de Pressa.', startHaste: 1.2 },
      { min: 3, label: '3+', desc: 'Itens de Tempo começam o duelo com 2.5s de Pressa.', startHaste: 2.5 }
    ]
  },
  Chama: {
    tag: 'Chama',
    icon: '🔥',
    color: '#ff8c42',
    tiers: [
      { min: 2, label: '2+', desc: 'Toda aplicação de Chama no inimigo causa +1 acúmulo extra.', extraBurn: 1 },
      { min: 3, label: '3+', desc: 'Toda aplicação de Chama no inimigo causa +2 acúmulos extras.', extraBurn: 2 }
    ]
  },
  Miasma: {
    tag: 'Miasma',
    icon: '☠',
    color: '#5ce08b',
    tiers: [
      { min: 2, label: '2+', desc: 'No início do duelo, oponente começa com +3 de Miasma.', enemyStartPoison: 3 },
      { min: 3, label: '3+', desc: 'No início do duelo, oponente começa com +7 de Miasma.', enemyStartPoison: 7 }
    ]
  },
  Armadura: {
    tag: 'Armadura',
    icon: '🛡',
    color: '#9ec5fe',
    tiers: [
      { min: 2, label: '2+', desc: 'Começa o duelo com +18 de Escudo.', startShield: 18 },
      { min: 3, label: '3+', desc: 'Começa o duelo com +38 de Escudo.', startShield: 38 }
    ]
  },
  Oculto: {
    tag: 'Oculto',
    icon: '👁',
    color: '#c77dff',
    tiers: [
      { min: 2, label: '2+', desc: 'Cada ativação de item Oculto dá +2 Poder bônus a si mesmo.', occultGrow: 2 },
      { min: 3, label: '3+', desc: 'Cada ativação de item Oculto dá +4 Poder bônus a si mesmo.', occultGrow: 4 }
    ]
  },
  Relíquia: {
    tag: 'Relíquia',
    icon: '✦',
    color: '#f5d88c',
    tiers: [
      { min: 2, label: '2+', desc: '+3 Poder inicial em Relíquias e +2 Óbolos extras ao vencer.', relicStartPower: 3, winObolsBonus: 2 },
      { min: 3, label: '3+', desc: '+7 Poder inicial em Relíquias e +4 Óbolos extras ao vencer.', relicStartPower: 7, winObolsBonus: 4 }
    ]
  }
};

export const RELICS = {
  // === 1-SLOT (PEQUENO) ===
  relogio_bolso: {
    id: 'relogio_bolso',
    name: 'Relógio Parado',
    size: 1,

    weight: 1,
    tag: 'Tempo',
    cooldown: 3.0,
    cost: 4,
    model: 'watch',
    accent: '#f6d365',
    defaultSigil: 'pressa',
    stats: {
      shield: [8, 15, 26],
      hasteAdj: [1.5, 2.2, 3.0]
    },
    describe(t) {
      const s = this.stats;
      return `Ganha ${s.shield[t]} de Escudo e concede ${s.hasteAdj[t]}s de Pressa aos itens adjacentes.`;
    }
  },
  isqueiro_latao: {
    id: 'isqueiro_latao',
    name: 'Isqueiro de Latão',
    size: 1,

    weight: 1,
    tag: 'Chama',
    cooldown: 2.8,
    cost: 4,
    model: 'lighter',
    accent: '#ff7b39',
    defaultSigil: 'brasa',
    stats: {
      burn: [4, 7, 12],
      chargeRight: [0.5, 0.8, 1.2]
    },
    describe(t) {
      const s = this.stats;
      return `Aplica ${s.burn[t]} de Chama. Carrega o item vizinho da direita em ${s.chargeRight[t]}s.`;
    }
  },
  frasco_lagrimas: {
    id: 'frasco_lagrimas',
    name: 'Frasco de Lágrimas',
    size: 1,

    weight: 1,
    tag: 'Miasma',
    cooldown: 3.2,
    cost: 4,
    model: 'vial',
    accent: '#5ce08b',
    defaultSigil: 'dreno',
    stats: {
      poison: [4, 7, 11],
      heal: [7, 13, 22]
    },
    describe(t) {
      const s = this.stats;
      return `Aplica ${s.poison[t]} de Miasma (ignora Escudo) e cura ${s.heal[t]} de Essência.`;
    }
  },
  chave_quarto13: {
    id: 'chave_quarto13',
    name: 'Chave da Cabine 13',
    size: 1,

    weight: 1,
    tag: 'Oculto',
    cooldown: 2.5,
    cost: 4,
    model: 'key',
    accent: '#c77dff',
    defaultSigil: 'eco',
    stats: {
      damage: [9, 15, 25],
      growOnAdj: [3, 6, 10]
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} de Dano. Ganha +${s.growOnAdj[t]} de Dano neste duelo sempre que um vizinho ativa.`;
    }
  },
  apito_condutor: {
    id: 'apito_condutor',
    name: 'Apito de Prata',
    size: 1,

    weight: 1,
    tag: 'Tempo',
    cooldown: 4.5,
    cost: 5,
    model: 'whistle',
    accent: '#6fd6ff',
    defaultSigil: 'geada',
    stats: {
      damage: [8, 14, 24],
      freezeDur: [1.3, 1.9, 2.7]
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} de Dano e Congela um item inimigo aleatório por ${s.freezeDur[t]}s.`;
    }
  },
  campainha_hotel: {
    id: 'campainha_hotel',
    name: 'Sineta de Embarque',
    size: 1,

    weight: 1,
    tag: 'Relíquia',
    cooldown: 2.3,
    cost: 4,
    model: 'bell',
    accent: '#f5d88c',
    defaultSigil: 'pressa',
    stats: {
      damage: [7, 12, 20],
      multicastIfTagAdj: { tag: 'Tempo', casts: 2 }
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} de Dano. Se tiver um item de Tempo adjacente, dispara ${s.multicastIfTagAdj.casts} vezes!`;
    }
  },
  bilhete_dourado: {
    id: 'bilhete_dourado',
    name: 'Selo de Passagem',
    size: 1,

    weight: 1,
    tag: 'Armadura',
    cooldown: 3.3,
    cost: 4,
    model: 'coin',
    accent: '#ffd166',
    defaultSigil: 'bastiao',
    stats: {
      shield: [12, 20, 34],
      damage: [6, 11, 18],
      winObols: [1, 1, 2]
    },
    describe(t) {
      const s = this.stats;
      return `Ganha ${s.shield[t]} de Escudo e causa ${s.damage[t]} de Dano. Concede +${s.winObols[t]} Óbolo(s) ao vencer.`;
    }
  },
  bussola_quebrada: {
    id: 'bussola_quebrada',
    name: 'Bússola de Agrimensor',
    size: 1,

    weight: 1,
    tag: 'Relíquia',
    cooldown: 2.4,
    cost: 4,
    model: 'compass',
    accent: '#f5d88c',
    defaultSigil: 'pressa',
    stats: {
      damage: [6, 11, 18],
      hasteAdjByTag: { tag: 'Relíquia', duration: [1.4, 2.0, 2.8] }
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} de Dano e dá ${s.hasteAdjByTag.duration[t]}s de Pressa a vizinhos de Relíquia.`;
    }
  },
  lamina_latao: {
    id: 'lamina_latao',
    name: 'Lâmina de Latão',
    size: 1,

    weight: 1,
    tag: 'Oculto',
    cooldown: 1.9,
    cost: 5,
    model: 'blade',
    accent: '#ff5d8f',
    defaultSigil: 'dreno',
    stats: {
      damage: [15, 25, 40],
      selfDamage: [5, 7, 10],
      edgeBonus: { damage: [5, 9, 15] }
    },
    describe(t) {
      const s = this.stats;
      return `[Borda] +${s.edgeBonus.damage[t]} Dano nos extremos. Causa ${s.damage[t]} Dano. [Custo] -${s.selfDamage[t]} Essência.`;
    }
  },

  // === 2-SLOT (MÉDIO) ===
  gramofone: {
    id: 'gramofone',
    name: 'Gramofone Espectral',
    size: 1,

    weight: 2,
    tag: 'Miasma',
    cooldown: 4.1,
    cost: 6,
    model: 'gramophone',
    accent: '#5ce08b',
    defaultSigil: 'pressa',
    stats: {
      poison: [6, 10, 16],
      shield: [14, 24, 38],
      hasteAdj: [1.8, 2.4, 3.2]
    },
    describe(t) {
      const s = this.stats;
      return `Aplica ${s.poison[t]} de Miasma, ganha ${s.shield[t]} de Escudo e dá ${s.hasteAdj[t]}s de Pressa aos vizinhos.`;
    }
  },
  lanterna_neblina: {
    id: 'lanterna_neblina',
    name: 'Lanterna de Neblina',
    size: 1,

    weight: 2,
    tag: 'Chama',
    cooldown: 3.8,
    cost: 6,
    model: 'lantern',
    accent: '#ff8c42',
    defaultSigil: 'brasa',
    stats: {
      burn: [7, 12, 19],
      bonusBurnDmg: [15, 26, 42]
    },
    describe(t) {
      const s = this.stats;
      return `Aplica ${s.burn[t]} de Chama. Se o inimigo já estiver ardendo, causa ${s.bonusBurnDmg[t]} de Dano extra!`;
    }
  },
  mala_diplomatica: {
    id: 'mala_diplomatica',
    name: 'Mala Diplomática',
    size: 1,

    weight: 2,
    tag: 'Armadura',
    cooldown: 3.9,
    cost: 6,
    model: 'suitcase',
    accent: '#9ec5fe',
    defaultSigil: 'bastiao',
    stats: {
      shield: [22, 36, 58],
      shieldSlamPct: [0.55, 0.8, 1.1]
    },
    describe(t) {
      const s = this.stats;
      return `Ganha ${s.shield[t]} de Escudo e causa Dano igual a ${Math.round(s.shieldSlamPct[t] * 100)}% do seu Escudo atual!`;
    }
  },
  picotador_almas: {
    id: 'picotador_almas',
    name: 'Alicate de Almas',
    size: 1,

    weight: 2,
    tag: 'Oculto',
    cooldown: 3.5,
    cost: 6,
    model: 'pliers',
    accent: '#ff5d8f',
    defaultSigil: 'dreno',
    stats: {
      damage: [19, 31, 50],
      heal: [9, 16, 26]
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} de Dano e drena ${s.heal[t]} de Essência para você.`;
    }
  },
  candelabro_veludo: {
    id: 'candelabro_veludo',
    name: 'Candelabro Carmesim',
    size: 1,

    weight: 2,
    tag: 'Chama',
    cooldown: 4.4,
    cost: 7,
    model: 'candelabra',
    accent: '#ff6b35',
    defaultSigil: 'eco',
    stats: {
      burn: [4, 7, 11],
      multicast: 2,
      buffNeighbors: [2, 4, 7]
    },
    describe(t) {
      const s = this.stats;
      return `Dispara ${s.multicast}x aplicando ${s.burn[t]} de Chama e aumenta o poder dos vizinhos em +${s.buffNeighbors[t]} neste duelo.`;
    }
  },
  espelho_trincado: {
    id: 'espelho_trincado',
    name: 'Espelho de Camarim',
    size: 1,

    weight: 2,
    tag: 'Tempo',
    cooldown: 4.9,
    cost: 7,
    model: 'mirror',
    accent: '#6fd6ff',
    defaultSigil: 'geada',
    stats: {
      freezeTargets: [1, 1, 2],
      freezeDur: [1.8, 2.5, 3.0],
      chargeAdj: [0.9, 1.4, 2.0]
    },
    describe(t) {
      const s = this.stats;
      return `Congela ${s.freezeTargets[t]} item(ns) inimigo(s) por ${s.freezeDur[t]}s e carrega os vizinhos em ${s.chargeAdj[t]}s.`;
    }
  },
  caixinha_musica: {
    id: 'caixinha_musica',
    name: 'Caixinha de Música',
    size: 1,

    weight: 2,
    tag: 'Relíquia',
    cooldown: 3.7,
    cost: 6,
    model: 'musicbox',
    accent: '#f5d88c',
    defaultSigil: 'dreno',
    stats: {
      heal: [10, 17, 28],
      shield: [12, 20, 32],
      buffAdjByTag: { tag: 'Relíquia', power: [3, 5, 9] }
    },
    describe(t) {
      const s = this.stats;
      return `Cura ${s.heal[t]}, ganha ${s.shield[t]} Escudo e dá +${s.buffAdjByTag.power[t]} de Poder a vizinhos de Relíquia.`;
    }
  },
  caldeira_instavel: {
    id: 'caldeira_instavel',
    name: 'Manômetro da Caldeira',
    size: 1,

    weight: 2,
    tag: 'Chama',
    cooldown: 3.4,
    cost: 6,
    model: 'boiler',
    accent: '#ff6b35',
    defaultSigil: 'brasa',
    stats: {
      burn: [10, 17, 27],
      hasteAdj: [1.6, 2.2, 3.0],
      selfBurn: [3, 4, 6],
      burnDetonate: { threshold: 12, mult: [1.2, 1.5, 1.8], consumeRatio: 0.5 }
    },
    describe(t) {
      const s = this.stats;
      return `Aplica ${s.burn[t]} Chama e ${s.hasteAdj[t]}s Pressa nos vizinhos. [Detonação] ≥12 Chama: explode 50% em dano. [Custo] +${s.selfBurn[t]} Chama em si.`;
    }
  },

  // === 3-SLOT (GRANDE) ===
  bau_acorrentado: {
    id: 'bau_acorrentado',
    name: 'Baú Acorrentado',
    size: 1,

    weight: 3,
    tag: 'Armadura',
    cooldown: 5.8,
    cost: 9,
    model: 'chest',
    accent: '#9ec5fe',
    defaultSigil: 'bastiao',
    stats: {
      damage: [38, 62, 96],
      shield: [32, 52, 82],
      selfChargeOnAny: [0.45, 0.6, 0.8],
      shieldConvert: { threshold: 45, healPct: [0.22, 0.28, 0.35] }
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} Dano e +${s.shield[t]} Escudo. Carrega ${s.selfChargeOnAny[t]}s por ativação aliada. [Conversão] ≥45 Escudo: cura ${Math.round(s.shieldConvert.healPct[t] * 100)}%.`;
    }
  },
  relogio_carrilhao: {
    id: 'relogio_carrilhao',
    name: 'Relógio de Carrilhão',
    size: 1,

    weight: 3,
    tag: 'Tempo',
    cooldown: 5.9,
    cost: 9,
    model: 'clocktower',
    accent: '#ffe066',
    defaultSigil: 'pressa',
    stats: {
      damage: [22, 36, 56],
      multicast: 2,
      hasteAll: [2.2, 3.0, 4.0]
    },
    describe(t) {
      const s = this.stats;
      return `Badala ${s.multicast}x causando ${s.damage[t]} de Dano cada e concede ${s.hasteAll[t]}s de Pressa a TODOS os seus itens!`;
    }
  },
  orgao_tubos: {
    id: 'orgao_tubos',
    name: 'Apito de Tubos da Locomotiva',
    size: 1,

    weight: 3,
    tag: 'Miasma',
    cooldown: 5.3,
    cost: 9,
    model: 'organ',
    accent: '#5ce08b',
    defaultSigil: 'dreno',
    stats: {
      burn: [8, 14, 22],
      poison: [8, 14, 22],
      crescendoDmg: [28, 48, 78]
    },
    describe(t) {
      const s = this.stats;
      return `Aplica ${s.burn[t]} de Chama e ${s.poison[t]} de Miasma. Se o alvo já tiver 15+, causa +${s.crescendoDmg[t]} de Dano!`;
    }
  },
  locomotiva_miniatura: {
    id: 'locomotiva_miniatura',
    name: 'Locomotiva em Miniatura',
    size: 1,

    weight: 3,
    tag: 'Chama',
    cooldown: 4.6,
    cost: 9,
    model: 'locomotive',
    accent: '#ff7b39',
    defaultSigil: 'brasa',
    stats: {
      damage: [28, 46, 74],
      burn: [5, 8, 13],
      accelPct: 0.18
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} de Dano e aplica ${s.burn[t]} de Chama. Fica ${Math.round(s.accelPct * 100)}% mais rápida a cada disparo!`;
    }
  },
  urna_obsidiana: {
    id: 'urna_obsidiana',
    name: 'Urna de Obsidiana',
    size: 1,

    weight: 3,
    tag: 'Oculto',
    cooldown: 5.1,
    cost: 9,
    model: 'urn',
    accent: '#c77dff',
    defaultSigil: 'eco',
    stats: {
      damage: [26, 42, 68],
      poison: [7, 12, 19],
      growOnStatus: [4, 7, 12]
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} de Dano e aplica ${s.poison[t]} de Miasma. Ganha +${s.growOnStatus[t]} Dano ao aplicar Chama ou Miasma!`;
    }
  },
  vitrola_imperial: {
    id: 'vitrola_imperial',
    name: 'Rádio Imperial de 1922',
    size: 1,

    weight: 3,
    tag: 'Relíquia',
    cooldown: 5.2,
    cost: 9,
    model: 'victrola',
    accent: '#f5d88c',
    defaultSigil: 'eco',
    stats: {
      damage: [20, 34, 54],
      dmgPerTagOnBoard: { tag: 'Relíquia', amount: [10, 17, 28] },
      hasteAll: [1.4, 2.0, 2.8]
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} (+${s.dmgPerTagOnBoard.amount[t]} por Relíquia sua) de Dano e dá ${s.hasteAll[t]}s de Pressa global.`;
    }
  },
  pacto_maquinista: {
    id: 'pacto_maquinista',
    name: 'Pacto do Maquinista',
    size: 1,

    weight: 3,
    tag: 'Oculto',
    cooldown: 4.8,
    cost: 9,
    model: 'pact_seal',
    accent: '#ff5d8f',
    defaultSigil: 'dreno',
    stats: {
      damage: [48, 78, 122],
      hasteAll: [2.2, 3.0, 4.0],
      selfDamage: [14, 20, 28],
      notchScaling: [6, 10, 16]
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} Dano e ${s.hasteAll[t]}s Pressa global. [Furos] +${s.notchScaling[t]} Poder por furo perdido no Bilhete. [Custo] -${s.selfDamage[t]} Essência.`;
    }
  },
  cinzeiro_prata: {
    id: 'cinzeiro_prata',
    name: 'Cinzeiro de Prata',
    size: 1,

    weight: 1,
    tag: 'Miasma',
    cooldown: 3.4,
    cost: 4,
    model: 'ashtray',
    accent: '#5ce08b',
    defaultSigil: 'dreno',
    stats: {
      cleanseSelf: [2, 3, 5],
      poison: [4, 7, 11]
    },
    describe(t) {
      const s = this.stats;
      return `Purifica ${s.cleanseSelf[t]} de Chama/Miasma em si e aplica +${s.poison[t]} de Miasma no oponente.`;
    }
  },
  diario_maquinista: {
    id: 'diario_maquinista',
    name: 'Diário de Bordo',
    size: 1,

    weight: 2,
    tag: 'Relíquia',
    cooldown: 3.8,
    cost: 6,
    model: 'logbook',
    accent: '#f5d88c',
    defaultSigil: 'bastiao',
    stats: {
      shield: [12, 22, 36],
      heal: [6, 11, 18],
      centerBonus: { shield: [6, 10, 16], heal: [4, 7, 11] }
    },
    describe(t) {
      const s = this.stats;
      return `Ganha ${s.shield[t]} Escudo e cura ${s.heal[t]}. [Centro] Com vizinhos nos 2 lados: +${s.centerBonus.shield[t]} Escudo e +${s.centerBonus.heal[t]} Cura.`;
    }
  },
  sinete_condutor: {
    id: 'sinete_condutor',
    name: 'Sinete do Condutor',
    size: 1,

    weight: 2,
    tag: 'Oculto',
    cooldown: 4.2,
    cost: 7,
    model: 'signet',
    accent: '#c77dff',
    defaultSigil: 'eco',
    stats: {
      damage: [14, 24, 38],
      executeBonusPct: [0.5, 0.75, 1.0]
    },
    describe(t) {
      const s = this.stats;
      return `Causa ${s.damage[t]} de Dano. Execução: +${Math.round(s.executeBonusPct[t] * 100)}% de dano se o oponente estiver abaixo de 40% de Essência.`;
    }
  },

  // === CARTAS AMALDIÇOADAS (1-SLOT · NÃO VENDÍVEIS · SACRIFICÁVEIS NO ALTAR) ===
  bilhete_rasgado: {
    id: 'bilhete_rasgado',
    name: 'Bilhete Rasgado',
    size: 1,

    weight: 1,
    tag: 'Oculto',
    cooldown: 4.5,
    cost: 0,
    cursed: true,
    excludeFromShop: true,
    model: 'torn_ticket',
    accent: '#b5179e',
    defaultSigil: 'sobrecarga',
    stats: {
      selfDamage: [4, 5, 6]
    },
    describe(t) {
      const s = this.stats;
      return `Maldição: perde ${s.selfDamage[t]} Essência ao ativar. Sacrifique no Altar para extrair Sobrecarga.`;
    }
  },
  corrente_enferrujada: {
    id: 'corrente_enferrujada',
    name: 'Corrente Enferrujada',
    size: 1,

    weight: 1,
    tag: 'Armadura',
    cooldown: 4.0,
    cost: 0,
    cursed: true,
    excludeFromShop: true,
    model: 'rust_chain',
    accent: '#b5179e',
    defaultSigil: 'espelho',
    stats: {
      shield: [6, 9, 12],
      selfBurn: [2, 3, 4]
    },
    describe(t) {
      const s = this.stats;
      return `Maldição: +${s.shield[t]} Escudo, mas +${s.selfBurn[t]} Chama em si. Extrai Sigilo Espelho no Altar.`;
    }
  },
  ampulheta_vazia: {
    id: 'ampulheta_vazia',
    name: 'Ampulheta Vazia',
    size: 1,

    weight: 1,
    tag: 'Tempo',
    cooldown: 5.0,
    cost: 0,
    cursed: true,
    excludeFromShop: true,
    model: 'empty_hourglass',
    accent: '#b5179e',
    defaultSigil: 'sifao',
    stats: {
      selfFreezeAlly: [1.0, 1.2, 1.4]
    },
    describe(t) {
      const s = this.stats;
      return `Maldição: congela 1 peça aliada por ${s.selfFreezeAlly[t]}s. Extrai Sigilo Sifão no Altar.`;
    }
  }
};

export const RELIC_LIST = Object.values(RELICS);
export const SHOP_RELIC_LIST = RELIC_LIST.filter((r) => !r.cursed && !r.excludeFromShop);
export const CURSED_RELIC_IDS = ['bilhete_rasgado', 'corrente_enferrujada', 'ampulheta_vazia'];

export const TAG_SIGIL_AFFINITY = {
  Tempo: ['pressa', 'geada', 'sifao'],
  Chama: ['brasa', 'sobrecarga'],
  Miasma: ['dreno', 'brasa'],
  Armadura: ['bastiao', 'espelho'],
  Oculto: ['eco', 'sobrecarga', 'sifao'],
  Relíquia: ['eco', 'pressa', 'dreno']
};

export function hasSigilResonance(defOrId, sigilId) {
  if (!sigilId || !SIGILS[sigilId]) return false;
  const def = typeof defOrId === 'string' ? RELICS[defOrId] : defOrId;
  if (!def) return false;
  if (sigilId === def.defaultSigil) return true;
  const aff = TAG_SIGIL_AFFINITY[def.tag];
  return Array.isArray(aff) ? aff.includes(sigilId) : false;
}

export const KEYWORD_GLOSSARY = {
  Escudo: { icon: '🛡', color: '#8cc8ff', desc: 'Absorve dano direto antes da Essência. Não bloqueia Miasma.' },
  Chama: { icon: '🔥', color: '#ff8833', desc: 'Causa dano por segundo e decai 1 acúmulo a cada pulso.' },
  Miasma: { icon: '☠', color: '#5ce08b', desc: 'Veneno persistente que ignora Escudo e não decai sozinho.' },
  Pressa: { icon: '⚡', color: '#ffe066', desc: 'Acelera a recarga da relíquia em 2x enquanto ativa.' },
  Gelo: { icon: '❄', color: '#6fd6ff', desc: 'Congela uma peça inimiga, pausando recarga e ecos.' },
  Eco: { icon: '👁', color: '#d8b4fe', desc: 'Dispara a relíquia uma vez adicional (Multicast).' },
  Purificar: { icon: '✦', color: '#72efdd', desc: 'Remove acúmulos de Chama e Miasma do próprio portador.' },
  Execução: { icon: '🩸', color: '#ff4d6d', desc: 'Dano amplificado quando o oponente está abaixo de 40% de Essência.' },
  Ressonância: { icon: '◈', color: '#f5d88c', desc: 'Sigilo em afinidade com a carta concede +2 Poder inicial no duelo.' },
  Custo: { icon: '⚠', color: '#ff6b8b', desc: 'Exige tributo de Essência ou auto-efeito negativo ao ativar.' },
  Borda: { icon: '◧', color: '#f5b841', desc: 'Ativa bônus extra quando posicionada nos slots extremos da mesa (Slot 1 ou 5).' },
  Centro: { icon: '◈', color: '#6ee7b7', desc: 'Ativa bônus extra quando cercada por cartas vizinhas à esquerda e à direita.' },
  Adjacência: { icon: '⇄', color: '#ffe066', desc: 'Interage diretamente com cartas vizinhas ao lado na mesa 3D.' },
  Detonação: { icon: '💥', color: '#ff7b39', desc: 'Converte parte da Chama acumulada no alvo em dano explosivo imediato.' },
  Conversão: { icon: '♻', color: '#9ec5fe', desc: 'Transforma excesso de Escudo em restauração de Essência ou impacto.' },
  Furos: { icon: '🎟', color: '#ff5d8f', desc: 'Ganha Poder adicional para cada furo perdido no seu Bilhete de Passagem.' }
};

export const CARD_STORY_META = {
  relogio_bolso: { origin: 'Vagão 2 · Cabine do Relojoeiro', whisper: '“Às 23h59 o aço rangeu, mas meu bolso ainda guarda o último segundo.”', passengerLink: 2, storyFragment: '“Esse tique-taque... você roubou o meu relógio parado da estante?!”' },
  isqueiro_latao: { origin: 'Vagão 3 · Vagão-Restaurante', whisper: '“Acendeu o último charuto antes da fumaça tomar o salão.”', passengerLink: 3, storyFragment: '“Reconheço essa brasa! Era o meu isqueiro na noite em que o salão ardeu!”' },
  frasco_lagrimas: { origin: 'Vagão 1 · Sais Aromáticos da 1ª Classe', whisper: '“A Dama do Véu chorou até o frasco lapidado escurecer por dentro.”', passengerLink: 1, storyFragment: '“Você ousa erguer minhas próprias lágrimas contra mim, passageiro?”' },
  chave_quarto13: { origin: 'Corredor · Cabine XIII Inexistente', whisper: '“Nenhuma planta do trem lista a cabine 13 — e ainda assim ela abre.”', passengerLink: 5, storyFragment: '“A Chave da Cabine XIII... eu a tranquei em 1924. Devolva-a agora!”' },
  apito_condutor: { origin: 'Plataforma · Estação Central', whisper: '“Um sopro basta para lembrar aos mortos quem comanda o horário.”', passengerLink: 5, storyFragment: '“Soprando o meu próprio apito de prata diante de mim? Insolente!”' },
  campainha_hotel: { origin: 'Estação Central · Guichê de Embarque', whisper: '“Toca duas vezes no último segundo para quem perdeu o trem.”' },
  bilhete_dourado: { origin: 'Vagão 1 · Suíte Imperial', whisper: '“Assinado com tinta dourada em 1924. Nunca foi picotado.”' },
  gramofone: { origin: 'Vagão 4 · Salão de Música', whisper: '“A agulha risca o disco mesmo quando ninguém dá corda.”' },
  lanterna_neblina: { origin: 'Vagão 3 · Passadiço Externo', whisper: '“Ilumina rostos na janela onde só há escuridão.”' },
  mala_diplomatica: { origin: 'Vagão 1 · Bagageiro Lacrado', whisper: '“Documentos selados a chumbo de um tratado que nunca ocorreu.”' },
  picotador_almas: { origin: 'Vagão 5 · Cabine do Bilheteiro', whisper: '“Cada furo no papel arranca uma lembrança de quem viaja.”' },
  candelabro_veludo: { origin: 'Vagão 3 · Mesa do Barão', whisper: '“Três chamas que aquecem apenas os artefatos ao redor.”' },
  espelho_trincado: { origin: 'Vagão 4 · Camarim da Prima-Dona Espectral', whisper: '“Pertenceu à Prima-Dona do Vagão 4; o reflexo pisca meio segundo depois de você.”' },
  bau_acorrentado: { origin: 'Vagão 1 · Cofre do Corredor', whisper: '“Algo pesado bate por dentro toda vez que o trem freia.”' },
  relogio_carrilhao: { origin: 'Vagão 2 · Torre de Pêndulos', whisper: '“Quando bate a meia-noite, todas as engrenagens obedem.”' },
  orgao_tubos: { origin: 'Locomotiva · Chaminé de 1924', whisper: '“Arrancado da chaminé: não sopra mais vapor, mas fuligem e último fôlego.”', passengerLink: 4, storyFragment: '“Esses tubos... eles pertenciam à minha última ópera no Vagão-Salão!”' },
  locomotiva_miniatura: { origin: 'Vagão 5 · Antecâmara da Caldeira', whisper: '“Corre em trilhos invisíveis, mais rápida a cada volta.”', passengerLink: 5, storyFragment: '“A miniatura da minha Locomotiva... então você chegou até a antecâmara.”' },
  urna_obsidiana: { origin: 'Bagageiro · Despacho Sem Remetente (1924)', whisper: '“Urna funerária Art Déco que absorve cinzas e vapores tóxicos da cabine.”' },
  bussola_quebrada: { origin: 'Engenharia · Túnel de 1924', whisper: '“Quando os trilhos saíram do mapa da Terra, a agulha passou a buscar lembranças.”' },
  caixinha_musica: { origin: 'Vagão 4 · Camarim Silencioso', whisper: '“A bailarina gira enquanto houver quem se lembre da melodia.”', passengerLink: 4, storyFragment: '“Essa valsa... eu a ouvia antes de subir ao palco naquela noite!”' },
  vitrola_imperial: { origin: 'Vagão-Salão · Rádio Valvulado de 1922', whisper: '“Suas válvulas sintonizam cada relíquia sobre a mesa até o vagão ressoar.”', passengerLink: 4, storyFragment: '“O Rádio Imperial de 1922! Toda a plateia silenciava quando ele sintonizava.”' },
  lamina_latao: { origin: 'Vagão 1 · Escrivaninha Fechada', whisper: '“Corta lacres e almas com a mesma frieza.”' },
  caldeira_instavel: { origin: 'Vagão 3 · Manômetro da Fornalha (1924)', whisper: '“A agulha travou no vermelho extremo na noite do incêndio.”', passengerLink: 3, storyFragment: '“O manômetro da fornalha! Foi quando essa agulha estourou que tudo acabou!”' },
  pacto_maquinista: { origin: 'Vagão 5 · Sala de Máquinas', whisper: '“Assinado em fuligem: velocidade absoluta em troca de vida.”', passengerLink: 5, storyFragment: '“O Pacto do Maquinista... você realmente assinou a linha com fuligem?”' },
  cinzeiro_prata: { origin: 'Vagão 1 · Fumódromo de Veludo', whisper: '“Absorve cinzas e vapores tóxicos antes que tomem o corpo.”' },
  diario_maquinista: { origin: 'Vagão 2 · Diário de Rota 1924', whisper: '“Cada página registra uma estação que não está nos mapas.”', passengerLink: 2, storyFragment: '“Meu Diário de Rota! Nenhum passageiro deveria ler os horários ocultos!”' },
  sinete_condutor: { origin: 'Vagão 5 · Escrivaninha do Bilheteiro', whisper: '“O selo final cai sobre quem já está à beira do abismo.”', passengerLink: 5, storyFragment: '“Meu sinete de lacre... você pretende carimbar o meu próprio destino?”' },
  bilhete_rasgado: { origin: 'Maldição · Furo Incompleto', whisper: '“Metade do passe ficou na plataforma. Só o Altar o aceita.”' },
  corrente_enferrujada: { origin: 'Maldição · Engate Queimado', whisper: '“Prende o portador às brasas de 1924.”' },
  ampulheta_vazia: { origin: 'Maldição · Areia Perdida', whisper: '“Congela quem tenta medir o tempo no Expresso.”' }
};

export function getBossReactiveQuote(wagon, boardEntries = []) {
  for (const entry of boardEntries) {
    const id = entry?.instance ? entry.instance.id : entry?.id;
    const meta = id ? CARD_STORY_META[id] : null;
    if (meta && meta.passengerLink === wagon && meta.storyFragment) {
      return {
        relicId: id,
        relicName: RELICS[id]?.name || id,
        quote: meta.storyFragment
      };
    }
  }
  return null;
}

/**
 * Computes active archetype synergies from distinct relic IDs placed on a board.
 * Accepts either player board entries ({ slot, instance }) or enemy entries ({ slot, id }).
 */
export function computeBoardSynergies(boardEntries = []) {
  const tagUniqueIds = {};
  for (const entry of boardEntries) {
    const id = entry?.instance ? entry.instance.id : entry?.id;
    const def = id ? RELICS[id] : null;
    if (!def || !def.tag) continue;
    if (!tagUniqueIds[def.tag]) tagUniqueIds[def.tag] = new Set();
    tagUniqueIds[def.tag].add(id);
  }

  const result = {};
  for (const [tag, cfg] of Object.entries(TAG_SYNERGIES)) {
    const count = tagUniqueIds[tag] ? tagUniqueIds[tag].size : 0;
    let activeTier = null;
    for (const tier of cfg.tiers) {
      if (count >= tier.min) activeTier = tier;
    }
    result[tag] = {
      tag,
      count,
      icon: cfg.icon,
      color: cfg.color,
      activeTier,
      nextTier: cfg.tiers.find((t) => count < t.min) || null,
      tiers: cfg.tiers
    };
  }
  return result;
}

let uidCounter = 1;
export function syncUidCounter(instances = []) {
  for (const inst of instances) {
    if (!inst || typeof inst.uid !== 'string') continue;
    const match = /^rel_(\d+)$/.exec(inst.uid);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num >= uidCounter) uidCounter = num + 1;
    }
  }
}

export function createRelicInstance(relicId, tier = 0, sigil = null) {
  const def = RELICS[relicId];
  if (!def) throw new Error(`Unknown relic: ${relicId}`);
  return {
    uid: `rel_${uidCounter++}`,
    id: relicId,
    tier: Math.max(0, Math.min(2, tier)),
    sigil
  };
}

export const PASSENGERS = [
  {
    wagon: 1,
    name: 'A Dama do Véu',
    hp: 115,
    rewardObols: 6,
    intro: '“No Primeiro Vagão viaja a Dama do Véu. Ela chora lágrimas que corroem até o latão...”',
    winQuote: '“O véu se desfaz em névoa. Avance pelo corredor, passageiro.”',
    bossMechanic: {
      id: 'veu_corrosivo',
      name: 'Véu Corrosivo',
      interval: 6.0,
      shortDesc: '6s: +2 Miasma · 50% HP: +25 Escudo & +3 Miasma',
      desc: 'Passiva: a cada 6.0s aplica +2 Miasma. Fase 2 (50% HP): ganha +25 Escudo e dispara +3 Miasma.',
      phase2Quote: '“O véu se rasga em pranto tóxico! Respire fundo se conseguir...”'
    },
    board: [
      { slot: 0, id: 'relogio_bolso', tier: 0 },
      { slot: 1, id: 'gramofone', tier: 0 },
      { slot: 2, id: 'frasco_lagrimas', tier: 0 },
      { slot: 3, id: 'campainha_hotel', tier: 0 }
    ],
    altBoard: [
      { slot: 0, id: 'frasco_lagrimas', tier: 0 },
      { slot: 1, id: 'gramofone', tier: 0 },
      { slot: 2, id: 'relogio_bolso', tier: 0 },
      { slot: 3, id: 'caixinha_musica', tier: 0 },
      { slot: 4, id: 'bussola_quebrada', tier: 0 }
    ]
  },
  {
    wagon: 2,
    name: 'O Relojoeiro Cego',
    hp: 170,
    rewardObols: 7,
    intro: '“Ouve os tique-taques? O Relojoeiro Cego congela o tempo de quem hesita.”',
    winQuote: '“As molas dele se partiram. Seu bilhete continua válido... por ora.”',
    bossMechanic: {
      id: 'pendulo_descompassado',
      name: 'Pêndulo Descompassado',
      interval: 7.0,
      shortDesc: '7s: Congela sua peça mais rápida · 50% HP: Pressa global',
      desc: 'Passiva: a cada 7.0s congela (1.4s) sua peça de menor cooldown. Fase 2 (50% HP): dá 2.5s de Pressa a todo o tabuleiro dele.',
      phase2Quote: '“As engrenagens saltam fora do eixo! O tempo agora corre só para mim!”'
    },
    board: [
      { slot: 0, id: 'campainha_hotel', tier: 1 },
      { slot: 1, id: 'relogio_bolso', tier: 1 },
      { slot: 2, id: 'espelho_trincado', tier: 0 },
      { slot: 3, id: 'apito_condutor', tier: 0 },
      { slot: 4, id: 'chave_quarto13', tier: 0, sigil: 'pressa' }
    ],
    altBoard: [
      { slot: 0, id: 'apito_condutor', tier: 1 },
      { slot: 1, id: 'espelho_trincado', tier: 0 },
      { slot: 2, id: 'relogio_bolso', tier: 1, sigil: 'geada' },
      { slot: 3, id: 'campainha_hotel', tier: 1 },
      { slot: 4, id: 'picotador_almas', tier: 0 }
    ]
  },
  {
    wagon: 3,
    name: 'O Barão das Cinzas',
    hp: 235,
    rewardObols: 8,
    intro: '“O Barão ainda julga estar no vagão-restaurante em chamas de 1924.”',
    winQuote: '“Brasas apagadas sobre o veludo. Restam apenas dois vagões até a Locomotiva.”',
    bossMechanic: {
      id: 'fornalha_1924',
      name: 'Fornalha de 1924',
      interval: 0,
      shortDesc: 'Ao ganhar Escudo: +2 Chama · 50% HP: Explode Chama + 30 Escudo',
      desc: 'Passiva: sempre que o Barão ganha Escudo, aplica +2 Chama em você. Fase 2 (50% HP): converte metade da sua Chama em dano imediato e ganha +30 Escudo.',
      phase2Quote: '“A caldeira rompeu! Que o vagão inteiro arda como em 1924!”'
    },
    board: [
      { slot: 0, id: 'isqueiro_latao', tier: 1 },
      { slot: 1, id: 'lanterna_neblina', tier: 1 },
      { slot: 2, id: 'candelabro_veludo', tier: 0 },
      { slot: 3, id: 'mala_diplomatica', tier: 1 }
    ],
    altBoard: [
      { slot: 0, id: 'bilhete_dourado', tier: 1 },
      { slot: 1, id: 'mala_diplomatica', tier: 1 },
      { slot: 2, id: 'caldeira_instavel', tier: 1 },
      { slot: 3, id: 'lanterna_neblina', tier: 1, sigil: 'brasa' },
      { slot: 4, id: 'isqueiro_latao', tier: 1 }
    ]
  },
  {
    wagon: 4,
    name: 'A Prima-Dona Espectral',
    hp: 310,
    rewardObols: 10,
    intro: '“A última ária da Prima-Dona ecoa pelos tubos do órgão. Prepare suas defesas.”',
    winQuote: '“O aplauso cessa. Agora... resta apenas a porta da minha Locomotiva.”',
    bossMechanic: {
      id: 'aria_crescendo',
      name: 'Ária do Crescendo',
      interval: 5.5,
      shortDesc: '5.5s: +3 Poder global · 50% HP: Carrega todas as peças (+1.5s)',
      desc: 'Passiva: a cada 5.5s todas as peças dela ganham +3 Poder permanente. Fase 2 (50% HP): carrega todas as relíquias dela em +1.5s.',
      phase2Quote: '“Silêncio na plateia! Chegou o clímax da minha última ária!”'
    },
    board: [
      { slot: 0, id: 'frasco_lagrimas', tier: 1, sigil: 'pressa' },
      { slot: 1, id: 'orgao_tubos', tier: 1 },
      { slot: 2, id: 'picotador_almas', tier: 1 },
      { slot: 3, id: 'chave_quarto13', tier: 1, sigil: 'eco' }
    ],
    altBoard: [
      { slot: 0, id: 'gramofone', tier: 1, sigil: 'pressa' },
      { slot: 1, id: 'orgao_tubos', tier: 1 },
      { slot: 2, id: 'candelabro_veludo', tier: 1 },
      { slot: 3, id: 'frasco_lagrimas', tier: 1, sigil: 'eco' }
    ]
  },
  {
    wagon: 5,
    name: 'O Bilheteiro — Mestre da Linha',
    hp: 410,
    rewardObols: 15,
    intro: '“Fim da linha, viajante. Coloque tudo sobre o mogno — vejamos se sua alma merece descer na Estação da Alvorada!”',
    winQuote: '“Impossível... As portas se abrem para a luz. Seu bilhete está completo, viajante.”',
    bossMechanic: {
      id: 'picotador_final',
      name: 'O Picotador Final',
      interval: 8.0,
      shortDesc: '8s: Picota recarga sua (-1.5s) · 50% HP: +60 Escudo & Névoa -4s',
      desc: 'Passiva: a cada 8.0s reduz o progresso de 1 peça sua em 1.5s e dá 1.5s de Pressa a 1 peça dele. Fase 2 (50% HP): Fúria da Locomotiva (+60 Escudo e Névoa 4s mais cedo).',
      phase2Quote: '“CHEGA DE JOGOS! A LOCOMOTIVA ACELERA PARA O ABISMO — SEGURE SEU BILHETE!”'
    },
    board: [
      { slot: 0, id: 'apito_condutor', tier: 2 },
      { slot: 1, id: 'relogio_carrilhao', tier: 1, sigil: 'brasa' },
      { slot: 2, id: 'picotador_almas', tier: 2 },
      { slot: 3, id: 'isqueiro_latao', tier: 2 },
      { slot: 4, id: 'relogio_bolso', tier: 2 }
    ],
    altBoard: [
      { slot: 0, id: 'lamina_latao', tier: 2, sigil: 'dreno' },
      { slot: 1, id: 'relogio_carrilhao', tier: 1, sigil: 'eco' },
      { slot: 2, id: 'bau_acorrentado', tier: 1, sigil: 'bastiao' },
      { slot: 3, id: 'apito_condutor', tier: 2 }
    ]
  }
];

/**
 * Builds a Boss encounter for `wagon` (1..5), randomly picking between base formation
 * and `altBoard` so consecutive runs require fresh board reading.
 */
export function buildBossEncounter(wagon, rng = Math.random) {
  const base = PASSENGERS[Math.max(0, Math.min(PASSENGERS.length - 1, Math.floor(wagon || 1) - 1))];
  const useAlt = Array.isArray(base.altBoard) && base.altBoard.length > 0 && rng() < 0.5;
  const chosenBoard = (useAlt ? base.altBoard : base.board).map((entry) => ({
    slot: entry.slot,
    id: entry.id,
    tier: entry.tier || 0,
    sigil: entry.sigil || null
  }));
  return {
    wagon: base.wagon,
    name: base.name,
    hp: base.hp,
    rewardObols: base.rewardObols,
    intro: base.intro,
    winQuote: base.winQuote,
    isBoss: true,
    bossMechanic: base.bossMechanic ? { ...base.bossMechanic } : null,
    board: chosenBoard
  };
}

