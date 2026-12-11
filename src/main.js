// Main Game Controller — Expresso do Além (The Bazaar + Inscryption 3D)

import { AudioEngine } from './audio.js';
import {
  RELICS,
  RELIC_LIST,
  SHOP_RELIC_LIST,
  CURSED_RELIC_IDS,
  SIGILS,
  TIERS,
  BOARD_SLOTS,
  MAX_BOARD_WEIGHT,
  getRelicWeight,
  PASSENGERS,
  CARD_STORY_META,
  hasSigilResonance,
  buildBossEncounter,
  createRelicInstance,
  syncUidCounter,
  computeBoardSynergies,
  getRelicRarity,
  getRelicRarityMeta,
  rollWeightedShopRelics,
  getBossReactiveQuote
} from './data.js';
import { CombatEngine } from './combat.js';
import { CabinScene3D } from './scene3d.js';
import { renderRelicThumbCanvas, subscribeCardArtLoaded } from './card2d.js';
import {
  saveRunState as persistRunState,
  loadSavedRun as readSavedRun,
  clearSavedRun as removeSavedRun
} from './storage.js';
import {
  findInstanceByUid as findInstanceInState,
  removeInstanceEverywhere as removeInstanceInState,
  findDuplicateRelic as findDuplicateInState,
  previewMergeTier as previewMergeInState,
  getOverlappingBoardEntries as getOverlapsOnBoard,
  findFreeBoardSlot as findFreeSlotOnBoard,
  placeOnBoard as placeOnBoardInState,
  getBoardWeight
} from './boardManager.js';
import { createInspectorUI } from './inspectorUI.js';
import { generateWagonMap, getReachableNodeIds } from './mapGenerator.js';
import { createMapUI } from './mapUI.js';
import { createGodModeUI } from './godModeUI.js';
import { renderCompendiumGallery } from './compendiumUI.js';
import { playCardPlaceAnimation } from './cardAnimations.js';
import { generateEnemyEncounter } from './enemyGenerator.js';
import { pickRandomEvent, getEventById } from './events.js';
import { getWagonModifier, getWagonModifierById } from './wagonModifiers.js';
import {
  STARTER_KITS,
  loadMetaProgress,
  setSelectedKit,
  recordRunStart,
  recordRelicDiscovered,
  recordDuelVictory,
  recordRunVictory
} from './metaStorage.js';

class ExpressoGame {
  constructor() {
    this.audio = new AudioEngine();
    this._unsubThumbArt = subscribeCardArtLoaded((relicId) => {
      const def = RELICS[relicId];
      if (!def || typeof document === 'undefined') return;
      document.querySelectorAll(`.card2d-mini-canvas[data-relic-id="${relicId}"]`).forEach((cv) => {
        renderRelicThumbCanvas(cv, def);
      });
    });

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
      combatPaused: false,
      altarSacrificeUid: null,
      starterChoices: null,
      shopOffers: null,
      corridorSafeUnlocked: false,
      wagonMap: null,
      currentNodeId: null,
      mapSeed: null,
      activeDuelMode: 'boss',
      seenEvents: [],
      seenUniqueRelics: [],
      wagonModifier: null,
      currentEnemy: null,
      activeEventId: null,
      corridorFlags: {
        door12Wagon: 0,
        gramophoneWagon: 0,
        clockUsed: false,
        mirrorUsed: false,
        freeShopReroll: false
      },
      nextDuelBuff: null
    };

    this.combat = null;
    this.helpModalOpen = false;
    this.sigilChoiceOpen = false;
    this.reportContinueHandler = null;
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
    this.inspectorUI = createInspectorUI({
      dom: this.dom,
      audio: this.audio,
      getCombat: () => this.combat,
      getCurrentPassenger: () => this.getActiveOpponent()
    });
    this.mapUI = createMapUI({
      panelEl: this.dom.mapPanel,
      titleEl: this.dom.mapTitle,
      subtitleEl: this.dom.mapSubtitle,
      modifierEl: this.dom.mapModifierBadge,
      bodyEl: this.dom.mapBody,
      toggleBtnEl: this.dom.btnToggleMap,
      onSelectNode: (node) => this.enterMapNode(node)
    });
    this.godModeUI = createGodModeUI({
      overlayEl: this.dom.godModeOverlay,
      gridEl: this.dom.gmGrid,
      filtersEl: this.dom.gmFilters,
      searchEl: this.dom.gmSearch,
      tierSelectEl: this.dom.gmTierSelect,
      sigilSelectEl: this.dom.gmSigilSelect,
      slotsBadgeEl: this.dom.gmSlotsBadge,
      statusEl: this.dom.gmStatus,
      btnCloseEl: this.dom.btnGmClose,
      btnClearBoardEl: this.dom.btnGmClearBoard,
      btnTestAttackEl: this.dom.btnGmTestAttack,
      btnAddObolsEl: this.dom.btnGmAddObols,
      getBoardUsedSlots: () => getBoardWeight(this.state.board),
      onPlaceOnBoard: (relicId, tier, sigilId) => this.godModePlaceCard(relicId, tier, sigilId),
      onAddToStash: (relicId, tier, sigilId) => this.godModeAddToStash(relicId, tier, sigilId),
      onClearBoard: () => this.godModeClearBoard(),
      onTestBoardAttacks: () => this.godModeTestAttacks(),
      onAddObols: (amount) => this.godModeAddObols(amount),
      onInspectCard: (relicId, tier, sigilId) => {
        const previewInst = createRelicInstance(relicId, tier, sigilId);
        this.openCardInspector(previewInst, { owner: 'Catálogo (God Mode)' });
      }
    });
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
      duelBuff: document.getElementById('hud-duel-buff'),
      dialogue: document.getElementById('dialogue-text'),
      obols: document.getElementById('hud-obols'),
      ticket: document.getElementById('hud-ticket'),
      btnExplore: document.getElementById('btn-explore'),
      btnJournal: document.getElementById('btn-journal'),
      btnCamera: document.getElementById('btn-camera'),
      btnAudio: document.getElementById('btn-audio'),
      btnHelp: document.getElementById('btn-help'),
      btnGodMode: document.getElementById('btn-godmode'),
      godModeOverlay: document.getElementById('godmode-overlay'),
      gmGrid: document.getElementById('gm-grid'),
      gmFilters: document.getElementById('gm-filters'),
      gmSearch: document.getElementById('gm-search'),
      gmTierSelect: document.getElementById('gm-tier-select'),
      gmSigilSelect: document.getElementById('gm-sigil-select'),
      gmSlotsBadge: document.getElementById('gm-slots-badge'),
      gmStatus: document.getElementById('gm-status'),
      btnGmClose: document.getElementById('btn-gm-close'),
      btnGmClearBoard: document.getElementById('btn-gm-clear-board'),
      btnGmTestAttack: document.getElementById('btn-gm-test-attack'),
      btnGmAddObols: document.getElementById('btn-gm-add-obols'),
      combatHud: document.getElementById('combat-hud'),
      enemyName: document.getElementById('enemy-name'),
      enemyHpText: document.getElementById('enemy-hp-text'),
      enemyHpFill: document.getElementById('enemy-hp-fill'),
      enemyShieldFill: document.getElementById('enemy-shield-fill'),
      enemyBossMechanic: document.getElementById('enemy-boss-mechanic'),
      enemyStatuses: document.getElementById('enemy-statuses'),
      playerHpText: document.getElementById('player-hp-text'),
      playerHpFill: document.getElementById('player-hp-fill'),
      playerShieldFill: document.getElementById('player-shield-fill'),
      playerStatuses: document.getElementById('player-statuses'),
      combatTimer: document.getElementById('combat-timer'),
      combatModifierBadge: document.getElementById('combat-modifier-badge'),
      btnCombatPause: document.getElementById('btn-combat-pause'),
      btnSpeed1: document.getElementById('btn-speed-1'),
      btnSpeed2: document.getElementById('btn-speed-2'),
      encounterPanel: document.getElementById('encounter-panel'),
      encounterTitle: document.getElementById('encounter-title'),
      encounterSubtitle: document.getElementById('encounter-subtitle'),
      encounterOptions: document.getElementById('encounter-options'),
      encounterFooter: document.getElementById('encounter-footer'),
      btnToggleEncounter: document.getElementById('btn-toggle-encounter'),
      mapPanel: document.getElementById('map-panel'),
      mapTitle: document.getElementById('map-title'),
      mapSubtitle: document.getElementById('map-subtitle'),
      mapModifierBadge: document.getElementById('map-modifier-badge'),
      mapBody: document.getElementById('map-body'),
      btnToggleMap: document.getElementById('btn-toggle-map'),
      stashPanel: document.querySelector('.stash-panel'),
      synergyBar: document.getElementById('synergy-bar'),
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
    if (this.dom.btnJournal) {
      this.dom.btnJournal.addEventListener('click', () => {
        this.audio.unlock();
        if (this.state.phase === 'combat') return;
        this.openTravelJournal();
      });
    }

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

    if (this.dom.btnGodMode) {
      this.dom.btnGodMode.addEventListener('click', () => {
        if (!this.canOpenGodMode()) return;
        if (this.scene3d.exploring) this.setExplorationMode(false, { silent: true });
        this.godModeUI.toggle();
      });
    }

    this.dom.btnToggleEncounter.addEventListener('click', () => {
      this.toggleEncounterMinimize();
    });

    if (this.dom.btnCombatPause) {
      this.dom.btnCombatPause.addEventListener('click', () => this.toggleCombatPause());
    }
    this.dom.btnSpeed1.addEventListener('click', () => this.setCombatSpeed(1));
    this.dom.btnSpeed2.addEventListener('click', () => this.setCombatSpeed(2));

    this.dom.btnMainAction.addEventListener('click', () => this.handleMainAction());
    this.dom.btnInspectItem.addEventListener('click', () => {
      const inst = this.getSelectedInstance();
      if (inst) this.openCardInspector(inst, { owner: 'Sua Carta Selecionada' });
    });
    this.dom.btnToStash.addEventListener('click', () => this.moveSelectedToStash());
    this.dom.btnSellItem.addEventListener('click', () => this.sellSelectedItem());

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

