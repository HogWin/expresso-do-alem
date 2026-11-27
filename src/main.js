// Main Game Controller — Expresso do Além (The Bazaar + Inscryption 3D)

import { AudioEngine } from './audio.js';
import {
  RELICS,
  RELIC_LIST,
  SIGILS,
  TIERS,
  PASSENGERS,
  createRelicInstance,
  syncUidCounter
} from './data.js';
import { CombatEngine } from './combat.js';
import { CabinScene3D } from './scene3d.js';
import {
  CARD_LORE_AND_TIPS,
  drawRelicWoodcutArt,
  extractPrimaryBadges,
  renderInscryptionCardCanvas
} from './card2d.js';

const SAVE_STORAGE_KEY = 'expresso_do_alem_save_v1';

class ExpressoGame {
  constructor() {
    this.audio = new AudioEngine();

    this.state = {
      phase: 'title', // 'title' | 'starter' | 'choice' | 'shop' | 'altar' | 'forge' | 'duel_prep' | 'combat' | 'gameover'
      wagon: 1, // 1..5
      hour: 1,  // 1 = Encontro Inicial, 2 = Ritual/Risco, 3 = Duelo no Vagão
      obols: 9,
      ticketNotches: 4,
      maxTicketNotches: 4,
      maxHp: 130,
      board: [], // Array of { slot, instance }
      stash: [], // Up to 6 instances
      selected: null, // { source: 'board' | 'stash', uid }
      combatSpeed: 1,
      altarSacrificeUid: null,
      starterChoices: null,
      shopOffers: null,
      corridorSafeUnlocked: false
    };

    this.combat = null;
    this.helpModalOpen = false;
    this.sigilChoiceOpen = false;
    this.inspectorOpen = false;
    this.safeModalOpen = false;
    this.safeDigits = [0, 0, 0];
    this.loreToastTimer = null;
    this.lastHoveredInst = null;
    this.suppressNextStashClick = false;
    this.drag = {
      pending: false,
      active: false,
      source: null,
      uid: null,
      originSlot: null,
      rud: null,
      clickedSlot: null,
      startX: 0,
      startY: 0,
      ghostEl: null
    };

    this.dom = this.cacheDom();
    this.initDragGhost();

    this.scene3d = new CabinScene3D(document.getElementById('canvas-container'), {
      onHoverRelic: (rud, x, y) => this.handleHover3DRelic(rud, x, y),
      onRelicPointerDown: (rud, clickedSlot, ev) => this.handle3DRelicPointerDown(rud, clickedSlot, ev),
      onRelicClick: (rud, clickedSlot) => this.handle3DRelicClick(rud, clickedSlot),
      onInspectRelic: (rud) => this.openCardInspectorFrom3D(rud),
      onSlotClick: (slotIdx) => this.handle3DSlotClick(slotIdx),
      onBellClick: () => this.handleMainAction(),
      onCancelSelection: () => this.cancelSelection(),
      onFootstep: (onCarpet) => this.audio.playFootstep(onCarpet),
      onHoverInteractable: (hit) => this.handleHoverInteractable(hit),
      onInteract: (hit) => this.handleCorridorInteract(hit),
      onRightPeekChange: (peeking) => this.handleRightPeekChange(peeking),
      onRequestExploreFromPeek: () => this.setExplorationMode(true, { lockPointer: true })
    });

    this.bindUIEvents();
    this.setupInitialModal();
    this.startRenderLoop();
  }

  cacheDom() {
    return {
      wagon: document.getElementById('hud-wagon'),
      hour: document.getElementById('hud-hour'),
      dialogue: document.getElementById('dialogue-text'),
      obols: document.getElementById('hud-obols'),
      ticket: document.getElementById('hud-ticket'),
      btnExplore: document.getElementById('btn-explore'),
      btnCamera: document.getElementById('btn-camera'),
      btnAudio: document.getElementById('btn-audio'),
      btnHelp: document.getElementById('btn-help'),
      combatHud: document.getElementById('combat-hud'),
      enemyName: document.getElementById('enemy-name'),
      enemyHpText: document.getElementById('enemy-hp-text'),
      enemyHpFill: document.getElementById('enemy-hp-fill'),
      enemyShieldFill: document.getElementById('enemy-shield-fill'),
      enemyStatuses: document.getElementById('enemy-statuses'),
      playerHpText: document.getElementById('player-hp-text'),
      playerHpFill: document.getElementById('player-hp-fill'),
      playerShieldFill: document.getElementById('player-shield-fill'),
      playerStatuses: document.getElementById('player-statuses'),
      combatTimer: document.getElementById('combat-timer'),
      btnSpeed1: document.getElementById('btn-speed-1'),
      btnSpeed2: document.getElementById('btn-speed-2'),
      encounterPanel: document.getElementById('encounter-panel'),
      encounterTitle: document.getElementById('encounter-title'),
      encounterSubtitle: document.getElementById('encounter-subtitle'),
      encounterOptions: document.getElementById('encounter-options'),
      encounterFooter: document.getElementById('encounter-footer'),
      btnToggleEncounter: document.getElementById('btn-toggle-encounter'),
      stashPanel: document.querySelector('.stash-panel'),
      stashCount: document.getElementById('stash-count'),
      stashSlots: document.getElementById('stash-slots'),
      boardHint: document.getElementById('board-hint'),
      selectedActions: document.getElementById('selected-actions'),
      btnInspectItem: document.getElementById('btn-inspect-item'),
      btnToStash: document.getElementById('btn-to-stash'),
      btnSellItem: document.getElementById('btn-sell-item'),
      btnMainAction: document.getElementById('btn-main-action'),
      tooltip: document.getElementById('relic-tooltip'),
      inspectorOverlay: document.getElementById('card-inspector-overlay'),
      inspectorCanvas: document.getElementById('inspector-card-canvas'),
      inspectorStage: document.getElementById('inspector-card-stage'),
      inspectorDetails: document.getElementById('inspector-details'),
      btnCloseInspector: document.getElementById('btn-close-inspector'),
      modalOverlay: document.getElementById('modal-overlay'),
      modalContent: document.getElementById('modal-content'),
      btnStartGame: document.getElementById('btn-start-game'),
      floatingLayer: document.getElementById('floating-layer'),
      explorationHud: document.getElementById('exploration-hud'),
      corridorPeekBtn: document.getElementById('corridor-peek-btn'),
      exploreReticle: document.getElementById('explore-reticle'),
      explorePrompt: document.getElementById('explore-prompt'),
      exploreLoreToast: document.getElementById('explore-lore-toast'),
      safeOverlay: document.getElementById('safe-puzzle-overlay'),
      safeDigits: [
        document.getElementById('safe-digit-0'),
        document.getElementById('safe-digit-1'),
        document.getElementById('safe-digit-2')
      ],
      safeFeedback: document.getElementById('safe-feedback'),
      btnSafeUnlock: document.getElementById('btn-safe-unlock'),
      btnSafeClose: document.getElementById('btn-safe-close')
    };
  }

  initDragGhost() {
    const ghost = document.createElement('div');
    ghost.id = 'drag-ghost';
    ghost.className = 'hidden';
    document.body.appendChild(ghost);
    this.drag.ghostEl = ghost;
  }

