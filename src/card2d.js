// 2D Inscryption-Style Card Renderer, Woodcut Ink Artworks, Async .webp Loader & Deep Card Analysis

import { RELICS, SIGILS, TIERS, hasSigilResonance, getRelicRarityMeta } from './data.js';

// === ASYNC .WEBP CARD ART LOADER (public/cards/manifest.json) ===
const CARD_ART_MANIFEST_URL = './cards/manifest.json';
const CARD_ART_BASE_URL = './cards/';

let artManifest = { cards: {} };
let artManifestLoaded = false;
let artManifestPromise = null;
const cardArtCache = new Map(); // relicId -> { status: 'loading' | 'loaded' | 'missing', img: HTMLImageElement | null }
const artLoadedListeners = new Set();

export function subscribeCardArtLoaded(listener) {
  if (typeof listener !== 'function') return () => {};
  artLoadedListeners.add(listener);
  return () => artLoadedListeners.delete(listener);
}

function notifyCardArtLoaded(relicId) {
  for (const fn of artLoadedListeners) {
    try {
      fn(relicId);
    } catch {
      // ignore listener errors
    }
  }
}

export async function loadCardArtManifest() {
  if (artManifestLoaded) return artManifest;
  if (artManifestPromise) return artManifestPromise;

  artManifestPromise = (async () => {
    try {
      if (typeof fetch !== 'function') {
        artManifestLoaded = true;
        return artManifest;
      }
      const res = await fetch(CARD_ART_MANIFEST_URL);
      if (res.ok) {
        const data = await res.json();
        artManifest = { cards: data?.cards || {} };
      }
    } catch {
      // Safe offline / Node test fallback
    } finally {
      artManifestLoaded = true;
    }

    // Pre-trigger any cards already registered in manifest
    for (const relicId of Object.keys(artManifest.cards || {})) {
      requestCardArt(relicId);
    }
    return artManifest;
  })();

  return artManifestPromise;
}

export function getCardArtUrl(relicId) {
  const entry = artManifest.cards?.[relicId];
  if (!entry) return null;
  const file = typeof entry === 'string' ? entry : entry.file;
  if (!file) return null;
  return file.startsWith('http') || file.startsWith('/') ? file : `${CARD_ART_BASE_URL}${file}`;
}

export function requestCardArt(relicId) {
  if (!relicId || typeof Image === 'undefined') return null;
  const cached = cardArtCache.get(relicId);
  if (cached) return cached.status === 'loaded' ? cached.img : null;

  const url = getCardArtUrl(relicId);
  if (!url) return null;

  const record = { status: 'loading', img: null };
  cardArtCache.set(relicId, record);

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    record.status = 'loaded';
    record.img = img;
    notifyCardArtLoaded(relicId);
  };
  img.onerror = () => {
    record.status = 'missing';
    record.img = null;
  };
  img.src = url;
  return null;
}

export function getLoadedCardArt(relicId) {
  const cached = cardArtCache.get(relicId);
  if (cached && cached.status === 'loaded' && cached.img) {
    return cached.img;
  }
  return requestCardArt(relicId);
}

/**
 * Helper for tests/tools to inspect or reset the async art cache.
 */
export function _setCardArtManifestForTest(manifestObj) {
  artManifest = { cards: manifestObj?.cards || {} };
  artManifestLoaded = true;
  cardArtCache.clear();
}