    // Pause ambience & card VFX when browser tab is hidden
    document.addEventListener('visibilitychange', () => {
      const hidden = document.hidden;
      this.audio.setTabSuspended(hidden);
      this.scene3d.riveCards?.setPaused(hidden || this.scene3d.exploring);
      this.scene3d.liveCardVfx?.setPaused(hidden || this.scene3d.exploring);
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

    if (this.inspectorUI.isOpen()) {
      if (ev.key === 'Escape' || ev.key === 'i' || ev.key === 'I') {
        ev.preventDefault();
        this.closeCardInspector();
      }
      return;
    }

    const activeTag = document.activeElement?.tagName;
    const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

    if (this.godModeUI && this.godModeUI.isOpen()) {
      if (ev.key === 'Escape' || (!isTyping && (ev.key === 'g' || ev.key === 'G'))) {
        ev.preventDefault();
        this.godModeUI.close();
      }
      return;
    }

    if (!isTyping && (ev.key === 'g' || ev.key === 'G') && this.canOpenGodMode() && !this.scene3d.exploring) {
      ev.preventDefault();
      if (this.godModeUI) this.godModeUI.open();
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

    if (this.reportContinueHandler && (ev.key === 'Enter' || ev.code === 'Space')) {
      ev.preventDefault();
      const fn = this.reportContinueHandler;
      this.reportContinueHandler = null;
      fn();
      return;
    }

    if (this.state.phase === 'combat' && !this.helpModalOpen && !this.sigilChoiceOpen && !this.inspectorUI.isOpen()) {
      if (ev.code === 'Space' || ev.key === 'p' || ev.key === 'P') {
        ev.preventDefault();
        this.toggleCombatPause();
        return;
      }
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
    if (!this.scene3d.inCombat && this.state.phase !== 'combat' && !this.state.selected) {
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
        if (!this.state.corridorFlags.mirrorUsed) {
          this.openMirrorModal();
        } else {
          this.showExploreLore('O espelho octogonal agora reflete apenas neblina e fumaça de carvão. Seu reflexo já foi colhido nesta viagem.');
        }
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
          'Nota do Comissário: <em>“Guardei a relíquia de reserva no cofre do corredor. O segredo são os <strong>três últimos algarismos da Linha</strong>.”</em><br/>' +
          '<button id="btn-manifest-journal" class="icon-btn" style="margin-top:8px;pointer-events:auto;">📖 Abrir Diário de Viagens</button>',
          9500
        );
        setTimeout(() => {
          const jBtn = document.getElementById('btn-manifest-journal');
          if (jBtn) {
            jBtn.addEventListener('click', () => {
              this.setExplorationMode(false, { silent: true });
              this.openTravelJournal();
            });
          }
        }, 0);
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
          if (this.state.corridorFlags.gramophoneWagon < this.state.wagon) {
            this.state.corridorFlags.gramophoneWagon = this.state.wagon;
            this.state.nextDuelBuff = {
              id: 'gramophone_waltz',
              shield: 10,
              firstHaste: 1.0,
              label: '🎵 Valsa (+10🛡 · +1s⚡)'
            };
            this.saveRunState();
            this.refreshHUD();
            this.showExploreLore(
              '🎵 <strong>Sintonia de Valsa Ativada!</strong> A melodia dos anos 1920 fortalece sua concentração: <strong>+10 Escudo inicial</strong> e <strong>+1.0s Pressa</strong> na 1ª peça no próximo duelo!',
              8000
            );
          } else {
            this.showExploreLore('🎵 A valsa fantasmagórica ecoa pelo corredor. (Sintonia deste vagão já aproveitada.)');
          }
        } else {
          this.audio.playSelect();
          this.showExploreLore('Você ergue a agulha de latão; o gramofone silencia, restando apenas o bater rítmico dos trilhos.');
        }
        break;
      }

      case 'clock':
        this.audio.playGhostNote(587.33, 0.06);
        if (!this.state.corridorFlags.clockUsed) {
          this.openClockModal();
        } else {
          this.showExploreLore('🕰 Os ponteiros já foram ajustados nesta viagem. O pêndulo de latão segue sua cadência eterna.');
        }
        break;

      case 'door12': {
        this.audio.playKnock();
        const passenger = this.getCurrentPassenger();
        const keyRelic = passenger.board?.[0] ? RELICS[passenger.board[0].id]?.name : 'Relíquia oculta';
        const mechText = passenger.bossMechanic
          ? `<strong>${passenger.bossMechanic.name}</strong> (${passenger.bossMechanic.shortDesc})`
          : 'Tática desconhecida';
        if (this.state.corridorFlags.door12Wagon < this.state.wagon) {
          this.state.corridorFlags.door12Wagon = this.state.wagon;
          this.state.obols += 2;
          this.audio.playCoin();
          this.saveRunState();
          this.refreshAllViews();
          this.showExploreLore(
            `🚪 <strong>Cabine XII (Espionagem · +2 ◈):</strong> Você espia <em>${passenger.name}</em>!<br/>` +
            `Regra do Chefe: ${mechText} · Peça-chave vista: <strong>${keyRelic}</strong>.`,
            9000
          );
        } else {
          this.showExploreLore(
            `🚪 <strong>Cabine XII:</strong> <em>${passenger.name}</em> — ${mechText} · Peça-chave: <strong>${keyRelic}</strong>.`,
            7500
          );
        }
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
    const pool = SHOP_RELIC_LIST.filter((r) => r.size <= 2);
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
    this.inspectorUI.hideTooltip();
  }

  // === AUTOMATIC SAVE & RESUME (LOCALSTORAGE) ===

  saveRunState() {
    persistRunState(this.state);
  }

  loadSavedRun() {
    return readSavedRun();
  }

  clearSavedRun() {
    removeSavedRun();
  }

  setupInitialModal() {
    const meta = loadMetaProgress();
    const saved = this.loadSavedRun();

    // Inject Starter Kit Selector above main start button(s)
    const kitSection = document.createElement('div');
    kitSection.className = 'kit-selector-section';
    const renderKitCards = (currMeta) => {
      kitSection.innerHTML = `
        <div class="kit-selector-title">🧳 ESCOLHA SEU KIT DE EMBARQUE</div>
        <div class="kit-selector-grid">
          ${STARTER_KITS.map((kit) => {
            const unlocked = currMeta.unlockedKits.includes(kit.id);
            const selected = currMeta.selectedKitId === kit.id;
            const itemsLabel = kit.relicIds.map((id) => RELICS[id]?.name || id).join(' · ');
            return `
              <div class="kit-card${selected ? ' selected' : ''}${unlocked ? '' : ' locked'}" data-kit-id="${kit.id}">
                <div class="kit-card-name">${unlocked ? (selected ? '✦ ' : '') : '🔒 '}${kit.name}</div>
                <div class="kit-card-sub">${kit.subtitle}</div>
                <div class="kit-card-items">${unlocked ? itemsLabel : `Desbloqueio: ${kit.unlockHint}`}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      kitSection.querySelectorAll('.kit-card:not(.locked)').forEach((el) => {
        el.addEventListener('click', () => {
          this.audio.unlock();
          this.audio.playSelect();
          const updated = setSelectedKit(el.dataset.kitId);
          renderKitCards(updated);
        });
      });
    };
    renderKitCards(meta);

    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'modal-actions';

    const btnJournal = document.createElement('button');
    btnJournal.className = 'deco-btn secondary-btn';
    btnJournal.textContent = '📖 DIÁRIO DE VIAGENS';
    btnJournal.addEventListener('click', () => {
      this.audio.unlock();
      this.openTravelJournal(true);
    });

    if (!saved) {
      const btnStart = document.createElement('button');
      btnStart.className = 'deco-btn primary-btn large-btn';
      btnStart.textContent = 'EMBARCAR NO TREM';
      btnStart.addEventListener('click', () => {
        this.audio.unlock();
        this.dom.modalOverlay.classList.add('hidden');
        this.startNewRun();
      });
      this.dom.btnStartGame.before(kitSection);
      this.dom.btnStartGame.replaceWith(actionsWrap);
      actionsWrap.append(btnStart, btnJournal);
      return;
    }

    const romans = ['I', 'II', 'III', 'IV', 'V'];
    const wagonRoman = romans[Math.max(0, Math.min(4, saved.wagon - 1))];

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

    this.dom.btnStartGame.before(kitSection);
    this.dom.btnStartGame.replaceWith(actionsWrap);
    actionsWrap.append(btnResume, btnNew, btnJournal);
  }

  openClockModal() {
    this.setExplorationMode(false, { silent: true });
    this.helpModalOpen = true;
    this.dom.modalOverlay.classList.remove('hidden');
    this.dom.modalContent.innerHTML = `
      <div class="deco-corner tl"></div><div class="deco-corner tr"></div>
      <div class="deco-corner bl"></div><div class="deco-corner br"></div>
      <div class="modal-eyebrow">CORREDOR · RELÓGIO DA MEIA-NOITE (1x POR VIAGEM)</div>
      <h2 class="modal-title" style="font-size:1.65rem">ACERTAR OS PONTEIROS</h2>
      <p class="modal-lead">Você gira a chave de latão do pêndulo. Escolha qual bênção temporal extrair para esta viagem:</p>
      <div class="encounter-grid" style="margin-bottom:18px;text-align:left">
        <div class="choice-card" id="clock-pick-hp">
          <div>
            <div class="choice-card-top"><span class="choice-tag" style="color:#6ee7b7;border-color:#6ee7b7">♥ FÔLEGO</span></div>
            <div class="choice-title">+15 Essência Máxima</div>
            <div class="choice-desc">Aumenta permanentemente sua Essência Máxima em +15 nesta viagem.</div>
          </div>
        </div>
        <div class="choice-card" id="clock-pick-reroll">
          <div>
            <div class="choice-card-top"><span class="choice-tag" style="color:#ffe066;border-color:#ffe066">🔄 MERCADOR</span></div>
            <div class="choice-title">Troca Gratuita na Loja</div>
            <div class="choice-desc">A próxima troca de estoque no Carrinho de Bagagens não custará Óbolos.</div>
          </div>
        </div>
      </div>
      <button id="clock-close" class="deco-btn secondary-btn">DEIXAR PARA DEPOIS</button>
    `;

    const close = () => {
      this.helpModalOpen = false;
      this.dom.modalOverlay.classList.add('hidden');
    };
    document.getElementById('clock-pick-hp').addEventListener('click', () => {
      this.state.corridorFlags.clockUsed = true;
      this.state.maxHp += 15;
      this.audio.playCoin();
      this.saveRunState();
      this.refreshAllViews();
      this.spawnCenterBanner('🕰 +15 ESSÊNCIA MÁXIMA!', '#6ee7b7');
      close();
    });
    document.getElementById('clock-pick-reroll').addEventListener('click', () => {
      this.state.corridorFlags.clockUsed = true;
      this.state.corridorFlags.freeShopReroll = true;
      this.audio.playCoin();
      this.saveRunState();
      this.refreshAllViews();
      this.spawnCenterBanner('🕰 PRÓXIMA TROCA DE ESTOQUE GRÁTIS!', '#ffe066');
      close();
    });
    document.getElementById('clock-close').addEventListener('click', close);
  }

  openMirrorModal() {
    this.setExplorationMode(false, { silent: true });
    this.helpModalOpen = true;
    const bronzes = [...this.state.board.map((e) => e.instance), ...this.state.stash]
      .filter((i) => i.tier === 0 && !RELICS[i.id]?.cursed);
    const canPay = this.state.ticketNotches > 1;

    this.dom.modalOverlay.classList.remove('hidden');
    this.dom.modalContent.innerHTML = `
      <div class="deco-corner tl"></div><div class="deco-corner tr"></div>
      <div class="deco-corner bl"></div><div class="deco-corner br"></div>
      <div class="modal-eyebrow">CABINE XIII · ESPELHO OCTOGONAL (1x POR VIAGEM)</div>
      <h2 class="modal-title" style="font-size:1.65rem">REFLEXO DA LEMBRANÇA</h2>
      <p class="modal-lead">
        ${!canPay
          ? 'Seu Bilhete tem apenas 1 marca restante — o espelho recusa o sacrifício.'
          : bronzes.length === 0
            ? 'Você não possui nenhuma relíquia Bronze elegível para duplicar no momento.'
            : 'Pague <strong>-1 marca no Bilhete</strong> para duplicar 1 relíquia Bronze (fundindo-a imediatamente em Prata!):'}
      </p>
      <div class="encounter-grid" style="margin-bottom:16px;text-align:left">
        ${canPay ? bronzes.map((inst) => {
          const def = RELICS[inst.id];
          return `
            <div class="choice-card mirror-pick" data-uid="${inst.uid}">
              <div>
                <div class="choice-card-top"><span class="choice-tag tier-Bronze">DUPLICAR → PRATA</span></div>
                <div class="choice-title">${def.name}</div>
                <div class="choice-desc">${def.describe(1)}</div>
              </div>
            </div>
          `;
        }).join('') : ''}
      </div>
      <button id="mirror-close" class="deco-btn secondary-btn">AFASTAR-SE DO ESPELHO</button>
    `;

    const close = () => {
      this.helpModalOpen = false;
      this.dom.modalOverlay.classList.add('hidden');
    };
    this.dom.modalContent.querySelectorAll('.mirror-pick').forEach((el) => {
      el.addEventListener('click', () => {
        const inst = this.findInstanceByUid(el.dataset.uid);
        if (!inst || this.state.ticketNotches <= 1) return;
        this.state.corridorFlags.mirrorUsed = true;
        close();
        this.punchPlayerTicket();
        const copy = createRelicInstance(inst.id, 0, inst.sigil);
        this.acquireRelic(copy);
        this.saveRunState();
        this.refreshAllViews();
      });
    });
    document.getElementById('mirror-close').addEventListener('click', close);
  }

  openTravelJournal(returnToTitle = false) {
    const meta = loadMetaProgress();
    const prevHtml = returnToTitle ? this.dom.modalContent.innerHTML : null;
    this.helpModalOpen = !returnToTitle;
    this.dom.modalOverlay.classList.remove('hidden');

    const totalCatalog = RELIC_LIST.length;
    const discoveredSet = new Set(meta.discoveredRelics);
    const bossesSet = new Set(meta.defeatedBosses);

    this.dom.modalContent.innerHTML = `
      <div class="deco-corner tl"></div><div class="deco-corner tr"></div>
      <div class="deco-corner bl"></div><div class="deco-corner br"></div>
      <div class="modal-eyebrow">REGISTRO PERMANENTE · EXPRESSO DO ALÉM</div>
      <h2 class="modal-title" style="font-size:1.75rem">📖 DIÁRIO DE VIAGENS</h2>
      <div class="journal-stats-grid">
        <div class="journal-stat-box"><div class="journal-stat-val">${meta.totalRuns}</div><div class="journal-stat-label">VIAGENS</div></div>
        <div class="journal-stat-box"><div class="journal-stat-val">${meta.victories}</div><div class="journal-stat-label">VITÓRIAS</div></div>
        <div class="journal-stat-box"><div class="journal-stat-val">${meta.bestWagonReached} / 5</div><div class="journal-stat-label">MELHOR VAGÃO</div></div>
        <div class="journal-stat-box"><div class="journal-stat-val">${meta.totalDuelsWon}</div><div class="journal-stat-label">DUELOS VENCIDOS</div></div>
      </div>
      <p style="font-family:'Cinzel',serif;font-size:0.85rem;color:var(--brass-bright);margin-top:8px;">
        COMPÊNDIO 1924 (${discoveredSet.size} / ${totalCatalog}) · ★ VITÓRIAS (${(meta.cardsWonWith || []).length}) · CHEFES (${bossesSet.size} / ${PASSENGERS.length})
      </p>
      <div id="journal-compendium-root"></div>
      <div class="modal-actions" style="margin-top:16px;">
        <button id="btn-close-journal" class="deco-btn primary-btn">${returnToTitle ? 'VOLTAR AO EMBARQUE' : 'FECHAR DIÁRIO'}</button>
      </div>
    `;

    const compendiumRoot = document.getElementById('journal-compendium-root');
    if (compendiumRoot) {
      renderCompendiumGallery(compendiumRoot, {
        discoveredRelics: meta.discoveredRelics,
        cardsWonWith: meta.cardsWonWith || [],
        onInspectRelic: (def) => {
          this.openCardInspector(
            { id: def.id, tier: 0, sigil: null },
            { owner: 'Compêndio de 1924' }
          );
        }
      });
    }

    document.getElementById('btn-close-journal').addEventListener('click', () => {
      this.audio.playSelect();
      if (returnToTitle && prevHtml) {
        this.dom.modalContent.innerHTML = prevHtml;
        this.dom.btnStartGame = document.getElementById('btn-start-game');
        // Re-bind title modal buttons cleanly
        window.location.reload();
      } else {
        this.helpModalOpen = false;
        this.dom.modalOverlay.classList.add('hidden');
      }
    });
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
    this.state.wagonMap = saved.wagonMap || null;
    this.state.currentNodeId = saved.currentNodeId || null;
    this.state.mapSeed = saved.mapSeed ?? null;
    this.state.activeDuelMode = saved.activeDuelMode || 'boss';
    this.state.seenEvents = Array.isArray(saved.seenEvents) ? [...saved.seenEvents] : [];
    this.state.seenUniqueRelics = Array.isArray(saved.seenUniqueRelics) ? [...saved.seenUniqueRelics] : [];
    this.state.wagonModifier = saved.wagonModifier || getWagonModifier(this.state.wagon).id;
    this.state.currentEnemy = saved.currentEnemy || null;
    this.state.activeEventId = saved.activeEventId || null;
    this.state.corridorFlags = {
      door12Wagon: 0,
      gramophoneWagon: 0,
      clockUsed: false,
      mirrorUsed: false,
      freeShopReroll: false,
      ...(saved.corridorFlags || {})
    };
    this.state.nextDuelBuff = saved.nextDuelBuff || null;
    this.scene3d.setSafeOpened(this.state.corridorSafeUnlocked);
    this.scene3d.setWagonBiome(this.state.wagon);
    this.setCombatSpeed(saved.combatSpeed === 2 ? 2 : 1);

    this.scene3d.updateTicketVisual(this.state.ticketNotches, this.state.maxTicketNotches);
    this.scene3d.updateObolsVisual(this.state.obols);
    this.dom.combatHud.classList.add('hidden');
    this.mapUI.hide();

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
      case 'event': {
        const restoredEv = this.state.activeEventId ? getEventById(this.state.activeEventId) : null;
        if (restoredEv) {
          this.openNarrativeEvent(restoredEv);
        } else {
          this.openWagonMap();
        }
        break;
      }
      case 'duel_prep':
        this.prepareDuel(this.state.currentEnemy);
        break;
      case 'map':
      default:
        this.openWagonMap();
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
    this.state.wagonMap = null;
    this.state.currentNodeId = null;
    this.state.mapSeed = null;
    this.state.activeDuelMode = 'boss';
    this.state.seenEvents = [];
    this.state.wagonModifier = getWagonModifier(1).id;
    this.state.currentEnemy = null;
    this.state.activeEventId = null;
    this.state.corridorFlags = {
      door12Wagon: 0,
      gramophoneWagon: 0,
      clockUsed: false,
      mirrorUsed: false,
      freeShopReroll: false
    };
    this.state.nextDuelBuff = null;
    this.scene3d.setSafeOpened(false);
    this.setExplorationMode(false, { silent: true });
    this.dom.combatHud.classList.add('hidden');
    this.mapUI.hide();

    // Record run start & equip chosen Starter Kit from Meta-Progression
    const meta = recordRunStart();
    const chosenKit = STARTER_KITS.find((k) => k.id === meta.selectedKitId) || STARTER_KITS[0];
    let slotCursor = 2;
    for (const rId of chosenKit.relicIds) {
      if (!RELICS[rId]) continue;
      this.placeOnBoard(createRelicInstance(rId, 0), slotCursor, { skipSave: true });
      recordRelicDiscovered(rId);
      slotCursor += RELICS[rId].size;
    }

    this.scene3d.updateTicketVisual(4, 4);
    this.scene3d.updateObolsVisual(this.state.obols);
    this.refreshAllViews();
    this.presentStarterKitChoice();
  }

  say(quote) {
    this.dom.dialogue.textContent = quote;
    this.scene3d.triggerConductorSpeak();
  }

  syncConductorDread(phase2Override = false) {
    if (!this.scene3d) return;
    if (phase2Override) {
      this.scene3d.setConductorDreadLevel(1.0);
      return;
    }
    const maxN = Math.max(1, this.state.maxTicketNotches || 4);
    const missingRatio = Math.max(0, Math.min(1, 1 - this.state.ticketNotches / maxN));
    const wagonPressure = Math.max(0, (this.state.wagon - 1) * 0.08);
    this.scene3d.setConductorDreadLevel(Math.min(0.92, missingRatio * 0.85 + wagonPressure));
  }

  getCurrentPassenger() {
    return PASSENGERS[Math.min(PASSENGERS.length - 1, this.state.wagon - 1)];
  }

  getActiveOpponent() {
    if (this.state.currentEnemy) {
      return this.state.currentEnemy;
    }
    return this.getCurrentPassenger();
  }

  getActiveWagonModifier() {
    return getWagonModifierById(this.state.wagonModifier) || getWagonModifier(this.state.wagon);
  }

  // === BOARD & STASH PLACEMENT, DIRECT SWAP + CASCADE AUTO-MERGE ===

  findDuplicateRelic(relicId, tier, excludeUid = null) {
    return findDuplicateInState(this.state, relicId, tier, excludeUid);
  }

  previewMergeTier(relicId, startTier) {
    return previewMergeInState(this.state, relicId, startTier);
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
      if (primaryInst.tier === 2) {
        const story = CARD_STORY_META[primaryInst.id];
        if (story) {
          this.say(`${story.whisper} (${story.origin})`);
        }
      }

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
    if (this.scene3d.exploring) {
      this.setExplorationMode(false, { silent: true });
    }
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
    recordRelicDiscovered(newInst.id);
    if (getRelicRarity(newInst.id) === 'unique' && !this.state.seenUniqueRelics.includes(newInst.id)) {
      this.state.seenUniqueRelics.push(newInst.id);
    }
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
      const story = CARD_STORY_META[newInst.id];
      if (story && this.state.phase !== 'combat' && this.state.phase !== 'title') {
        this.say(`${RELICS[newInst.id].name}: ${story.whisper}`);
      }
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
    return findFreeSlotOnBoard(this.state.board, size, preferredSlot);
  }

  getOverlappingBoardEntries(slot, size, ignoreUid = null) {
    return getOverlapsOnBoard(this.state.board, slot, size, ignoreUid);
  }

  placeOnBoard(instance, rawSlot, options = {}) {
    const res = placeOnBoardInState(this.state, instance, rawSlot);
    if (!res.ok) {
      if (res.reason === 'over_weight') {
        this.say(`“Limite de Carga da mesa atingido (${MAX_BOARD_WEIGHT}/${MAX_BOARD_WEIGHT}). Remova ou troque uma peça pesada.”`);
      } else if (res.reason === 'no_space') {
        this.say('“Não há espaço suficiente na mesa e na maleta para deslocar essas peças.”');
      }
      return false;
    }
    if (!options.skipSave) {
      this.saveRunState();
    }
    return true;
  }

  // === GOD MODE / QA TESTING HELPERS ===

  canOpenGodMode() {
    const blocked = this.state.phase === 'combat' || this.state.phase === 'title' || this.state.phase === 'gameover';
    return !blocked && !this.sigilChoiceOpen;
  }

  godModePlaceCard(relicId, tier = 0, sigilId = null) {
    const def = RELICS[relicId];
    if (!def) return { ok: false, message: 'Carta inválida.' };

    const curWeight = getBoardWeight(this.state.board);
    const cardWeight = getRelicWeight(def);
    if (curWeight + cardWeight > MAX_BOARD_WEIGHT) {
      return {
        ok: false,
        message: `Limite de Carga (${curWeight} + ⚖${cardWeight} > ${MAX_BOARD_WEIGHT}). Limpe a mesa ou envie para a Maleta.`
      };
    }

    const freeSlot = findFreeSlotOnBoard(this.state.board, 1, 0);
    if (freeSlot === -1) {
      return {
        ok: false,
        message: `Todos os ${BOARD_SLOTS} slots estão ocupados. Limpe a mesa ou envie para a Maleta.`
      };
    }

    const inst = createRelicInstance(relicId, tier, sigilId);
    const ok = this.placeOnBoard(inst, freeSlot);
    if (!ok) return { ok: false, message: 'Não foi possível posicionar na mesa.' };

    this.refreshAllViews();
    const mesh = this.scene3d.relicMeshes.get(inst.uid);
    if (mesh) playCardPlaceAnimation(mesh);
    if (this.audio.playPlace) this.audio.playPlace();
    return { ok: true, slot: freeSlot, instance: inst };
  }

  godModeAddToStash(relicId, tier = 0, sigilId = null) {
    const def = RELICS[relicId];
    if (!def) return { ok: false, message: 'Carta inválida.' };
    if (this.state.stash.length >= 6) {
      return { ok: false, message: 'Maleta cheia (6/6). Coloque alguma carta na mesa ou limpe espaço.' };
    }
    const inst = createRelicInstance(relicId, tier, sigilId);
    this.state.stash.push(inst);
    this.saveRunState();
    this.refreshAllViews();
    if (this.audio.playSelect) this.audio.playSelect();
    return { ok: true, instance: inst };
  }

  godModeClearBoard() {
    this.state.board = [];
    this.state.selected = null;
    this.saveRunState();
    this.refreshAllViews();
  }

  godModeTestAttacks() {
    if (this.state.board.length === 0) {
      this.say('“A mesa está vazia. Coloque cartas pelo God Mode para testar os ataques.”');
      return;
    }
    this.state.board.forEach((entry, idx) => {
      const def = RELICS[entry.instance.id];
      setTimeout(() => {
        this.scene3d.animateRelicActivation(entry.instance.uid, 'enemy', def?.accent || '#ffd166');
      }, idx * 180);
    });
  }

  godModeAddObols(amount = 50) {
    this.state.obols += amount;
    this.saveRunState();
    this.refreshAllViews();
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
    if (this.state.phase === 'combat') {
      this.openCardInspectorFrom3D(rud);
      return;
    }
    if (rud.side !== 'player') return;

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
    const clampedSlot = Math.min(BOARD_SLOTS - size, Math.max(0, slotIdx));
    if (this.placeOnBoard(inst, clampedSlot)) {
      this.audio.playPlace(size);
      this.state.selected = null;
      this.refreshAllViews();
      const placedMesh = this.scene3d.relicMeshes.get(inst.uid);
      if (placedMesh) playCardPlaceAnimation(placedMesh);
    }
  }

  getSelectedInstance() {
    if (!this.state.selected) return null;
    return this.findInstanceByUid(this.state.selected.uid);
  }

  findInstanceByUid(uid) {
    return findInstanceInState(this.state, uid);
  }

  removeInstanceEverywhere(uid) {
    removeInstanceInState(this.state, uid);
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
    if (def.cursed) {
      this.say('“Uma maldição não pode ser vendida... apenas sacrificada no Altar do Picotador.”');
      return;
    }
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

  // === PROGRESSION: PROCEDURAL WAGON MAP ===

  presentStarterKitChoice(restoredChoices = null) {
    this.state.phase = 'starter';
    this.mapUI.hide();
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
      'Escolha 1 relíquia Média (⚖2) gratuita para ancorar sua mesa:',
      starters.map((inst) => this.buildRelicCardConfig(inst, 0, () => {
        this.state.starterChoices = null;
        this.acquireRelic(inst, () => this.openWagonMap());
      })),
      []
    );
  }

  openWagonMap() {
    this.state.phase = 'map';
    this.state.selected = null;
    this.state.shopOffers = null;
    this.state.altarSacrificeUid = null;
    this.state.currentEnemy = null;
    this.state.activeEventId = null;
    this.dom.encounterPanel.classList.add('hidden');
    this.dom.combatHud.classList.add('hidden');
    this.hideTooltip();

    const isNewWagonMap = !this.state.wagonMap || this.state.wagonMap.wagon !== this.state.wagon;
    if (isNewWagonMap) {
      const seed = Date.now() ^ (this.state.wagon * 2654435761);
      this.state.wagonMap = generateWagonMap(this.state.wagon, seed);
      this.state.mapSeed = this.state.wagonMap.seed;
      this.state.currentNodeId = null;
      this.state.wagonModifier = getWagonModifier(this.state.wagon).id;
      this.scene3d.setWagonBiome(this.state.wagon);
    } else if (!this.state.wagonModifier) {
      this.state.wagonModifier = getWagonModifier(this.state.wagon).id;
    }

    const romans = ['I', 'II', 'III', 'IV', 'V'];
    const wagonRoman = romans[Math.max(0, Math.min(4, this.state.wagon - 1))];
    const boss = this.getCurrentPassenger();
    const modifier = this.getActiveWagonModifier();

    this.mapUI.render(this.state.wagonMap, this.state.currentNodeId, {
      wagonRoman,
      bossName: boss.name,
      modifier
    });
    this.mapUI.show();

    if (isNewWagonMap) {
      this.say(`“Vagão ${this.state.wagon} (${modifier.name}). Consulte o itinerário sobre o mogno até ${boss.name}.”`);
    }

    this.saveRunState();
    this.refreshAllViews();
  }

  enterMapNode(node) {
    if (!node || !this.state.wagonMap) return;
    const reachable = getReachableNodeIds(this.state.wagonMap, this.state.currentNodeId);
    if (!reachable.includes(node.id)) return;

    const targetNode = this.state.wagonMap.nodes[node.id];
    if (!targetNode) return;

    this.audio.playSelect();
    targetNode.visited = true;
    this.state.currentNodeId = targetNode.id;
    this.state.hour = targetNode.row + 1;
    this.mapUI.hide();
    this.saveRunState();

    switch (targetNode.type) {
      case 'shop':
        this.openMerchant();
        break;
      case 'altar':
        this.openSigilAltar(false);
        break;
      case 'forge':
        this.openUpgradeForge();
        break;
      case 'rest':
        this.state.maxHp += 30;
        this.state.obols += 5;
        this.audio.playCoin();
        this.spawnCenterBanner('☕ CHÁ DA MEIA-NOITE · +30 ESSÊNCIA MÁX · +5 ◈', '#6ee7b7');
        this.say('“O chá quente acalma os nervos antes do próximo trecho.”');
        this.openWagonMap();
        break;
      case 'treasure': {
        const pool = SHOP_RELIC_LIST.filter((r) => (this.state.wagon >= 2 ? true : getRelicWeight(r) <= 2));
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const tier = this.state.wagon >= 4 && Math.random() < 0.35 ? 1 : 0;
        this.state.obols += 3;
        this.audio.playCoin();
        const created = createRelicInstance(pick.id, tier);
        if (!this.acquireRelic(created, () => this.openWagonMap())) {
          this.openWagonMap();
        }
        break;
      }
      case 'pact':
        this.openPactEncounter();
        break;
      case 'event': {
        const ev = pickRandomEvent(this.state.seenEvents);
        if (!this.state.seenEvents.includes(ev.id)) {
          this.state.seenEvents.push(ev.id);
        }
        this.state.activeEventId = ev.id;
        this.openNarrativeEvent(ev);
        break;
      }
      case 'duel':
        this.state.activeDuelMode = 'duel';
        this.state.currentEnemy = generateEnemyEncounter(this.state.wagon, false);
        this.prepareDuel(this.state.currentEnemy);
        break;
      case 'elite':
        this.state.activeDuelMode = 'elite';
        this.state.currentEnemy = generateEnemyEncounter(this.state.wagon, true);
        this.prepareDuel(this.state.currentEnemy);
        break;
      case 'boss':
        this.state.activeDuelMode = 'boss';
        this.state.currentEnemy = buildBossEncounter(this.state.wagon);
        this.prepareDuel(this.state.currentEnemy);
        break;
      default:
        this.openWagonMap();
        break;
    }
  }

  openPactEncounter() {
    this.state.phase = 'choice';
    this.say('“Um furo no seu bilhete em troca de um artefato raro... aceita a aposta?”');
    this.showEncounter(
      'Pacto do Bilhete',
      'O Bilheteiro estende o picotador de latão sobre a mesa:',
      [
        {
          tag: 'PACTO DO BILHETE',
          title: 'Aceitar o Furo',
          desc: 'Permita que o Bilheteiro fure 1 marca do seu Bilhete em troca de uma Relíquia Grande (Prata) com Sigilo + 7 Óbolos!',
          metaLeft: '-1 Furo no Bilhete',
          metaRight: 'Relíquia Pesada (⚖3) Prata + 7◈',
          disabled: this.state.ticketNotches <= 1,
          onClick: () => {
            this.punchPlayerTicket();
            this.state.obols += 7;
            const larges = SHOP_RELIC_LIST.filter((r) => getRelicWeight(r) === 3);
            const pick = larges[Math.floor(Math.random() * larges.length)];
            const sigKeys = Object.keys(SIGILS);
            const randSigil = sigKeys[Math.floor(Math.random() * sigKeys.length)];
            const created = createRelicInstance(pick.id, 1, randSigil);
            // Pact tradeoff: slips 1 random Cursed Card into stash if space permits
            if (this.state.stash.length < 6) {
              const cursedId = CURSED_RELIC_IDS[Math.floor(Math.random() * CURSED_RELIC_IDS.length)];
              this.state.stash.push(createRelicInstance(cursedId, 0));
            }
            if (!this.acquireRelic(created, () => this.openWagonMap())) {
              this.openWagonMap();
            }
          }
        },
        {
          tag: 'CAUTELA',
          title: 'Recusar e Voltar ao Itinerário',
          desc: 'Guarde seu Bilhete intacto e siga viagem pelo corredor.',
          metaLeft: 'Sem risco',
          metaRight: 'Seguir →',
          onClick: () => this.openWagonMap()
        }
      ],
      []
    );
    this.saveRunState();
    this.refreshAllViews();
  }

  openNarrativeEvent(ev) {
    this.state.phase = 'event';
    this.state.activeEventId = ev.id;
    this.say(ev.quote);
    this.showEncounter(
      ev.title,
      ev.subtitle,
      ev.choices.map((ch) => ({
        tag: ch.tag,
        title: ch.title,
        desc: ch.desc,
        metaLeft: ch.metaLeft,
        metaRight: ch.metaRight,
        disabled: typeof ch.disabled === 'function' ? ch.disabled(this.state) : false,
        onClick: () => this.resolveNarrativeEventChoice(ev.id, ch.id)
      })),
      []
    );
    this.saveRunState();
    this.refreshAllViews();
  }

  resolveNarrativeEventChoice(eventId, choiceId) {
    this.state.activeEventId = null;

    const grantRandomRelic = (tier = 0) => {
      const pool = SHOP_RELIC_LIST.filter((r) => (this.state.wagon >= 2 ? true : getRelicWeight(r) <= 2));
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const inst = createRelicInstance(pick.id, tier);
      if (!this.acquireRelic(inst, () => this.openWagonMap())) {
        this.openWagonMap();
      }
    };

    switch (`${eventId}:${choiceId}`) {
      case 'passageiro_perdido:help':
        this.state.obols = Math.max(0, this.state.obols - 4);
        this.state.maxHp += 15;
        this.audio.playCoin();
        this.spawnCenterBanner('✦ +15 ESSÊNCIA MÁX & +1 RELÍQUIA!', '#6ee7b7');
        grantRandomRelic(this.state.wagon >= 4 && Math.random() < 0.35 ? 1 : 0);
        return;
      case 'passageiro_perdido:loot':
        if (Math.random() < 0.6) {
          this.state.obols += 7;
          this.audio.playCoin();
          this.spawnCenterBanner('✦ SAQUE BEM-SUCEDIDO · +7 ◈', '#f5d88c');
        } else {
          this.state.maxHp = Math.max(60, this.state.maxHp - 15);
          this.audio.playHit(false);
          this.spawnCenterBanner('☠ CALAFRIO ESPECTRAL · -15 HP MÁX', '#ff7b8b');
        }
        this.openWagonMap();
        return;
      case 'passageiro_perdido:ignore':
        this.openWagonMap();
        return;

      case 'bilhete_falsificado:validate':
        if (Math.random() < 0.55) {
          this.state.ticketNotches = Math.min(this.state.maxTicketNotches, this.state.ticketNotches + 1);
          this.scene3d.updateTicketVisual(this.state.ticketNotches, this.state.maxTicketNotches);
          this.audio.playCoin();
          this.spawnCenterBanner(`🎟 MARCA RESTAURADA (${this.state.ticketNotches}/${this.state.maxTicketNotches})`, '#6ee7b7');
        } else {
          this.punchPlayerTicket();
        }
        this.openWagonMap();
        return;
      case 'bilhete_falsificado:sell':
        this.state.obols += 5;
        this.audio.playCoin();
        this.spawnCenterBanner('✦ +5 ◈ ÓBOLOS', '#f5d88c');
        this.openWagonMap();
        return;

      case 'vagao_as_escuras:reach_dark':
        if (Math.random() < 0.65) {
          this.audio.playCoin();
          grantRandomRelic(0);
          return;
        }
        this.state.maxHp = Math.max(60, this.state.maxHp - 18);
        this.audio.playHit(false);
        this.spawnCenterBanner('☠ MORDIDA DA NÉVOA · -18 HP MÁX', '#ff7b8b');
        this.openWagonMap();
        return;
      case 'vagao_as_escuras:light_match':
        this.state.obols = Math.max(0, this.state.obols - 3);
        this.audio.playCoin();
        grantRandomRelic(0);
        return;

      case 'troca_bilheteiro:trade': {
        const owned = [...this.state.board.map((e) => e.instance), ...this.state.stash].filter((i) => i.tier < 2);
        if (owned.length === 0) {
          this.openWagonMap();
          return;
        }
        const sacrificed = owned[Math.floor(Math.random() * owned.length)];
        const newTier = Math.min(2, sacrificed.tier + 1);
        this.removeInstanceEverywhere(sacrificed.uid);
        this.audio.playTicketPunch();
        const pool = SHOP_RELIC_LIST.filter((r) => r.id !== sacrificed.id);
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const created = createRelicInstance(pick.id, newTier);
        this.spawnCenterBanner(`✦ TRANSMUTADO EM ${pick.name} (${TIERS[newTier]})!`, '#ffe58f');
        if (!this.acquireRelic(created, () => this.openWagonMap())) {
          this.openWagonMap();
        }
        return;
      }
      case 'troca_bilheteiro:decline':
        this.state.obols += 2;
        this.audio.playCoin();
        this.openWagonMap();
        return;

      case 'mala_trancada:force':
        this.state.maxHp = Math.max(60, this.state.maxHp - 20);
        this.audio.playHit(false);
        if (this.state.stash.length < 6) {
          const cursedId = CURSED_RELIC_IDS[Math.floor(Math.random() * CURSED_RELIC_IDS.length)];
          this.state.stash.push(createRelicInstance(cursedId, 0));
        }
        this.spawnCenterBanner('✦ FECHADURA FORÇADA · PRATA + MALDIÇÃO!', '#fda4af');
        grantRandomRelic(1);
        return;
      case 'mala_trancada:sell_key':
        this.state.obols += 6;
        this.audio.playCoin();
        this.spawnCenterBanner('✦ +6 ◈ ÓBOLOS', '#f5d88c');
        this.openWagonMap();
        return;

      case 'relogio_estacao:engrave_haste': {
        const candidates = [...this.state.board.map((e) => e.instance), ...this.state.stash].filter((i) => !i.sigil);
        if (candidates.length > 0) {
          const target = candidates[Math.floor(Math.random() * candidates.length)];
          target.sigil = 'pressa';
          this.audio.playTicketPunch();
          this.spawnCenterBanner(`⚙ PRESSA GRAVADA EM ${RELICS[target.id].name}!`, '#ffe066');
        }
        this.openWagonMap();
        return;
      }
      case 'relogio_estacao:rest_pendulum':
        this.state.maxHp += 25;
        this.audio.playCoin();
        this.spawnCenterBanner('✦ +25 ESSÊNCIA MÁXIMA!', '#6ee7b7');
        this.openWagonMap();
        return;

      case 'confessionario_cinzas:purge_curse': {
        const allItems = [...this.state.stash, ...this.state.board.map((e) => e.instance)];
        const cursedInst = allItems.find((i) => RELICS[i.id]?.cursed);
        if (cursedInst) {
          this.removeInstanceEverywhere(cursedInst.uid);
          this.state.maxHp += 20;
          this.state.obols += 5;
          this.audio.playSynergy(false);
          this.spawnCenterBanner(`✦ MALDIÇÃO PURIFICADA · +20 HP · +5◈`, '#6ee7b7');
        }
        this.openWagonMap();
        return;
      }
      case 'confessionario_cinzas:offer_prayer':
        this.state.maxHp += 15;
        this.state.obols += 3;
        this.audio.playHeal();
        this.spawnCenterBanner('✦ +15 HP MÁX · +3 ◈', '#f5d88c');
        this.openWagonMap();
        return;

      case 'colecionador_1924:sell_rare': {
        const allItems = [...this.state.stash, ...this.state.board.map((e) => e.instance)];
        const rareInst = allItems.find((i) => {
          const r = getRelicRarity(i.id);
          return r === 'rare' || r === 'unique';
        });
        if (rareInst) {
          this.removeInstanceEverywhere(rareInst.uid);
          this.state.obols += 14;
          this.state.maxHp += 25;
          this.audio.playCoin();
          this.spawnCenterBanner(`✦ LEILÃO 1924 · +14 ◈ · +25 HP MÁX!`, '#ffe07d');
        }
        this.openWagonMap();
        return;
      }
      case 'colecionador_1924:study_archive': {
        const rolled = rollWeightedShopRelics(Math.max(2, this.state.wagon), 1, this.state.seenUniqueRelics);
        const pick = rolled[0] || SHOP_RELIC_LIST[0];
        const created = createRelicInstance(pick.id, 0);
        this.audio.playCoin();
        this.spawnCenterBanner(`✦ ARQUIVO 1924: ${pick.name}`, '#f5d88c');
        if (!this.acquireRelic(created, () => this.openWagonMap())) {
          this.openWagonMap();
        }
        return;
      }

      default:
        this.openWagonMap();
        return;
    }
  }

  openMerchant(restoredOffers = null) {
    this.state.phase = 'shop';
    this.say('“Examine as mercadorias. Lembre-se: duas peças iguais do mesmo metal fundem-se em uma superior.”');

    if (restoredOffers) {
      this.state.shopOffers = restoredOffers;
    } else {
      const rolled = rollWeightedShopRelics(this.state.wagon, 4, this.state.seenUniqueRelics);
      this.state.shopOffers = rolled.map((def) => {
        if (getRelicRarity(def) === 'unique' && !this.state.seenUniqueRelics.includes(def.id)) {
          this.state.seenUniqueRelics.push(def.id);
        }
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
        const rarMeta = getRelicRarityMeta(def);
        return {
          tag: `${TIERS[offer.inst.tier]} · ⚖${def.weight || 1}`,
          tierClass: `tier-${TIERS[offer.inst.tier]}`,
          title: offer.bought ? `✓ ${def.name}` : `${def.name}${mergeBadge}`,
          desc: `${def.describe(offer.inst.tier)}${offer.inst.sigil ? ` [${SIGILS[offer.inst.sigil].glyph} ${SIGILS[offer.inst.sigil].name}]` : ''}`,
          metaLeft: `⏱ ${def.cooldown.toFixed(1)}s · ${rarMeta.label} · ${def.tag}`,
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
          label: this.state.corridorFlags.freeShopReroll ? '🔄 Trocar Estoque (GRÁTIS)' : '🔄 Trocar Estoque (2 ◈)',
          disabled: !this.state.corridorFlags.freeShopReroll && this.state.obols < 2,
          onClick: () => {
            if (this.state.corridorFlags.freeShopReroll) {
              this.state.corridorFlags.freeShopReroll = false;
            } else {
              this.state.obols -= 2;
            }
            this.audio.playSelect();
            this.openMerchant(null);
          }
        },
        {
          label: 'Voltar ao Itinerário →',
          primary: true,
          onClick: () => this.openWagonMap()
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
      this.openWagonMap();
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
          { label: 'Pular Ritual →', onClick: () => this.openWagonMap() }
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
    const resonant = hasSigilResonance(hDef, sigKey);
    if (resonant) {
      this.spawnCenterBanner(`◈ RESSONÂNCIA: ${sig.glyph} ${sig.name} em ${hDef.name} (+2 Poder)!`, '#f5d88c');
      const story = CARD_STORY_META[hDef.id];
      if (story) this.say(`“O sigilo ressoa com a memória da peça...” ${story.whisper}`);
    } else {
      this.spawnCenterBanner(`${sig.glyph} ${sig.name} gravado em ${hDef.name}!`, sig.color);
    }
    this.openWagonMap();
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
      this.openWagonMap();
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
              this.mergeInstancesWithCascade(keep, consume, () => this.openWagonMap());
              return;
            }
            inst.tier = nextTier;
            this.audio.playCoin();
            this.spawnCenterBanner(`✦ ${def.name} elevado a ${TIERS[nextTier]}!`, '#ffe58f');
            this.openWagonMap();
          }
        };
      }),
      [{ label: 'Pular →', onClick: () => this.openWagonMap() }]
    );
  }

