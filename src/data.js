// Relics, Sigils, Passengers, and Events for Expresso do Além

export const TIERS = ['Bronze', 'Prata', 'Ouro'];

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
  }
};

export const RELICS = {
  // === 1-SLOT (PEQUENO) ===
  relogio_bolso: {
    id: 'relogio_bolso',
    name: 'Relógio Parado',
    size: 1,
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
    describe: (t) => `Ganha ${[8, 15, 26][t]} de Escudo e concede ${[1.5, 2.2, 3.0][t]}s de Pressa aos itens adjacentes.`
  },
  isqueiro_latao: {
    id: 'isqueiro_latao',
    name: 'Isqueiro de Latão',
    size: 1,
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
    describe: (t) => `Aplica ${[4, 7, 12][t]} de Chama. Carrega o item vizinho da direita em ${[0.5, 0.8, 1.2][t]}s.`
  },
  frasco_lagrimas: {
    id: 'frasco_lagrimas',
    name: 'Frasco de Lágrimas',
    size: 1,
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
    describe: (t) => `Aplica ${[4, 7, 11][t]} de Miasma (ignora Escudo) e cura ${[7, 13, 22][t]} de Essência.`
  },
  chave_quarto13: {
    id: 'chave_quarto13',
    name: 'Chave do Quarto 13',
    size: 1,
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
    describe: (t) => `Causa ${[9, 15, 25][t]} de Dano. Ganha +${[3, 6, 10][t]} de Dano neste duelo sempre que um vizinho ativa.`
  },
  apito_condutor: {
    id: 'apito_condutor',
    name: 'Apito de Prata',
    size: 1,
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
    describe: (t) => `Causa ${[8, 14, 24][t]} de Dano e Congela um item inimigo aleatório por ${[1.3, 1.9, 2.7][t]}s.`
  },
  campainha_hotel: {
    id: 'campainha_hotel',
    name: 'Sineta de Recepção',
    size: 1,
    tag: 'Relíquia',
    cooldown: 2.3,
    cost: 4,
    model: 'bell',
    accent: '#f5d88c',
    defaultSigil: 'pressa',
    stats: {
      damage: [7, 12, 20]
    },
    describe: (t) => `Causa ${[7, 12, 20][t]} de Dano. Se tiver um item de Tempo adjacente, dispara 2 vezes!`
  },
  bilhete_dourado: {
    id: 'bilhete_dourado',
    name: 'Selo de Passagem',
    size: 1,
    tag: 'Armadura',
    cooldown: 3.3,
    cost: 4,
    model: 'coin',
    accent: '#ffd166',
    defaultSigil: 'bastiao',
    stats: {
      shield: [12, 20, 34],
      damage: [6, 11, 18]
    },
    describe: (t) => `Ganha ${[12, 20, 34][t]} de Escudo e causa ${[6, 11, 18][t]} de Dano. Concede +1 Óbolo ao vencer o duelo.`
  },

  // === 2-SLOT (MÉDIO) ===
  gramofone: {
    id: 'gramofone',
    name: 'Gramofone Espectral',
    size: 2,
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
    describe: (t) => `Aplica ${[6, 10, 16][t]} de Miasma, ganha ${[14, 24, 38][t]} de Escudo e dá ${[1.8, 2.4, 3.2][t]}s de Pressa aos vizinhos.`
  },
  lanterna_neblina: {
    id: 'lanterna_neblina',
    name: 'Lanterna de Neblina',
    size: 2,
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
    describe: (t) => `Aplica ${[7, 12, 19][t]} de Chama. Se o inimigo já estiver ardendo, causa ${[15, 26, 42][t]} de Dano extra!`
  },
  mala_diplomatica: {
    id: 'mala_diplomatica',
    name: 'Mala Diplomática',
    size: 2,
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
    describe: (t) => `Ganha ${[22, 36, 58][t]} de Escudo e causa Dano igual a ${[55, 80, 110][t]}% do seu Escudo atual!`
  },
  picotador_almas: {
    id: 'picotador_almas',
    name: 'Alicate de Almas',
    size: 2,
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
    describe: (t) => `Causa ${[19, 31, 50][t]} de Dano e drena ${[9, 16, 26][t]} de Essência para você.`
  },
  candelabro_veludo: {
    id: 'candelabro_veludo',
    name: 'Candelabro Carmesim',
    size: 2,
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
    describe: (t) => `Dispara 2x aplicando ${[4, 7, 11][t]} de Chama e aumenta o poder dos itens vizinhos em +${[2, 4, 7][t]} neste duelo.`
  },
  espelho_trincado: {
    id: 'espelho_trincado',
    name: 'Espelho de Camarim',
    size: 2,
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
    describe: (t) => `Congela ${[1, 1, 2][t]} item(ns) inimigo(s) por ${[1.8, 2.5, 3.0][t]}s e carrega os vizinhos em ${[0.9, 1.4, 2.0][t]}s.`
  },

  // === 3-SLOT (GRANDE) ===
  bau_acorrentado: {
    id: 'bau_acorrentado',
    name: 'Baú Acorrentado',
    size: 3,
    tag: 'Armadura',
    cooldown: 5.8,
    cost: 9,
    model: 'chest',
    accent: '#9ec5fe',
    defaultSigil: 'bastiao',
    stats: {
      damage: [38, 62, 96],
      shield: [32, 52, 82],
      selfChargeOnAny: [0.45, 0.6, 0.8]
    },
    describe: (t) => `Causa ${[38, 62, 96][t]} de Dano e ganha ${[32, 52, 82][t]} de Escudo. Carrega ${[0.45, 0.6, 0.8][t]}s sempre que outro item seu ativa!`
  },
  relogio_carrilhao: {
    id: 'relogio_carrilhao',
    name: 'Relógio de Carrilhão',
    size: 3,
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
    describe: (t) => `Badala 2x causando ${[22, 36, 56][t]} de Dano cada e concede ${[2.2, 3.0, 4.0][t]}s de Pressa a TODOS os seus itens!`
  },
  orgao_tubos: {
    id: 'orgao_tubos',
    name: 'Órgão dos Suspiros',
    size: 3,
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
    describe: (t) => `Aplica ${[8, 14, 22][t]} de Chama e ${[8, 14, 22][t]} de Miasma. Se a soma no inimigo passar de 15, causa +${[28, 48, 78][t]} de Dano!`
  },
  locomotiva_miniatura: {
    id: 'locomotiva_miniatura',
    name: 'Locomotiva em Miniatura',
    size: 3,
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
    describe: (t) => `Causa ${[28, 46, 74][t]} de Dano e aplica ${[5, 8, 13][t]} de Chama. Fica 18% mais rápida a cada disparo no duelo!`
  },
  urna_obsidiana: {
    id: 'urna_obsidiana',
    name: 'Urna de Obsidiana',
    size: 3,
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
    describe: (t) => `Causa ${[26, 42, 68][t]} de Dano e aplica ${[7, 12, 19][t]} de Miasma. Ganha +${[4, 7, 12][t]} de Dano sempre que você aplica Chama ou Miasma!`
  }
};