export const CARD_LORE_AND_TIPS = {
  relogio_bolso: {
    lore: '“Os ponteiros pararam às 23h59 da noite do descarrilamento, mas o tique-taque ainda apressa o coração de quem o segura.”',
    positioning: 'Posicione ENTRE duas relíquias ofensivas ou lentas (slots centrais) para acelerar ambas com Pressa.',
    synergies: ['Sineta de Embarque (ativa tiro duplo por vizinhança de Tempo)', 'Chave da Cabine 13', 'Locomotiva em Miniatura']
  },
  isqueiro_latao: {
    lore: '“Gravado com as iniciais de um diplomata que nunca chegou ao destino. Sua chama não aquece — apenas consome lembranças.”',
    positioning: 'Coloque imediatamente à ESQUERDA da sua peça mais pesada ou importante para carregá-la a cada disparo.',
    synergies: ['Lanterna de Neblina (ativa o dano bônus de ardência)', 'Baú Acorrentado', 'Urna de Obsidiana']
  },
  frasco_lagrimas: {
    lore: '“Frasco de sais aromáticos da primeira classe, hoje cheio de lágrimas condensadas. Uma única gota atravessa o aço mais espesso, mas acalma o pulso de quem o carrega.”',
    positioning: 'Não depende de adjacência; ótimo nas BORDAS (slot 0 ou 4) para sustentar sua Essência enquanto aplica Miasma.',
    synergies: ['Apito de Tubos da Locomotiva (ajuda a atingir o limiar de 15 acúmulos)', 'Urna de Obsidiana']
  },
  chave_quarto13: {
    lore: '“Não existe cabine número 13 na planta deste trem. Ainda assim, a fechadura gira sozinha a cada badalada vizinha.”',
    positioning: 'Deve ficar ENTRE as duas peças de menor Cooldown do seu tabuleiro para ganhar poder explosivo ao longo do duelo.',
    synergies: ['Sineta de Embarque', 'Isqueiro de Latão', 'Candelabro Carmesim', 'Sigilo do Eco']
  },
  apito_condutor: {
    lore: '“Quando soa no corredor vazio, até as engrenagens do oponente congelam em respeito.”',
    positioning: 'Coloque ao lado da Sineta de Embarque para conceder a tag Tempo adjacente enquanto trava peças inimigas.',
    synergies: ['Sineta de Embarque', 'Espelho de Camarim', 'Sigilo da Engrenagem']
  },
  campainha_hotel: {
    lore: '“Retirada do guichê de embarque da Estação Central. Toca duas vezes no último segundo antes de o relógio fechar a plataforma.”',
    positioning: 'Mantenha SEMPRE adjacente a pelo menos um item de Tempo (Relógio Parado, Apito, Espelho ou Carrilhão).',
    synergies: ['Relógio Parado', 'Candelabro Carmesim (recebe o bônus de poder em dobro pelo tiro duplo!)']
  },
  bilhete_dourado: {
    lore: '“Um passe livre de primeira classe emitido em 1924. O Bilheteiro hesita antes de furar quem o exibe.”',
    positioning: 'Excelente âncora defensiva e econômica; gera +1/+1/+2 Óbolos extras ao vencer conforme sua raridade.',
    synergies: ['Mala Diplomática (alimenta o impacto percentual de escudo)', 'Candelabro Carmesim']
  },
  gramofone: {
    lore: '“Toca uma valsa chiada que ninguém na cabine se lembra de ter aprendido, mas todos sabem dançar.”',
    positioning: 'Peça pivô de peso ⚖2: posicione no meio do tabuleiro para dar Pressa a dois vizinhos enquanto empilha Escudo e Miasma.',
    synergies: ['Apito de Tubos da Locomotiva', 'Mala Diplomática', 'Chave da Cabine 13']
  },
  lanterna_neblina: {
    lore: '“Seu vidro âmbar revela silhuetas do lado de fora da janela onde só deveria haver abismo.”',
    positioning: 'Combine com qualquer aplicador rápido de Chama (ou Sigilo da Brasa) para garantir que o inimigo já esteja ardendo.',
    synergies: ['Isqueiro de Latão', 'Candelabro Carmesim', 'Apito de Tubos da Locomotiva']
  },
  mala_diplomatica: {
    lore: '“Lacrada com chumbo e correntes. Quanto mais blindada sua postura, mais devastador é o impacto.”',
    positioning: 'Posicione para ativar logo após suas outras fontes de Escudo (Relógio Parado, Selo, Baú ou Gramofone).',
    synergies: ['Baú Acorrentado', 'Selo de Passagem', 'Sigilo do Bastião']
  },
  picotador_almas: {
    lore: '“Uma réplica oxidada da ferramenta do próprio Bilheteiro. Arranca fragmentos vitais a cada golpe.”',
    positioning: 'Forte peça de sustentação e dano bruto; ideal ao lado de aceleradores (Relógio Parado ou Espelho de Camarim).',
    synergies: ['Relógio Parado', 'Candelabro Carmesim', 'Sigilo do Eco']
  },
  candelabro_veludo: {
    lore: '“Três velas de cera vermelha que nunca derretem. Suas chamas sussurram força às relíquias vizinhas.”',
    positioning: 'Coloque ENTRE duas peças de ataque rápido ou Multicast para multiplicar o bônus de poder concedido.',
    synergies: ['Sineta de Embarque', 'Chave da Cabine 13', 'Lanterna de Neblina', 'Relógio de Carrilhão']
  },
  espelho_trincado: {
    lore: '“Do camarim da Prima-Dona Espectral no Vagão 4. Quem encara a fissura vê o próprio rosto décadas mais velho, paralisado no reflexo frio.”',
    positioning: 'Posicione entre duas peças de alto impacto (peso ⚖3 ou atacantes principais) para carregá-las enquanto congela o inimigo.',
    synergies: ['Baú Acorrentado', 'Apito de Tubos da Locomotiva', 'Sineta de Embarque']
  },
  bau_acorrentado: {
    lore: '“As correntes tremem a cada movimento na mesa. Quando finalmente cede, esmaga tudo à frente.”',
    positioning: 'Funciona melhor em tabuleiros com várias peças rápidas de peso ⚖1, que recarregam o Baú continuamente.',
    synergies: ['Sineta de Embarque', 'Chave da Cabine 13', 'Mala Diplomática']
  },
  relogio_carrilhao: {
    lore: '“O coração mecânico do vagão-salão. Quando badala a meia-noite, todo o seu lado da mesa entra em frenesi.”',
    positioning: 'Carregue-o com Isqueiro de Latão ou Espelho de Camarim para manter Pressa global permanente na sua mesa.',
    synergies: ['Candelabro Carmesim', 'Isqueiro de Latão', 'Espelho de Camarim']
  },
  orgao_tubos: {
    lore: '“Arrancado da chaminé da locomotiva após o túnel. Seus tubos de latão não sopram mais vapor — exalam o último fôlego de fuligem e veneno dos passageiros.”',
    positioning: 'Acompanhe com Isqueiro de Latão, Frasco de Lágrimas ou Gramofone para cruzar rapidamente os 15 acúmulos.',
    synergies: ['Urna de Obsidiana', 'Gramofone Espectral', 'Lanterna de Neblina']
  },
  locomotiva_miniatura: {
    lore: '“Alimentada por brasas reais, ganha velocidade a cada volta nos trilhos até tornar-se imparável.”',
    positioning: 'Proteja-a com Escudos e Gelo nos primeiros segundos; após 3 disparos ela domina o duelo sozinha.',
    synergies: ['Relógio Parado', 'Espelho de Camarim', 'Sigilo do Eco']
  },
  urna_obsidiana: {
    lore: '“Despachada sem remetente no bagageiro de 1924. Suas fendas absorvem cinzas e vapores tóxicos da cabine, ficando mais pesada a cada maldição lançada.”',
    positioning: 'Construa a mesa com múltiplos aplicadores rápidos de Chama e Miasma para alimentar a Urna sem parar.',
    synergies: ['Candelabro Carmesim (dispara 2x Chama = 2x crescimento!)', 'Apito de Tubos da Locomotiva', 'Isqueiro de Latão']
  },
  bussola_quebrada: {
    lore: '“Pertencia ao engenheiro que traçou o túnel de 1924. Trens não precisam de bússola — até a noite em que os trilhos saíram do mapa da Terra. Agora a agulha só gira em direção a outras lembranças.”',
    positioning: 'Coloque ENTRE duas peças da tag Relíquia (Sineta de Embarque, Caixinha de Música ou Rádio Imperial) para acelerar ambas continuamente.',
    synergies: ['Sineta de Embarque', 'Caixinha de Música', 'Rádio Imperial de 1922']
  },
  caixinha_musica: {
    lore: '“Quando a tampa se abre, uma bailarina de latão gira sob a neblina, restaurando o fôlego e encantando peças irmãs.”',
    positioning: 'Posicione no centro de um tabuleiro de Relíquias para amplificar o poder dos vizinhos enquanto sustenta sua Essência.',
    synergies: ['Bússola de Agrimensor', 'Rádio Imperial de 1922', 'Sineta de Embarque']
  },
  vitrola_imperial: {
    lore: '“O orgulho do vagão-salão de 1922. Cada relíquia antiga sobre a mesa amplifica o sinal captado por suas válvulas até o vagão inteiro entrar em ressonância.”',
    positioning: 'Âncora principal do arquétipo Relíquia: quanto mais peças de Relíquia estiverem na mesa, mais devastador o disparo.',
    synergies: ['Bússola de Agrimensor', 'Caixinha de Música', 'Sineta de Embarque', 'Sigilo do Eco']
  },
  lamina_latao: {
    lore: '“Um abridor de cartas afiado demais para papel. Corta o oponente em segundos — mas exige um tributo de sangue.”',
    positioning: 'Altíssimo DPS por apenas peso ⚖1; combine com Cura (Frasco, Caixinha) ou Sigilo Sanguessuga para anular o custo.',
    synergies: ['Frasco de Lágrimas', 'Alicate de Almas', 'Sigilo Sanguessuga']
  },
  caldeira_instavel: {
    lore: '“Um manômetro de latão rachado com a agulha travada no limite. Cospe brasas para os dois lados da mesa enquanto empurra as peças vizinhas à sobrecarga.”',
    positioning: 'Posicione entre peças rápidas de Chama ou Escudo (que absorve a auto-Chama) para explodir o oponente rapidamente.',
    synergies: ['Lanterna de Neblina', 'Mala Diplomática (absorve a auto-Chama)', 'Apito de Tubos da Locomotiva']
  },
  pacto_maquinista: {
    lore: '“Assinado com fuligem e sangue na cabine da locomotiva. Libera força brutal e frenesi global a um preço perigoso.”',
    positioning: 'Exige sustentação (Frasco, Alicate, Caixinha ou Sigilo Sanguessuga) ou finalização rápida antes que o custo seja fatal.',
    synergies: ['Alicate de Almas', 'Frasco de Lágrimas', 'Sigilo Sanguessuga', 'Caixinha de Música']
  },
  bilhete_rasgado: {
    lore: '“Rasgado ao meio por um fiscal invisível. Pesa na maleta até ser entregue ao Altar do Picotador.”',
    positioning: 'Mantenha na Maleta fora do combate e sacrifique no Altar para extrair o raro Sigilo da Sobrecarga (-15% cooldown).',
    synergies: ['Altar do Picotador', 'Qualquer peça de cooldown alto']
  },
  corrente_enferrujada: {
    lore: '“Fria ao toque, mas queima quem a mantém por muito tempo. Seu metal guarda o reflexo do Sigilo do Espelho.”',
    positioning: 'Evite deixá-la na mesa; sacrifique-a no Altar para gravar o Sigilo do Espelho em uma peça de Escudo.',
    synergies: ['Mala Diplomática', 'Baú Acorrentado', 'Altar do Picotador']
  },
  ampulheta_vazia: {
    lore: '“Sem areia para correr, ela rouba segundos das peças vizinhas — mas esconde o segredo do Sigilo do Sifão.”',
    positioning: 'Guarde na Maleta até encontrar um Altar do Picotador e transfira o Sigilo do Sifão para um acelerador rápido.',
    synergies: ['Relógio Parado', 'Sineta de Embarque', 'Altar do Picotador']
  },
  cinzeiro_prata: {
    lore: '“Cinzeiro de prata escurecida do fumódromo. Absorve fuligem e vapores antes que sufoquem o viajante.”',
    positioning: 'Excelente peça de limpeza contra chefes de Chama/Miasma ou em conjunto com o Manômetro da Caldeira.',
    synergies: ['Manômetro da Caldeira (limpa sua própria auto-Chama!)', 'Apito de Tubos da Locomotiva', 'Frasco de Lágrimas']
  },
  diario_maquinista: {
    lore: '“Páginas manchadas de óleo que registram estações esquecidas. Mantém a postura e o fôlego do portador.”',
    positioning: 'Âncora versátil de peso ⚖2 para decks de Relíquia; combina Escudo constante com recuperação de Essência.',
    synergies: ['Bússola de Agrimensor', 'Rádio Imperial de 1922', 'Mala Diplomática']
  },
  sinete_condutor: {
    lore: '“O carimbo pesado do Bilheteiro. Quando o oponente vacila abaixo de 40% de Essência, o golpe é impiedoso.”',
    positioning: 'Finalizador de Carga ⚖2: coloque ao lado de aceleradores ou com Sigilo do Eco para encerrar duelos longos.',
    synergies: ['Relógio Parado', 'Candelabro Carmesim', 'Sigilo do Eco']
  }
};