  prepareDuel(enemyDef = null) {
    this.state.phase = 'duel_prep';
    if (enemyDef) {
      this.state.currentEnemy = enemyDef;
    } else if (this.state.activeDuelMode === 'boss' && !this.state.currentEnemy) {
      this.state.currentEnemy = buildBossEncounter(this.state.wagon);
    }
    this.dom.encounterPanel.classList.add('hidden');
    this.mapUI.hide();
    this.hideTooltip();
    const passenger = this.getActiveOpponent();
    this.say(passenger.intro);

    // Telegraph Boss Exclusive Mechanic in duel_prep & combat
    if (this.dom.enemyBossMechanic) {
      this.dom.enemyBossMechanic.classList.remove('phase-2-active');
      if (passenger.bossMechanic) {
        const bm = passenger.bossMechanic;
        this.dom.enemyBossMechanic.innerHTML = `👑 <strong>${bm.name}:</strong> ${bm.shortDesc}`;
        this.dom.enemyBossMechanic.title = bm.desc;
        this.dom.enemyBossMechanic.classList.remove('hidden');
      } else {
        this.dom.enemyBossMechanic.classList.add('hidden');
      }
    }

    // Show active Wagon Modifier badge in Combat HUD
    const modifier = this.getActiveWagonModifier();
    if (this.dom.combatModifierBadge) {
      if (modifier) {
        this.dom.combatModifierBadge.textContent = `${modifier.icon} ${modifier.shortDesc}`;
        this.dom.combatModifierBadge.title = `${modifier.name}: ${modifier.desc}`;
        this.dom.combatModifierBadge.classList.remove('hidden');
      } else {
        this.dom.combatModifierBadge.classList.add('hidden');
      }
    }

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
      this.openWagonMap();
    }
  }

  startCombat() {
    if (this.state.board.length === 0) {
      this.say('“Coloque ao menos uma relíquia sobre o mogno antes de tocar a sineta!”');
      return;
    }

    this.saveRunState();
    this.state.phase = 'combat';
    this.state.combatPaused = false;
    this.toggleCombatPause(false);
    this.state.selected = null;
    this.hideTooltip();
    this.dom.encounterPanel.classList.add('hidden');
    this.audio.playBell();
    this.audio.setCombatIntensity(true);
    this.scene3d.inCombat = true;
    this.scene3d.triggerBellPress();

    const passenger = this.getActiveOpponent();
    const modifier = this.getActiveWagonModifier();
    const playerBuff = this.state.nextDuelBuff;
    this.state.nextDuelBuff = null;
    const missingNotches = Math.max(
      0,
      (this.state.maxTicketNotches || 4) - (this.state.ticketNotches || 0)
    );
    this.combat = new CombatEngine({
      playerMaxHp: this.state.maxHp,
      playerBoard: this.state.board,
      enemyDef: passenger,
      modifier,
      playerBuff,
      missingNotches,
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

    if (passenger?.isBoss) {
      const reactive = getBossReactiveQuote(this.state.wagon, this.state.board);
      if (reactive) {
        this.say(reactive.quote);
      }
    }

    // Announce active player synergies (2+ / 3+) at duel start with audio & banner
    const activeSyns = Object.values(computeBoardSynergies(this.state.board))
      .filter((s) => Boolean(s.activeTier));
    if (activeSyns.length > 0) {
      const hasTier3 = activeSyns.some((s) => s.activeTier.min >= 3);
      this.audio.playSynergy(hasTier3);
      const summary = activeSyns.map((s) => `${s.icon} ${s.tag} ${s.activeTier.label}`).join(' · ');
      this.spawnCenterBanner(`✦ RESSONÂNCIA: ${summary}`, hasTier3 ? '#ffe07d' : '#f3d082');
    }

    this.refreshHUD();
  }

  handleCombatEvent(ev) {
    switch (ev.type) {
      case 'activate': {
        this.audio.playActivate(ev.item.def.tag, ev.item.def.id, Boolean(ev.item.def.cursed));
        const targetSide = ev.side === 'player' ? 'enemy' : 'player';
        this.scene3d.animateRelicActivation(
          ev.item.uid,
          targetSide,
          ev.item.def.accent,
          this.state.combatSpeed || 1
        );
        break;
      }
      case 'damage': {
        const heavy = ev.amount >= 22;
        this.audio.playHit(heavy);
        this.scene3d.triggerImpactShake(heavy);
        if ((ev.source === 'Custo' || ev.source === 'Sobrecarga') && ev.fromItem) {
          this.scene3d.animateRelicHit(ev.fromItem.uid, 0.75);
        }
        const pos = this.scene3d.getSideScreenPos(ev.targetSide);
        const color = ev.source === 'Miasma' ? '#5ce08b' : ev.source === 'Chama' ? '#ff7b39' : '#ff6b7a';
        const label = heavy ? `💥 -${ev.amount}` : `-${ev.amount}`;
        this.spawnFloatingText(label, pos.x, pos.y, color);
        break;
      }
      case 'shield': {
        this.audio.playShield();
        const pos = ev.fromItem
          ? this.scene3d.getRelicScreenPos(ev.fromItem.uid, ev.side)
          : this.scene3d.getSideScreenPos(ev.side);
        this.spawnFloatingText(`+${ev.amount} 🛡`, pos.x, pos.y, '#9ec5fe');
        break;
      }
      case 'heal': {
        this.audio.playHeal();
        const pos = this.scene3d.getSideScreenPos(ev.side);
        this.spawnFloatingText(`+${ev.amount} ♥`, pos.x, pos.y, '#6ee7b7');
        break;
      }
      case 'status': {
        this.audio.playStatus(ev.status);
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
        if (ev.item?.uid) {
          this.scene3d.animateRelicHit(ev.item.uid, 0.9);
        }
        const pos = this.scene3d.getRelicScreenPos(ev.item.uid, ev.side);
        this.spawnFloatingText(`❄ CONGELADO`, pos.x, pos.y, '#6fd6ff');
        break;
      }
      case 'haste': {
        this.audio.playHaste();
        const pos = this.scene3d.getRelicScreenPos(ev.item.uid, ev.side);
        this.spawnFloatingText(`⚡ PRESSA`, pos.x, pos.y, '#ffe066');
        break;
      }
      case 'buff': {
        const pos = this.scene3d.getRelicScreenPos(ev.item.uid, ev.side);
        this.spawnFloatingText(`+${ev.amount} ✦`, pos.x, pos.y, '#ffe066');
        break;
      }
      case 'boss_mechanic': {
        if (ev.isPhase2) {
          this.syncConductorDread(true);
          this.audio.playConductorSpeak();
          this.scene3d.triggerImpactShake(true);
          if (ev.punchConductor) {
            this.scene3d.triggerConductorPunch();
          }
          if (this.dom.enemyBossMechanic) {
            this.dom.enemyBossMechanic.classList.add('phase-2-active');
          }
          if (ev.quote) this.say(ev.quote);
          this.spawnCenterBanner(`✦ ${ev.text}`, '#ff8c9a');
        } else {
          this.audio.playHit(false);
          const pos = this.scene3d.getSideScreenPos('enemy');
          this.spawnFloatingText(`👑 ${ev.text}`, pos.x, pos.y - 26, '#ffe07d');
        }
        break;
      }
      case 'end': {
        this.onCombatFinished(ev.winner);
        break;
      }
    }
  }

  toggleCombatPause(forceState = null) {
    if (this.state.phase !== 'combat' && forceState === null) return;
    const next = forceState === null ? !this.state.combatPaused : Boolean(forceState);
    this.state.combatPaused = next;
    if (this.dom.btnCombatPause) {
      this.dom.btnCombatPause.classList.toggle('active', next);
      this.dom.btnCombatPause.textContent = next ? '▶ Retomar' : '⏸ Pausa';
    }
    if (this.dom.combatTimer) {
      this.dom.combatTimer.classList.toggle('is-paused', next);
      if (next) {
        this.dom.combatTimer.textContent = '⏸ PAUSADO · Clique em uma carta';
      } else if (this.combat) {
        this.dom.combatTimer.textContent = `${this.combat.time.toFixed(1)}s`;
      }
    }
  }

  onCombatFinished(winner) {
    this.toggleCombatPause(false);
    this.audio.setCombatIntensity(false);
    const passenger = this.getActiveOpponent();
    const isBossDuel = this.state.activeDuelMode === 'boss';
    const isEliteDuel = this.state.activeDuelMode === 'elite';
    const summary = this.combat ? this.combat.getCombatSummary() : null;

    if (winner !== 'player') {
      this.punchPlayerTicket();
      if (this.state.ticketNotches <= 0) {
        this.clearSavedRun();
      } else {
        this.saveRunState();
      }
    }

    setTimeout(() => {
      this.scene3d.inCombat = false;
      if (winner === 'player') {
        this.audio.playFanfare(true);
        const relicObols = this.state.board.reduce(
          (sum, e) => sum + (RELICS[e.instance.id]?.stats?.winObols?.[e.instance.tier] || 0),
          0
        );
        const synBonusObols = computeBoardSynergies(this.state.board).Relíquia?.activeTier?.winObolsBonus || 0;
        const gained = passenger.rewardObols + relicObols + synBonusObols;
        const hpGain = isBossDuel ? 18 : isEliteDuel ? 14 : 10;
        this.state.obols += gained;
        this.state.maxHp += hpGain;
        this.say(passenger.winQuote);
        this.spawnCenterBanner(`VITÓRIA! +${gained} ◈ Óbolos`, '#f5d88c');
        recordDuelVictory({
          wagon: this.state.wagon,
          isBoss: isBossDuel,
          bossName: isBossDuel ? passenger.name : null
        });

        const rewards = [`+${gained} ◈ Óbolos`, `+${hpGain} ♥ Essência Máx`];
        if (isEliteDuel) rewards.push('✦ +1 Relíquia de Elite');

        const proceedAfterWin = () => {
          this.dom.combatHud.classList.add('hidden');
          this.combat = null;
          this.state.currentEnemy = null;

          if (!isBossDuel) {
            if (isEliteDuel) {
              const pool = SHOP_RELIC_LIST.filter((r) => (this.state.wagon >= 2 ? true : r.size <= 2));
              const pick = pool[Math.floor(Math.random() * pool.length)];
              const rewardTier = this.state.wagon >= 3 ? 1 : 0;
              const created = createRelicInstance(pick.id, rewardTier);
              if (!this.acquireRelic(created, () => this.openWagonMap())) {
                this.openWagonMap();
              }
              return;
            }
            this.openWagonMap();
            return;
          }

          if (this.state.wagon >= 5) {
            const winningIds = this.state.board.map((e) => e.instance.id);
            recordRunVictory(winningIds);
            this.clearSavedRun();
            this.showEndModal(true);
            return;
          }

          this.state.wagon += 1;
          this.state.wagonMap = null;
          this.state.currentNodeId = null;
          this.state.mapSeed = null;
          this.openWagonMap();
        };

        this.showCombatReportModal({
          winner: 'player',
          enemyName: passenger.name,
          summary,
          rewards,
          onContinue: proceedAfterWin
        });
      } else {
        this.audio.playFanfare(false);
        const obolsGain = isBossDuel ? 5 : 4;
        const hpGain = isBossDuel ? 15 : 8;
        this.state.obols += obolsGain;
        this.state.maxHp += hpGain;

        const isGameOver = this.state.ticketNotches <= 0;
        const rewards = isGameOver
          ? ['🎟 0 Marcas Restantes']
          : [`+${obolsGain} ◈ Consolação`, `+${hpGain} ♥ Essência Máx`];

        if (isGameOver) {
          this.clearSavedRun();
          this.say('“Seu bilhete não possui mais marcas válidas. Bem-vindo à tripulação eterna...”');
        } else if (!isBossDuel) {
          this.say('“Uma marca a menos no seu Bilhete... Tome +4 Óbolos e continue pelo itinerário.”');
        } else {
          this.say('“Uma marca a menos no seu Bilhete... Tome +5 Óbolos e siga para o próximo vagão.”');
        }

        const proceedAfterLoss = () => {
          this.combat = null;
          if (isGameOver) {
            this.dom.combatHud.classList.add('hidden');
            this.showEndModal(false);
            return;
          }
          if (!isBossDuel) {
            this.dom.combatHud.classList.add('hidden');
            this.state.currentEnemy = null;
            this.openWagonMap();
            return;
          }
          if (this.state.wagon < 5) {
            this.state.wagon += 1;
            this.state.wagonMap = null;
            this.state.currentNodeId = null;
            this.state.mapSeed = null;
            this.state.currentEnemy = null;
            this.dom.combatHud.classList.add('hidden');
            this.openWagonMap();
          } else {
            this.prepareDuel(this.getCurrentPassenger());
          }
        };

        this.showCombatReportModal({
          winner: 'enemy',
          enemyName: passenger.name,
          summary,
          rewards,
          onContinue: proceedAfterLoss
        });
      }
    }, 850);
  }

  showCombatReportModal({ winner, enemyName, summary, rewards = [], onContinue }) {
    const isWin = winner === 'player';
    const rows = summary?.playerRows || [];
    const maxImpact = Math.max(1, ...rows.map((r) => r.impact || 0));
    const mvpUid = summary?.mvp && summary.mvp.impact > 0 ? summary.mvp.uid : null;
    const durationStr = summary ? `${summary.duration.toFixed(1)}s` : '0.0s';

    this.dom.modalOverlay.classList.remove('hidden');
    this.dom.modalContent.innerHTML = `
      <div class="deco-corner tl"></div><div class="deco-corner tr"></div>
      <div class="deco-corner bl"></div><div class="deco-corner br"></div>
      <div class="modal-eyebrow">RELATÓRIO PÓS-DUELO · ${durationStr} · VS ${enemyName.toUpperCase()}</div>
      <h2 class="modal-title" style="font-size:1.75rem;color:${isWin ? '#ffe49c' : '#ff8c9a'}">
        ${isWin ? '✦ VITÓRIA NO DUELO' : '🎟 BILHETE PICOTADO'}
      </h2>
      <div class="report-rewards-row">
        ${rewards.map((r) => `<span class="report-reward-pill">${r}</span>`).join('')}
      </div>
      <table class="report-table">
        <thead>
          <tr>
            <th>RELÍQUIA</th>
            <th>DISP.</th>
            <th>⚔ DANO</th>
            <th>🛡 ESC.</th>
            <th>♥ CURA</th>
            <th>🔥/☠</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((row) => {
            const isMvp = row.uid === mvpUid;
            const pct = Math.round(((row.impact || 0) / maxImpact) * 100);
            const statusSum = (row.burnApplied || 0) + (row.poisonApplied || 0);
            return `
              <tr class="${isMvp ? 'is-mvp' : ''}">
                <td>
                  ${row.name}${isMvp ? '<span class="mvp-badge">★ MVP</span>' : ''}
                  <div class="report-bar-track"><div class="report-bar-fill" style="width:${pct}%"></div></div>
                </td>
                <td>${row.activations}</td>
                <td>${row.damageDealt}</td>
                <td>${row.shieldGained}</td>
                <td>${row.healDone}</td>
                <td>${statusSum}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      <div class="modal-actions">
        <button id="btn-report-continue" class="deco-btn primary-btn large-btn">CONTINUAR →</button>
      </div>
    `;

    const finish = () => {
      this.reportContinueHandler = null;
      this.dom.modalOverlay.classList.add('hidden');
      this.audio.playSelect();
      if (onContinue) onContinue();
    };
    this.reportContinueHandler = finish;
    document.getElementById('btn-report-continue').addEventListener('click', finish);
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
      tag: `${TIERS[inst.tier]} · ⚖${def.weight || 1}`,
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
            ${c.tooltipInst ? '<button type="button" class="inspect-pill-btn" title="Analisar Carta 2D (ou Botão Direito)">✦ Analisar</button>' : ''}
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
          miniCanvas.dataset.relicId = def.id;
          renderRelicThumbCanvas(miniCanvas, def);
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

  getRelicAdjacencyMode(inst) {
    if (!inst) return null;
    const def = RELICS[inst.id];
    if (!def) return null;
    const s = def.stats || {};
    if (s.hasteAdj || s.hasteAdjByTag || s.chargeAdj || s.buffNeighbors || s.buffAdjByTag || s.growOnAdj || s.multicastIfTagAdj) {
      return 'both';
    }
    if (s.chargeRight || inst.sigil === 'pressa' || inst.sigil === 'sifao') {
      return 'right';
    }
    return null;
  }

  getRelicPositionalMode(inst) {
    if (!inst) return null;
    const def = RELICS[inst.id];
    const s = def?.stats || {};
    if (s.edgeBonus) return 'edge';
    if (s.centerBonus) return 'center';
    return null;
  }

  refreshAllViews() {
    const selInst = this.getSelectedInstance();
    const highlightUid = this.state.phase === 'altar' && this.state.altarSacrificeUid
      ? this.state.altarSacrificeUid
      : (selInst ? selInst.uid : null);

    this.scene3d.setPlacementPreview(
      selInst ? RELICS[selInst.id].size : 0,
      this.getRelicAdjacencyMode(selInst),
      this.getRelicPositionalMode(selInst)
    );

    const showEnemyPreview = this.state.phase === 'duel_prep' || this.state.phase === 'combat';
    const enemyBoard = showEnemyPreview ? this.getActiveOpponent().board : null;
    this.scene3d.syncBoards(this.state.board, enemyBoard, highlightUid);
    this.scene3d.updateObolsVisual(this.state.obols);

    this.refreshSynergyBar();
    this.refreshStashUI();
    this.refreshHUD();
  }

  refreshSynergyBar() {
    if (!this.dom.synergyBar) return;
    const synergies = computeBoardSynergies(this.state.board);
    const activeOrPresent = Object.values(synergies)
      .filter((s) => s.count > 0)
      .sort((a, b) => (b.activeTier ? 1 : 0) - (a.activeTier ? 1 : 0) || b.count - a.count);

    if (activeOrPresent.length === 0) {
      this.dom.synergyBar.innerHTML = '';
      return;
    }

    this.dom.synergyBar.innerHTML = activeOrPresent
      .map((s) => {
        const tierIdx = s.activeTier ? (s.activeTier.min >= 3 ? 2 : 1) : 0;
        const cls = tierIdx === 2 ? 'synergy-pill active-t2' : tierIdx === 1 ? 'synergy-pill active-t1' : 'synergy-pill';
        const target = s.nextTier ? s.nextTier.min : s.tiers[s.tiers.length - 1].min;
        const tipLines = s.tiers.map((t) => `${t.label}: ${t.desc}`).join(' | ');
        const statusTxt = s.activeTier ? `ATIVO (${s.activeTier.label}): ${s.activeTier.desc}` : `Falta(m) ${target - s.count} peça(s) distinta(s)`;
        return `<span class="${cls}" title="${s.tag} — ${statusTxt}&#10;${tipLines}">${s.icon} ${s.tag} <strong>${s.count}/${target}</strong></span>`;
      })
      .join('');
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
            <span>⚖${getRelicWeight(def)} · ${def.cooldown}s</span>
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
        this.dom.btnSellItem.disabled = Boolean(def.cursed);
        this.dom.btnSellItem.textContent = def.cursed ? 'Maldição (Só Altar)' : `Vender (+${refund} ◈)`;
        this.dom.boardHint.textContent = def.cursed
          ? 'Carta Amaldiçoada: não pode ser vendida — sacrifique-a no Altar do Picotador para extrair seu Sigilo raro!'
          : `Peça selecionada (${def.size} slot${def.size > 1 ? 's' : ''}): clique ou arraste para trocar na mesa 3D! (Botão direito cancela)`;
        return;
      }
    }

    this.dom.selectedActions.classList.add('hidden');
    this.dom.boardHint.textContent = 'Clique ou arraste relíquias entre a mesa 3D e a maleta para trocar ou fundir!';
  }

  refreshHUD() {
    const romans = ['I', 'II', 'III', 'IV', 'V'];
    this.dom.wagon.textContent = `VAGÃO ${romans[this.state.wagon - 1]} / V`;
    const totalRows = this.state.wagonMap ? this.state.wagonMap.rows : 6;
    const currNode = this.state.wagonMap && this.state.currentNodeId
      ? this.state.wagonMap.nodes[this.state.currentNodeId]
      : null;

    if (this.state.phase === 'starter') {
      this.dom.hour.textContent = 'EMBARQUE';
    } else if (this.state.phase === 'duel_prep' || this.state.phase === 'combat') {
      this.dom.hour.textContent = this.state.activeDuelMode === 'boss'
        ? 'CHEFE DO VAGÃO'
        : this.state.activeDuelMode === 'elite'
          ? `ELITE · PASSO ${currNode ? currNode.row + 1 : 1}/${totalRows}`
          : `DUELO · PASSO ${currNode ? currNode.row + 1 : 1}/${totalRows}`;
    } else if (this.state.wagonMap) {
      const step = currNode ? Math.min(totalRows, currNode.row + 1) : 0;
      this.dom.hour.textContent = step === 0
        ? `ITINERÁRIO · INÍCIO`
        : `ITINERÁRIO · PASSO ${step}/${totalRows}`;
    } else {
      this.dom.hour.textContent = 'EM TRÂNSITO';
    }

    this.dom.obols.textContent = `${this.state.obols}`;
    this.dom.ticket.textContent = `${this.state.ticketNotches} / ${this.state.maxTicketNotches}`;
    if (!this.combat || !this.combat.enemyPhase2Triggered) {
      this.syncConductorDread(false);
    }
    if (this.dom.duelBuff) {
      if (this.state.nextDuelBuff) {
        this.dom.duelBuff.textContent = this.state.nextDuelBuff.label;
        this.dom.duelBuff.classList.remove('hidden');
      } else {
        this.dom.duelBuff.classList.add('hidden');
      }
    }

    if (this.state.phase === 'duel_prep') {
      this.dom.btnMainAction.disabled = false;
      this.dom.btnMainAction.textContent = '🔔 TOCAR A SINETA';
    } else if (this.state.phase === 'combat') {
      this.dom.btnMainAction.disabled = true;
      this.dom.btnMainAction.textContent = '⚔ EM COMBATE...';
    } else if (this.state.phase === 'shop') {
      this.dom.btnMainAction.disabled = false;
      this.dom.btnMainAction.textContent = 'VOLTAR AO ITINERÁRIO →';
    } else if (this.state.phase === 'map') {
      this.dom.btnMainAction.disabled = true;
      this.dom.btnMainAction.textContent = 'ESCOLHA NO MAPA';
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
    this.inspectorUI.openCardInspectorFrom3D(rud);
  }

  openCardInspector(inst, meta = {}) {
    this.inspectorUI.openCardInspector(inst, meta);
  }

  closeCardInspector() {
    this.inspectorUI.closeCardInspector();
  }

  positionTooltip(x, y) {
    this.inspectorUI.positionTooltip(x, y);
  }

  showTooltipForInstance(inst, x, y) {
    this.inspectorUI.showTooltipForInstance(inst, x, y);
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

      if (this.state.phase === 'combat' && this.combat && !this.combat.finished && !this.state.combatPaused) {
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
  const game = new ExpressoGame();
  if (import.meta.env.DEV) {
    window.game = game;
  }
});
