// Wagon Modifiers tied 1-to-1 to the 4 OUTSIDE_BIOMES in scene3d.js

export const WAGON_MODIFIERS = [
  {
    id: 'neblina_ciprestes',
    biomeIdx: 0,
    icon: '🌫',
    name: 'Neblina dos Ciprestes',
    shortDesc: 'Névoa aos 18s',
    desc: 'A Névoa da Meia-Noite começa mais cedo (18.0s em vez de 24.0s).',
    mistStartTime: 18.0
  },
  {
    id: 'viaduto_brasas',
    biomeIdx: 1,
    icon: '🔥',
    name: 'Viaduto em Brasas',
    shortDesc: '+3 Chama inicial',
    desc: 'Ambos os lados começam o duelo com +3 de Chama Espiritual.',
    startBurn: 3
  },
  {
    id: 'monolitos_gelidos',
    biomeIdx: 2,
    icon: '❄',
    name: 'Monólitos Gélidos',
    shortDesc: '1 peça congelada (1.5s)',
    desc: 'No início do duelo, 1 item aleatório de cada lado começa congelado por 1.5s.',
    startFreeze: 1.5
  },
  {
    id: 'mar_engrenagens',
    biomeIdx: 3,
    icon: '⚙',
    name: 'Mar de Engrenagens',
    shortDesc: 'Pressa global (1.5s)',
    desc: 'No início do duelo, todas as peças de ambos os lados começam com 1.5s de Pressa.',
    startHasteAll: 1.5
  }
];

export function getWagonModifier(wagonNumber) {
  const idx = Math.max(0, (Math.floor(wagonNumber || 1) - 1) % WAGON_MODIFIERS.length);
  return WAGON_MODIFIERS[idx];
}

export function getWagonModifierById(id) {
  return WAGON_MODIFIERS.find((m) => m.id === id) || null;
}