const TAG_ART_TINTS = {
  Tempo: 'rgba(246, 211, 101, 0.14)',
  Chama: 'rgba(255, 123, 57, 0.16)',
  Miasma: 'rgba(92, 224, 139, 0.14)',
  Armadura: 'rgba(140, 200, 255, 0.14)',
  Oculto: 'rgba(199, 125, 255, 0.16)',
  Relíquia: 'rgba(245, 216, 140, 0.15)'
};

export function extractCardKeywords(def, sigilId = null) {
  if (!def) return [];
  const s = def.stats || {};
  const kws = new Set();
  if (s.shield) kws.add('Escudo');
  if (s.burn || sigilId === 'brasa') kws.add('Chama');
  if (s.poison) kws.add('Miasma');
  if (s.hasteAdj || s.hasteAll || s.hasteAdjByTag || sigilId === 'pressa') kws.add('Pressa');
  if (s.freezeDur || sigilId === 'geada') kws.add('Gelo');
  if (s.multicastIfTagAdj || sigilId === 'eco') kws.add('Eco');
  if (s.cleanseSelf) kws.add('Purificar');
  if (s.executeBonusPct) kws.add('Execução');
  if (s.selfDamage || s.selfBurn || s.selfFreezeAlly || sigilId === 'sobrecarga') kws.add('Custo');
  if (s.edgeBonus) kws.add('Borda');
  if (s.centerBonus) kws.add('Centro');
  if (s.hasteAdj || s.hasteAdjByTag || s.chargeAdj || s.chargeRight || s.buffNeighbors || s.buffAdjByTag || s.growOnAdj || s.multicastIfTagAdj) {
    kws.add('Adjacência');
  }
  if (s.burnDetonate) kws.add('Detonação');
  if (s.shieldConvert) kws.add('Conversão');
  if (s.notchScaling) kws.add('Furos');
  if (hasSigilResonance(def, sigilId)) kws.add('Ressonância');
  return Array.from(kws);
}

export function extractTacticalTags(def, sigilId = null) {
  if (!def) return [];
  const s = def.stats || {};
  const tags = [];
  if (s.edgeBonus) tags.push('[Borda]');
  if (s.centerBonus) tags.push('[Centro]');
  if (s.hasteAdj || s.hasteAdjByTag || s.chargeAdj || s.chargeRight || s.buffNeighbors || s.buffAdjByTag || s.growOnAdj || s.multicastIfTagAdj) {
    tags.push('[Adjacência]');
  }
  if (s.executeBonusPct) tags.push('[Execução]');
  if (s.burnDetonate) tags.push('[Detonação]');
  if (s.shieldConvert) tags.push('[Conversão]');
  if (s.notchScaling) tags.push('[Furos]');
  if (s.selfDamage || s.selfBurn || s.selfFreezeAlly || sigilId === 'sobrecarga') tags.push('[Custo]');
  return tags;
}

