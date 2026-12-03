// 2D Inscryption-Style Card Renderer, Woodcut Ink Artworks & Deep Card Analysis

import { RELICS, SIGILS, TIERS } from './data.js';

export const CARD_LORE_AND_TIPS = {
  relogio_bolso: {
    lore: '“Os ponteiros pararam às 23h59 da noite do descarrilamento, mas o tique-taque ainda apressa o coração de quem o segura.”',
    positioning: 'Posicione ENTRE duas relíquias ofensivas ou lentas (slots centrais) para acelerar ambas com Pressa.',
    synergies: ['Sineta de Recepção (ativa tiro duplo por vizinhança de Tempo)', 'Chave do Quarto 13', 'Locomotiva em Miniatura']
  },
  isqueiro_latao: {
    lore: '“Gravado com as iniciais de um diplomata que nunca chegou ao destino. Sua chama não aquece — apenas consome lembranças.”',
    positioning: 'Coloque imediatamente à ESQUERDA da sua peça mais pesada ou importante para carregá-la a cada disparo.',
    synergies: ['Lanterna de Neblina (ativa o dano bônus de ardência)', 'Baú Acorrentado', 'Urna de Obsidiana']
  },
  frasco_lagrimas: {
    lore: '“Recolhidas no vagão de primeira classe. Uma única gota atravessa o aço mais espesso.”',
    positioning: 'Não depende de adjacência; ótimo nas BORDAS (slot 0 ou 7) para sustentar sua Essência enquanto aplica Miasma.',
    synergies: ['Órgão dos Suspiros (ajuda a atingir o limiar de 15 acúmulos)', 'Urna de Obsidiana']
  },
  chave_quarto13: {
    lore: '“Não existe cabine número 13 neste trem. Ainda assim, a fechadura gira sozinha a cada badalada vizinha.”',
    positioning: 'Deve ficar ENTRE as duas peças de menor Cooldown do seu tabuleiro para ganhar poder explosivo ao longo do duelo.',
    synergies: ['Sineta de Recepção', 'Isqueiro de Latão', 'Candelabro Carmesim', 'Sigilo do Eco']
  },
  apito_condutor: {
    lore: '“Quando soa no corredor vazio, até as engrenagens do oponente congelam em respeito.”',
    positioning: 'Coloque ao lado da Sineta de Recepção para conceder a tag Tempo adjacente enquanto trava peças inimigas.',
    synergies: ['Sineta de Recepção', 'Espelho de Camarim', 'Sigilo da Engrenagem']
  },
  campainha_hotel: {
    lore: '“Retirada do balcão do Grand Hotel da Estação Central. Toca duas vezes quando o tempo se curva perto dela.”',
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
    positioning: 'Peça pivô de 2 slots: posicione no meio do tabuleiro para dar Pressa a dois vizinhos enquanto empilha Escudo e Miasma.',
    synergies: ['Órgão dos Suspiros', 'Mala Diplomática', 'Chave do Quarto 13']
  },
  lanterna_neblina: {
    lore: '“Seu vidro âmbar revela silhuetas do lado de fora da janela onde só deveria haver abismo.”',
    positioning: 'Combine com qualquer aplicador rápido de Chama (ou Sigilo da Brasa) para garantir que o inimigo já esteja ardendo.',
    synergies: ['Isqueiro de Latão', 'Candelabro Carmesim', 'Órgão dos Suspiros']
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
    synergies: ['Sineta de Recepção', 'Chave do Quarto 13', 'Lanterna de Neblina', 'Relógio de Carrilhão']
  },
  espelho_trincado: {
    lore: '“Quem encara a fissura vê o próprio rosto décadas mais velho, paralisado no reflexo frio.”',
    positioning: 'Posicione entre duas peças de alto impacto (3 slots ou atacantes principais) para carregá-las enquanto congela o inimigo.',
    synergies: ['Baú Acorrentado', 'Órgão dos Suspiros', 'Sineta de Recepção']
  },
  bau_acorrentado: {
    lore: '“As correntes tremem a cada movimento na mesa. Quando finalmente cede, esmaga tudo à frente.”',
    positioning: 'Funciona melhor em tabuleiros com muitas peças rápidas de 1 slot, que recarregam o Baú continuamente.',
    synergies: ['Sineta de Recepção', 'Chave do Quarto 13', 'Mala Diplomática']
  },
  relogio_carrilhao: {
    lore: '“O coração mecânico do vagão-salão. Quando badala a meia-noite, todo o seu lado da mesa entra em frenesi.”',
    positioning: 'Carregue-o com Isqueiro de Latão ou Espelho de Camarim para manter Pressa global permanente na sua mesa.',
    synergies: ['Candelabro Carmesim', 'Isqueiro de Latão', 'Espelho de Camarim']
  },
  orgao_tubos: {
    lore: '“Seus tubos sopram cinzas e vapores tóxicos. O acorde final só soa quando a vítima já está saturada.”',
    positioning: 'Acompanhe com Isqueiro de Latão, Frasco de Lágrimas ou Gramofone para cruzar rapidamente os 15 acúmulos.',
    synergies: ['Urna de Obsidiana', 'Gramofone Espectral', 'Lanterna de Neblina']
  },
  locomotiva_miniatura: {
    lore: '“Alimentada por brasas reais, ganha velocidade a cada volta nos trilhos até tornar-se imparável.”',
    positioning: 'Proteja-a com Escudos e Gelo nos primeiros segundos; após 3 disparos ela domina o duelo sozinha.',
    synergies: ['Relógio Parado', 'Espelho de Camarim', 'Sigilo do Eco']
  },
  urna_obsidiana: {
    lore: '“Guarda as cinzas de passageiros que perderam todas as marcas do bilhete. Cresce com cada maldição lançada.”',
    positioning: 'Construa a mesa com múltiplos aplicadores rápidos de Chama e Miasma para alimentar a Urna sem parar.',
    synergies: ['Candelabro Carmesim (dispara 2x Chama = 2x crescimento!)', 'Órgão dos Suspiros', 'Isqueiro de Latão']
  },
  bussola_quebrada: {
    lore: '“A agulha rachada não aponta para o norte — gira em direção a outras lembranças antigas sobre a mesa.”',
    positioning: 'Coloque ENTRE duas peças da tag Relíquia (Sineta, Caixinha de Música ou Vitrola) para acelerar ambas continuamente.',
    synergies: ['Sineta de Recepção', 'Caixinha de Música', 'Vitrola Imperial']
  },
  caixinha_musica: {
    lore: '“Quando a tampa se abre, uma bailarina de latão gira sob a neblina, restaurando o fôlego e encantando peças irmãs.”',
    positioning: 'Posicione no centro de um tabuleiro de Relíquias para amplificar o poder dos vizinhos enquanto sustenta sua Essência.',
    synergies: ['Bússola Quebrada', 'Vitrola Imperial', 'Sineta de Recepção']
  },
  vitrola_imperial: {
    lore: '“O orgulho do vagão-salão de 1922. Cada relíquia antiga na mesa ressoa na sua corneta dourada.”',
    positioning: 'Âncora principal do arquétipo Relíquia: quanto mais peças de Relíquia estiverem na mesa, mais devastador o disparo.',
    synergies: ['Bússola Quebrada', 'Caixinha de Música', 'Sineta de Recepção', 'Sigilo do Eco']
  },
  lamina_latao: {
    lore: '“Um abridor de cartas afiado demais para papel. Corta o oponente em segundos — mas exige um tributo de sangue.”',
    positioning: 'Altíssimo DPS por apenas 1 slot; combine com Cura (Frasco, Caixinha) ou Sigilo Sanguessuga para anular o custo.',
    synergies: ['Frasco de Lágrimas', 'Alicate de Almas', 'Sigilo Sanguessuga']
  },
  caldeira_instavel: {
    lore: '“Válvulas rachadas cospem brasas para os dois lados da cabine. Quem domina o calor vence antes de virar cinzas.”',
    positioning: 'Posicione entre peças rápidas de Chama ou Escudo (que absorve a auto-Chama) para explodir o oponente rapidamente.',
    synergies: ['Lanterna de Neblina', 'Mala Diplomática (absorve a auto-Chama)', 'Órgão dos Suspiros']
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
    synergies: ['Relógio Parado', 'Sineta de Recepção', 'Altar do Picotador']
  }
};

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

  // 1. Aged Parchment Base with Vignette Ink Border
  const parchGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.1, w * 0.5, h * 0.5, w * 0.78);
  parchGrad.addColorStop(0, '#e3cfa9');
  parchGrad.addColorStop(0.68, '#c6ab7d');
  parchGrad.addColorStop(1, '#7a5e3a');
  ctx.fillStyle = parchGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle parchment grain lines
  ctx.strokeStyle = 'rgba(60, 35, 18, 0.08)';
  ctx.lineWidth = 1;
  for (let y = 12; y < h; y += 7) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + ((y % 14) - 7) * 0.3);
    ctx.stroke();
  }

  // Dark Ink Outer Frame + Tier Metal Inner Trim
  ctx.strokeStyle = '#1a0f0c';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  const tierBorders = ['#8c4f27', '#7b93ab', '#d49b27'];
  const tierBgBadges = ['#3d2010', '#23303d', '#473208'];
  ctx.strokeStyle = def.cursed ? '#9d174d' : (tierBorders[tier] || tierBorders[0]);
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Corner Ink Rivets
  const corners = [[26, 26], [w - 26, 26], [26, h - 26], [w - 26, h - 26]];
  ctx.fillStyle = '#1a0f0c';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Top Header Banner (Card Name)
  ctx.fillStyle = 'rgba(26, 15, 12, 0.13)';
  ctx.fillRect(24, 24, w - 48, 56);
  ctx.strokeStyle = '#2b1912';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, 56);

  ctx.fillStyle = '#180d09';
  ctx.font = 'bold 26px Georgia, "Cinzel", serif';
  ctx.textAlign = 'center';
  ctx.fillText(def.name.toUpperCase(), w * 0.5, 60, w - 70);

  // 3. Sub-Header Meta Bar: Slot Pips (Left), Tag (Center), Cooldown (Right)
  const slotPips = '▮'.repeat(def.size) + '▯'.repeat(Math.max(0, 3 - def.size));
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#382015';
  ctx.fillText(`${slotPips} ${def.size}S`, 30, 104);

  // Tier + Tag Pill in Center
  ctx.textAlign = 'center';
  ctx.fillStyle = def.cursed ? '#4c0519' : (tierBgBadges[tier] || tierBgBadges[0]);
  ctx.fillRect(w * 0.5 - 86, 86, 172, 24);
  ctx.fillStyle = def.cursed ? '#fda4af' : '#f7e7c4';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(
    def.cursed ? `AMALDIÇOADA · ${def.tag.toUpperCase()}` : `${TIERS[tier].toUpperCase()} · ${def.tag.toUpperCase()}`,
    w * 0.5,
    103
  );

  // Cooldown Stamp on Right
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1f110d';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(`⏱${def.cooldown.toFixed(1)}s`, w - 30, 104);

  // 4. Central Woodcut Illustration Frame (Inscryption style dark ink box)
  const artX = 32;
  const artY = 118;
  const artW = w - 64;
  const artH = 228;

  ctx.fillStyle = '#140c0c';
  ctx.fillRect(artX, artY, artW, artH);
  ctx.strokeStyle = '#2b1912';
  ctx.lineWidth = 3;
  ctx.strokeRect(artX, artY, artW, artH);

  drawRelicWoodcutArt(ctx, def.model, w * 0.5, artY + artH * 0.5, 86, def.accent);

  // 5. Sigil Stamp Patch (Active Sigil glowing on right of artwork, or faint Latent Sigil watermark)
  const activeSig = sigilId ? SIGILS[sigilId] : null;
  const latentSig = SIGILS[def.defaultSigil];

  if (activeSig) {
    const sx = w - 74;
    const sy = artY + artH - 42;
    ctx.fillStyle = '#12090c';
    ctx.beginPath();
    ctx.arc(sx, sy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = activeSig.color;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = activeSig.color;
    ctx.font = '32px serif';
    ctx.textAlign = 'center';
    ctx.fillText(activeSig.glyph, sx, sy + 11);
  } else if (latentSig) {
    // Subtle sacrifice sigil watermark in top-left of art frame
    ctx.fillStyle = 'rgba(235, 215, 180, 0.25)';
    ctx.font = '20px serif';
    ctx.textAlign = 'left';
    ctx.fillText(latentSig.glyph, artX + 10, artY + 26);
  }

  // 6. Parchment Rules Box
  const descY = artY + artH + 14;
  ctx.fillStyle = 'rgba(34, 18, 12, 0.09)';
  ctx.fillRect(30, descY, w - 60, 104);
  ctx.strokeStyle = 'rgba(43, 25, 18, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(30, descY, w - 60, 104);

  ctx.fillStyle = '#1e100a';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  wrapCardText(ctx, def.describe(tier), w * 0.5, descY + 28, w - 82, 23, 3);

  if (activeSig) {
    ctx.fillStyle = '#5e1914';
    ctx.font = 'italic bold 15px Georgia, serif';
    ctx.fillText(`${activeSig.glyph} ${activeSig.name}`, w * 0.5, descY + 95, w - 80);
  }

  // 7. Bottom Inscryption Corner Stat Seals (Attack / Shield / Burn / Poison / Speed)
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
    // Draw slot/cooldown seal on bottom right if single stat
    drawStatSeal(ctx, w - 74, sealY, '⏱', `${def.cooldown}s`, '#d4af63');
  }

  return canvas;
}

function drawStatSeal(ctx, x, y, icon, val, accentHex) {
  ctx.save();
  ctx.fillStyle = '#1b0f0d';
  ctx.fillRect(x - 46, y - 22, 92, 38);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x - 46, y - 22, 92, 38);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${icon}${val}`, x, y + 5);
  ctx.restore();
}

