// Narrative Risk/Reward Events for Expresso do Além

export const NARRATIVE_EVENTS = [
  {
    id: 'passageiro_perdido',
    title: 'Passageiro Perdido',
    subtitle: 'Um viajante de sobrecasaca rasgada tateia as paredes do corredor, murmurando sobre uma estação que já passou.',
    quote: '“Um passageiro sem destino... Caridade custa latão, mas o saque sempre cobra um preço.”',
    choices: [
      {
        id: 'help',
        tag: 'CARIDADE',
        title: 'Oferecer Passagem (-4 ◈)',
        desc: 'Entregue 4 Óbolos para guiá-lo. Ele retribui com 1 Relíquia aleatória e +15 de Essência Máxima.',
        metaLeft: '+1 Relíquia · +15 HP Máx',
        metaRight: '-4 ◈',
        disabled: (state) => state.obols < 4
      },
      {
        id: 'loot',
        tag: 'SAQUE ARRISCADO',
        title: 'Revistar sua Maleta',
        desc: '60% de chance de encontrar +7 Óbolos de Latão; 40% de sofrer um calafrio espectral (-15 Essência Máx).',
        metaLeft: '60% +7◈ · 40% -15 HP',
        metaRight: 'Arriscar'
      },
      {
        id: 'ignore',
        tag: 'PRUDÊNCIA',
        title: 'Seguir em Silêncio',
        desc: 'Desvie do vulto sem olhar nos olhos dele e retorne ao itinerário.',
        metaLeft: 'Sem risco',
        metaRight: 'Continuar'
      }
    ]
  },
  {
    id: 'bilhete_falsificado',
    title: 'Bilhete Falsificado',
    subtitle: 'Sobre o banco de veludo repousa um bilhete de primeira classe com a tinta ainda úmida e um carimbo duvidoso.',
    quote: '“Tinta fresca na Linha Noturna... Se o picotador aceitar, ganhará fôlego. Se desconfiar, pagará caro.”',
    choices: [
      {
        id: 'validate',
        tag: 'APOSTA ALTA',
        title: 'Validar no Picotador',
        desc: '55% de restaurar +1 marca no seu Bilhete (até o máximo); 45% do Bilheteiro descobrir e furar 1 marca sua!',
        metaLeft: '55% +1 Marca · 45% -1 Marca',
        metaRight: 'Arriscar',
        disabled: (state) => state.ticketNotches <= 1
      },
      {
        id: 'sell',
        tag: 'CONTRABANDO',
        title: 'Vender o Papel em Segredo',
        desc: 'Troque a falsificação por +5 Óbolos seguros com um clandestino do corredor.',
        metaLeft: '+5 ◈ garantidos',
        metaRight: 'Seguro'
      }
    ]
  },
  {
    id: 'vagao_as_escuras',
    title: 'Vagão às Escuras',
    subtitle: 'Os candeeiros se apagam de súbito. No escuro absoluto, uma mala destrancada vibra sob o assento.',
    quote: '“Na escuridão, todas as relíquias têm o mesmo peso... até morderem sua mão.”',
    choices: [
      {
        id: 'reach_dark',
        tag: 'NO ESCURO',
        title: 'Tatear a Mala às Cegas',
        desc: '65% de resgatar 1 Relíquia aleatória gratuita; 35% de perder -18 de Essência Máxima para a névoa.',
        metaLeft: '65% +1 Relíquia · 35% -18 HP',
        metaRight: 'Sem custo'
      },
      {
        id: 'light_match',
        tag: 'CAUTELA',
        title: 'Acender Fósforo de Latão (-3 ◈)',
        desc: 'Pague 3 Óbolos para iluminar a cabine e pegar 1 Relíquia aleatória sem nenhum risco.',
        metaLeft: '+1 Relíquia garantida',
        metaRight: '-3 ◈',
        disabled: (state) => state.obols < 3
      }
    ]
  },
  {
    id: 'troca_bilheteiro',
    title: 'Troca com o Bilheteiro',
    subtitle: 'O Bilheteiro apoia as mãos enluvadas sobre o mogno e propõe transmutar uma de suas peças por um metal superior.',
    quote: '“Entregue uma lembrança comum e eu lhe devolverei algo forjado em prata ou ouro... escolhido ao acaso.”',
    choices: [
      {
        id: 'trade',
        tag: 'TRANSMUTAÇÃO',
        title: 'Aceitar a Troca Aleatória',
        desc: 'Sacrifique 1 relíquia sua (Bronze ou Prata) aleatória e receba outra relíquia aleatória de raridade superior!',
        metaLeft: 'Troca → Tier +1',
        metaRight: 'Requer peça < Ouro',
        disabled: (state) => ![...state.board.map((e) => e.instance), ...state.stash].some((i) => i.tier < 2)
      },
      {
        id: 'decline',
        tag: 'RECUSAR',
        title: 'Manter seu Tabuleiro',
        desc: 'Recuse a oferta educadamente e receba +2 Óbolos de cortesia.',
        metaLeft: '+2 ◈',
        metaRight: 'Seguro'
      }
    ]
  },
  {
    id: 'mala_trancada',
    title: 'Mala Trancada',
    subtitle: 'Uma mala diplomática com fechos de bronze pulsa com calor interno. Uma chave enferrujada pende da alça.',
    quote: '“Há algo valioso aí dentro — mas a fechadura exige sangue ou paciência.”',
    choices: [
      {
        id: 'force',
        tag: 'SACRIFÍCIO',
        title: 'Forçar a Fechadura (-20 HP Máx)',
        desc: 'Perca 20 de Essência Máxima para arrancar 1 Relíquia Prata garantida — mas 1 Carta Amaldiçoada se agarra à sua maleta!',
        metaLeft: '+1 Prata · +1 Maldição',
        metaRight: '-20 HP Máx',
        disabled: (state) => state.maxHp <= 70
      },
      {
        id: 'sell_key',
        tag: 'LUCRO',
        title: 'Vender a Chave Enferrujada',
        desc: 'Deixe a mala fechada e embolse +6 Óbolos de Latão.',
        metaLeft: '+6 ◈ garantidos',
        metaRight: 'Seguro'
      }
    ]
  },
  {
    id: 'relogio_estacao',
    title: 'Relógio da Estação',
    subtitle: 'Um enorme relógio de pêndulo ocupa a parede do vagão. Seus ponteiros giram ao contrário, emitindo faíscas douradas.',
    quote: '“Aproxime uma relíquia das engrenagens... ou apenas respire fundo enquanto o tempo desacelera.”',
    choices: [
      {
        id: 'engrave_haste',
        tag: 'ENGRENAGEM',
        title: 'Gravar Sigilo de Pressa',
        desc: 'Grava gratuitamente o Sigilo da Engrenagem (⚙ Pressa) em uma relíquia aleatória sua sem sigilo.',
        metaLeft: '+⚙ Pressa aleatória',
        metaRight: 'Requer peça sem sigilo',
        disabled: (state) => ![...state.board.map((e) => e.instance), ...state.stash].some((i) => !i.sigil)
      },
      {
        id: 'rest_pendulum',
        tag: 'DESCANSO',
        title: 'Descansar sob o Pêndulo',
        desc: 'Recupere o fôlego na cadência do relógio e ganhe +25 de Essência Máxima permanente.',
        metaLeft: '+25 HP Máx',
        metaRight: 'Seguro'
      }
    ]
  },
  {
    id: 'confessionario_cinzas',
    title: 'Confessionário de Cinzas',
    subtitle: 'Uma cabine revestida de veludo negro exala incenso de mirra. Uma fenda de latão convida você a entregar qualquer maldição que carregue.',
    quote: '“Deixe para trás o que pesa na sua alma — ou negocie sua dor por ouro da linha.”',
    choices: [
      {
        id: 'purge_curse',
        tag: 'PURIFICAÇÃO',
        title: 'Queimar 1 Carta Amaldiçoada',
        desc: 'Remove permanentemente 1 Carta Amaldiçoada do seu tabuleiro ou maleta e concede +20 HP Máx e +5 Óbolos.',
        metaLeft: '-1 Maldição · +20 HP · +5◈',
        metaRight: 'Requer Maldição',
        disabled: (state) => ![...state.board.map((e) => e.instance), ...state.stash].some((i) => i.id === 'bilhete_rasgado' || i.id === 'corrente_enferrujada' || i.id === 'ampulheta_vazia')
      },
      {
        id: 'offer_prayer',
        tag: 'REFÚGIO',
        title: 'Acender uma Vela no Altar',
        desc: 'Silencie os sussurros do vagão e ganhe +15 de Essência Máxima e +3 Óbolos.',
        metaLeft: '+15 HP Máx · +3 ◈',
        metaRight: 'Seguro'
      }
    ]
  },
  {
    id: 'colecionador_1924',
    title: 'O Colecionador de 1924',
    subtitle: 'Um cavalheiro de monóculo organiza relíquias raras sobre uma mesa de mogno, oferecendo fortunas por peças autênticas da noite do descarrilamento.',
    quote: '“Se trouxer uma peça Rara ou Única, pago em dobro — ou permita-me dividir um achado do meu arquivo.”',
    choices: [
      {
        id: 'sell_rare',
        tag: 'LEILÃO',
        title: 'Leiloar 1 Relíquia Rara/Única',
        desc: 'Entrega 1 relíquia Rara ou Única (priorizando a maleta) em troca de +14 Óbolos e +25 HP Máx!',
        metaLeft: '+14 ◈ · +25 HP Máx',
        metaRight: 'Requer Rara/Única',
        disabled: (state) => {
          const rareIds = new Set(['bau_acorrentado', 'relogio_carrilhao', 'orgao_tubos', 'locomotiva_miniatura', 'urna_obsidiana', 'vitrola_imperial', 'pacto_maquinista']);
          return ![...state.stash, ...state.board.map((e) => e.instance)].some((i) => rareIds.has(i.id));
        }
      },
      {
        id: 'study_archive',
        tag: 'ARQUIVO',
        title: 'Estudar os Manifestos de 1924',
        desc: 'Receba 1 relíquia aleatória da coleção (Incomum ou Rara) sem custo.',
        metaLeft: '+1 Relíquia',
        metaRight: 'Gratuito'
      }
    ]
  }
];

export function getEventById(id) {
  return NARRATIVE_EVENTS.find((ev) => ev.id === id) || null;
}

export function pickRandomEvent(seenEventIds = [], rng = Math.random) {
  const seen = new Set(Array.isArray(seenEventIds) ? seenEventIds : []);
  const unseen = NARRATIVE_EVENTS.filter((ev) => !seen.has(ev.id));
  const pool = unseen.length > 0 ? unseen : NARRATIVE_EVENTS;
  return pool[Math.floor(rng() * pool.length)];
}