export function extractPrimaryBadges(def, tier, bonusPower = 0) {
  const s = def.stats;
  const badges = [];
  if (s.damage) {
    badges.push({ icon: '⚔', value: s.damage[tier] + bonusPower, label: 'Dano', color: '#ff6b6b' });
  }
  if (s.shield) {
    badges.push({ icon: '🛡', value: s.shield[tier] + bonusPower, label: 'Escudo', color: '#8cc8ff' });
  }
  if (s.burn) {
    badges.push({ icon: '🔥', value: s.burn[tier] + Math.floor(bonusPower * 0.5), label: 'Chama', color: '#ff8833' });
  }
  if (s.poison) {
    badges.push({ icon: '☠', value: s.poison[tier] + Math.floor(bonusPower * 0.5), label: 'Miasma', color: '#4cd97b' });
  }
  if (s.heal) {
    badges.push({ icon: '♥', value: s.heal[tier] + Math.floor(bonusPower * 0.5), label: 'Cura', color: '#ff7597' });
  }
  if (s.hasteAdj || s.hasteAll) {
    const val = (s.hasteAdj || s.hasteAll)[tier];
    badges.push({ icon: '⚡', value: `${val}s`, label: 'Pressa', color: '#ffe066' });
  }
  if (s.freezeDur) {
    badges.push({ icon: '❄', value: `${s.freezeDur[tier]}s`, label: 'Gelo', color: '#6fd6ff' });
  }
  if (s.cleanseSelf) {
    badges.push({ icon: '✦', value: `${s.cleanseSelf[tier]}`, label: 'Purifica', color: '#72efdd' });
  }
  if (s.executeBonusPct) {
    badges.push({ icon: '🩸', value: `+${Math.round(s.executeBonusPct[tier] * 100)}%`, label: 'Execução', color: '#ff4d6d' });
  }
  if (s.selfDamage) {
    badges.push({ icon: '🩸', value: `-${s.selfDamage[tier]}`, label: 'Custo', color: '#ff4d6d' });
  }
  if (s.selfBurn) {
    badges.push({ icon: '🔥', value: `+${s.selfBurn[tier]} si`, label: 'Auto-Chama', color: '#ff6b35' });
  }
  if (s.selfFreezeAlly) {
    badges.push({ icon: '❄', value: `${s.selfFreezeAlly[tier]}s si`, label: 'Auto-Gelo', color: '#b5179e' });
  }
  return badges;
}