export const RELIC_LIST = Object.values(RELICS);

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
    board: [
      { slot: 1, id: 'relogio_bolso', tier: 0 },
      { slot: 2, id: 'gramofone', tier: 0 },
      { slot: 4, id: 'frasco_lagrimas', tier: 0 },
      { slot: 6, id: 'campainha_hotel', tier: 0 }
    ]
  },
  {
    wagon: 2,
    name: 'O Relojoeiro Cego',
    hp: 170,
    rewardObols: 7,
    intro: '“Ouve os tique-taques? O Relojoeiro Cego congela o tempo de quem hesita.”',
    winQuote: '“As molas dele se partiram. Seu bilhete continua válido... por ora.”',
    board: [
      { slot: 0, id: 'campainha_hotel', tier: 1 },
      { slot: 1, id: 'relogio_bolso', tier: 1 },
      { slot: 2, id: 'espelho_trincado', tier: 0 },
      { slot: 4, id: 'apito_condutor', tier: 0 },
      { slot: 6, id: 'chave_quarto13', tier: 0, sigil: 'pressa' }
    ]
  },
  {
    wagon: 3,
    name: 'O Barão das Cinzas',
    hp: 235,
    rewardObols: 8,
    intro: '“O Barão ainda julga estar no vagão-restaurante em chamas de 1924.”',
    winQuote: '“Brasas apagadas sobre o veludo. Restam apenas dois vagões até a Locomotiva.”',
    board: [
      { slot: 0, id: 'isqueiro_latao', tier: 1 },
      { slot: 1, id: 'lanterna_neblina', tier: 1 },
      { slot: 3, id: 'candelabro_veludo', tier: 0 },
      { slot: 5, id: 'mala_diplomatica', tier: 1 }
    ]
  },
  {
    wagon: 4,
    name: 'A Prima-Dona Espectral',
    hp: 310,
    rewardObols: 10,
    intro: '“A última ária da Prima-Dona ecoa pelos tubos do órgão. Prepare suas defesas.”',
    winQuote: '“O aplauso cessa. Agora... resta apenas a porta da minha Locomotiva.”',
    board: [
      { slot: 0, id: 'frasco_lagrimas', tier: 1, sigil: 'pressa' },
      { slot: 1, id: 'orgao_tubos', tier: 1 },
      { slot: 4, id: 'picotador_almas', tier: 1 },
      { slot: 6, id: 'chave_quarto13', tier: 1, sigil: 'eco' }
    ]
  },
  {
    wagon: 5,
    name: 'O Bilheteiro — Mestre da Linha',
    hp: 410,
    rewardObols: 15,
    intro: '“Fim da linha, viajante. Coloque tudo sobre o mogno — vejamos se sua alma merece descer na Estação da Alvorada!”',
    winQuote: '“Impossível... As portas se abrem para a luz. Seu bilhete está completo, viajante.”',
    board: [
      { slot: 0, id: 'apito_condutor', tier: 2 },
      { slot: 1, id: 'relogio_carrilhao', tier: 1, sigil: 'brasa' },
      { slot: 4, id: 'picotador_almas', tier: 2 },
      { slot: 6, id: 'isqueiro_latao', tier: 2 },
      { slot: 7, id: 'relogio_bolso', tier: 2 }
    ]
  }
];

