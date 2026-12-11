// Rive Card Animation Manager (Canvas 2D runtime -> Three.js CanvasTexture)
// Uses @rive-app/canvas to avoid competing with Three.js WebGL contexts.
// Gracefully falls back when a card does not have a .riv file in manifest.json.

import * as THREE from 'three';

const DEFAULT_MANIFEST_URL = './animations/cards/manifest.json';
const DEFAULT_BASE_URL = './animations/cards/';

const DEFAULT_CONFIG = {
  stateMachine: 'CardStateMachine',
  width: 384,
  height: 512,
  idleFps: 30,
  activeFps: 60
};

export class RiveCardManager {
  constructor(options = {}) {
    this.manifestUrl = options.manifestUrl || DEFAULT_MANIFEST_URL;
    this.baseUrl = options.baseUrl || DEFAULT_BASE_URL;
    this.manifest = { defaults: { ...DEFAULT_CONFIG }, cards: {} };
    this.manifestLoaded = false;
    this.manifestPromise = null;

    // Lazy-loaded @rive-app/canvas module (keeps tests & SSR/Node environments happy)
    this._riveModule = options.riveModule || null;

    // uid -> { relicId, canvas, texture, rive, inputs, activeUntil, elapsed, visible, paused }
    this.instances = new Map();
    this.globalPaused = false;
  }

  async _getRiveModule() {
    if (this._riveModule) return this._riveModule;
    this._riveModule = await import('@rive-app/canvas');
    return this._riveModule;
  }

  /**
   * Loads /animations/cards/manifest.json once.
   * Never throws: if missing or invalid, simply keeps an empty cards map.
   */
  async loadManifest() {
    if (this.manifestLoaded) return this.manifest;
    if (this.manifestPromise) return this.manifestPromise;

    this.manifestPromise = (async () => {
      try {
        if (typeof fetch !== 'function') {
          this.manifestLoaded = true;
          return this.manifest;
        }
        const res = await fetch(this.manifestUrl);
        if (!res.ok) {
          this.manifestLoaded = true;
          return this.manifest;
        }
        const data = await res.json();
        this.manifest = {
          defaults: { ...DEFAULT_CONFIG, ...(data.defaults || {}) },
          cards: data.cards || {}
        };
      } catch {
        // Offline or test environment without server — safe fallback
      } finally {
        this.manifestLoaded = true;
      }
      return this.manifest;
    })();

    return this.manifestPromise;
  }

  /**
   * Returns card Rive config from manifest, or null if this relic has no .riv yet.
   */
  getCardConfig(relicId) {
    const entry = this.manifest.cards?.[relicId];
    if (!entry) return null;
    const defaults = this.manifest.defaults || DEFAULT_CONFIG;
    const file = typeof entry === 'string' ? entry : entry.file;
    if (!file) return null;

    return {
      src: file.startsWith('http') || file.startsWith('/') ? file : `${this.baseUrl}${file}`,
      artboard: typeof entry === 'object' ? entry.artboard : undefined,
      stateMachine: (typeof entry === 'object' && entry.stateMachine) || defaults.stateMachine,
      width: (typeof entry === 'object' && entry.width) || defaults.width,
      height: (typeof entry === 'object' && entry.height) || defaults.height,
      idleFps: (typeof entry === 'object' && entry.idleFps) || defaults.idleFps,
      activeFps: (typeof entry === 'object' && entry.activeFps) || defaults.activeFps
    };
  }

  hasRiveCard(relicId) {
    return this.getCardConfig(relicId) !== null;
  }