// Procedural 2D Woodcut / Ink Engraving Artwork for all 18 Relics
export function drawRelicWoodcutArt(ctx, modelType, cx, cy, radius, accentColor = '#d4af63') {
  ctx.save();
  ctx.translate(cx, cy);
  const s = radius / 70;
  ctx.scale(s, s);

  // Etched hatching background circle
  ctx.strokeStyle = 'rgba(225, 200, 155, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();

  for (let y = -48; y <= 48; y += 8) {
    const halfW = Math.sqrt(Math.max(0, 56 * 56 - y * y));
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.85, y);
    ctx.lineTo(halfW * 0.85, y);
    ctx.stroke();
  }

  // Sunburst / occult rays
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  for (let a = 0; a < 12; a++) {
    const ang = (a * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 24, Math.sin(ang) * 24);
    ctx.lineTo(Math.cos(ang) * 58, Math.sin(ang) * 58);
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;

  ctx.strokeStyle = '#f2e3c6';
  ctx.fillStyle = '#1b1110';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (modelType) {
    case 'watch': {
      // Top ring & crown
      ctx.beginPath();
      ctx.arc(0, -48, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(-5, -39, 10, 8);
      ctx.strokeRect(-5, -39, 10, 8);
      // Watch case
      ctx.beginPath();
      ctx.arc(0, 6, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 6, 31, 0, Math.PI * 2);
      ctx.stroke();
      // Hands & Roman ticks
      ctx.strokeStyle = '#f2e3c6';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, -17);
      ctx.moveTo(0, 6);
      ctx.lineTo(16, 12);
      ctx.stroke();
      break;
    }
    case 'lighter': {
      // Brass body
      ctx.fillRect(-24, -4, 48, 48);
      ctx.strokeRect(-24, -4, 48, 48);
      // Hinged lid open
      ctx.beginPath();
      ctx.moveTo(-24, -4);
      ctx.lineTo(-42, -26);
      ctx.lineTo(-12, -36);
      ctx.lineTo(-8, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Spirit Flame
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(6, -6);
      ctx.quadraticCurveTo(26, -24, 8, -54);
      ctx.quadraticCurveTo(-12, -26, 6, -6);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'vial': {
      // Potion flask
      ctx.beginPath();
      ctx.moveTo(-10, -44);
      ctx.lineTo(10, -44);
      ctx.lineTo(8, -22);
      ctx.lineTo(32, 22);
      ctx.quadraticCurveTo(34, 42, 0, 42);
      ctx.quadraticCurveTo(-34, 42, -32, 22);
      ctx.lineTo(-8, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Toxic liquid inside
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(-21, 10);
      ctx.quadraticCurveTo(0, 4, 21, 10);
      ctx.lineTo(26, 26);
      ctx.quadraticCurveTo(0, 38, -26, 26);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'key': {
      // Ornate Key Bow
      ctx.beginPath();
      ctx.arc(-24, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.arc(-24, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
      // Shaft & ward teeth
      ctx.strokeStyle = '#f2e3c6';
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(46, 0);
      ctx.moveTo(28, 0);
      ctx.lineTo(28, 18);
      ctx.moveTo(38, 0);
      ctx.lineTo(38, 22);
      ctx.moveTo(46, 0);
      ctx.lineTo(46, 14);
      ctx.stroke();
      break;
    }
    case 'whistle': {
      ctx.beginPath();
      ctx.arc(-10, 8, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(4, -16, 40, 20);
      ctx.strokeRect(4, -16, 40, 20);
      // Frost blast lines
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(14, -26);
      ctx.lineTo(28, -46);
      ctx.moveTo(26, -24);
      ctx.lineTo(46, -38);
      ctx.stroke();
      break;
    }
    case 'bell': {
      ctx.beginPath();
      ctx.arc(0, 16, 36, Math.PI, 0);
      ctx.lineTo(42, 24);
      ctx.lineTo(-42, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Plunger
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(0, -34);
      ctx.moveTo(-12, -34);
      ctx.lineTo(12, -34);
      ctx.stroke();
      // Sound waves
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.arc(-28, -14, 14, -Math.PI * 0.9, -Math.PI * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(28, -14, 14, -Math.PI * 0.6, -Math.PI * 0.1);
      ctx.stroke();
      break;
    }
    case 'coin': {
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(26, 0);
      ctx.lineTo(0, 28);
      ctx.lineTo(-26, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.fill();
      break;
    }
    case 'gramophone': {
      // Base box
      ctx.fillRect(-34, 16, 56, 24);
      ctx.strokeRect(-34, 16, 56, 24);
      // Horn
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(10, 16);
      ctx.quadraticCurveTo(32, -8, -4, -36);
      ctx.lineTo(36, -48);
      ctx.lineTo(44, -4);
      ctx.quadraticCurveTo(32, 8, 18, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'lantern': {
      // Top & bottom caps
      ctx.beginPath();
      ctx.moveTo(-22, -26);
      ctx.lineTo(22, -26);
      ctx.lineTo(0, -44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeRect(-22, -26, 44, 56);
      // Inner flame glow
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, 2, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'suitcase': {
      ctx.fillRect(-42, -18, 84, 54);
      ctx.strokeRect(-42, -18, 84, 54);
      // Handle
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.lineTo(-14, -32);
      ctx.lineTo(14, -32);
      ctx.lineTo(14, -18);
      ctx.stroke();
      // Straps
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-22, -18);
      ctx.lineTo(-22, 36);
      ctx.moveTo(22, -18);
      ctx.lineTo(22, 36);
      ctx.stroke();
      break;
    }
    case 'pliers': {
      // Crossed Ticket Puncher Pliers
      ctx.beginPath();
      ctx.moveTo(-36, 38);
      ctx.lineTo(28, -36);
      ctx.moveTo(36, 38);
      ctx.lineTo(-28, -36);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, -4, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'candelabra': {
      ctx.beginPath();
      ctx.moveTo(0, 40);
      ctx.lineTo(0, -18);
      ctx.moveTo(-24, 40);
      ctx.lineTo(24, 40);
      ctx.moveTo(-34, 4);
      ctx.quadraticCurveTo(0, 18, 34, 4);
      ctx.lineTo(34, -16);
      ctx.moveTo(-34, 4);
      ctx.lineTo(-34, -16);
      ctx.stroke();
      // 3 Flames
      ctx.fillStyle = accentColor;
      [-34, 0, 34].forEach((x) => {
        ctx.beginPath();
        ctx.arc(x, -28, 7, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    }
    case 'mirror': {
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Crack lines
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-18, -22);
      ctx.lineTo(4, 2);
      ctx.lineTo(22, -10);
      ctx.moveTo(4, 2);
      ctx.lineTo(-10, 30);
      ctx.stroke();
      break;
    }
    case 'chest': {
      ctx.fillRect(-46, -12, 92, 48);
      ctx.strokeRect(-46, -12, 92, 48);
      ctx.beginPath();
      ctx.arc(0, -12, 46, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      // Chains & Lock
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(-36, -24);
      ctx.lineTo(36, 30);
      ctx.moveTo(36, -24);
      ctx.lineTo(-36, 30);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.fillRect(-9, -6, 18, 20);
      break;
    }
    case 'clocktower': {
      ctx.beginPath();
      ctx.moveTo(-26, 44);
      ctx.lineTo(-22, -24);
      ctx.lineTo(0, -48);
      ctx.lineTo(22, -24);
      ctx.lineTo(26, 44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, -4, 15, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'organ': {
      [-32, -16, 0, 16, 32].forEach((x, idx) => {
        const h = 38 + (2 - Math.abs(idx - 2)) * 16;
        ctx.fillStyle = idx === 2 ? accentColor : '#1b1110';
        ctx.fillRect(x - 6, 36 - h, 12, h);
        ctx.strokeRect(x - 6, 36 - h, 12, h);
      });
      ctx.fillStyle = '#1b1110';
      ctx.fillRect(-44, 24, 88, 18);
      ctx.strokeRect(-44, 24, 88, 18);
      break;
    }
    case 'locomotive': {
      // Boiler & Cab
      ctx.fillRect(-44, -14, 30, 38);
      ctx.strokeRect(-44, -14, 30, 38);
      ctx.fillRect(-14, -4, 52, 28);
      ctx.strokeRect(-14, -4, 52, 28);
      // Smokestack
      ctx.fillStyle = accentColor;
      ctx.fillRect(22, -28, 12, 24);
      ctx.strokeRect(22, -28, 12, 24);
      // Wheels
      [-28, -2, 22].forEach((wx) => {
        ctx.beginPath();
        ctx.arc(wx, 30, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      break;
    }
    case 'urn': {
      ctx.beginPath();
      ctx.moveTo(-18, -36);
      ctx.lineTo(18, -36);
      ctx.quadraticCurveTo(38, -8, 22, 30);
      ctx.lineTo(16, 42);
      ctx.lineTo(-16, 42);
      ctx.lineTo(-22, 30);
      ctx.quadraticCurveTo(-38, -8, -18, -36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Soul eye on urn
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.ellipse(0, -4, 16, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, -4, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'compass': {
      ctx.beginPath();
      ctx.arc(0, 2, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 2, 30, 0, Math.PI * 2);
      ctx.stroke();
      // Cracked compass needle
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(8, 2);
      ctx.lineTo(0, 28);
      ctx.lineTo(-8, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fracture crack across glass
      ctx.strokeStyle = '#ff6b7a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, -18);
      ctx.lineTo(-4, -2);
      ctx.lineTo(14, -10);
      ctx.stroke();
      break;
    }
    case 'musicbox': {
      // Base chest
      ctx.fillRect(-34, 4, 68, 32);
      ctx.strokeRect(-34, 4, 68, 32);
      // Open lid
      ctx.beginPath();
      ctx.moveTo(-34, 4);
      ctx.lineTo(-24, -28);
      ctx.lineTo(36, -28);
      ctx.lineTo(34, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Floating musical notes
      ctx.strokeStyle = accentColor;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(-10, -8, 5, 0, Math.PI * 2);
      ctx.arc(10, -14, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-5, -8);
      ctx.lineTo(-5, -34);
      ctx.lineTo(15, -40);
      ctx.lineTo(15, -14);
      ctx.stroke();
      break;
    }
    case 'victrola': {
      // Ornate wooden base
      ctx.fillRect(-34, 14, 68, 26);
      ctx.strokeRect(-34, 14, 68, 26);
      // Vinyl record
      ctx.beginPath();
      ctx.ellipse(0, 14, 28, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Imperial brass horn
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(-18, 12);
      ctx.quadraticCurveTo(-24, -16, 4, -28);
      ctx.lineTo(30, -40);
      ctx.quadraticCurveTo(36, -12, 12, -2);
      ctx.quadraticCurveTo(-8, 4, -12, 12);
      ctx.stroke();
      break;
    }
    case 'blade': {
      // Curved brass dagger
      ctx.beginPath();
      ctx.moveTo(28, -38);
      ctx.quadraticCurveTo(10, -4, -16, 18);
      ctx.lineTo(-24, 10);
      ctx.quadraticCurveTo(-2, -16, 28, -38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crossguard & grip
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(-28, 2);
      ctx.lineTo(-8, 24);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-18, 13);
      ctx.lineTo(-34, 30);
      ctx.stroke();
      // Blood drop accent
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.arc(14, 16, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'boiler': {
      // Pressurized cylindrical tank
      ctx.beginPath();
      ctx.roundRect(-28, -24, 56, 58, 10);
      ctx.fill();
      ctx.stroke();
      // Pressure gauge
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, -4, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(10, -10);
      ctx.stroke();
      // Vent pipes + sparks
      ctx.strokeStyle = '#f2e3c6';
      ctx.beginPath();
      ctx.moveTo(-18, -24);
      ctx.lineTo(-18, -40);
      ctx.moveTo(18, -24);
      ctx.lineTo(18, -40);
      ctx.stroke();
      break;
    }
    case 'pact_seal': {
      // Wax seal octagon + occult star
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 - Math.PI / 8;
        const px = Math.cos(ang) * 34;
        const py = Math.sin(ang) * 34;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(20, 14);
      ctx.lineTo(-20, 14);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.lineTo(20, -14);
      ctx.lineTo(-20, -14);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'torn_ticket': {
      ctx.beginPath();
      ctx.moveTo(-30, -34);
      ctx.lineTo(30, -34);
      ctx.lineTo(30, -4);
      ctx.lineTo(14, 4);
      ctx.lineTo(24, 16);
      ctx.lineTo(30, 34);
      ctx.lineTo(-30, 34);
      ctx.lineTo(-30, 12);
      ctx.lineTo(-14, 2);
      ctx.lineTo(-24, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Jagged tear line
      ctx.strokeStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.moveTo(-26, -6);
      ctx.lineTo(-4, 6);
      ctx.lineTo(10, -4);
      ctx.lineTo(26, 8);
      ctx.stroke();
      break;
    }
    case 'rust_chain': {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4.5;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(i * 18, i * 16, 16, 9, Math.PI / 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f2e3c6';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'empty_hourglass': {
      ctx.beginPath();
      ctx.moveTo(-24, -36);
      ctx.lineTo(24, -36);
      ctx.lineTo(4, 0);
      ctx.lineTo(24, 36);
      ctx.lineTo(-24, 36);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(-28, -36);
      ctx.lineTo(28, -36);
      ctx.moveTo(-28, 36);
      ctx.lineTo(28, 36);
      ctx.stroke();
      break;
    }
    case 'ashtray': {
      // Ornate silver ashtray with rising purifying wisp
      ctx.beginPath();
      ctx.ellipse(0, 14, 38, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 12, 26, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Rising clean smoke spirals
      ctx.beginPath();
      ctx.moveTo(-8, 6);
      ctx.bezierCurveTo(-20, -14, 14, -22, -4, -44);
      ctx.moveTo(10, 4);
      ctx.bezierCurveTo(22, -12, -8, -24, 12, -42);
      ctx.stroke();
      break;
    }
    case 'logbook': {
      // Open conductor route logbook with brass clasp & compass star
      ctx.fillRect(-38, -26, 38, 56);
      ctx.strokeRect(-38, -26, 38, 56);
      ctx.fillRect(0, -26, 38, 56);
      ctx.strokeRect(0, -26, 38, 56);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      for (let ly = -14; ly <= 18; ly += 10) {
        ctx.beginPath();
        ctx.moveTo(-30, ly);
        ctx.lineTo(-8, ly);
        ctx.moveTo(8, ly);
        ctx.lineTo(30, ly);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(19, -8, 6, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'signet': {
      // Heavy occult conductor signet stamp
      ctx.beginPath();
      ctx.moveTo(-10, -42);
      ctx.lineTo(10, -42);
      ctx.lineTo(14, -12);
      ctx.lineTo(32, 16);
      ctx.lineTo(-32, 16);
      ctx.lineTo(-14, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-36, 16, 72, 14);
      ctx.strokeRect(-36, 16, 72, 14);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -26, 7, 0, Math.PI * 2);
      ctx.moveTo(-20, 36);
      ctx.lineTo(20, 36);
      ctx.stroke();
      break;
    }
    default: {
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function wrapCardText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(' ');
  let line = '';
  const lines = [];
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  const slice = lines.slice(0, maxLines);
  if (lines.length > maxLines && slice.length > 0) {
    let last = slice[slice.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}...`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    slice[slice.length - 1] = `${last}...`;
  }
  slice.forEach((l, i) => {
    ctx.fillText(l, x, y + i * lineHeight);
  });
}

/**
 * Draws a complete 2D Inscryption-style aged parchment card onto a Canvas (used for both 3D flat table cards and 2D zoom inspection)
 */
export function renderInscryptionCardCanvas(def, tier = 0, sigilId = null, options = {}) {
  const canvas = options.canvas || document.createElement('canvas');
  const w = options.width || 420;
  const h = options.height || 560;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // 1. Aged Parchment Base (distinct palettes for Bronze, Prata, Ouro & Cursed)
  const parchGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.08, w * 0.5, h * 0.5, w * 0.82);
  if (def.cursed) {
    parchGrad.addColorStop(0, '#5a3642');
    parchGrad.addColorStop(0.58, '#2d1821');
    parchGrad.addColorStop(1, '#14080d');
  } else if (tier === 1) {
    // Prata: cool moonlit vellum
    parchGrad.addColorStop(0, '#e5ecf2');
    parchGrad.addColorStop(0.62, '#b9c6d2');
    parchGrad.addColorStop(1, '#5d6c7a');
  } else if (tier >= 2) {
    // Ouro: luminous gilded ivory parchment
    parchGrad.addColorStop(0, '#faecc8');
    parchGrad.addColorStop(0.58, '#dec07c');
    parchGrad.addColorStop(1, '#7c5a1f');
  } else {
    // Bronze: warm aged sepia parchment
    parchGrad.addColorStop(0, '#ead8b6');
    parchGrad.addColorStop(0.65, '#c7ab7c');
    parchGrad.addColorStop(1, '#6f5332');
  }
  ctx.fillStyle = parchGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle parchment fibers, soot flecks & state-specific aging
  ctx.strokeStyle = def.cursed
    ? 'rgba(255, 100, 140, 0.08)'
    : (tier === 1 ? 'rgba(30, 48, 66, 0.07)' : 'rgba(60, 35, 18, 0.08)');
  ctx.lineWidth = 1;
  for (let y = 12; y < h; y += 7) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + ((y % 14) - 7) * 0.35);
    ctx.stroke();
  }

  // Cursed cards: charred edge vignette & crimson ember cracks
  if (def.cursed) {
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.lineWidth = 1.6;
    const cracks = [
      [14, 90, 42, 118, 28, 145],
      [w - 14, 170, w - 46, 194, w - 30, 224],
      [20, h - 130, 52, h - 110, 38, h - 82]
    ];
    for (const [x1, y1, x2, y2, x3, y3] of cracks) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Dark Ink Outer Frame + Tier Metal Inner Trim + Ornate Corner Brackets
  ctx.strokeStyle = '#140b09';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  const tierBorders = ['#9a582b', '#8fa8c2', '#e2ac38'];
  const tierBgBadges = ['#3d2010', '#23303d', '#473208'];
  const frameColor = def.cursed ? '#be185d' : (tierBorders[tier] || tierBorders[0]);
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = tier >= 2 ? 5 : 4;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Inner hairline frame (double filigree for Prata/Ouro)
  ctx.strokeStyle = tier >= 2 ? 'rgba(226, 172, 56, 0.65)' : 'rgba(26, 15, 12, 0.45)';
  ctx.lineWidth = tier >= 1 ? 1.8 : 1.5;
  ctx.strokeRect(23, 23, w - 46, h - 46);

  // Railway Ticket Side Punch Notches (picote ferroviário)
  const notchY = h * 0.54;
  for (const nx of [0, w]) {
    ctx.fillStyle = '#0e0809';
    ctx.beginPath();
    ctx.arc(nx, notchY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nx, notchY, 11, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cursed charred/torn bite marks along top & bottom edges
  if (def.cursed) {
    ctx.fillStyle = '#0d0609';
    for (const [bx, by, br] of [[w * 0.28, 0, 8], [w * 0.72, h, 9], [w * 0.18, h, 6]]) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ornate Corner Brackets & Rivets
  const corners = [[26, 26, 1, 1], [w - 26, 26, -1, 1], [26, h - 26, 1, -1], [w - 26, h - 26, -1, -1]];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * 14);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * 14, cy);
    ctx.stroke();

    ctx.fillStyle = '#1a0f0c';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = frameColor;
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Top Header Banner (Card Name)
  ctx.fillStyle = def.cursed ? 'rgba(190, 24, 93, 0.18)' : 'rgba(26, 15, 12, 0.13)';
  ctx.fillRect(26, 26, w - 52, 54);
  ctx.strokeStyle = def.cursed ? '#9d174d' : '#2b1912';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, w - 52, 54);

  ctx.fillStyle = def.cursed ? '#ffe4e6' : '#180d09';
  ctx.font = 'bold 25px Georgia, "Cinzel", serif';
  ctx.textAlign = 'center';
  ctx.fillText(def.name.toUpperCase(), w * 0.5, 61, w - 72);

  // 3. Sub-Header Meta Bar: Tactical Weight Pips (Left), Tier+Tag Pill (Center), Cooldown (Right)
  const wVal = def.weight || 1;
  const weightPips = '●'.repeat(wVal) + '○'.repeat(Math.max(0, 3 - wVal));
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = def.cursed ? '#fecdd3' : '#382015';
  ctx.fillText(`${weightPips} ⚖${wVal}`, 30, 104);

  const rarMeta = getRelicRarityMeta(def);
  ctx.textAlign = 'center';
  ctx.fillStyle = def.cursed ? '#4c0519' : (tierBgBadges[tier] || tierBgBadges[0]);
  ctx.fillRect(w * 0.5 - 94, 86, 188, 24);
  ctx.strokeStyle = rarMeta.color || frameColor;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(w * 0.5 - 94, 86, 188, 24);
  ctx.fillStyle = def.cursed ? '#fda4af' : rarMeta.color;
  ctx.font = 'bold 12px monospace';
  ctx.fillText(
    def.cursed ? `AMALDIÇOADA · ${def.tag.toUpperCase()}` : `${TIERS[tier].toUpperCase()} · ${rarMeta.label.toUpperCase()} · ${def.tag.toUpperCase()}`,
    w * 0.5,
    102,
    180
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = def.cursed ? '#fecdd3' : '#1f110d';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`⏱${def.cooldown.toFixed(1)}s`, w - 30, 104);

  // 4. Central Woodcut Illustration Frame with Tag Aura & Atmospheric Vignette
  const artX = 32;
  const artY = 118;
  const artW = w - 64;
  const artH = 224;

  ctx.fillStyle = '#120a0b';
  ctx.fillRect(artX, artY, artW, artH);

  const tagTint = TAG_ART_TINTS[def.tag] || 'rgba(212, 175, 99, 0.14)';
  const artGlow = ctx.createRadialGradient(w * 0.5, artY + artH * 0.5, 12, w * 0.5, artY + artH * 0.5, artW * 0.55);
  artGlow.addColorStop(0, tagTint);
  artGlow.addColorStop(1, 'rgba(10, 6, 7, 0)');
  ctx.fillStyle = artGlow;
  ctx.fillRect(artX, artY, artW, artH);

  ctx.strokeStyle = def.cursed ? '#831843' : '#2b1912';
  ctx.lineWidth = 3;
  ctx.strokeRect(artX, artY, artW, artH);

  // Draw dedicated .webp illustration if loaded; otherwise fall back to procedural woodcut art
  const loadedArtImg = getLoadedCardArt(def.id);
  if (loadedArtImg && loadedArtImg.complete && loadedArtImg.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(artX + 2, artY + 2, artW - 4, artH - 4);
    ctx.clip();

    // Aspect-preserving cover crop centered in the illustration window
    const imgRatio = loadedArtImg.naturalWidth / loadedArtImg.naturalHeight;
    const boxRatio = (artW - 4) / (artH - 4);
    let drawW = artW - 4;
    let drawH = artH - 4;
    let drawX = artX + 2;
    let drawY = artY + 2;
    if (imgRatio > boxRatio) {
      drawW = drawH * imgRatio;
      drawX = artX + 2 - (drawW - (artW - 4)) * 0.5;
    } else {
      drawH = drawW / imgRatio;
      drawY = artY + 2 - (drawH - (artH - 4)) * 0.5;
    }
    ctx.drawImage(loadedArtImg, drawX, drawY, drawW, drawH);

    // Subtle dark ink edge vignette so the illustration blends with the parchment frame
    const vig = ctx.createRadialGradient(
      w * 0.5, artY + artH * 0.5, Math.min(artW, artH) * 0.25,
      w * 0.5, artY + artH * 0.5, Math.max(artW, artH) * 0.62
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(12, 6, 8, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(artX + 2, artY + 2, artW - 4, artH - 4);
    ctx.restore();
  } else {
    drawRelicWoodcutArt(ctx, def.model, w * 0.5, artY + artH * 0.5, 86, def.accent);
  }

  // 5. Sigil Stamp Patch + Resonance Halo
  const activeSig = sigilId ? SIGILS[sigilId] : null;
  const latentSig = SIGILS[def.defaultSigil];
  const resonant = hasSigilResonance(def, sigilId);

  if (activeSig) {
    const sx = w - 74;
    const sy = artY + artH - 42;
    if (resonant) {
      ctx.save();
      ctx.strokeStyle = '#f5d88c';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(sx, sy, 37, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#12090c';
    ctx.beginPath();
    ctx.arc(sx, sy, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = activeSig.color;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = activeSig.color;
    ctx.font = '30px serif';
    ctx.textAlign = 'center';
    ctx.fillText(activeSig.glyph, sx, sy + 10);
  } else if (latentSig) {
    ctx.fillStyle = 'rgba(235, 215, 180, 0.28)';
    ctx.font = '19px serif';
    ctx.textAlign = 'left';
    ctx.fillText(latentSig.glyph, artX + 10, artY + 26);
  }

  // 6. Parchment Rules Box
  const descY = artY + artH + 12;
  ctx.fillStyle = def.cursed ? 'rgba(20, 8, 14, 0.45)' : 'rgba(34, 18, 12, 0.09)';
  ctx.fillRect(30, descY, w - 60, 108);
  ctx.strokeStyle = def.cursed ? 'rgba(244, 114, 182, 0.35)' : 'rgba(43, 25, 18, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(30, descY, w - 60, 108);

  ctx.fillStyle = def.cursed ? '#fde8ef' : '#1e100a';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  wrapCardText(ctx, def.describe(tier), w * 0.5, descY + 27, w - 80, 22, 3);

  if (activeSig) {
    ctx.fillStyle = def.cursed ? '#fda4af' : (resonant ? '#7c2d12' : '#5e1914');
    ctx.font = 'italic bold 14px Georgia, serif';
    const resLabel = resonant ? ' · ◈ Ressonância (+2 Poder)' : '';
    ctx.fillText(`${activeSig.glyph} ${activeSig.name}${resLabel}`, w * 0.5, descY + 98, w - 76);
  } else {
    const tTags = extractTacticalTags(def, sigilId);
    if (tTags.length > 0) {
      ctx.fillStyle = def.cursed ? '#f9a8d4' : '#5b3416';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(tTags.slice(0, 3).join(' · '), w * 0.5, descY + 98, w - 76);
    }
  }

  // 7. Bottom Inscryption Corner Stat Seals + Center Risk/Bonus Indicator
  const badges = extractPrimaryBadges(def, tier, options.bonusPower || 0);
  const sealY = h - 46;

  if (badges.length > 0) {
    const leftB = badges[0];
    drawStatSeal(ctx, 74, sealY, leftB.icon, leftB.value, leftB.color);
  }
  if (badges.length > 1) {
    const rightB = badges[1];
    drawStatSeal(ctx, w - 74, sealY, rightB.icon, rightB.value, rightB.color);
  } else {
    drawStatSeal(ctx, w - 74, sealY, '⏱', `${def.cooldown}s`, '#d4af63');
  }

  // Center micro-seal for Bonus Power or 3rd stat/cost
  if (options.bonusPower > 0) {
    drawStatSeal(ctx, w * 0.5, sealY, '✦', `+${options.bonusPower}`, '#ffe066', 76);
  } else if (badges.length > 2) {
    const thirdB = badges[2];
    drawStatSeal(ctx, w * 0.5, sealY, thirdB.icon, thirdB.value, thirdB.color, 84);
  }

  return canvas;
}

function drawStatSeal(ctx, x, y, icon, val, accentHex, boxWidth = 92) {
  ctx.save();
  ctx.fillStyle = '#1b0f0d';
  ctx.fillRect(x - boxWidth * 0.5, y - 22, boxWidth, 38);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x - boxWidth * 0.5, y - 22, boxWidth, 38);

  ctx.fillStyle = accentHex;
  ctx.font = boxWidth < 90 ? 'bold 18px monospace' : 'bold 21px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${icon}${val}`, x, y + 5, boxWidth - 8);
  ctx.restore();
}

/**
 * Draws the official 1924 Art Deco card back ("Expresso do Além — 1924")
 * for hidden cards, mystery rewards, and narrative events.
 */
export function renderCardBackCanvas(options = {}) {
  const canvas = options.canvas || document.createElement('canvas');
  const w = options.width || 420;
  const h = options.height || 560;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep obsidian-burgundy railway ticket stock
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.06, w * 0.5, h * 0.5, w * 0.85);
  bg.addColorStop(0, '#2a1820');
  bg.addColorStop(0.55, '#170e13');
  bg.addColorStop(1, '#090507');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Outer ink border + gilded double frame
  ctx.strokeStyle = '#070405';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  ctx.strokeStyle = '#d4af63';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.strokeStyle = 'rgba(212, 175, 99, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  // Side railway punch notches
  for (const nx of [0, w]) {
    ctx.fillStyle = '#050304';
    ctx.beginPath();
    ctx.arc(nx, h * 0.5, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4af63';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Central Art Deco Sunburst & Eclipse Crest
  const cx = w * 0.5;
  const cy = h * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(212, 175, 99, 0.22)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.lineTo(Math.cos(a) * 116, Math.sin(a) * 116);
    ctx.stroke();
  }

  // Concentric occult railway rings
  ctx.strokeStyle = '#d4af63';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Eclipse disc
  ctx.fillStyle = '#090507';
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f5d88c';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#f5d88c';
  ctx.font = 'bold 28px Georgia, "Cinzel", serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦', 0, 10);
  ctx.restore();

  // Top & Bottom Art Deco Typography
  ctx.fillStyle = '#f0d28b';
  ctx.font = 'bold 22px Georgia, "Cinzel", serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXPRESSO DO ALÉM', cx, 88);

  ctx.fillStyle = 'rgba(240, 210, 139, 0.75)';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('— LINHA NOTURNA · 1924 —', cx, h - 66);

  return canvas;
}

/**
 * Renders a square thumbnail (e.g. 64×64) for encounter/shop/altar cards using
 * the card's dedicated .webp artwork when loaded, falling back to procedural
 * woodcut art until the asset is ready.
 */
export function renderRelicThumbCanvas(canvas, def) {
  if (!canvas || !def) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width || 64;
  const h = canvas.height || 64;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#140c0c';
  ctx.fillRect(0, 0, w, h);

  const loadedImg = getLoadedCardArt(def.id);
  if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
    const imgRatio = loadedImg.naturalWidth / loadedImg.naturalHeight;
    const boxRatio = w / h;
    let drawW = w;
    let drawH = h;
    let drawX = 0;
    let drawY = 0;
    if (imgRatio > boxRatio) {
      drawW = drawH * imgRatio;
      drawX = -(drawW - w) * 0.5;
    } else {
      drawH = drawW / imgRatio;
      drawY = -(drawH - h) * 0.5;
    }
    ctx.drawImage(loadedImg, drawX, drawY, drawW, drawH);

    // Subtle dark edge vignette + thin antique-brass inner border
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.24, w * 0.5, h * 0.5, w * 0.68);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(12, 6, 8, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(212, 175, 99, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  } else {
    drawRelicWoodcutArt(ctx, def.model, w * 0.5, h * 0.5, Math.min(w, h) * 0.40, def.accent);
  }
}