  bindUIEvents() {
    this.dom.btnExplore.addEventListener('click', () => {
      this.audio.unlock();
      this.setExplorationMode(!this.scene3d.exploring, { lockPointer: !this.scene3d.exploring });
    });

    this.dom.corridorPeekBtn.addEventListener('click', () => {
      this.audio.unlock();
      this.setExplorationMode(true, { lockPointer: true });
    });

    this.dom.btnCamera.addEventListener('click', () => {
      this.audio.unlock();
      if (this.scene3d.exploring) {
        this.setExplorationMode(false);
        return;
      }
      const idx = this.scene3d.cycleCameraMode();
      const labels = ['🎥 Mesa', '🎥 Tabuleiro', '🎥 Cabine'];
      this.dom.btnCamera.textContent = labels[idx];
      document.body.classList.toggle('cabin-camera', idx === 2);
      if (idx === 2) {
        this.hideTooltip();
      }
      this.audio.playSelect();
    });

    this.dom.btnAudio.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.dom.btnAudio.textContent = muted ? '🔇 Mudo' : '🔊 Som';
    });

    this.dom.btnHelp.addEventListener('click', () => {
      if (this.sigilChoiceOpen) return;
      this.showHelpModal();
    });

    this.dom.btnToggleEncounter.addEventListener('click', () => {
      this.toggleEncounterMinimize();
    });

    this.dom.btnSpeed1.addEventListener('click', () => this.setCombatSpeed(1));
    this.dom.btnSpeed2.addEventListener('click', () => this.setCombatSpeed(2));

    this.dom.btnMainAction.addEventListener('click', () => this.handleMainAction());
    this.dom.btnInspectItem.addEventListener('click', () => {
      const inst = this.getSelectedInstance();
      if (inst) this.openCardInspector(inst, { owner: 'Sua Carta Selecionada' });
    });
    this.dom.btnToStash.addEventListener('click', () => this.moveSelectedToStash());
    this.dom.btnSellItem.addEventListener('click', () => this.sellSelectedItem());

    this.dom.btnCloseInspector.addEventListener('click', () => this.closeCardInspector());
    this.dom.inspectorOverlay.addEventListener('click', (ev) => {
      if (ev.target === this.dom.inspectorOverlay) this.closeCardInspector();
    });
    this.dom.inspectorOverlay.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      this.closeCardInspector();
    });

    // Interactive 2.5D card tilt on mouse move over the enlarged 2D card in Inspector
    this.dom.inspectorStage.addEventListener('pointermove', (ev) => {
      const rect = this.dom.inspectorCanvas.getBoundingClientRect();
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
      this.dom.inspectorCanvas.style.transform = `rotateY(${(nx * 14).toFixed(2)}deg) rotateX(${(-ny * 12).toFixed(2)}deg) scale(1.02)`;
    });
    this.dom.inspectorStage.addEventListener('pointerleave', () => {
      this.dom.inspectorCanvas.style.transform = 'rotateY(0deg) rotateX(0deg) scale(1)';
    });

    // Global Drag & Drop Pointer Lifecycle
    window.addEventListener('pointermove', (ev) => this.handleGlobalPointerMove(ev));
    window.addEventListener('pointerup', (ev) => this.handleGlobalPointerUp(ev));

    // Right-click anywhere outside inputs cancels active relic selection
    window.addEventListener('contextmenu', (ev) => {
      if (this.state.selected) {
        ev.preventDefault();
        this.cancelSelection();
      }
    });

    // Keyboard Shortcuts & First-Person Exploration Movement
    window.addEventListener('keydown', (ev) => this.handleKeyDown(ev));
    window.addEventListener('keyup', (ev) => {
      if (ev.code === 'KeyD' || ev.code === 'ArrowRight') {
        this.scene3d.holdingLookRightKey = false;
      }
      if (this.scene3d.exploring) {
        this.scene3d.setMoveKey(ev.code, false);
      }
    });
    window.addEventListener('blur', () => {
      this.scene3d.holdingLookRightKey = false;
      this.scene3d.resetMoveKeys();
    });

    // Corridor Safe 3-Dial Puzzle UI Controls
    document.querySelectorAll('.safe-dial-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dialIdx = Number(btn.dataset.dial);
        const dir = Number(btn.dataset.dir);
        this.safeDigits[dialIdx] = (this.safeDigits[dialIdx] + dir + 10) % 10;
        this.dom.safeDigits[dialIdx].textContent = String(this.safeDigits[dialIdx]);
        this.dom.safeFeedback.textContent = '';
        this.audio.playSafeDial();
      });
    });
    this.dom.btnSafeUnlock.addEventListener('click', () => this.tryUnlockCorridorSafe());
    this.dom.btnSafeClose.addEventListener('click', () => this.closeSafePuzzle());
    this.dom.safeOverlay.addEventListener('click', (ev) => {
      if (ev.target === this.dom.safeOverlay) this.closeSafePuzzle();
    });
  }

  setCombatSpeed(speed) {
    this.state.combatSpeed = speed;
    this.dom.btnSpeed1.classList.toggle('active', speed === 1);
    this.dom.btnSpeed2.classList.toggle('active', speed === 2);
  }

  toggleEncounterMinimize() {
    if (this.dom.encounterPanel.classList.contains('hidden')) return;
    const isMin = this.dom.encounterPanel.classList.toggle('minimized');
    this.dom.btnToggleEncounter.textContent = isMin ? '📜 Abrir escolhas' : '👁 Ver Mesa 3D';
    this.hideTooltip();
    this.audio.playSelect();
  }

  handleKeyDown(ev) {
    if (this.safeModalOpen) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this.closeSafePuzzle();
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        this.tryUnlockCorridorSafe();
      }
      return;
    }

    if (this.inspectorOpen) {
      if (ev.key === 'Escape' || ev.key === 'i' || ev.key === 'I') {
        ev.preventDefault();
        this.closeCardInspector();
      }
      return;
    }

    if (this.sigilChoiceOpen) return;

    // First-Person Exploration Mode Controls (WASD / Setas / Q·E / F / C / Espaço)
    if (this.scene3d.exploring && !this.helpModalOpen) {
      if (this.scene3d.setMoveKey(ev.code, true)) {
        ev.preventDefault();
        return;
      }
      if (ev.key === 'f' || ev.key === 'F' || ev.key === 'Enter') {
        if (this.scene3d.hoveredInteractable) {
          ev.preventDefault();
          this.handleCorridorInteract(this.scene3d.hoveredInteractable);
        }
        return;
      }
      if (ev.key === 'c' || ev.key === 'C' || ev.code === 'Space') {
        ev.preventDefault();
        this.setExplorationMode(false);
        return;
      }
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this.setExplorationMode(false);
        return;
      }
      return;
    }

    if (ev.key === 'i' || ev.key === 'I') {
      const target = this.lastHoveredInst || this.getSelectedInstance();
      if (target) {
        ev.preventDefault();
        this.openCardInspector(target, { owner: 'Análise de Carta' });
        return;
      }
    }

    if (ev.key === 'Escape') {
      if (this.helpModalOpen) {
        this.closeHelpModal();
        return;
      }
      if (this.state.selected) {
        this.cancelSelection();
        return;
      }
      if (this.state.phase === 'altar' && this.state.altarSacrificeUid) {
        this.state.altarSacrificeUid = null;
        this.renderAltarStep();
        this.saveRunState();
        return;
      }
    }

    if (this.state.phase === 'title' || this.state.phase === 'gameover' || this.helpModalOpen) return;

    if (ev.key === 'c' || ev.key === 'C') {
      ev.preventDefault();
      this.setExplorationMode(true, { lockPointer: true });
      return;
    }

    // Inscryption-style Look-Right / Stand-Up from Table into Free-Walk!
    if (!this.inCombat && this.state.phase !== 'combat' && !this.state.selected) {
      if (ev.code === 'KeyS' || ev.code === 'ArrowDown') {
        ev.preventDefault();
        this.setExplorationMode(true, { lockPointer: true });
        return;
      }
      if (ev.code === 'KeyD' || ev.code === 'ArrowRight') {
        ev.preventDefault();
        if (this.scene3d.rightPeekBlend > 0.35) {
          this.scene3d.moveKeys.forward = true;
          this.setExplorationMode(true, { lockPointer: true, preserveKeys: true });
        } else {
          this.scene3d.holdingLookRightKey = true;
        }
        return;
      }
      if ((ev.code === 'KeyW' || ev.code === 'ArrowUp') && this.scene3d.rightPeekBlend > 0.35) {
        ev.preventDefault();
        this.scene3d.moveKeys.forward = true;
        this.setExplorationMode(true, { lockPointer: true, preserveKeys: true });
        return;
      }
    }

    if (ev.key === '1') {
      this.setCombatSpeed(1);
    } else if (ev.key === '2') {
      this.setCombatSpeed(2);
    } else if (ev.key === 'Tab') {
      if (!this.dom.encounterPanel.classList.contains('hidden') && !document.body.classList.contains('cabin-camera')) {
        ev.preventDefault();
        this.toggleEncounterMinimize();
      }
    } else if (ev.code === 'Space') {
      if (this.state.phase === 'duel_prep') {
        ev.preventDefault();
        this.handleMainAction();
      }
    }
  }

  handleRightPeekChange(peeking) {
    document.body.classList.toggle('peeking-corridor', Boolean(peeking));
    if (this.dom.corridorPeekBtn) {
      const labelEl = this.dom.corridorPeekBtn.querySelector('.peek-label');
      const subEl = this.dom.corridorPeekBtn.querySelector('.peek-sub');
      if (labelEl && subEl) {
        labelEl.textContent = peeking ? '🚶 Entrar no Corredor' : '🚪 Ir ao Corredor';
        subEl.textContent = peeking ? 'Clique ou W / D para andar' : 'Olhe p/ Direita ou D / →';
      }
    }
  }

  setExplorationMode(active, opts = {}) {
    if (active) {
      if (this.state.phase === 'title' || this.state.phase === 'gameover') return;
      if (this.state.phase === 'combat') {
        this.say('“Permaneça sentado enquanto as relíquias duelam sobre o mogno!”');
        return;
      }
      this.cancelSelection();
      this.hideTooltip();
      document.body.classList.remove('peeking-corridor');
      this.scene3d.setExploring(true, opts);
      document.body.classList.add('exploring-mode');
      this.dom.explorationHud.classList.remove('hidden');
      this.dom.btnExplore.textContent = '🪑 Mesa';
      if (!opts.silent) {
        this.audio.playDoorSlide(true);
        this.say('“Esticando as pernas pelo corredor, passageiro? Cuidado com o que espreita atrás das outras portas...”');
      }
    } else {
      const wasExploring = this.scene3d.exploring;
      this.closeSafePuzzle();
      this.scene3d.setExploring(false, opts);
      document.body.classList.remove('exploring-mode', 'peeking-corridor');
      this.dom.explorationHud.classList.add('hidden');
      this.dom.explorePrompt.classList.add('hidden');
      this.dom.exploreReticle.classList.remove('active-target');
      this.dom.btnExplore.textContent = '🚪 Corredor';
      document.body.style.cursor = 'default';
      if (wasExploring && !opts.silent) {
        this.audio.playDoorSlide(false);
        this.say('“De volta ao mogno. Onde paramos?”');
      }
    }
  }

  handleHoverInteractable(hit) {
    if (!this.scene3d.exploring) return;
    if (hit) {
      this.dom.exploreReticle.classList.add('active-target');
      this.dom.explorePrompt.textContent = `[Clique / F] ${hit.label}`;
      this.dom.explorePrompt.classList.remove('hidden');
    } else {
      this.dom.exploreReticle.classList.remove('active-target');
      this.dom.explorePrompt.classList.add('hidden');
    }
  }

  showExploreLore(htmlText, durationMs = 6200) {
    if (this.loreToastTimer) clearTimeout(this.loreToastTimer);
    this.dom.exploreLoreToast.innerHTML = htmlText;
    this.dom.exploreLoreToast.classList.remove('hidden');
    this.loreToastTimer = setTimeout(() => {
      this.dom.exploreLoreToast.classList.add('hidden');
    }, durationMs);
  }

  handleCorridorInteract(hit) {
    if (!hit) return;
    this.audio.unlock();

    if (!this.scene3d.exploring && hit.interactId === 'cabin_door') {
      this.setExplorationMode(true);
      return;
    }

    switch (hit.interactId) {
      case 'return_table':
        this.setExplorationMode(false);
        break;

      case 'conductor':
        this.audio.playConductorSpeak();
        this.scene3d.conductorNod = 1.0;
        this.say('“Mantenha distância do alicate de almas, passageiro... O seu lugar é do outro lado do mogno.”');
        this.showExploreLore('De perto, o sobretudo do <strong>Bilheteiro</strong> cheira a ozônio e fuligem antiga. Seus olhos âmbar seguem cada passo seu pela cabine.');
        break;

      case 'cabin_door':
        this.audio.playDoorSlide(true);
        this.showExploreLore('A porta corrediça de mogno da <strong>Cabine XIII</strong> está aberta para o corredor do vagão.');
        break;

      case 'cabin_mirror':
        this.audio.playGhostNote(466.16, 0.06);
        this.showExploreLore('O espelho octogonal reflete o lustre e o veludo carmesim... mas onde deveria estar o seu rosto, há apenas neblina e fumaça de carvão.');
        break;

      case 'cabin_brake':
        this.audio.playHit(false);
        this.scene3d.shakeIntensity = 0.14;
        this.say('“Não desperdice força nessa alavanca. Este trem não possui freios desde a partida da Linha 1924.”');
        this.showExploreLore('A alavanca esmaltada range, fria como gelo. O Bilheteiro observa você da mesa: <em>“Sem freios desde a Linha <strong>1924</strong>...”</em>');
        break;

      case 'manifest':
        this.audio.playSelect();
        this.showExploreLore(
          '📜 <strong>MANIFESTO DA COMPANHIA — LINHA NOTURNA Nº 1924</strong><br/>' +
          'Nota rabiscada a lápis pelo Comissário: <em>“Guardei a relíquia de reserva no cofre do corredor. Caso eu esqueça, o segredo são os <strong>três últimos algarismos da Linha</strong>.”</em>',
          8500
        );
        break;

      case 'safe':
        if (this.state.corridorSafeUnlocked) {
          this.audio.playSelect();
          this.showExploreLore('O cofre mecânico já foi destravado. Resta apenas o forro de veludo vazio e cheiro de ozônio.');
        } else {
          this.openSafePuzzle();
        }
        break;

      case 'gramophone': {
        const spinning = this.scene3d.toggleGramophoneSpin();
        if (spinning) {
          this.audio.playFanfare(false);
          this.showExploreLore('🎵 A agulha toca o vinil carmesim: uma valsa fantasmagórica dos anos 1920 ecoa pelo corredor.');
        } else {
          this.audio.playSelect();
          this.showExploreLore('Você ergue a agulha de latão; o gramofone silencia, restando apenas o bater rítmico dos trilhos.');
        }
        break;
      }

      case 'clock':
        this.audio.playGhostNote(587.33, 0.06);
        this.showExploreLore('🕰 Os ponteiros tremem cravados à meia-noite, mas o pêndulo de latão jamais para de oscilar.');
        break;

      case 'door12': {
        this.audio.playKnock();
        const passenger = this.getCurrentPassenger();
        this.showExploreLore(`🚪 <strong>Cabine XII:</strong> Atrás do vidro âmbar fosco, uma silhueta murmura sobre o próximo duelo — <em>${passenger.name}</em> aguarda sua vez.`);
        break;
      }

      case 'door11':
        this.audio.playHit(false);
        this.showExploreLore('⛓ <strong>Cabine XI (Interditada):</strong> Correntes cruzadas de latão e lacre carmesim: <em>“Passageiro com Bilhete totalmente picotado. Não abrir.”</em>');
        break;

      case 'door14':
        this.audio.playKnock();
        this.showExploreLore('🚪 <strong>Cabine XIV (Comissário):</strong> Pela fresta azulada avistam-se milhares de bilhetes antigos perfurados, empilhados até o teto.');
        break;

      case 'gangway_north':
        this.audio.playHit(false);
        this.showExploreLore(`🚂 <strong>Passagem Norte (Vagão ${this.state.wagon} / V):</strong> Pela vigia redonda brilha a fornalha distante da Locomotiva. A tranca só cede ao vencer o passageiro deste vagão.`);
        break;

      case 'gangway_south':
        this.audio.playHit(false);
        this.showExploreLore('🧳 <strong>Passagem Sul (Vagão de Bagagens):</strong> O vento gélido assobia pela fresta; baús esquecidos de décadas passadas chacoalham no escuro.');
        break;
    }
  }

  openSafePuzzle() {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.safeModalOpen = true;
    this.dom.safeFeedback.textContent = '';
    this.dom.safeDigits.forEach((el, idx) => {
      el.textContent = String(this.safeDigits[idx]);
    });
    this.dom.safeOverlay.classList.remove('hidden');
    this.audio.playSelect();
  }

  closeSafePuzzle() {
    if (!this.safeModalOpen) return;
    this.safeModalOpen = false;
    this.dom.safeOverlay.classList.add('hidden');
  }

  tryUnlockCorridorSafe() {
    const code = this.safeDigits.join('');
    if (code !== '924') {
      this.audio.playHit(false);
      this.dom.safeFeedback.textContent = 'Os tambores travam com um estalo seco. Combinação incorreta.';
      return;
    }

    this.state.corridorSafeUnlocked = true;
    this.scene3d.setSafeOpened(true);
    this.closeSafePuzzle();
    this.audio.playSafeUnlock();

    this.state.obols += 5;
    this.scene3d.updateObolsVisual(this.state.obols);

    // Grant a Silver-tier (Prata) relic into Board or Maleta de Mão
    const pool = RELIC_LIST.filter((r) => r.size <= 2);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const rewardInst = createRelicInstance(pick.id, 1);
    const placed = this.acquireRelic(rewardInst);
    if (!placed) {
      this.state.obols += 4;
      this.scene3d.updateObolsVisual(this.state.obols);
    }

    this.saveRunState();
    this.refreshAllViews();
    this.showExploreLore(
      placed
        ? `🔓 <strong>Cofre Destravado (9-2-4)!</strong> A porta de ferro se abre revelando <strong>+5 Óbolos</strong> e <strong>${RELICS[pick.id].name} (Prata)</strong>!`
        : '🔓 <strong>Cofre Destravado (9-2-4)!</strong> Você recolhe <strong>+9 Óbolos de Latão</strong> escondidos no fundo do cofre!',
      8500
    );
    this.say('“Ora, ora... alguém andou lendo os manifestos do Comissário. Use bem essa lembrança.”');
  }

  cancelSelection() {
    if (!this.state.selected) return;
    this.state.selected = null;
    this.hideTooltip();
    this.refreshAllViews();
  }

  hideTooltip() {
    this.dom.tooltip.classList.add('hidden');
  }

  // === AUTOMATIC SAVE & RESUME (LOCALSTORAGE) ===

  saveRunState() {
    if (this.state.phase === 'title' || this.state.phase === 'gameover') return;
    try {
      const persistedPhase = this.state.phase === 'combat' ? 'duel_prep' : this.state.phase;
      const payload = {
        version: 1,
        savedAt: Date.now(),
        phase: persistedPhase,
        wagon: this.state.wagon,
        hour: this.state.hour,
        obols: this.state.obols,
        ticketNotches: this.state.ticketNotches,
        maxTicketNotches: this.state.maxTicketNotches,
        maxHp: this.state.maxHp,
        combatSpeed: this.state.combatSpeed,
        board: this.state.board.map((e) => ({
          slot: e.slot,
          instance: { ...e.instance }
        })),
        stash: this.state.stash.map((inst) => ({ ...inst })),
        altarSacrificeUid: persistedPhase === 'altar' ? this.state.altarSacrificeUid : null,
        starterChoices: persistedPhase === 'starter' ? this.state.starterChoices : null,
        shopOffers: persistedPhase === 'shop' ? this.state.shopOffers : null,
        corridorSafeUnlocked: Boolean(this.state.corridorSafeUnlocked)
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode restrictions gracefully
    }
  }

  loadSavedRun() {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || data.version !== 1 || !Array.isArray(data.board) || !Array.isArray(data.stash)) {
        return null;
      }
      if (data.ticketNotches <= 0 || data.wagon < 1 || data.wagon > 5) {
        return null;
      }
      // Validate all relic IDs exist
      for (const entry of data.board) {
        if (!entry?.instance || !RELICS[entry.instance.id]) return null;
      }
      for (const inst of data.stash) {
        if (!inst || !RELICS[inst.id]) return null;
      }
      return data;
    } catch {
      return null;
    }
  }

  clearSavedRun() {
    try {
      localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  setupInitialModal() {
    const saved = this.loadSavedRun();
    if (!saved) {
      this.dom.btnStartGame.addEventListener('click', () => {
        this.audio.unlock();
        this.dom.modalOverlay.classList.add('hidden');
        this.startNewRun();
      });
      return;
    }

    const romans = ['I', 'II', 'III', 'IV', 'V'];
    const wagonRoman = romans[Math.max(0, Math.min(4, saved.wagon - 1))];
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'modal-actions';

    const btnResume = document.createElement('button');
    btnResume.className = 'deco-btn primary-btn large-btn';
    btnResume.textContent = `CONTINUAR VIAGEM (VAGÃO ${wagonRoman})`;
    btnResume.addEventListener('click', () => {
      this.audio.unlock();
      this.dom.modalOverlay.classList.add('hidden');
      this.restoreSavedRun(saved);
    });

    const btnNew = document.createElement('button');
    btnNew.className = 'deco-btn secondary-btn large-btn';
    btnNew.textContent = 'NOVA VIAGEM';
    btnNew.addEventListener('click', () => {
      this.audio.unlock();
      this.clearSavedRun();
      this.dom.modalOverlay.classList.add('hidden');
      this.startNewRun();
    });

    this.dom.btnStartGame.replaceWith(actionsWrap);
    actionsWrap.append(btnResume, btnNew);
  }

  restoreSavedRun(saved) {
    const allInstances = [
      ...saved.board.map((e) => e.instance),
      ...saved.stash,
      ...(saved.starterChoices || []),
      ...((saved.shopOffers || []).map((o) => o.inst))
    ];
    syncUidCounter(allInstances);

    this.state.wagon = saved.wagon;
    this.state.hour = saved.hour;
    this.state.obols = saved.obols;
    this.state.ticketNotches = saved.ticketNotches;
    this.state.maxTicketNotches = saved.maxTicketNotches || 4;
    this.state.maxHp = saved.maxHp;
    this.state.board = saved.board.map((e) => ({ slot: e.slot, instance: { ...e.instance } }));
    this.state.stash = saved.stash.map((inst) => ({ ...inst }));
    this.state.selected = null;
    this.state.altarSacrificeUid = saved.altarSacrificeUid || null;
    this.state.starterChoices = saved.starterChoices || null;
    this.state.shopOffers = saved.shopOffers || null;
    this.state.corridorSafeUnlocked = Boolean(saved.corridorSafeUnlocked);
    this.scene3d.setSafeOpened(this.state.corridorSafeUnlocked);
    this.setCombatSpeed(saved.combatSpeed === 2 ? 2 : 1);

    this.scene3d.updateTicketVisual(this.state.ticketNotches, this.state.maxTicketNotches);
    this.scene3d.updateObolsVisual(this.state.obols);
    this.dom.combatHud.classList.add('hidden');

    switch (saved.phase) {
      case 'starter':
        this.presentStarterKitChoice(this.state.starterChoices);
        break;
      case 'shop':
        this.openMerchant(this.state.shopOffers);
        break;
      case 'altar':
        this.openSigilAltar(true);
        break;
      case 'forge':
        this.openUpgradeForge();
        break;
      case 'duel_prep':
        this.prepareDuel();
        break;
      default:
        this.enterHour(this.state.hour || 1);
        break;
    }

    this.refreshAllViews();
  }

  startNewRun() {
    this.clearSavedRun();
    this.state.wagon = 1;
    this.state.hour = 1;
    this.state.obols = 10;
    this.state.ticketNotches = 4;
    this.state.maxTicketNotches = 4;
    this.state.maxHp = 135;
    this.state.board = [];
    this.state.stash = [];
    this.state.selected = null;
    this.state.altarSacrificeUid = null;
    this.state.starterChoices = null;
    this.state.shopOffers = null;
    this.state.corridorSafeUnlocked = false;
    this.scene3d.setSafeOpened(false);
    this.setExplorationMode(false, { silent: true });
    this.dom.combatHud.classList.add('hidden');

    // Give starter Art Deco synergy kit on the mahogany table
    this.placeOnBoard(createRelicInstance('relogio_bolso', 0), 2, { skipSave: true });
    this.placeOnBoard(createRelicInstance('chave_quarto13', 0), 3, { skipSave: true });
    this.placeOnBoard(createRelicInstance('isqueiro_latao', 0), 4, { skipSave: true });

    this.scene3d.updateTicketVisual(4, 4);
    this.scene3d.updateObolsVisual(this.state.obols);
    this.refreshAllViews();
    this.presentStarterKitChoice();
  }

  say(quote) {
    this.dom.dialogue.textContent = quote;
    this.scene3d.triggerConductorNod();
  }

  getCurrentPassenger() {
    return PASSENGERS[Math.min(PASSENGERS.length - 1, this.state.wagon - 1)];
  }

  // === BOARD & STASH PLACEMENT, DIRECT SWAP + CASCADE AUTO-MERGE ===

  findDuplicateRelic(relicId, tier, excludeUid = null) {
    if (tier >= 2) return null; // Ouro is max tier
    for (const entry of this.state.board) {
      if (entry.instance.uid !== excludeUid && entry.instance.id === relicId && entry.instance.tier === tier) {
        return { location: 'board', target: entry.instance };
      }
    }
    for (const inst of this.state.stash) {
      if (inst.uid !== excludeUid && inst.id === relicId && inst.tier === tier) {
        return { location: 'stash', target: inst };
      }
    }
    return null;
  }

  previewMergeTier(relicId, startTier) {
    let currTier = startTier;
    const usedUids = new Set();
    while (currTier < 2) {
      let found = null;
      for (const entry of this.state.board) {
        if (!usedUids.has(entry.instance.uid) && entry.instance.id === relicId && entry.instance.tier === currTier) {
          found = entry.instance;
          break;
        }
      }
      if (!found) {
        for (const inst of this.state.stash) {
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

  mergeInstancesWithCascade(primaryInst, consumedInst, onComplete = null) {
    this.removeInstanceEverywhere(consumedInst.uid);
    primaryInst.tier = Math.min(2, primaryInst.tier + 1);

    const finalizeStep = () => {
      this.audio.playCoin();
      this.spawnCenterBanner(
        `✦ FUSÃO: ${RELICS[primaryInst.id].name} → ${TIERS[primaryInst.tier]}!`,
        '#ffe58f'
      );

      // Check cascade merge (e.g. Bronze+Bronze -> Prata, and player already owns another Prata -> Ouro!)
      const nextDup = this.findDuplicateRelic(primaryInst.id, primaryInst.tier, primaryInst.uid);
      if (nextDup) {
        const primaryOnBoard = this.state.board.some((e) => e.instance.uid === primaryInst.uid);
        const keep = (!primaryOnBoard && nextDup.location === 'board') ? nextDup.target : primaryInst;
        const sacrifice = keep === primaryInst ? nextDup.target : primaryInst;
        this.mergeInstancesWithCascade(keep, sacrifice, onComplete);
        return;
      }

      this.saveRunState();
      this.refreshAllViews();
      if (onComplete) onComplete(primaryInst);
    };

    if (!primaryInst.sigil && consumedInst.sigil) {
      primaryInst.sigil = consumedInst.sigil;
      finalizeStep();
    } else if (primaryInst.sigil && consumedInst.sigil && primaryInst.sigil !== consumedInst.sigil) {
      this.promptSigilMergeChoice(primaryInst, primaryInst.sigil, consumedInst.sigil, (chosenSigil) => {
        primaryInst.sigil = chosenSigil;
        finalizeStep();
      });
    } else {
      finalizeStep();
    }
  }

  promptSigilMergeChoice(relicInst, sigilA, sigilB, onPick) {
    this.sigilChoiceOpen = true;
    this.hideTooltip();
    const def = RELICS[relicInst.id];
    const sA = SIGILS[sigilA];
    const sB = SIGILS[sigilB];

    this.dom.modalOverlay.classList.remove('hidden');
    this.dom.modalContent.innerHTML = `
      <div class="deco-corner tl"></div><div class="deco-corner tr"></div>
      <div class="deco-corner bl"></div><div class="deco-corner br"></div>
      <div class="modal-eyebrow">CONFLUÊNCIA DE SIGILOS</div>
      <h2 class="modal-title" style="font-size:1.7rem">${def.name} (${TIERS[relicInst.tier]})</h2>
      <p class="modal-lead">
        Ambas as relíquias possuíam marcas gravadas. Escolha qual <strong>Sigilo</strong> permanecerá na peça fundida:
      </p>
      <div class="encounter-grid" style="margin-bottom:18px;text-align:left">
        <div class="choice-card" id="pick-sigil-a">
          <div>
            <div class="choice-card-top">
              <span class="choice-tag" style="color:${sA.color};border-color:${sA.color}">${sA.glyph} MANTER ATUAL</span>
            </div>
            <div class="choice-title">${sA.name}</div>
            <div class="choice-desc">${sA.desc}</div>
          </div>
        </div>
        <div class="choice-card" id="pick-sigil-b">
          <div>
            <div class="choice-card-top">
              <span class="choice-tag" style="color:${sB.color};border-color:${sB.color}">${sB.glyph} GRAVAR NOVO</span>
            </div>
            <div class="choice-title">${sB.name}</div>
            <div class="choice-desc">${sB.desc}</div>
          </div>
        </div>
      </div>
    `;

    const choose = (sigKey) => {
      this.sigilChoiceOpen = false;
      this.dom.modalOverlay.classList.add('hidden');
      this.audio.playSelect();
      onPick(sigKey);
    };

    document.getElementById('pick-sigil-a').addEventListener('click', () => choose(sigilA));
    document.getElementById('pick-sigil-b').addEventListener('click', () => choose(sigilB));
  }

  acquireRelic(newInst, onDone = null) {
    // Auto-merge matching ID + Tier into next Tier with cascade support (Bronze -> Prata -> Ouro)!
    const dup = this.findDuplicateRelic(newInst.id, newInst.tier);
    if (dup) {
      this.mergeInstancesWithCascade(dup.target, newInst, onDone);
      return true;
    }

    // Try placing directly on first free contiguous slot range on the 8-slot board
    const size = RELICS[newInst.id].size;
    const freeSlot = this.findFreeBoardSlot(size);
    if (freeSlot !== -1) {
      this.placeOnBoard(newInst, freeSlot);
      this.audio.playPlace(size);
      this.refreshAllViews();
      if (onDone) onDone(newInst);
      return true;
    }

    // Otherwise put into Maleta de Mão (Stash)
    if (this.state.stash.length < 6) {
      this.state.stash.push(newInst);
      this.audio.playPlace(1);
      this.saveRunState();
      this.refreshAllViews();
      if (onDone) onDone(newInst);
      return true;
    }

    this.say('“Sua mesa e sua maleta estão cheias! Venda ou funda uma peça primeiro.”');
    return false;
  }

  findFreeBoardSlot(size, preferredSlot = 0) {
    const candidates = [];
    for (let s = 0; s <= 8 - size; s++) {
      if (this.getOverlappingBoardEntries(s, size).length === 0) {
        candidates.push(s);
      }
    }
    if (candidates.length === 0) return -1;
    candidates.sort((a, b) => Math.abs(a - preferredSlot) - Math.abs(b - preferredSlot) || a - b);
    return candidates[0];
  }

  getOverlappingBoardEntries(slot, size, ignoreUid = null) {
    const end = slot + size;
    return this.state.board.filter((entry) => {
      if (entry.instance.uid === ignoreUid) return false;
      const eStart = entry.slot;
      const eEnd = entry.slot + RELICS[entry.instance.id].size;
      return slot < eEnd && end > eStart;
    });
  }

  placeOnBoard(instance, rawSlot, options = {}) {
    const size = RELICS[instance.id].size;
    const slot = Math.max(0, Math.min(8 - size, rawSlot));
    if (slot < 0 || slot + size > 8) return false;

    // Snapshot for atomic rollback if displaced items cannot fit
    const prevBoard = this.state.board.map((e) => ({ slot: e.slot, instance: e.instance }));
    const prevStash = [...this.state.stash];

    const originBoardEntry = this.state.board.find((e) => e.instance.uid === instance.uid);
    const originStashIdx = this.state.stash.findIndex((i) => i.uid === instance.uid);
    const overlaps = this.getOverlappingBoardEntries(slot, size, instance.uid);

    // Remove moving instance & displaced overlaps from current positions
    const displacedIds = new Set(overlaps.map((o) => o.instance.uid));
    displacedIds.add(instance.uid);

    this.state.board = this.state.board.filter((e) => !displacedIds.has(e.instance.uid));
    this.state.stash = this.state.stash.filter((i) => i.uid !== instance.uid);

    // Place moving instance at target slot
    this.state.board.push({ slot, instance });

    // Sort displaced items largest-first so 2/3-slot pieces claim contiguous spaces before 1-slot pieces
    const sortedOverlaps = [...overlaps].sort(
      (a, b) => RELICS[b.instance.id].size - RELICS[a.instance.id].size || a.slot - b.slot
    );

    let stashInsertUsed = false;
    for (const ov of sortedOverlaps) {
      const ovSize = RELICS[ov.instance.id].size;

      if (originBoardEntry) {
        // Board -> Board move: prefer swapping onto the freed board slot(s) first!
        const freeSlot = this.findFreeBoardSlot(ovSize, originBoardEntry.slot);
        if (freeSlot !== -1) {
          this.state.board.push({ slot: freeSlot, instance: ov.instance });
          continue;
        }
        if (this.state.stash.length < 6) {
          this.state.stash.push(ov.instance);
          continue;
        }
      } else if (originStashIdx !== -1) {
        // Stash -> Board move: swap first displaced piece directly into the vacated stash slot,
        // and spill any extra displaced pieces onto free board slots if stash reaches 6/6!
        if (this.state.stash.length < 6) {
          if (!stashInsertUsed) {
            const insertAt = Math.min(originStashIdx, this.state.stash.length);
            this.state.stash.splice(insertAt, 0, ov.instance);
            stashInsertUsed = true;
          } else {
            this.state.stash.push(ov.instance);
          }
          continue;
        }
        const freeSlot = this.findFreeBoardSlot(ovSize, ov.slot);
        if (freeSlot !== -1) {
          this.state.board.push({ slot: freeSlot, instance: ov.instance });
          continue;
        }
      } else {
        const freeSlot = this.findFreeBoardSlot(ovSize, ov.slot);
        if (freeSlot !== -1) {
          this.state.board.push({ slot: freeSlot, instance: ov.instance });
          continue;
        }
        if (this.state.stash.length < 6) {
          this.state.stash.push(ov.instance);
          continue;
        }
      }

      // Rollback cleanly if impossible
      this.state.board = prevBoard;
      this.state.stash = prevStash;
      this.say('“Não há espaço suficiente na mesa e na maleta para deslocar essas peças.”');
      return false;
    }

    this.state.board.sort((a, b) => a.slot - b.slot);
    if (!options.skipSave) {
      this.saveRunState();
    }
    return true;
  }

  // === POINTER, DRAG-AND-DROP & CLICK INTERACTIONS ===

  handle3DRelicPointerDown(rud, clickedSlot, ev) {
    this.audio.unlock();
    // Clicking an enemy card or clicking any card during combat opens the 2D Card Inspector!
    if (rud.side === 'enemy' || this.state.phase === 'combat') {
      this.openCardInspectorFrom3D(rud);
      return;
    }

    if (this.state.phase === 'altar') {
      this.handleAltarRelicPick(rud.uid);
      return;
    }

    this.drag.pending = true;
    this.drag.active = false;
    this.drag.source = 'board';
    this.drag.uid = rud.uid;
    this.drag.originSlot = rud.slot;
    this.drag.rud = rud;
    this.drag.clickedSlot = clickedSlot ?? rud.slot;
    this.drag.startX = ev.clientX;
    this.drag.startY = ev.clientY;
  }

  startStashPointerDown(inst, stashIndex, ev) {
    if (ev.button !== 0) return;
    this.audio.unlock();
    if (this.state.phase === 'combat') return;

    if (this.state.phase === 'altar') {
      this.suppressNextStashClick = true;
      setTimeout(() => { this.suppressNextStashClick = false; }, 0);
      this.handleAltarRelicPick(inst.uid);
      return;
    }

    this.drag.pending = true;
    this.drag.active = false;
    this.drag.source = 'stash';
    this.drag.uid = inst.uid;
    this.drag.originSlot = stashIndex;
    this.drag.rud = null;
    this.drag.clickedSlot = null;
    this.drag.startX = ev.clientX;
    this.drag.startY = ev.clientY;
  }

  handleGlobalPointerMove(ev) {
    if (this.scene3d?.exploring || !this.drag.pending) return;

    const dist = Math.hypot(ev.clientX - this.drag.startX, ev.clientY - this.drag.startY);
    if (!this.drag.active && dist >= 6) {
      const inst = this.findInstanceByUid(this.drag.uid);
      if (!inst) {
        this.drag.pending = false;
        return;
      }
      this.drag.active = true;
      this.state.selected = { source: this.drag.source, uid: this.drag.uid };
      this.hideTooltip();
      this.refreshAllViews();

      const def = RELICS[inst.id];
      this.drag.ghostEl.textContent = `${inst.sigil ? SIGILS[inst.sigil].glyph + ' ' : ''}${def.name} (${def.size}S)`;
      this.drag.ghostEl.classList.remove('hidden');
    }

    if (this.drag.active) {
      this.drag.ghostEl.style.left = `${ev.clientX + 14}px`;
      this.drag.ghostEl.style.top = `${ev.clientY + 14}px`;
      this.scene3d.updatePointerFromClient(ev.clientX, ev.clientY);
    }
  }

  handleGlobalPointerUp(ev) {
    if (this.scene3d?.exploring || !this.drag.pending) return;

    const wasActive = this.drag.active;
    const source = this.drag.source;
    const rud = this.drag.rud;
    const clickedSlot = this.drag.clickedSlot;

    this.drag.pending = false;
    this.drag.active = false;
    this.drag.ghostEl.classList.add('hidden');

    if (!wasActive) {
      if (source === 'board' && rud) {
        this.handle3DRelicClick(rud, clickedSlot);
      }
      return;
    }

    // Suppress synthetic click on stash element right after drag release
    this.suppressNextStashClick = true;
    setTimeout(() => { this.suppressNextStashClick = false; }, 0);

    const selInst = this.getSelectedInstance();
    if (!selInst || this.state.phase === 'combat') {
      this.cancelSelection();
      return;
    }

    const elUnder = document.elementFromPoint(ev.clientX, ev.clientY);

    // 1. Dropped on Sell button
    if (elUnder && elUnder.closest('#btn-sell-item')) {
      this.sellSelectedItem();
      return;
    }

    // 2. Dropped on a specific Stash slot
    const stashCell = elUnder ? elUnder.closest('.stash-item') : null;
    if (stashCell) {
      const targetUid = stashCell.dataset.uid || null;
      const targetIdx = parseInt(stashCell.dataset.stashIndex || '-1', 10);
      if (targetUid) {
        this.interactSelectedWithStashItem(targetUid);
      } else if (source === 'board') {
        this.moveSelectedToStash();
      } else if (source === 'stash' && targetIdx >= 0) {
        this.state.selected = null;
        this.refreshAllViews();
      }
      return;
    }

    // 3. Dropped anywhere else on Stash panel or "Guardar na Maleta" button
    if (elUnder && (elUnder.closest('.stash-panel') || elUnder.closest('#btn-to-stash'))) {
      if (source === 'board') {
        this.moveSelectedToStash();
      } else {
        this.cancelSelection();
      }
      return;
    }

    // 4. Dropped over open UI panel/modal -> cancel move cleanly
    if (elUnder && (elUnder.closest('#encounter-panel:not(.minimized)') || elUnder.closest('#modal-overlay:not(.hidden)'))) {
      this.cancelSelection();
      return;
    }

    // 5. Dropped over 3D Board
    const { foundSlot, foundRelic } = this.scene3d.raycastBoardAt(ev.clientX, ev.clientY);
    if (foundRelic && foundRelic.side === 'player') {
      if (foundRelic.uid === selInst.uid && (foundSlot === null || foundSlot === foundRelic.slot)) {
        this.cancelSelection();
        return;
      }
      const targetInst = this.findInstanceByUid(foundRelic.uid);
      if (
        targetInst &&
        targetInst.uid !== selInst.uid &&
        targetInst.id === selInst.id &&
        targetInst.tier === selInst.tier &&
        targetInst.tier < 2
      ) {
        this.state.selected = null;
        this.mergeInstancesWithCascade(targetInst, selInst);
        return;
      }
      this.handle3DSlotClick(foundSlot ?? foundRelic.slot);
      return;
    }

    if (foundSlot !== null) {
      this.handle3DSlotClick(foundSlot);
      return;
    }

    this.cancelSelection();
  }

  interactSelectedWithStashItem(targetUid) {
    const selInst = this.getSelectedInstance();
    const targetInst = this.findInstanceByUid(targetUid);
    if (!selInst || !targetInst) return;

    if (selInst.uid === targetInst.uid) {
      this.state.selected = null;
      this.refreshAllViews();
      return;
    }

    // Merge identical relics!
    if (selInst.id === targetInst.id && selInst.tier === targetInst.tier && targetInst.tier < 2) {
      this.state.selected = null;
      this.mergeInstancesWithCascade(targetInst, selInst);
      return;
    }

    // Swap Board <-> Stash if selected was on the board
    const boardEntry = this.state.board.find((e) => e.instance.uid === selInst.uid);
    if (boardEntry) {
      if (this.placeOnBoard(targetInst, boardEntry.slot)) {
        this.audio.playPlace(RELICS[targetInst.id].size);
        this.state.selected = null;
        this.refreshAllViews();
      }
      return;
    }

    // Reorder Stash <-> Stash if both are in stash
    const idxA = this.state.stash.findIndex((i) => i.uid === selInst.uid);
    const idxB = this.state.stash.findIndex((i) => i.uid === targetInst.uid);
    if (idxA !== -1 && idxB !== -1) {
      const tmp = this.state.stash[idxA];
      this.state.stash[idxA] = this.state.stash[idxB];
      this.state.stash[idxB] = tmp;
      this.state.selected = null;
      this.audio.playPlace(1);
      this.saveRunState();
      this.refreshAllViews();
    }
  }

  handle3DRelicClick(rud, clickedSlot = null) {
    this.audio.unlock();
    if (this.state.phase === 'combat' || rud.side !== 'player') return;

    if (this.state.phase === 'altar') {
      this.handleAltarRelicPick(rud.uid);
      return;
    }

    if (this.state.selected && this.state.selected.uid === rud.uid) {
      this.state.selected = null;
    } else if (this.state.selected) {
      const selInst = this.getSelectedInstance();
      const targetInst = this.findInstanceByUid(rud.uid);
      if (selInst && targetInst && selInst.id === targetInst.id && selInst.tier === targetInst.tier && targetInst.tier < 2) {
        this.state.selected = null;
        this.mergeInstancesWithCascade(targetInst, selInst);
        return;
      }
      this.handle3DSlotClick(clickedSlot ?? rud.slot);
      return;
    } else {
      this.state.selected = { source: 'board', uid: rud.uid };
      this.audio.playSelect();
    }
    this.refreshAllViews();
  }

  handle3DSlotClick(slotIdx) {
    this.audio.unlock();
    if (this.state.phase === 'combat' || !this.state.selected) return;
    const inst = this.getSelectedInstance();
    if (!inst) return;

    const size = RELICS[inst.id].size;
    const clampedSlot = Math.min(8 - size, Math.max(0, slotIdx));
    if (this.placeOnBoard(inst, clampedSlot)) {
      this.audio.playPlace(size);
      this.state.selected = null;
      this.refreshAllViews();
    }
  }

  getSelectedInstance() {
    if (!this.state.selected) return null;
    return this.findInstanceByUid(this.state.selected.uid);
  }

  findInstanceByUid(uid) {
    for (const e of this.state.board) {
      if (e.instance.uid === uid) return e.instance;
    }
    for (const s of this.state.stash) {
      if (s.uid === uid) return s;
    }
    return null;
  }

  removeInstanceEverywhere(uid) {
    this.state.board = this.state.board.filter((e) => e.instance.uid !== uid);
    this.state.stash = this.state.stash.filter((i) => i.uid !== uid);
  }

  moveSelectedToStash() {
    const inst = this.getSelectedInstance();
    if (!inst || this.state.phase === 'combat') return;
    if (this.state.stash.some((s) => s.uid === inst.uid)) {
      this.state.selected = null;
      this.refreshAllViews();
      return;
    }
    if (this.state.stash.length >= 6) {
      this.say('“Sua maleta de mão já comporta seis lembranças. Arraste uma peça da maleta para a mesa para trocá-las!”');
      return;
    }
    this.state.board = this.state.board.filter((e) => e.instance.uid !== inst.uid);
    this.state.stash.push(inst);
    this.state.selected = null;
    this.audio.playPlace(1);
    this.saveRunState();
    this.refreshAllViews();
  }

  sellSelectedItem() {
    const inst = this.getSelectedInstance();
    if (!inst || this.state.phase === 'combat') return;
    const totalOwned = this.state.board.length + this.state.stash.length;
    if (totalOwned <= 1) {
      this.say('“Você não pode ficar de mãos completamente vazias neste trem.”');
      return;
    }
    const def = RELICS[inst.id];
    const refund = Math.max(2, Math.floor(def.cost * 0.5) + inst.tier * 2);
    this.removeInstanceEverywhere(inst.uid);
    this.state.obols += refund;
    this.state.selected = null;
    this.hideTooltip();
    this.audio.playCoin();
    this.saveRunState();
    this.refreshAllViews();
    if (this.state.phase === 'shop') {
      this.renderMerchantOffers();
    } else if (this.state.phase === 'altar') {
      if (this.state.altarSacrificeUid === inst.uid) {
        this.state.altarSacrificeUid = null;
      }
      this.renderAltarStep();
    } else if (this.state.phase === 'forge') {
      this.openUpgradeForge();
    }
  }

  // === PROGRESSION: WAGON HOURS (1 -> 2 -> 3 DUEL) ===

  presentStarterKitChoice(restoredChoices = null) {
    this.state.phase = 'starter';
    this.say('“Antes da primeira estação, escolha uma bagagem esquecida no corredor...”');
    const starters = restoredChoices || [
      createRelicInstance('gramofone', 0),
      createRelicInstance('lanterna_neblina', 0),
      createRelicInstance('mala_diplomatica', 0)
    ];
    this.state.starterChoices = starters;
    this.saveRunState();

    this.showEncounter(
      'Bagagem de Embarque',
      'Escolha 1 relíquia Média (2 slots) gratuita para ancorar sua mesa:',
      starters.map((inst) => this.buildRelicCardConfig(inst, 0, () => {
        this.state.starterChoices = null;
        this.acquireRelic(inst, () => this.enterHour(1));
      })),
      []
    );
  }

  enterHour(hourNum) {
    this.state.hour = hourNum;
    this.state.selected = null;
    if (hourNum === 1) {
      this.scene3d.setWagonBiome(this.state.wagon);
    }
    this.state.shopOffers = null;
    this.state.altarSacrificeUid = null;

    if (hourNum === 1) {
      this.state.phase = 'choice';
      this.say(`“Vagão ${this.state.wagon}. Duas cabines estão destrancadas à sua frente.”`);
      this.showEncounter(
        `Vagão ${this.state.wagon} · Parada 1`,
        'Escolha qual cabine visitar antes de seguir pelo corredor:',
        [
          {
            tag: 'MERCADOR',
            title: 'Carrinho de Bagagens',
            desc: 'Compre relíquias de 1, 2 e 3 slots usando seus Óbolos (duplicatas fundem!).',
            metaLeft: '4 Relíquias à venda',
            metaRight: `Você tem ${this.state.obols} ◈`,
            onClick: () => this.openMerchant()
          },
          {
            tag: 'CARIDADE SOMBRIA',
            title: 'Achados & Perdidos',
            desc: 'Receba 1 Relíquia aleatória gratuita e +3 Óbolos de Latão.',
            metaLeft: '+1 Relíquia + 3 ◈',
            metaRight: 'Sem custo',
            onClick: () => {
              const pool = RELIC_LIST.filter((r) => (this.state.wagon >= 2 ? true : r.size <= 2));
              const pick = pool[Math.floor(Math.random() * pool.length)];
              const tier = this.state.wagon >= 4 && Math.random() < 0.35 ? 1 : 0;
              this.state.obols += 3;
              const created = createRelicInstance(pick.id, tier);
              if (!this.acquireRelic(created, () => this.enterHour(2))) {
                this.enterHour(2);
              }
            }
          },
          {
            tag: 'VAGÃO-RESTAURANTE',
            title: 'Chá da Meia-Noite',
            desc: 'Aumenta sua Essência Máxima permanente em +30 e rende +5 Óbolos.',
            metaLeft: '+30 Vida Máx',
            metaRight: '+5 ◈ Óbolos',
            onClick: () => {
              this.state.maxHp += 30;
              this.state.obols += 5;
              this.audio.playCoin();
              this.enterHour(2);
            }
          }
        ],
        []
      );
    } else if (hourNum === 2) {
      this.state.phase = 'choice';
      this.say('“Mais adiante, o som do picotador ecoa entre as sombras...”');
      this.showEncounter(
        `Vagão ${this.state.wagon} · Parada 2 (Rituais)`,
        'Fortaleça suas peças com rituais dignos de Inscryption ou aprimoramentos de raridade:',
        [
          {
            tag: 'RITUAL INSCRYPTION',
            title: 'Altar do Picotador de Sigilos',
            desc: 'Sacrifique uma relíquia para gravar o Sigilo oculto dela em outra relíquia sua!',
            metaLeft: 'Transfere Sigilo',
            metaRight: 'Requer 2+ peças',
            disabled: (this.state.board.length + this.state.stash.length) < 2,
            onClick: () => this.openSigilAltar(false)
          },
          {
            tag: 'FORJA ART DÉCO',
            title: 'Polidor de Latão',
            desc: 'Aprimore 1 relíquia sua para o próximo nível (Bronze → Prata → Ouro).',
            metaLeft: 'Upgrade de Raridade',
            metaRight: 'Grátis',
            onClick: () => this.openUpgradeForge()
          },
          {
            tag: 'PACTO DO BILHETE',
            title: 'Aposta com o Bilheteiro',
            desc: 'Permita que o Bilheteiro fure 1 marca do seu Bilhete em troca de uma Relíquia Grande (Prata) + 7 Óbolos!',
            metaLeft: '-1 Furo no Bilhete',
            metaRight: 'Relíquia 3-Slots Prata + 7◈',
            disabled: this.state.ticketNotches <= 1,
            onClick: () => {
              this.punchPlayerTicket();
              this.state.obols += 7;
              const larges = RELIC_LIST.filter((r) => r.size === 3);
              const pick = larges[Math.floor(Math.random() * larges.length)];
              const sigKeys = Object.keys(SIGILS);
              const randSigil = sigKeys[Math.floor(Math.random() * sigKeys.length)];
              const created = createRelicInstance(pick.id, 1, randSigil);
              if (!this.acquireRelic(created, () => this.enterHour(3))) {
                this.enterHour(3);
              }
            }
          }
        ],
        []
      );
    } else {
      this.prepareDuel();
    }

    this.saveRunState();
    this.refreshAllViews();
  }

  openMerchant(restoredOffers = null) {
    this.state.phase = 'shop';
    this.say('“Examine as mercadorias. Lembre-se: duas peças iguais do mesmo metal fundem-se em uma superior.”');

    if (restoredOffers) {
      this.state.shopOffers = restoredOffers;
    } else {
      const shuffled = [...RELIC_LIST].sort(() => Math.random() - 0.5);
      this.state.shopOffers = shuffled.slice(0, 4).map((def) => {
        const tier = this.state.wagon >= 3 && Math.random() < 0.35 ? 1 : 0;
        const sigil = Math.random() < 0.28 ? def.defaultSigil : null;
        return {
          inst: createRelicInstance(def.id, tier, sigil),
          price: def.cost + tier * 4 + (sigil ? 2 : 0),
          bought: false
        };
      });
    }

    this.saveRunState();
    this.renderMerchantOffers();
  }

  renderMerchantOffers() {
    const offers = this.state.shopOffers || [];
    this.showEncounter(
      'Carrinho de Bagagens',
      `Óbolos disponíveis: ${this.state.obols} ◈ — Clique para comprar ou siga adiante.`,
      offers.map((offer) => {
        const def = RELICS[offer.inst.id];
        const canAfford = !offer.bought && this.state.obols >= offer.price;
        const mergedTier = !offer.bought ? this.previewMergeTier(offer.inst.id, offer.inst.tier) : null;
        const mergeBadge = mergedTier !== null ? ` (FUNDIR → ${TIERS[mergedTier].toUpperCase()}!)` : '';
        return {
          tag: `${TIERS[offer.inst.tier]} · ${def.size} SLOT${def.size > 1 ? 'S' : ''}`,
          tierClass: `tier-${TIERS[offer.inst.tier]}`,
          title: offer.bought ? `✓ ${def.name}` : `${def.name}${mergeBadge}`,
          desc: `${def.describe(offer.inst.tier)}${offer.inst.sigil ? ` [${SIGILS[offer.inst.sigil].glyph} ${SIGILS[offer.inst.sigil].name}]` : ''}`,
          metaLeft: `⏱ ${def.cooldown.toFixed(1)}s · ${def.tag}`,
          metaRight: offer.bought ? 'COMPRADO' : `${offer.price} ◈`,
          tooltipInst: offer.bought ? null : offer.inst,
          disabled: !canAfford,
          onClick: () => {
            if (!canAfford) return;
            this.state.obols -= offer.price;
            const accepted = this.acquireRelic(offer.inst, () => {
              this.saveRunState();
              if (this.state.phase === 'shop') {
                this.renderMerchantOffers();
              }
            });
            if (accepted) {
              offer.bought = true;
              this.audio.playCoin();
              this.saveRunState();
              if (!this.sigilChoiceOpen) {
                this.renderMerchantOffers();
              }
            } else {
              this.state.obols += offer.price;
            }
          }
        };
      }),
      [
        {
          label: '🔄 Trocar Estoque (2 ◈)',
          disabled: this.state.obols < 2,
          onClick: () => {
            this.state.obols -= 2;
            this.audio.playSelect();
            this.openMerchant(null);
          }
        },
        {
          label: 'Seguir pelo Corredor →',
          primary: true,
          onClick: () => this.enterHour(2)
        }
      ]
    );
    this.refreshAllViews();
  }

  openSigilAltar(preserveSelection = false) {
    this.state.phase = 'altar';
    if (!preserveSelection) {
      this.state.altarSacrificeUid = null;
    }
    if (!this.state.altarSacrificeUid) {
      this.say('“Primeiro escolha a lembrança que será DESTRUÍDA no picotador (no painel ou clicando direto na mesa 3D)...”');
    } else {
      this.say('“Agora escolha qual relíquia receberá a marca eterna...”');
    }
    this.saveRunState();
    this.renderAltarStep();
  }

  renderAltarStep() {
    const allOwned = [
      ...this.state.board.map((e) => e.instance),
      ...this.state.stash
    ];

    if (allOwned.length < 2) {
      this.enterHour(3);
      return;
    }

    if (this.state.altarSacrificeUid && !this.findInstanceByUid(this.state.altarSacrificeUid)) {
      this.state.altarSacrificeUid = null;
    }

    if (!this.state.altarSacrificeUid) {
      this.showEncounter(
        'Altar do Picotador · Passo 1/2 (Sacrifício)',
        'Escolha qual relíquia sacrificar para extrair seu Sigilo (ou clique na peça 3D na mesa):',
        allOwned.map((inst) => {
          const def = RELICS[inst.id];
          const sigKey = inst.sigil || def.defaultSigil;
          const sig = SIGILS[sigKey];
          return {
            tag: `EXTRAI: ${sig.glyph} ${sig.name}`,
            title: `Sacrificar ${def.name}`,
            desc: `${sig.desc}`,
            metaLeft: `${TIERS[inst.tier]} · ${def.size} Slot(s)`,
            metaRight: 'DESTRUIR PEÇA',
            tooltipInst: inst,
            onClick: () => this.selectAltarSacrifice(inst.uid)
          };
        }),
        [
          { label: 'Pular Ritual →', onClick: () => this.enterHour(3) }
        ]
      );
    } else {
      const sacInst = this.findInstanceByUid(this.state.altarSacrificeUid);
      const sacDef = RELICS[sacInst.id];
      const sigKey = sacInst.sigil || sacDef.defaultSigil;
      const sig = SIGILS[sigKey];
      const hosts = allOwned.filter((i) => i.uid !== sacInst.uid);

      this.showEncounter(
        `Altar do Picotador · Passo 2/2 (Gravar ${sig.glyph} ${sig.name})`,
        `Escolha qual peça receberá "${sig.desc}" (ou clique nela na mesa 3D):`,
        hosts.map((host) => {
          const hDef = RELICS[host.id];
          return {
            tag: `${TIERS[host.tier]} · ${hDef.size} SLOT(S)`,
            title: hDef.name,
            desc: hDef.describe(host.tier),
            metaLeft: host.sigil ? `Substitui ${SIGILS[host.sigil].glyph}` : 'Slot de Sigilo livre',
            metaRight: `Gravar ${sig.glyph}`,
            tooltipInst: host,
            onClick: () => this.completeAltarEngrave(sacInst.uid, host.uid)
          };
        }),
        [
          {
            label: '← Voltar',
            onClick: () => {
              this.state.altarSacrificeUid = null;
              this.saveRunState();
              this.renderAltarStep();
              this.refreshAllViews();
            }
          }
        ]
      );
    }

    this.refreshAllViews();
  }

  selectAltarSacrifice(uid) {
    if (!this.findInstanceByUid(uid)) return;
    this.state.altarSacrificeUid = uid;
    this.audio.playSelect();
    this.say('“Agora escolha qual relíquia receberá a marca eterna...”');
    this.saveRunState();
    this.renderAltarStep();
  }

  completeAltarEngrave(sacrificeUid, hostUid) {
    const sacInst = this.findInstanceByUid(sacrificeUid);
    const host = this.findInstanceByUid(hostUid);
    if (!sacInst || !host || sacInst.uid === host.uid) return;

    const sacDef = RELICS[sacInst.id];
    const hDef = RELICS[host.id];
    const sigKey = sacInst.sigil || sacDef.defaultSigil;
    const sig = SIGILS[sigKey];

    this.removeInstanceEverywhere(sacInst.uid);
    host.sigil = sigKey;
    this.state.altarSacrificeUid = null;
    this.audio.playTicketPunch();
    this.scene3d.triggerConductorPunch();
    this.spawnCenterBanner(`${sig.glyph} ${sig.name} gravado em ${hDef.name}!`, sig.color);
    this.enterHour(3);
  }

  handleAltarRelicPick(uid) {
    if (!this.findInstanceByUid(uid)) return;
    if (!this.state.altarSacrificeUid) {
      this.selectAltarSacrifice(uid);
    } else if (this.state.altarSacrificeUid === uid) {
      // Clicking the sacrifice relic again cancels selection back to Step 1
      this.state.altarSacrificeUid = null;
      this.audio.playSelect();
      this.saveRunState();
      this.renderAltarStep();
    } else {
      this.completeAltarEngrave(this.state.altarSacrificeUid, uid);
    }
  }

  openUpgradeForge() {
    this.state.phase = 'forge';
    this.say('“Qual peça merece ser banhada em prata ou ouro?”');
    const allOwned = [
      ...this.state.board.map((e) => e.instance),
      ...this.state.stash
    ];
    const upgradeable = allOwned.filter((i) => i.tier < 2);

    if (upgradeable.length === 0) {
      this.state.obols += 6;
      this.enterHour(3);
      return;
    }

    this.saveRunState();

    this.showEncounter(
      'Polidor de Latão',
      'Escolha 1 relíquia para elevar sua raridade imediatamente:',
      upgradeable.map((inst) => {
        const def = RELICS[inst.id];
        const nextTier = inst.tier + 1;
        return {
          tag: `${TIERS[inst.tier]} → ${TIERS[nextTier]}`,
          tierClass: `tier-${TIERS[nextTier]}`,
          title: def.name,
          desc: `Novo efeito: ${def.describe(nextTier)}`,
          metaLeft: `${def.size} Slot(s)`,
          metaRight: 'APRIMORAR',
          tooltipInst: inst,
          onClick: () => {
            const dupAtNextTier = this.findDuplicateRelic(inst.id, nextTier, inst.uid);
            if (dupAtNextTier) {
              // Upgrading Bronze -> Prata when another Prata exists cascades into Ouro!
              const instOnBoard = this.state.board.some((e) => e.instance.uid === inst.uid);
              const keep = (!instOnBoard && dupAtNextTier.location === 'board') ? dupAtNextTier.target : inst;
              const consume = keep === inst ? dupAtNextTier.target : inst;
              inst.tier = nextTier;
              this.mergeInstancesWithCascade(keep, consume, () => this.enterHour(3));
              return;
            }
            inst.tier = nextTier;
            this.audio.playCoin();
            this.spawnCenterBanner(`✦ ${def.name} elevado a ${TIERS[nextTier]}!`, '#ffe58f');
            this.enterHour(3);
          }
        };
      }),
      [{ label: 'Pular →', onClick: () => this.enterHour(3) }]
    );
  }

  prepareDuel() {
    this.state.phase = 'duel_prep';
    this.state.hour = 3;
    this.dom.encounterPanel.classList.add('hidden');
    this.hideTooltip();
    const passenger = this.getCurrentPassenger();
    this.say(passenger.intro);

    // Show combat HUD in preview mode so player sees opponent's board & HP!
    this.dom.combatHud.classList.remove('hidden');
    this.dom.enemyName.textContent = passenger.name;
    this.dom.enemyHpText.textContent = `${passenger.hp} / ${passenger.hp}`;
    this.dom.enemyHpFill.style.width = '100%';
    this.dom.enemyShieldFill.style.width = '0%';
    this.dom.enemyStatuses.innerHTML = '';

    this.dom.playerHpText.textContent = `${this.state.maxHp} / ${this.state.maxHp}`;
    this.dom.playerHpFill.style.width = '100%';
    this.dom.playerShieldFill.style.width = '0%';
    this.dom.playerStatuses.innerHTML = '';
    this.dom.combatTimer.textContent = 'PRONTO';

    this.saveRunState();
    this.refreshAllViews();
  }

  handleMainAction() {
    this.audio.unlock();
    if (this.state.phase === 'duel_prep') {
      this.startCombat();
    } else if (this.state.phase === 'shop') {
      this.enterHour(2);
    }
  }

  startCombat() {
    if (this.state.board.length === 0) {
      this.say('“Coloque ao menos uma relíquia sobre o mogno antes de tocar a sineta!”');
      return;
    }

    this.saveRunState();
    this.state.phase = 'combat';
    this.state.selected = null;
    this.hideTooltip();
    this.dom.encounterPanel.classList.add('hidden');
    this.audio.playBell();
    this.audio.setCombatIntensity(true);
    this.scene3d.inCombat = true;
    this.scene3d.triggerBellPress();

    const passenger = this.getCurrentPassenger();
    this.combat = new CombatEngine({
      playerMaxHp: this.state.maxHp,
      playerBoard: this.state.board,
      enemyDef: passenger,
      onEvent: (ev) => this.handleCombatEvent(ev)
    });

    // Re-sync 3D board using combat enemy UIDs so enemy cooldown bars animate too!
    const enemyEntries = this.combat.enemy.items.map((it) => ({
      uid: it.uid,
      id: it.id,
      tier: it.tier,
      sigil: it.sigil,
      slot: it.slot
    }));
    this.scene3d.syncBoards(this.state.board, enemyEntries, null);
    this.refreshHUD();
  }

  handleCombatEvent(ev) {
    switch (ev.type) {
      case 'activate': {
        this.audio.playActivate(ev.item.def.tag);
        const targetSide = ev.side === 'player' ? 'enemy' : 'player';
        this.scene3d.animateRelicActivation(ev.item.uid, targetSide, ev.item.def.accent);
        break;
      }
      case 'damage': {
        const heavy = ev.amount >= 22;
        this.audio.playHit(heavy);
        this.scene3d.triggerImpactShake(heavy);
        const pos = this.scene3d.getSideScreenPos(ev.targetSide);
        const color = ev.source === 'Miasma' ? '#5ce08b' : ev.source === 'Chama' ? '#ff7b39' : '#ff6b7a';
        this.spawnFloatingText(`-${ev.amount}`, pos.x, pos.y, color);
        break;
      }
      case 'shield': {
        const pos = ev.fromItem
          ? this.scene3d.getRelicScreenPos(ev.fromItem.uid, ev.side)
          : this.scene3d.getSideScreenPos(ev.side);
        this.spawnFloatingText(`+${ev.amount} 🛡`, pos.x, pos.y, '#9ec5fe');
        break;
      }
      case 'heal': {
        const pos = this.scene3d.getSideScreenPos(ev.side);
        this.spawnFloatingText(`+${ev.amount} ♥`, pos.x, pos.y, '#6ee7b7');
        break;
      }
      case 'status': {
        const pos = this.scene3d.getSideScreenPos(ev.targetSide);
        if (ev.status === 'burn') {
          this.spawnFloatingText(`+${ev.amount} 🔥`, pos.x, pos.y, '#ff8c42');
        } else {
          this.spawnFloatingText(`+${ev.amount} ☠`, pos.x, pos.y, '#5ce08b');
        }
        break;
      }
      case 'freeze': {
        this.audio.playFreeze();
        const pos = this.scene3d.getRelicScreenPos(ev.item.uid, ev.side);
        this.spawnFloatingText(`❄ CONGELADO`, pos.x, pos.y, '#6fd6ff');
        break;
      }
      case 'haste': {
        const pos = this.scene3d.getRelicScreenPos(ev.item.uid, ev.side);
        this.spawnFloatingText(`⚡ PRESSA`, pos.x, pos.y, '#ffe066');
        break;
      }
      case 'end': {
        this.onCombatFinished(ev.winner);
        break;
      }
    }
  }

  onCombatFinished(winner) {
    this.audio.setCombatIntensity(false);
    this.scene3d.inCombat = false;
    const passenger = this.getCurrentPassenger();

    setTimeout(() => {
      if (winner === 'player') {
        this.audio.playFanfare(true);
        // Bonus Obols from Selo de Passagem (bilhete_dourado) on board
        const bonusObols = this.state.board.filter((e) => e.instance.id === 'bilhete_dourado').length;
        const gained = passenger.rewardObols + bonusObols;
        this.state.obols += gained;
        this.state.maxHp += 18;
        this.say(passenger.winQuote);
        this.spawnCenterBanner(`VITÓRIA! +${gained} ◈ Óbolos`, '#f5d88c');

        if (this.state.wagon >= 5) {
          this.clearSavedRun();
          setTimeout(() => this.showEndModal(true), 1200);
          return;
        }

        this.state.wagon += 1;
        this.dom.combatHud.classList.add('hidden');
        this.combat = null;
        this.enterHour(1);
      } else {
        this.audio.playFanfare(false);
        this.punchPlayerTicket();
        this.state.obols += 5; // Consolation obols so player can recover!
        this.state.maxHp += 15;

        if (this.state.ticketNotches <= 0) {
          this.clearSavedRun();
          this.say('“Seu bilhete não possui mais marcas válidas. Bem-vindo à tripulação eterna...”');
          setTimeout(() => this.showEndModal(false), 1200);
          return;
        }

        this.say('“Uma marca a menos no seu Bilhete... Tome +5 Óbolos e siga para o próximo vagão.”');
        if (this.state.wagon < 5) {
          this.state.wagon += 1;
          this.dom.combatHud.classList.add('hidden');
          this.combat = null;
          this.enterHour(1);
        } else {
          // Retry final boss if still has ticket notches!
          this.combat = null;
          this.prepareDuel();
        }
      }
    }, 850);
  }

  punchPlayerTicket() {
    this.state.ticketNotches = Math.max(0, this.state.ticketNotches - 1);
    this.audio.playTicketPunch();
    this.scene3d.triggerConductorPunch();
    this.scene3d.updateTicketVisual(this.state.ticketNotches, this.state.maxTicketNotches);
    this.spawnCenterBanner(`🎟 BILHETE PICOTADO (${this.state.ticketNotches}/4 restantes)`, '#ff7b8b');
  }

  // === UI RENDERING & TOOLTIPS ===

  buildRelicCardConfig(inst, price, onClick) {
    const def = RELICS[inst.id];
    return {
      tag: `${TIERS[inst.tier]} · ${def.size} SLOT${def.size > 1 ? 'S' : ''}`,
      tierClass: `tier-${TIERS[inst.tier]}`,
      title: def.name,
      desc: `${def.describe(inst.tier)}${inst.sigil ? ` [${SIGILS[inst.sigil].glyph} ${SIGILS[inst.sigil].name}]` : ''}`,
      metaLeft: `⏱ ${def.cooldown.toFixed(1)}s · ${def.tag}`,
      metaRight: price === 0 ? 'ESCOLHER' : `${price} ◈`,
      tooltipInst: inst,
      onClick
    };
  }

  showEncounter(title, subtitle, cards, footerButtons = []) {
    this.hideTooltip();
    this.dom.encounterPanel.classList.remove('hidden', 'minimized');
    this.dom.btnToggleEncounter.textContent = '👁 Ver Mesa 3D';
    this.dom.encounterTitle.textContent = title;
    this.dom.encounterSubtitle.textContent = subtitle;
    this.dom.encounterOptions.innerHTML = '';
    this.dom.encounterFooter.innerHTML = '';

    for (const c of cards) {
      const el = document.createElement('div');
      el.className = `choice-card${c.disabled ? ' disabled' : ''}`;
      el.innerHTML = `
        <div>
          <div class="choice-card-top">
            <span class="choice-tag ${c.tierClass || ''}">${c.tag}</span>
            ${c.tooltipInst ? '<button type="button" class="inspect-pill-btn" title="Analisar Carta 2D (ou Botão Direito)">🔍 Analisar</button>' : ''}
          </div>
          <div class="card2d-thumb-row">
            ${c.tooltipInst ? '<canvas class="card2d-mini-canvas" width="64" height="64"></canvas>' : ''}
            <div class="choice-title">${c.title}</div>
          </div>
          <div class="choice-desc">${c.desc}</div>
        </div>
        <div class="choice-meta">
          <span>${c.metaLeft || ''}</span>
          <span>${c.metaRight || ''}</span>
        </div>
      `;
      if (c.tooltipInst) {
        const miniCanvas = el.querySelector('.card2d-mini-canvas');
        if (miniCanvas) {
          const def = RELICS[c.tooltipInst.id];
          const mctx = miniCanvas.getContext('2d');
          mctx.fillStyle = '#140c0c';
          mctx.fillRect(0, 0, 64, 64);
          drawRelicWoodcutArt(mctx, def.model, 32, 32, 26, def.accent);
        }
        const inspectBtn = el.querySelector('.inspect-pill-btn');
        if (inspectBtn) {
          inspectBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.audio.unlock();
            this.openCardInspector(c.tooltipInst, { owner: title });
          });
        }
        el.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          this.audio.unlock();
          this.openCardInspector(c.tooltipInst, { owner: title });
        });
        el.addEventListener('mouseenter', (ev) => {
          this.lastHoveredInst = c.tooltipInst;
          this.showTooltipForInstance(c.tooltipInst, ev.clientX, ev.clientY);
        });
        el.addEventListener('mousemove', (ev) => {
          this.positionTooltip(ev.clientX, ev.clientY);
        });
        el.addEventListener('mouseleave', () => {
          if (this.lastHoveredInst === c.tooltipInst) this.lastHoveredInst = null;
          this.hideTooltip();
        });
      }
      if (!c.disabled && c.onClick) {
        el.addEventListener('click', () => {
          this.audio.unlock();
          this.hideTooltip();
          c.onClick();
        });
      }
      this.dom.encounterOptions.appendChild(el);
    }

    for (const btn of footerButtons) {
      const b = document.createElement('button');
      b.className = `deco-btn ${btn.primary ? 'primary-btn' : 'secondary-btn'}`;
      b.textContent = btn.label;
      b.disabled = !!btn.disabled;
      b.addEventListener('click', () => {
        this.audio.unlock();
        this.hideTooltip();
        btn.onClick();
      });
      this.dom.encounterFooter.appendChild(b);
    }
  }

  refreshAllViews() {
    const selInst = this.getSelectedInstance();
    const highlightUid = this.state.phase === 'altar' && this.state.altarSacrificeUid
      ? this.state.altarSacrificeUid
      : (selInst ? selInst.uid : null);

    this.scene3d.setPlacementPreview(selInst ? RELICS[selInst.id].size : 0);

    const showEnemyPreview = this.state.phase === 'duel_prep' || this.state.phase === 'combat';
    const enemyBoard = showEnemyPreview ? this.getCurrentPassenger().board : null;
    this.scene3d.syncBoards(this.state.board, enemyBoard, highlightUid);
    this.scene3d.updateObolsVisual(this.state.obols);

    this.refreshStashUI();
    this.refreshHUD();
  }

  refreshStashUI() {
    this.dom.stashCount.textContent = `(${this.state.stash.length}/6)`;
    this.dom.stashSlots.innerHTML = '';
    const selUid = this.state.selected ? this.state.selected.uid : null;
    const altarUid = this.state.phase === 'altar' ? this.state.altarSacrificeUid : null;

    for (let i = 0; i < 6; i++) {
      const inst = this.state.stash[i];
      const cell = document.createElement('div');
      cell.dataset.stashIndex = `${i}`;

      if (inst) {
        const def = RELICS[inst.id];
        const isHighlighted = selUid === inst.uid || altarUid === inst.uid;
        cell.className = `stash-item${isHighlighted ? ' selected' : ''}`;
        cell.dataset.uid = inst.uid;
        cell.innerHTML = `
          <button type="button" class="stash-inspect-btn" title="Analisar Carta 2D (ou Botão Direito)">🔍</button>
          <div class="stash-item-name">${inst.sigil ? SIGILS[inst.sigil].glyph + ' ' : ''}${def.name}</div>
          <div class="stash-item-sub">
            <span>${TIERS[inst.tier]}</span>
            <span>${def.size}S · ${def.cooldown}s</span>
          </div>
        `;
        const inspectBtn = cell.querySelector('.stash-inspect-btn');
        inspectBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
        inspectBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.audio.unlock();
          this.openCardInspector(inst, { owner: 'Maleta de Mão' });
        });
        cell.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          this.audio.unlock();
          this.openCardInspector(inst, { owner: 'Maleta de Mão' });
        });
        cell.addEventListener('mouseenter', (ev) => {
          this.lastHoveredInst = inst;
          if (!this.drag.active) {
            this.showTooltipForInstance(inst, ev.clientX, ev.clientY);
          }
        });
        cell.addEventListener('mousemove', (ev) => {
          if (!this.drag.active) {
            this.positionTooltip(ev.clientX, ev.clientY);
          }
        });
        cell.addEventListener('mouseleave', () => {
          if (this.lastHoveredInst === inst) this.lastHoveredInst = null;
          this.hideTooltip();
        });
        cell.addEventListener('pointerdown', (ev) => {
          this.startStashPointerDown(inst, i, ev);
        });
        cell.addEventListener('click', () => {
          if (this.suppressNextStashClick || this.state.phase === 'combat') return;
          this.audio.unlock();
          if (this.state.phase === 'altar') {
            this.handleAltarRelicPick(inst.uid);
            return;
          }
          if (this.state.selected) {
            this.interactSelectedWithStashItem(inst.uid);
          } else {
            this.state.selected = { source: 'stash', uid: inst.uid };
            this.audio.playSelect();
            this.refreshAllViews();
          }
        });
      } else {
        cell.className = 'stash-item empty';
        cell.textContent = 'Vazio';
        cell.addEventListener('click', () => {
          if (this.suppressNextStashClick) return;
          if (this.state.selected && this.state.selected.source === 'board') {
            this.moveSelectedToStash();
          }
        });
      }
      this.dom.stashSlots.appendChild(cell);
    }

    if (selUid && this.state.phase !== 'combat') {
      const inst = this.getSelectedInstance();
      if (inst) {
        const def = RELICS[inst.id];
        const refund = Math.max(2, Math.floor(def.cost * 0.5) + inst.tier * 2);
        const inStash = this.state.stash.some((s) => s.uid === inst.uid);
        this.dom.selectedActions.classList.remove('hidden');
        this.dom.btnToStash.classList.toggle('hidden', inStash);
        this.dom.btnSellItem.textContent = `Vender (+${refund} ◈)`;
        this.dom.boardHint.textContent = `Peça selecionada (${def.size} slot${def.size > 1 ? 's' : ''}): clique ou arraste para trocar na mesa 3D! (Botão direito cancela)`;
        return;
      }
    }

    this.dom.selectedActions.classList.add('hidden');
    this.dom.boardHint.textContent = 'Clique ou arraste relíquias entre a mesa 3D e a maleta para trocar ou fundir!';
  }

  refreshHUD() {
    const romans = ['I', 'II', 'III', 'IV', 'V'];
    this.dom.wagon.textContent = `VAGÃO ${romans[this.state.wagon - 1]} / V`;
    const hourLabels = {
      1: 'PARADA 1 · CORREDOR',
      2: 'PARADA 2 · RITUAL',
      3: 'PARADA 3 · DUELO'
    };
    this.dom.hour.textContent = this.state.phase === 'starter'
      ? 'EMBARQUE'
      : (hourLabels[this.state.hour] || 'EM TRÂNSITO');
    this.dom.obols.textContent = `${this.state.obols}`;
    this.dom.ticket.textContent = `${this.state.ticketNotches} / ${this.state.maxTicketNotches}`;

    if (this.state.phase === 'duel_prep') {
      this.dom.btnMainAction.disabled = false;
      this.dom.btnMainAction.textContent = '🔔 TOCAR A SINETA';
    } else if (this.state.phase === 'combat') {
      this.dom.btnMainAction.disabled = true;
      this.dom.btnMainAction.textContent = '⚔ EM COMBATE...';
    } else if (this.state.phase === 'shop') {
      this.dom.btnMainAction.disabled = false;
      this.dom.btnMainAction.textContent = 'SEGUIR ADIANTE →';
    } else {
      this.dom.btnMainAction.disabled = true;
      this.dom.btnMainAction.textContent = 'ESCOLHA ACIMA';
    }
  }

  updateCombatHUD() {
    if (!this.combat) return;
    const p = this.combat.player;
    const e = this.combat.enemy;
    const cache = this._hudCache || (this._hudCache = {});

    const timerStr = `${this.combat.time.toFixed(1)}s`;
    if (cache.timer !== timerStr) {
      cache.timer = timerStr;
      this.dom.combatTimer.textContent = timerStr;
    }

    const pHpStr = `${p.hp} / ${p.maxHp}${p.shield > 0 ? ` (+${p.shield}🛡)` : ''}`;
    if (cache.pHp !== pHpStr) {
      cache.pHp = pHpStr;
      this.dom.playerHpText.textContent = pHpStr;
      this.dom.playerHpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
      this.dom.playerShieldFill.style.width = `${Math.min(100, (p.shield / p.maxHp) * 100)}%`;
    }

    const eHpStr = `${e.hp} / ${e.maxHp}${e.shield > 0 ? ` (+${e.shield}🛡)` : ''}`;
    if (cache.eHp !== eHpStr) {
      cache.eHp = eHpStr;
      this.dom.enemyHpText.textContent = eHpStr;
      this.dom.enemyHpFill.style.width = `${Math.max(0, (e.hp / e.maxHp) * 100)}%`;
      this.dom.enemyShieldFill.style.width = `${Math.min(100, (e.shield / e.maxHp) * 100)}%`;
    }

    this.renderStatusBadges(this.dom.playerStatuses, p);
    this.renderStatusBadges(this.dom.enemyStatuses, e);
  }

  renderStatusBadges(container, actor) {
    const sig = `${actor.shield}|${actor.burn}|${actor.poison}`;
    if (container.dataset.statusSig === sig) return;
    container.dataset.statusSig = sig;

    const badges = [];
    if (actor.shield > 0) badges.push(`<span class="status-badge" style="color:#9ec5fe">🛡 ${actor.shield}</span>`);
    if (actor.burn > 0) badges.push(`<span class="status-badge" style="color:#ff8c42">🔥 ${actor.burn}</span>`);
    if (actor.poison > 0) badges.push(`<span class="status-badge" style="color:#5ce08b">☠ ${actor.poison}</span>`);
    container.innerHTML = badges.join('');
  }

  handleHover3DRelic(rud, x, y) {
    if (this.drag.active || !rud) {
      this.lastHoveredInst = null;
      this.lastHovered3DUid = null;
      this.hideTooltip();
      return;
    }
    if (this.lastHovered3DUid === rud.uid && !this.dom.tooltip.classList.contains('hidden')) {
      this.positionTooltip(x, y);
      return;
    }
    this.lastHovered3DUid = rud.uid;
    const hoverObj = {
      uid: rud.uid,
      id: rud.relicId,
      tier: rud.tier,
      sigil: rud.sigil,
      side: rud.side,
      slot: rud.slot
    };
    this.lastHoveredInst = hoverObj;
    this.showTooltipForInstance(hoverObj, x, y);
  }

  openCardInspectorFrom3D(rud) {
    if (!rud) return;
    const owner = rud.side === 'enemy'
      ? `Carta de ${this.getCurrentPassenger().name} (Slot ${rud.slot + 1})`
      : `Sua Mesa (Slot ${rud.slot + 1})`;
    this.openCardInspector(
      {
        uid: rud.uid,
        id: rud.relicId,
        tier: rud.tier,
        sigil: rud.sigil,
        side: rud.side,
        slot: rud.slot
      },
      { owner }
    );
  }

  openCardInspector(inst, meta = {}) {
    if (!inst || !RELICS[inst.id]) return;
    this.inspectorOpen = true;
    this.hideTooltip();
    this.audio.playSelect();

    const def = RELICS[inst.id];
    const activeSig = inst.sigil ? SIGILS[inst.sigil] : null;
    const latentSig = SIGILS[def.defaultSigil];
    const analysis = CARD_LORE_AND_TIPS[inst.id] || {
      lore: '“Uma lembrança deixada sobre o mogno do Expresso.”',
      positioning: 'Posicione estrategicamente considerando seus vizinhos.',
      synergies: []
    };

    // Check if there is a live runtime combat item for extra real-time metrics
    let runtimeItem = null;
    if (this.combat && inst.uid) {
      const pool = [...this.combat.player.items, ...this.combat.enemy.items];
      runtimeItem = pool.find((it) => it.uid === inst.uid) || null;
    }

    const renderPreviewTier = (previewTier) => {
      renderInscryptionCardCanvas(def, previewTier, inst.sigil, {
        canvas: this.dom.inspectorCanvas,
        width: 420,
        height: 560,
        bonusPower: runtimeItem ? runtimeItem.bonusPower : 0
      });
    };

    renderPreviewTier(inst.tier);

    const badges = extractPrimaryBadges(def, inst.tier, runtimeItem ? runtimeItem.bonusPower : 0);
    const badgesHtml = badges
      .map((b) => `<span class="synergy-chip" style="border-color:${b.color};color:${b.color}">${b.icon} ${b.label}: <strong>${b.value}</strong></span>`)
      .join('');

    const runtimeHtml = runtimeItem
      ? `
        <div class="inspector-section" style="border-color:#ffe066">
          <h4>⚔ STATUS EM TEMPO REAL NO DUELO</h4>
          <div class="synergy-chips">
            <span class="synergy-chip">Recarga: <strong>${runtimeItem.progress.toFixed(1)}s / ${runtimeItem.cooldown.toFixed(1)}s</strong></span>
            <span class="synergy-chip">Poder Bônus: <strong>+${runtimeItem.bonusPower}</strong></span>
            ${runtimeItem.hasteTimer > 0 ? `<span class="synergy-chip" style="color:#ffe066">⚡ Pressa (${runtimeItem.hasteTimer.toFixed(1)}s)</span>` : ''}
            ${runtimeItem.freezeTimer > 0 ? `<span class="synergy-chip" style="color:#6fd6ff">❄ Congelado (${runtimeItem.freezeTimer.toFixed(1)}s)</span>` : ''}
          </div>
        </div>
      `
      : '';

    this.dom.inspectorDetails.innerHTML = `
      <div>
        <div class="inspector-eyebrow">${(meta.owner || 'INSPEÇÃO DE CARTA 2D').toUpperCase()} · ${def.size} SLOT${def.size > 1 ? 'S' : ''} · ⏱ ${def.cooldown.toFixed(1)}s</div>
        <h2 class="inspector-title">${def.name} <span class="choice-tag tier-${TIERS[inst.tier]}" style="vertical-align:middle;font-size:0.8rem">${TIERS[inst.tier]}</span></h2>
      </div>

      <div class="inspector-lore">${analysis.lore}</div>

      <div class="synergy-chips">${badgesHtml}<span class="synergy-chip">Tag: <strong>${def.tag}</strong></span><span class="synergy-chip">Valor Base: <strong>${def.cost} ◈</strong></span></div>

      ${runtimeHtml}

      <div class="inspector-section">
        <h4>📊 PROGRESSÃO DE RARIDADE (CLIQUE PARA PREVER NA CARTA 2D)</h4>
        <div class="tier-compare-list">
          ${[0, 1, 2].map((tIdx) => `
            <div class="tier-compare-row ${tIdx === inst.tier ? 'active-tier' : ''}" data-preview-tier="${tIdx}">
              <span class="tier-compare-label tier-${TIERS[tIdx]}">${TIERS[tIdx].toUpperCase()}${tIdx === inst.tier ? ' ★' : ''}</span>
              <span>${def.describe(tIdx)}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="inspector-section">
        <h4>🜂 SIGILOS & ALTAR DO PICOTADOR</h4>
        ${activeSig
          ? `<p style="margin-bottom:6px;color:${activeSig.color}"><strong>Sigilo Gravado (${activeSig.glyph} ${activeSig.name}):</strong> ${activeSig.desc}</p>`
          : `<p style="margin-bottom:6px;color:#b5a58d"><em>Nenhum Sigilo extra gravado nesta carta no momento.</em></p>`
        }
        <p style="font-size:0.9rem;color:#d6c8b4">
          <strong>Se sacrificada no Altar:</strong> concede <span style="color:${latentSig.color}">${latentSig.glyph} ${latentSig.name}</span> (<em>${latentSig.desc}</em>)
        </p>
      </div>

      <div class="inspector-section">
        <h4>🧭 ANÁLISE TÁTICA & SINERGIAS</h4>
        <p style="font-size:0.94rem;color:#efe4ce;line-height:1.35">${analysis.positioning}</p>
        <div class="synergy-chips">
          ${analysis.synergies.map((syn) => `<span class="synergy-chip">✦ ${syn}</span>`).join('')}
        </div>
      </div>
    `;

    const tierRows = this.dom.inspectorDetails.querySelectorAll('.tier-compare-row');
    tierRows.forEach((row) => {
      row.addEventListener('click', () => {
        const tIdx = parseInt(row.dataset.previewTier, 10);
        tierRows.forEach((r) => r.classList.toggle('active-tier', r === row));
        this.audio.playSelect();
        renderPreviewTier(tIdx);
      });
    });

    this.dom.inspectorOverlay.classList.remove('hidden');
  }

  closeCardInspector() {
    if (!this.inspectorOpen) return;
    this.inspectorOpen = false;
    this.dom.inspectorOverlay.classList.add('hidden');
    this.dom.inspectorCanvas.style.transform = 'rotateY(0deg) rotateX(0deg) scale(1)';
  }

  positionTooltip(x, y) {
    const left = Math.min(window.innerWidth - 305, x + 16);
    const top = Math.max(14, Math.min(window.innerHeight - 210, y - 40));
    this.dom.tooltip.style.left = `${left}px`;
    this.dom.tooltip.style.top = `${top}px`;
  }

  showTooltipForInstance(inst, x, y) {
    const def = RELICS[inst.id];
    if (!def) return;
    const sig = inst.sigil ? SIGILS[inst.sigil] : null;
    const defaultSig = SIGILS[def.defaultSigil];

    this.dom.tooltip.innerHTML = `
      <div class="tt-header">
        <span class="tt-title">${def.name}</span>
        <span class="choice-tag tier-${TIERS[inst.tier]}">${TIERS[inst.tier]}</span>
      </div>
      <div class="tt-badges">
        <span class="tt-badge">${def.size} Slot${def.size > 1 ? 's' : ''}</span>
        <span class="tt-badge">⏱ ${def.cooldown.toFixed(1)}s</span>
        <span class="tt-badge" style="color:${def.accent}">${def.tag}</span>
      </div>
      <div class="tt-desc">${def.describe(inst.tier)}</div>
      ${sig ? `<div class="tt-sigil"><strong>${sig.glyph} ${sig.name}:</strong> ${sig.desc}</div>` : `<div style="font-size:0.8rem;color:#9c8d78">Sigilo latente no Altar: ${defaultSig.glyph} ${defaultSig.name}</div>`}
      <div style="margin-top:6px;padding-top:5px;border-top:1px solid rgba(212,175,99,0.2);font-size:0.75rem;color:#d4af63">🔍 Botão Direito ou Tecla [I] para Analisar Carta 2D</div>
    `;

    this.positionTooltip(x, y);
    this.dom.tooltip.classList.remove('hidden');
  }

  spawnFloatingText(text, x, y, color = '#fff') {
    const el = document.createElement('div');
    el.className = 'float-pop';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    el.textContent = text;
    this.dom.floatingLayer.appendChild(el);
    setTimeout(() => el.remove(), 1050);
  }

  spawnCenterBanner(text, color = '#f5d88c') {
    this.spawnFloatingText(text, window.innerWidth * 0.5, window.innerHeight * 0.46, color);
  }

  showHelpModal() {
    this.helpModalOpen = true;
    this.hideTooltip();
    this.dom.modalOverlay.classList.remove('hidden');
    this.dom.modalContent.innerHTML = `
      <div class="deco-corner tl"></div><div class="deco-corner tr"></div>
      <div class="deco-corner bl"></div><div class="deco-corner br"></div>
      <div class="modal-eyebrow">MANUAL DO PASSAGEIRO</div>
      <h2 class="modal-title" style="font-size:1.8rem">GUIA DE SINERGIAS & CONTROLES</h2>
      <div class="rules-grid">
        <div class="rule-box">
          <h3>🔥 Chama & ☠ Miasma</h3>
          <p><strong>Chama</strong> causa dano a cada 1s (reduz em 1 por pulso e bate no Escudo). <strong>Miasma</strong> atravessa o Escudo direto na Essência e não decai!</p>
        </div>
        <div class="rule-box">
          <h3>⚡ Pressa & ❄ Gelo</h3>
          <p><strong>Pressa</strong> faz a barra de Cooldown carregar em <strong>2x</strong> a velocidade. <strong>Gelo</strong> paralisa completamente uma relíquia inimiga em cristal.</p>
        </div>
        <div class="rule-box">
          <h3>🖱 Troca, Arrasto & Atalhos</h3>
          <p>Arraste ou clique nas peças para trocar lugares mesmo com a maleta cheia! Atalhos: <strong>Espaço</strong> (Sineta), <strong>Tab</strong> (Ver Mesa 3D), <strong>1/2</strong> (Velocidade) e <strong>Esc / Botão Direito</strong> (Cancelar).</p>
        </div>
      </div>
      <button id="btn-close-help" class="deco-btn primary-btn">VOLTAR À CABINE</button>
    `;
    document.getElementById('btn-close-help').addEventListener('click', () => {
      this.closeHelpModal();
    });
  }

  closeHelpModal() {
    this.helpModalOpen = false;
    this.dom.modalOverlay.classList.add('hidden');
  }

  showEndModal(victory) {
    this.state.phase = 'gameover';
    this.helpModalOpen = false;
    this.sigilChoiceOpen = false;
    this.clearSavedRun();
    this.hideTooltip();
    this.dom.modalOverlay.classList.remove('hidden');
    this.dom.modalContent.innerHTML = `
      <div class="deco-corner tl"></div><div class="deco-corner tr"></div>
      <div class="deco-corner bl"></div><div class="deco-corner br"></div>
      <div class="modal-eyebrow">${victory ? 'ESTAÇÃO DA ALVORADA' : 'FIM DA LINHA'}</div>
      <h1 class="modal-title">${victory ? 'DESEMBARQUE CONCEDIDO' : 'PASSAGEIRO ETERNO'}</h1>
      <p class="modal-lead">
        ${victory
          ? 'Você superou os cinco vagões e derrotou o próprio Bilheteiro. As portas de mogno se abrem para a luz dourada do amanhecer.'
          : 'Todas as marcas do seu Bilhete foram picotadas. Sua sombra permanecerá sentada nesta cabine para o próximo viajante...'}
      </p>
      <button id="btn-restart-run" class="deco-btn primary-btn large-btn">NOVA VIAGEM</button>
    `;
    document.getElementById('btn-restart-run').addEventListener('click', () => {
      this.dom.modalOverlay.classList.add('hidden');
      this.startNewRun();
    });
  }

  startRenderLoop() {
    let last = performance.now();
    const loop = (now) => {
      requestAnimationFrame(loop);
      if (document.hidden) {
        last = now;
        return;
      }
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (this.state.phase === 'combat' && this.combat && !this.combat.finished) {
        this.combat.update(rawDt * this.state.combatSpeed);
        this.scene3d.updateCombatVisuals(this.combat);
        this.updateCombatHUD();
      }

      this.scene3d.update(rawDt);
    };
    requestAnimationFrame(loop);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.game = new ExpressoGame();
});