  /**
   * Attaches a Rive CanvasTexture to a card material if the relic has a .riv entry in manifest.json.
   * Returns the created entry or null when falling back to static woodcut art.
   */
  async attachToCardMaterial(uid, relicId, material, initialState = {}, onAttached = null) {
    await this.loadManifest();
    const cfg = this.getCardConfig(relicId);
    if (!cfg || !material || typeof document === 'undefined') return null;

    // Clean up any previous instance for the same uid
    this.detach(uid);

    const riveLib = await this._getRiveModule();
    const canvas = document.createElement('canvas');
    canvas.width = cfg.width;
    canvas.height = cfg.height;

    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.userData = { riveOwned: true };

    const record = {
      uid,
      relicId,
      cfg,
      canvas,
      texture,
      material,
      rive: null,
      inputs: new Map(),
      activeUntil: 0,
      accumDt: 0,
      visible: true,
      paused: false,
      ready: false
    };

    this.instances.set(uid, record);

    return new Promise((resolve) => {
      try {
        const riveInstance = new riveLib.Rive({
          src: cfg.src,
          canvas,
          artboard: cfg.artboard,
          stateMachines: cfg.stateMachine,
          autoplay: !this.globalPaused,
          shouldDisableRiveListeners: true,
          shouldDisableGamepad: true,
          enableRiveAssetCDN: false,
          layout: new riveLib.Layout({
            fit: riveLib.Fit.Cover,
            alignment: riveLib.Alignment.Center
          }),
          onLoad: () => {
            // If detached while loading, clean up immediately
            if (this.instances.get(uid) !== record) {
              riveInstance.cleanup();
              return resolve(null);
            }

            const smInputs = riveInstance.stateMachineInputs(cfg.stateMachine) || [];
            for (const inp of smInputs) {
              record.inputs.set(inp.name, inp);
            }

            record.ready = true;
            // Apply initial state (tier, hover, frozen, etc.)
            for (const [k, v] of Object.entries(initialState)) {
              this.setInput(uid, k, v);
            }

            // Swap card material map to the live Rive CanvasTexture
            material.map = texture;
            material.needsUpdate = true;
            texture.needsUpdate = true;
            if (typeof onAttached === 'function') {
              onAttached(record);
            }
            resolve(record);
          },
          onLoadError: () => {
            this.detach(uid);
            resolve(null);
          }
        });

        record.rive = riveInstance;
      } catch {
        this.detach(uid);
        resolve(null);
      }
    });
  }

  /**
   * Fires a Rive trigger input (e.g., 'attack', 'hit', 'merge').
   * Temporarily boosts GPU texture upload rate to activeFps (60fps).
   */
  trigger(uid, inputName, boostSeconds = 0.65) {
    const rec = this.instances.get(uid);
    if (!rec || !rec.ready) return false;
    const inp = rec.inputs.get(inputName);
    if (!inp || typeof inp.fire !== 'function') return false;
    inp.fire();
    rec.activeUntil = Math.max(rec.activeUntil, performance.now() + boostSeconds * 1000);
    rec.texture.needsUpdate = true;
    return true;
  }

  /**
   * Sets a boolean or number input on a card's Rive State Machine
   * (e.g., 'hover', 'frozen', 'haste', 'tier').
   */
  setInput(uid, inputName, value) {
    const rec = this.instances.get(uid);
    if (!rec || !rec.ready) return false;
    const inp = rec.inputs.get(inputName);
    if (!inp) return false;
    if (inp.value !== value) {
      inp.value = value;
      rec.activeUntil = Math.max(rec.activeUntil, performance.now() + 300);
      rec.texture.needsUpdate = true;
    }
    return true;
  }

  /**
   * Throttled per-frame tick called from CabinScene3D.update(dt).
   * Only uploads CanvasTexture to GPU at idleFps (30fps) or activeFps (60fps).
   */
  update(dt) {
    if (this.globalPaused || this.instances.size === 0) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();

    for (const rec of this.instances.values()) {
      if (!rec.ready || !rec.visible || rec.paused) continue;
      const targetFps = now < rec.activeUntil ? rec.cfg.activeFps : rec.cfg.idleFps;
      const interval = 1 / Math.max(1, targetFps);
      rec.accumDt += dt;
      if (rec.accumDt >= interval) {
        rec.accumDt %= interval;
        rec.texture.needsUpdate = true;
      }
    }
  }

  setPaused(paused) {
    const next = !!paused;
    if (this.globalPaused === next) return;
    this.globalPaused = next;
    for (const rec of this.instances.values()) {
      if (!rec.rive) continue;
      if (this.globalPaused) {
        rec.rive.pause();
      } else if (!rec.paused && rec.visible) {
        rec.rive.play();
      }
    }
  }

  detach(uid) {
    const rec = this.instances.get(uid);
    if (!rec) return;
    if (rec.rive) {
      try {
        rec.rive.cleanup();
      } catch {
        // ignore cleanup errors
      }
    }
    if (rec.texture) {
      rec.texture.dispose();
    }
    this.instances.delete(uid);
  }

  disposeAll() {
    for (const uid of [...this.instances.keys()]) {
      this.detach(uid);
    }
  }
}
