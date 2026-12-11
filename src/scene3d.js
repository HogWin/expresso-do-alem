// Three.js 3D Art Deco Train Cabin, Mahogany Slot Board, Conductor & Tactile Relics

import * as THREE from 'three';
import { RELICS, BOARD_SLOTS, hasSigilResonance } from './data.js';
import {
  renderInscryptionCardCanvas,
  loadCardArtManifest,
  subscribeCardArtLoaded
} from './card2d.js';
import { loadPropModel } from './assetLoader.js';
import { RiveCardManager } from './riveCardManager.js';
import { LiveCardVfxManager } from './cardLiveVfx.js';
import {
  killAllCardAnimations,
  playCardAttackAnimation,
  playCardHitAnimation
} from './cardAnimations.js';

// 5 larger Inscryption-style vertical card slots (exact 3:4 portrait proportion, centered inside the brass frame)
const SLOT_STEP = 1.32;
const SLOT_W = 1.04;
const SLOT_D = 1.38;
const BOARD_START_X = -((BOARD_SLOTS - 1) * 0.5) * SLOT_STEP; // -2.64
const BOARD_OFFSET_X = -0.58;
const PLAYER_Z = 0.95;
const ENEMY_Z = -0.69;

const OUTSIDE_BIOMES = [
  {
    name: 'Estação Abandonada dos Ciprestes',
    fogHex: 0x0b0f1c,
    skyHex: 0x070a14,
    moonHex: 0xd6ebff,
    haloHex: 0x4c7eb8,
    windowHex: 0x6ea8e5,
    emberHex: 0x9be4ff,
    props: ['Biome0_StationArch', 'Biome0_DeadCypress']
  },
  {
    name: 'Viaduto das Torres Submersas',
    fogHex: 0x19100b,
    skyHex: 0x120a07,
    moonHex: 0xffc470,
    haloHex: 0xc86b28,
    windowHex: 0xe59b52,
    emberHex: 0xffcb7d,
    props: ['Biome1_ViaductPillar', 'Biome1_SunkenTower']
  },
  {
    name: 'Vale dos Monólitos Carmesins',
    fogHex: 0x16081c,
    skyHex: 0x0e0513,
    moonHex: 0xff5978,
    haloHex: 0x9b2890,
    windowHex: 0xc25ce0,
    emberHex: 0xf279ff,
    props: ['Biome2_ObsidianSpire', 'Biome2_RibArch']
  },
  {
    name: 'Mar Astral de Engrenagens',
    fogHex: 0x07161d,
    skyHex: 0x040e14,
    moonHex: 0x7ef7ee,
    haloHex: 0x248f99,
    windowHex: 0x5cdbd2,
    emberHex: 0x8afff2,
    props: ['Biome3_AstralClockwork', 'Biome3_AstralBeacon']
  }
].map((b) => ({
  ...b,
  fogCol: new THREE.Color(b.fogHex),
  skyCol: new THREE.Color(b.skyHex),
  moonCol: new THREE.Color(b.moonHex),
  haloCol: new THREE.Color(b.haloHex),
  windowCol: new THREE.Color(b.windowHex),
  emberCol: new THREE.Color(b.emberHex)
}));

export class CabinScene3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a14);
    this.scene.fog = new THREE.FogExp2(0x0b0f1c, 0.017);

    this.camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      155
    );

    this.cameraModes = [
      // 0: Visão Mesa (equilibrada: 5 slots sem distorção, sineta, bilhete, óbolos e Bilheteiro)
      { pos: new THREE.Vector3(-0.26, 4.18, 4.92), look: new THREE.Vector3(-0.36, 0.24, -0.22), fov: 52 },
      // 1: Visão Tática (de cima: leitura limpa de todo o tabuleiro e props laterais)
      { pos: new THREE.Vector3(-0.44, 5.75, 2.48), look: new THREE.Vector3(-0.44, 0.0, 0.14), fov: 52 },
      // 2: Visão Cabine (foco cinematográfico no Bilheteiro e na mesa)
      { pos: new THREE.Vector3(0.24, 2.42, 4.05), look: new THREE.Vector3(-0.36, 1.08, -2.95), fov: 50 }
    ];
    this.cameraModeIndex = 0;
    this.mouseNDC = new THREE.Vector2(0, 0);
    this.raycaster = new THREE.Raycaster();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    // WebGL context-loss resilience
    this.contextLost = false;
    this.renderer.domElement.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      this.contextLost = true;
      this.riveCards?.setPaused(true);
      this.liveCardVfx?.setPaused(true);
    }, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.riveCards?.setPaused(this.exploring || document.hidden);
      this.liveCardVfx?.setPaused(this.exploring || document.hidden);
    }, false);

    this.carriageGroup = new THREE.Group();
    this.scene.add(this.carriageGroup);

    this.outsideGroup = new THREE.Group();
    this.scene.add(this.outsideGroup);

    this.playerSlotMeshes = [];
    this.enemySlotMeshes = [];
    this.relicMeshes = new Map(); // uid -> mesh group
    this.plaqueTextureCache = new Map(); // cacheKey -> THREE.CanvasTexture
    this.riveCards = new RiveCardManager();
    this.riveCards.loadManifest();
    this.liveCardVfx = new LiveCardVfxManager();
    loadCardArtManifest();
    this._unsubCardArt = subscribeCardArtLoaded((relicId) => {
      this.refreshPlaqueTexturesForRelic(relicId);
    });
    this.projectiles = [];
    this.cardSparks = [];
    this.sharedSparkGeo = new THREE.SphereGeometry(0.022, 6, 6);
    this.sharedSparkGeo.userData = { shared: true };
    this.sharedVfxMatCache = new Map(); // colorHex -> shared THREE.MeshBasicMaterial

    // Fast targeted raycast arrays (avoids traversing full carriage scene graph!)
    this.boardRaycastTargets = [];
    this.exploreRaycastTargets = [];
    this.cabinDoorMeshes = [];
    this.exploreRaycastTimer = 0;

    // Pre-allocated scratch math objects for zero-GC-allocation update loop
    this._tmpVecA = new THREE.Vector3();
    this._tmpVecB = new THREE.Vector3();
    this._tmpVecC = new THREE.Vector3();
    this._tmpLookA = new THREE.Vector3();
    this._tmpLookB = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._rayNDC = new THREE.Vector2();

    // Shared geometries & materials to prevent WebGL memory leaks and shader recompiles
    this.sharedCoinGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.035, 16);
    this.sharedCoinGeo.userData = { shared: true };
    this.sharedCoinMat = new THREE.MeshStandardMaterial({
      color: 0xf0c869,
      roughness: 0.25,
      metalness: 0.85
    });
    this.sharedCoinMat.userData = { shared: true };
    this.lastObolsCount = -1;

    this.sharedOrbGeo = new THREE.SphereGeometry(0.11, 10, 10);
    this.sharedOrbGeo.userData = { shared: true };

    this.sharedCardGeos = new Map(); // size -> { baseGeo, cdTrackGeo, cdFillGeo, iceGeo, selGeo }
    this.sharedCdTrackMat = new THREE.MeshBasicMaterial({ color: 0x120a0d });
    this.sharedCdTrackMat.userData = { shared: true };
    this.sharedIceMat = new THREE.MeshPhysicalMaterial({
      color: 0x7be0ff,
      transparent: true,
      opacity: 0.52,
      roughness: 0.12
    });
    this.sharedIceMat.userData = { shared: true };
    this.sharedSelOutlineMat = new THREE.MeshBasicMaterial({ color: 0xffe58f });
    this.sharedSelOutlineMat.userData = { shared: true };

    this.hoveredSlot = null;
    this.hoveredRelicData = null;
    this.hoveredRelicUid = null;
    this.selectedPreviewSize = 0;
    this.shakeIntensity = 0;
    this.clockTime = 0;
    this.inCombat = false;
    this.conductorNod = 0;
    this.conductorPunchAnim = 0;
    this.conductorDreadLevel = 0;
    this.conductorDreadSmooth = 0;
    this.conductorTwitchCooldown = 6.5;
    this.conductorTwitchPhase = 'idle';
    this.conductorTwitchTimer = 0;
    this.conductorTwitchTargetZ = 0;
    this.conductorTwitchZ = 0;
    this.conductorGazeYaw = 0;
    this.conductorGazePitch = 0;
    this.conductorSnapBoost = 0;
    this.lastGazeRelicUid = null;
    this.lampDipTimer = 0;
    this.lampDipDuration = 0.6;
    this.lampDipStrength = 0.25;

    // Inscryption-style First-Person Cabin & Corridor Exploration State
    this.exploring = false;
    this.doorOpenTarget = 0;
    this.doorOpenAmount = 0;
    this.slidingDoor = null;
    this.slidingDoorRestZ = 3.20;
    this.safeDoorPivot = null;
    this.safeOpened = false;
    this.corridorRecord = null;
    this.gramophoneSpinning = true;
    this.clockPendulum = null;

    // Seated "Look Right toward Corridor" state + Smooth Camera Glide Transition
    this.rightPeekBlend = 0;
    this.holdingLookRightKey = false;
    this.camTransition = 0;
    this.camTransFromPos = new THREE.Vector3();
    this.camTransFromQuat = new THREE.Quaternion();

    this.fpPos = new THREE.Vector3(3.65, 2.22, 3.20);
    this.fpYaw = -Math.PI * 0.5;
    this.fpPitch = -0.02;
    this.targetYaw = -Math.PI * 0.5;
    this.targetPitch = -0.02;
    this.velX = 0;
    this.velZ = 0;
    this.turnVel = 0;
    this.fpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.moveKeys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      turnLeft: false,
      turnRight: false,
      sprint: false
    };
    this.isDraggingLook = false;
    this.lastLookX = 0;
    this.lastLookY = 0;
    this.lookDragDist = 0;
    this.bobTimer = 0;
    this.stepDistAccum = 0;
    this.hoveredInteractable = null;

    // Dynamic Evolving Exterior Scenery State
    this.sceneryTemplates = new Map();
    this.biomeTimer = 0;
    this.currentBiomeIdx = 0;
    this.nextBiomeIdx = 1;
    this.biomeBlend = 0;
    this.catenaryPoles = [];
    this.biomeSlots = [];
    this.horizonRidges = [];
    this.spiritEmbers = null;

    this.setupLights();
    this.buildCabinAndTable();
    this.buildOutsideScenery();
    this.buildConductor();
    this.buildTableProps();
    this.bindPointerEvents();

    window.addEventListener('resize', () => this.onResize());
  }

  slotCenterX(slotIndex, size = 1) {
    return BOARD_OFFSET_X + BOARD_START_X + (slotIndex + (size - 1) * 0.5) * SLOT_STEP;
  }

  slotFromWorldX(worldX) {
    const raw = Math.round((worldX - (BOARD_OFFSET_X + BOARD_START_X)) / SLOT_STEP);
    return Math.max(0, Math.min(BOARD_SLOTS - 1, raw));
  }

  disposeGroup(grp) {
    if (!grp) return;
    grp.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.geometry && !obj.geometry.userData?.shared) {
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || m.userData?.shared) continue;
        if (m.map && !m.map.userData?.cached && !m.map.userData?.riveOwned && !m.map.userData?.liveVfxOwned) {
          m.map.dispose();
        }
        m.dispose();
      }
    });
  }

  cycleCameraMode() {
    this.cameraModeIndex = (this.cameraModeIndex + 1) % this.cameraModes.length;
    return this.cameraModeIndex;
  }

  setupLights() {
    const ambient = new THREE.AmbientLight(0x3a2838, 0.85);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffdfa8, 0x1a1025, 0.55);
    this.scene.add(hemi);

    // Warm Art Deco overhead lamp light
    this.lampLight = new THREE.PointLight(0xffb86b, 6.2, 16, 1.35);
    this.lampLight.position.set(-0.2, 2.85, 0.15);
    this.lampLight.castShadow = true;
    this.lampLight.shadow.mapSize.set(512, 512);
    this.lampLight.shadow.bias = -0.0015;
    this.carriageGroup.add(this.lampLight);

    // Table banker lamp warm fill on left
    this.bankerLight = new THREE.PointLight(0xff9e44, 2.4, 7, 1.6);
    this.bankerLight.position.set(-4.52, 1.05, -0.95);
    this.carriageGroup.add(this.bankerLight);

    // Moonlight / ghostly fog rim light from train window on the left
    this.windowLight = new THREE.SpotLight(0x6699cc, 3.2, 16, Math.PI * 0.38, 0.65, 1.2);
    this.windowLight.position.set(-6.5, 2.4, 0.0);
    this.windowLight.target.position.set(0, 0.3, 0);
    this.carriageGroup.add(this.windowLight);
    this.carriageGroup.add(this.windowLight.target);

    // Warm Art Deco Corridor Lantern Lights along X = +7.75
    this.corridorLights = [];
    for (const lz of [-9.0, 0.0, 9.0]) {
      const cLight = new THREE.PointLight(0xffb464, 3.8, 13.5, 1.45);
      cLight.position.set(7.75, 3.95, lz);
      this.carriageGroup.add(cLight);
      this.corridorLights.push(cLight);
    }
  }

  buildCabinAndTable() {
    const mahoganyMat = new THREE.MeshStandardMaterial({
      color: 0x2b1410,
      roughness: 0.38,
      metalness: 0.08
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x190c0a,
      roughness: 0.55,
      metalness: 0.05
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4af63,
      roughness: 0.28,
      metalness: 0.82
    });
    const velvetMat = new THREE.MeshStandardMaterial({
      color: 0x3b0e18,
      roughness: 0.85,
      metalness: 0.02
    });

    this.cabinShellGroup = new THREE.Group();
    this.carriageGroup.add(this.cabinShellGroup);

    // Main Mahogany Table Top (procedural fallback until train_cabin.glb loads)
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(9.22, 0.28, 4.20), mahoganyMat);
    tableTop.position.set(-0.45, -0.14, 0.24);
    tableTop.receiveShadow = true;
    this.cabinShellGroup.add(tableTop);

    // Recessed Crimson Velvet Felt Playmat
    const playmat = new THREE.Mesh(new THREE.BoxGeometry(7.36, 0.03, 3.32), velvetMat);
    playmat.position.set(BOARD_OFFSET_X, 0.005, 0.13);
    playmat.receiveShadow = true;
    this.cabinShellGroup.add(playmat);

    // Brass Art Deco Border & Center Divider
    const divider = new THREE.Mesh(new THREE.BoxGeometry(7.45, 0.05, 0.06), brassMat);
    divider.position.set(BOARD_OFFSET_X, 0.025, 0.13);
    this.cabinShellGroup.add(divider);

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.05, 0.06), brassMat);
    frameTop.position.set(BOARD_OFFSET_X, 0.025, -1.53);
    this.cabinShellGroup.add(frameTop);

    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.05, 0.06), brassMat);
    frameBot.position.set(BOARD_OFFSET_X, 0.025, 1.79);
    this.cabinShellGroup.add(frameBot);

    // 5 Player Slots + 5 Enemy Slots (larger, crisp 3:4 portrait cards)
    const slotGeo = new THREE.BoxGeometry(SLOT_W, 0.035, SLOT_D);
    const slotRimGeo = new THREE.BoxGeometry(SLOT_W + 0.04, 0.02, SLOT_D + 0.04);
    const slotRimMat = new THREE.MeshStandardMaterial({ color: 0x7c6030, roughness: 0.4, metalness: 0.7 });
    for (let i = 0; i < BOARD_SLOTS; i++) {
      const x = this.slotCenterX(i, 1);

      const pMat = new THREE.MeshStandardMaterial({
        color: 0x261116,
        roughness: 0.65,
        metalness: 0.15,
        emissive: 0x000000
      });
      const pSlot = new THREE.Mesh(slotGeo, pMat);
      pSlot.position.set(x, 0.02, PLAYER_Z);
      pSlot.receiveShadow = true;
      pSlot.userData = { type: 'playerSlot', slotIndex: i };
      this.carriageGroup.add(pSlot);
      this.playerSlotMeshes.push(pSlot);

      // Subtle brass corner ticks (shared geometry & material)
      const rim = new THREE.Mesh(slotRimGeo, slotRimMat);
      rim.position.set(x, 0.012, PLAYER_Z);
      this.carriageGroup.add(rim);

      const eMat = new THREE.MeshStandardMaterial({
        color: 0x1d0d12,
        roughness: 0.7,
        metalness: 0.15
      });
      const eSlot = new THREE.Mesh(slotGeo, eMat);
      eSlot.position.set(x, 0.02, ENEMY_Z);
      eSlot.receiveShadow = true;
      eSlot.userData = { type: 'enemySlot', slotIndex: i };
      this.carriageGroup.add(eSlot);
      this.enemySlotMeshes.push(eSlot);
    }

    // Cabin Walls & Window Frame (Left wall has an open window looking at outsideGroup)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(12.5, 6.5, 0.35), darkWoodMat);
    backWall.position.set(0, 2.2, -4.2);
    this.cabinShellGroup.add(backWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.5, 10), darkWoodMat);
    rightWall.position.set(5.6, 2.2, 0);
    this.cabinShellGroup.add(rightWall);

    // Left Wall Window Pillars & Sill
    const leftLower = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.4, 10), darkWoodMat);
    leftLower.position.set(-5.3, 0.1, 0);
    this.cabinShellGroup.add(leftLower);

    const leftUpper = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.0, 10), darkWoodMat);
    leftUpper.position.set(-5.3, 4.1, 0);
    this.cabinShellGroup.add(leftUpper);

    // Glass pane (kept in carriageGroup so ghost station lights stay visible through window)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x88bbee,
      transparent: true,
      opacity: 0.14,
      roughness: 0.15,
      metalness: 0.1
    });
    const windowGlass = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.3), glassMat);
    windowGlass.position.set(-5.1, 1.95, 0);
    windowGlass.rotation.y = Math.PI / 2;
    this.carriageGroup.add(windowGlass);

    // Brass window mullions
    for (const zPos of [-2.4, 0, 2.4]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.4, 0.18), brassMat);
      mullion.position.set(-5.25, 1.95, zPos);
      this.cabinShellGroup.add(mullion);
    }

    // Plush Velvet Booth Benches (Enemy & Player)
    const enemyBench = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.3, 0.9), velvetMat);
    enemyBench.position.set(0, 0.7, -3.55);
    this.cabinShellGroup.add(enemyBench);

    // Overhead Swaying Art Deco Chandelier / Lamp
    this.chandelier = new THREE.Group();
    this.chandelier.position.set(-0.2, 3.9, 0.15);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), brassMat);
    cord.position.y = -0.5;
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.68, 0.42, 8, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xffc978,
        emissive: 0xd9822b,
        emissiveIntensity: 0.8,
        side: THREE.DoubleSide,
        roughness: 0.3
      })
    );
    shade.position.y = -0.95;
    this.chandelier.add(cord, shade);
    this.cabinShellGroup.add(this.chandelier);

    // Small Banker's Lamp on far left corner of table
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.1, 16), brassMat);
    lampBase.position.set(-4.25, 0.05, -1.55);
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 10), brassMat);
    lampStem.position.set(-4.25, 0.45, -1.55);
    const lampHood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, 0.38, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e6b43, emissive: 0x164e31, emissiveIntensity: 0.7, roughness: 0.25 })
    );
    lampHood.rotation.z = Math.PI / 2;
    lampHood.position.set(-4.2, 0.82, -1.55);
    this.cabinShellGroup.add(lampBase, lampStem, lampHood);

    // Upgrade Train Cabin & Table with Blender Art Deco GLB (receiveShadow only -> skips 6x cubemap shadow cast!)
    loadPropModel('train_cabin', { castShadow: false, receiveShadow: true }).then((model) => {
      if (!model || !this.cabinShellGroup) return;
      this.disposeGroup(this.cabinShellGroup);
      this.cabinShellGroup.clear();
      this.tagExplorationInteractables(model);
      this.cabinShellGroup.add(model);
      const chandelierNode = model.getObjectByName('Chandelier_Root');
      if (chandelierNode) {
        this.chandelier = chandelierNode;
      }
      this.cabinCeiling = model.getObjectByName('Cabin_Ceiling_Group') || null;
      const doorNode = model.getObjectByName('Cabin_SlidingDoor');
      if (doorNode) {
        this.slidingDoor = doorNode;
        this.slidingDoorRestZ = doorNode.position.z;
      }
      this.rebuildBoardRaycastTargets();
    });

    // Load Connected Art Deco Train Side Corridor (culled when seated forward; no shadow map pass!)
    this.corridorGroup = new THREE.Group();
    this.corridorGroup.visible = false;
    this.carriageGroup.add(this.corridorGroup);
    loadPropModel('train_corridor', { castShadow: false, receiveShadow: false }).then((model) => {
      if (!model || !this.corridorGroup) return;
      this.tagExplorationInteractables(model);
      this.corridorGroup.add(model);
      this.safeDoorPivot = model.getObjectByName('Safe_Door_Pivot') || null;
      this.corridorRecord = model.getObjectByName('Corridor_Record') || null;
      this.clockPendulum = model.getObjectByName('Clock_Pendulum') || null;
    });
  }

  tagExplorationInteractables(rootModel) {
    const catalog = [
      { prefix: 'Interact_CabinDoor', id: 'cabin_door', label: 'Porta da Cabine XIII' },
      { prefix: 'Interact_CabinMirror', id: 'cabin_mirror', label: 'Espelho Octogonal' },
      { prefix: 'Interact_Brake', id: 'cabin_brake', label: 'Freio de Emergência' },
      { prefix: 'Interact_Manifest', id: 'manifest', label: 'Manifesto & Quadro da Linha' },
      { prefix: 'Interact_Safe', id: 'safe', label: 'Cofre Mecânico do Vagão' },
      { prefix: 'Interact_Gramophone', id: 'gramophone', label: 'Gramofone Espectral' },
      { prefix: 'Interact_Clock', id: 'clock', label: 'Relógio da Meia-Noite' },
      { prefix: 'Interact_Door12', id: 'door12', label: 'Cabine XII (Ocupada)' },
      { prefix: 'Interact_Door11', id: 'door11', label: 'Cabine XI (Interditada)' },
      { prefix: 'Interact_Door14', id: 'door14', label: 'Cabine XIV (Comissário)' },
      { prefix: 'Interact_GangwayNorth', id: 'gangway_north', label: 'Passagem Norte · Rumo à Locomotiva' },
      { prefix: 'Interact_GangwaySouth', id: 'gangway_south', label: 'Passagem Sul · Vagão de Bagagens' },
      { prefix: 'Table_Top', id: 'return_table', label: 'Sentar-se à Mesa de Mogno' },
      { prefix: 'PlayerBench_Seat', id: 'return_table', label: 'Sentar-se à Mesa de Mogno' }
    ];

    rootModel.traverse((obj) => {
      if (!obj.isMesh) return;
      const checkName = obj.name || obj.parent?.name || '';
      for (const item of catalog) {
        if (obj.name.startsWith(item.prefix) || checkName.startsWith(item.prefix)) {
          obj.userData = {
            ...(obj.userData || {}),
            type: 'interactable',
            interactId: item.id,
            label: item.label
          };
          this.exploreRaycastTargets.push(obj);
          if (item.id === 'cabin_door') {
            this.cabinDoorMeshes.push(obj);
          }
          break;
        }
      }
    });
  }

  rebuildBoardRaycastTargets() {
    this.boardRaycastTargets.length = 0;
    for (const s of this.playerSlotMeshes) {
      this.boardRaycastTargets.push(s);
    }
    if (this.serviceBell) {
      this.boardRaycastTargets.push(this.serviceBell);
    }
    for (const d of this.cabinDoorMeshes) {
      this.boardRaycastTargets.push(d);
    }
    for (const [, grp] of this.relicMeshes) {
      if (grp.userData?.baseMesh) {
        this.boardRaycastTargets.push(grp.userData.baseMesh);
      } else {
        this.boardRaycastTargets.push(grp);
      }
    }
  }

  buildOutsideScenery() {
    // 1. Dark Rolling Abyssal Ground & Mist Sea Plane outside both sides of the train
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x090b12,
      roughness: 0.92,
      metalness: 0.08
    });
    const groundL = new THREE.Mesh(new THREE.PlaneGeometry(70, 130), groundMat);
    groundL.rotation.x = -Math.PI / 2;
    groundL.position.set(-41, -1.65, 0);
    const groundR = groundL.clone();
    groundR.position.set(46, -1.65, 0);
    this.outsideGroup.add(groundL, groundR);

    // Railway Ballast & Twin Steel Rails rushing beneath/beside the carriage
    const railMat = new THREE.MeshStandardMaterial({ color: 0x5c6678, roughness: 0.35, metalness: 0.85 });
    for (const rx of [-6.8, -8.4, 11.2, 12.8]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 120), railMat);
      rail.position.set(rx, -1.58, 0);
      this.outsideGroup.add(rail);
    }

    // 2. Celestial Moon / Eclipse & Atmospheric Halo (fog=false so it shines vividly across the mist!)
    this.moonMat = new THREE.MeshBasicMaterial({ color: 0xd6ebff, fog: false });
    this.moonHaloMat = new THREE.MeshBasicMaterial({
      color: 0x4c7eb8,
      transparent: true,
      opacity: 0.24,
      fog: false,
      side: THREE.DoubleSide
    });

    this.moonGroupL = new THREE.Group();
    const moonDiscL = new THREE.Mesh(new THREE.SphereGeometry(4.4, 24, 24), this.moonMat);
    const moonHaloL = new THREE.Mesh(new THREE.CircleGeometry(9.5, 32), this.moonHaloMat);
    moonHaloL.rotation.y = Math.PI / 2;
    this.moonGroupL.add(moonDiscL, moonHaloL);
    this.moonGroupL.position.set(-54, 13.5, -8);
    this.outsideGroup.add(this.moonGroupL);

    // Secondary smaller astral moon/star visible out the right-side Corridor windows
    this.moonGroupR = new THREE.Group();
    const moonDiscR = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 20), this.moonMat);
    const moonHaloR = new THREE.Mesh(new THREE.CircleGeometry(7.2, 28), this.moonHaloMat);
    moonHaloR.rotation.y = -Math.PI / 2;
    this.moonGroupR.add(moonDiscR, moonHaloR);
    this.moonGroupR.position.set(58, 12.5, -6);
    this.outsideGroup.add(this.moonGroupR);

    // 3. Distant Parallax Mountain & Gothic Spire Horizon Silhouettes (slow 0.24x parallax!)
    const ridgeMat = new THREE.MeshBasicMaterial({ color: 0x090c16, fog: false });
    this.ridgeMat = ridgeMat;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const h = 6.5 + ((i * 37) % 9) * 1.35;
        const w = 8.5 + ((i * 19) % 5) * 2.2;
        const peak = new THREE.Mesh(new THREE.ConeGeometry(w * 0.65, h, 5), ridgeMat);
        peak.position.set(
          side < 0 ? -42 - (i % 2) * 4 : 48 + (i % 2) * 4,
          -1.8 + h * 0.45,
          -55 + i * 12.2
        );
        peak.rotation.y = i * 0.7;
        this.outsideGroup.add(peak);
        this.horizonRidges.push(peak);
      }
    }

    // 4. Drifting Supernatural Spirit Embers / Mist Fireflies outside both windows
    const emberCount = 56;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      const leftSide = i % 2 === 0;
      emberPos[i * 3] = leftSide ? -6.8 - Math.random() * 18 : 11.2 + Math.random() * 18;
      emberPos[i * 3 + 1] = -0.6 + Math.random() * 7.5;
      emberPos[i * 3 + 2] = -42 + Math.random() * 84;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    this.emberMat = new THREE.PointsMaterial({
      color: 0x9be4ff,
      size: 0.22,
      transparent: true,
      opacity: 0.78,
      fog: false
    });
    this.spiritEmbers = new THREE.Points(emberGeo, this.emberMat);
    this.outsideGroup.add(this.spiritEmbers);

    // 5. Trackside Catenary Poles + Evolving Biome Setpiece Slots (procedural fallback upgraded by Blender GLB!)
    const fallbackPoleMat = new THREE.MeshStandardMaterial({ color: 0x161b26, roughness: 0.8 });
    const fallbackGlowMat = new THREE.MeshBasicMaterial({ color: 0x99d6ff });

    // 10 Catenary/Signal Poles per side (span Z = -42 .. +42, step 8.4)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const holder = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.2, 8), fallbackPoleMat);
        pole.position.y = 1.6;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), fallbackGlowMat);
        orb.position.set(side < 0 ? 0.5 : -0.5, 3.4, 0);
        holder.add(pole, orb);
        holder.position.set(side < 0 ? -8.2 : 12.4, -0.45, -42 + i * 8.4);
        holder.userData = { side };
        this.outsideGroup.add(holder);
        this.catenaryPoles.push(holder);
      }
    }

    // 8 Major Evolving Landscape Setpiece Slots per side (span Z = -48 .. +48, step 12.0)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const slotGrp = new THREE.Group();
        const z = -48 + i * 12.0 + (side > 0 ? 6.0 : 0.0);
        const x = side < 0 ? -13.8 - (i % 3) * 2.8 : 17.8 + (i % 3) * 2.8;
        slotGrp.position.set(x, -0.45, z);
        slotGrp.userData = { side, slotIdx: i, biomeIdx: -1 };
        this.outsideGroup.add(slotGrp);
        this.biomeSlots.push(slotGrp);
      }
    }

    // Load Blender-crafted Outside Scenery Kit (`outside_scenery.glb` — shadows disabled for performance!)
    loadPropModel('outside_scenery', { castShadow: false, receiveShadow: false }).then((kit) => {
      if (!kit) return;
      const names = [
        'Track_CatenaryPole',
        'Biome0_StationArch',
        'Biome0_DeadCypress',
        'Biome1_ViaductPillar',
        'Biome1_SunkenTower',
        'Biome2_ObsidianSpire',
        'Biome2_RibArch',
        'Biome3_AstralClockwork',
        'Biome3_AstralBeacon'
      ];
      for (const name of names) {
        const node = kit.getObjectByName(name);
        if (node) {
          node.position.set(0, 0, 0);
          this.sceneryTemplates.set(name, node);
        }
      }

      // Upgrade all Catenary Poles immediately
      const poleTpl = this.sceneryTemplates.get('Track_CatenaryPole');
      if (poleTpl) {
        for (const holder of this.catenaryPoles) {
          this.disposeGroup(holder);
          holder.clear();
          const clone = poleTpl.clone(true);
          if (holder.userData.side > 0) clone.scale.x = -1;
          holder.add(clone);
        }
      }

      // Populate initial Biome 0 Setpieces
      for (const slotGrp of this.biomeSlots) {
        this.populateBiomeSlot(slotGrp, this.currentBiomeIdx);
      }
    });
  }

  populateBiomeSlot(slotGrp, biomeIdx) {
    const biome = OUTSIDE_BIOMES[biomeIdx % OUTSIDE_BIOMES.length];
    if (!biome || this.sceneryTemplates.size === 0) return;
    const propName = biome.props[slotGrp.userData.slotIdx % biome.props.length];
    const tpl = this.sceneryTemplates.get(propName);
    if (!tpl) return;

    slotGrp.clear();
    const inst = tpl.clone(true);
    const side = slotGrp.userData.side;
    const s = 0.92 + ((slotGrp.userData.slotIdx * 17) % 5) * 0.08;
    inst.scale.set(side > 0 ? -s : s, s, s);
    inst.rotation.y = (((slotGrp.userData.slotIdx * 29) % 7) - 3) * 0.08;
    slotGrp.add(inst);
    slotGrp.userData.biomeIdx = biomeIdx;
  }

  setWagonBiome(wagonNumber) {
    const idx = Math.max(0, (wagonNumber - 1) % OUTSIDE_BIOMES.length);
    this.currentBiomeIdx = idx;
    this.nextBiomeIdx = (idx + 1) % OUTSIDE_BIOMES.length;
    this.biomeTimer = 0;
    this.biomeBlend = 0;
    this._biomeColorsInitialized = false;
  }

  buildConductor() {
    // Living Shadow / 1920s Eldritch Conductor ("O Bilheteiro") matching exact player character height (eyes at Y = 2.22)
    this.conductor = new THREE.Group();
    this.conductor.position.set(-0.42, 0.028, -2.84);
    this.conductor.scale.setScalar(1.64);

    // Subtle warm booth key light so the charcoal wool folds, brass buttons, watch chain & gaunt skull read cleanly
    this.conductorBoothLight = new THREE.PointLight(0xffcb8c, 1.25, 6.2, 1.8);
    this.conductorBoothLight.position.set(-0.25, 2.05, -1.45);
    this.carriageGroup.add(this.conductorBoothLight);
    this.cosmicHaloOuter = null;
    this.cosmicHaloInner = null;
    this.cosmicSoulOrb = null;
    this.conductorShaderUniforms = { uShadowTime: { value: 0 } };
    this.conductorSmokeSprites = [];
    this.conductorDustSprites = [];

    const coatMat = new THREE.MeshStandardMaterial({ color: 0x070609, roughness: 0.97 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0x5c4628, roughness: 0.62, metalness: 0.65 });
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x030205 });

    // Torso / Coat shoulders
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.82, 1.75, 12), coatMat);
    torso.position.y = 0.75;
    torso.scale.set(1.35, 1, 0.72);
    this.conductor.add(torso);

    // Brass lapel buttons
    for (let b = 0; b < 3; b++) {
      const btnL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), brassMat);
      btnL.position.set(-0.22, 0.85 + b * 0.22, 0.48);
      const btnR = btnL.clone();
      btnR.position.x = 0.22;
      this.conductor.add(btnL, btnR);
    }

    // Head Group
    this.conductorHead = new THREE.Group();
    this.conductorHead.position.set(0, 1.92, 0.08);

    const faceShadow = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), shadowMat);
    faceShadow.scale.set(0.92, 1.12, 0.9);
    this.conductorHead.add(faceShadow);

    // Glowing Pale Amber Inscryption-style Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe29a });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a0d08 });

    this.leftEye = new THREE.Group();
    const eyeRingL = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.02, 8, 18), eyeMat);
    const eyeCoreL = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), eyeMat);
    const pupilL = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), pupilMat);
    pupilL.position.z = 0.005;
    this.leftEye.add(eyeRingL, eyeCoreL, pupilL);
    this.leftEye.position.set(-0.135, 0.02, 0.34);

    this.rightEye = this.leftEye.clone();
    this.rightEye.position.set(0.135, 0.02, 0.34);
    this.conductorHead.add(this.leftEye, this.rightEye);

    // Peaked Conductor Cap
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.40, 0.28, 20), coatMat);
    capCrown.position.y = 0.27;
    const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.07, 20), brassMat);
    capBand.position.y = 0.16;
    const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 18, 1, false, -Math.PI * 0.4, Math.PI * 0.8), shadowMat);
    capVisor.position.set(0, 0.13, 0.15);
    capVisor.rotation.x = 0.22;
    const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), brassMat);
    badge.position.set(0, 0.26, 0.41);
    this.conductorHead.add(capCrown, capBand, capVisor, badge);

    this.conductor.add(this.conductorHead);

    // Gloved Hands resting near edge of table + Brass Ticket Puncher in right hand
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1d1922, roughness: 0.7 });
    this.rightHand = new THREE.Group();
    const palmR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), gloveMat);
    palmR.scale.set(1.1, 0.65, 1.35);
    const puncher = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.36), brassMat);
    puncher.position.set(-0.05, 0.06, 0.15);
    this.rightHand.add(palmR, puncher);
    this.rightHand.position.set(-0.60, 0.44, 0.64);
    this.conductor.add(this.rightHand);

    this.leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), gloveMat);
    this.leftHand.scale.set(1.1, 0.65, 1.35);
    this.leftHand.position.set(0.60, 0.50, 0.62);
    this.conductor.add(this.leftHand);

    this.carriageGroup.add(this.conductor);

    // Upgrade O Bilheteiro with detailed Blender Shadow-Memory GLB + GLSL Smoke Dissolve
    loadPropModel('conductor', { castShadow: false, receiveShadow: false }).then((model) => {
      if (!model || !this.conductor) return;
      this.disposeGroup(this.conductor);
      this.conductor.clear();

      this.applyConductorShadowMaterials(model);

      model.traverse((child) => {
        if (child.isMesh) {
          child.userData = {
            ...(child.userData || {}),
            type: 'interactable',
            interactId: 'conductor',
            label: 'O Bilheteiro'
          };
          this.exploreRaycastTargets.push(child);
        }
      });
      this.conductor.add(model);
      this.buildConductorShadowMist();

      const headNode = model.getObjectByName('Head_Root');
      if (headNode) this.conductorHead = headNode;

      this.cosmicHaloOuter = model.getObjectByName('CosmicHalo_Outer') || null;
      this.cosmicHaloInner = model.getObjectByName('CosmicHalo_Inner') || null;
      this.cosmicSoulOrb = model.getObjectByName('CosmicSoulOrb') || null;

      const rightHandNode = model.getObjectByName('RightHand_Root');
      if (rightHandNode) this.rightHand = rightHandNode;

      const leftHandNode = model.getObjectByName('LeftHand_Root');
      if (leftHandNode) this.leftHand = leftHandNode;
    });
  }

  applyConductorShadowMaterials(model) {
    const uniforms = this.conductorShaderUniforms;
    const processedMats = new Map();

    model.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const isShroudMesh = obj.name.includes('Ghost_ShadowShroud');
      obj.renderOrder = isShroudMesh ? 2 : 1;

      const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = srcMats.map((srcMat) => {
        if (!srcMat) return srcMat;
        const mName = srcMat.name || '';
        const isEyeOrEmber =
          mName.includes('BoneEye') ||
          mName.includes('AmberEye') ||
          mName.includes('AmberIris') ||
          mName.includes('FadingEmber') ||
          mName.includes('DimEmber');
        const isPaleCorona = mName.includes('Eclipse_PaleCorona');
        const isClockRelic = mName.includes('ClockRelic');
        const isFaceShadow = mName.includes('Abyssal_FaceShadow');
        const isForearmSmoke = mName.includes('Forearm_GhostSmoke');
        const isShroud = isShroudMesh || mName.includes('ShadowShroud') || mName.includes('AshWisp');
        const variant = isShroud ? 'shroud' : isFaceShadow ? 'faceshadow' : isForearmSmoke ? 'forearmsmoke' : 'body';
        const cacheKey = `${srcMat.uuid}_${variant}`;

        if (processedMats.has(cacheKey)) {
          return processedMats.get(cacheKey);
        }

        const mat = srcMat.clone();
        mat.userData = { ...(mat.userData || {}), shared: false };

        if (isEyeOrEmber) {
          if (mName.includes('BoneEye')) {
            mat.toneMapped = false;
          }
          processedMats.set(cacheKey, mat);
          return mat;
        }

        if (isPaleCorona) {
          mat.transparent = true;
          mat.depthWrite = false;
          processedMats.set(cacheKey, mat);
          return mat;
        }

        if (isFaceShadow) {
          mat.color.setHex(0x000000);
          mat.roughness = 1.0;
          mat.transparent = false;
          mat.depthWrite = true;
          processedMats.set(cacheKey, mat);
          return mat;
        }

        if (isForearmSmoke) {
          mat.transparent = true;
          mat.depthWrite = false;
          mat.opacity = 0.18;
          mat.side = THREE.DoubleSide;
          processedMats.set(cacheKey, mat);
          return mat;
        }

        if (isClockRelic) {
          mat.transparent = true;
          mat.depthWrite = false;
          mat.opacity = 0.48;
          processedMats.set(cacheKey, mat);
          return mat;
        }

        if (isShroud) {
          mat.transparent = true;
          mat.depthWrite = false;
          mat.side = THREE.DoubleSide;
        } else {
          mat.transparent = false;
          mat.depthWrite = true;
        }

        mat.customProgramCacheKey = () => (isShroud ? 'conductor_shroud_v4' : 'conductor_shadow_body_v4');
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.uShadowTime = uniforms.uShadowTime;
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
              uniform float uShadowTime;
              varying vec3 vShadowLocalPos;`
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              vShadowLocalPos = position;
              float lowerWaver = clamp((-0.25 - transformed.y) / 0.75, 0.0, 1.0);
              transformed.x += sin(transformed.y * 4.2 + uShadowTime * 1.25 + transformed.z * 3.0) * (0.001 + 0.018 * lowerWaver);
              transformed.z += cos(transformed.y * 3.6 - uShadowTime * 1.05 + transformed.x * 3.0) * (0.001 + 0.014 * lowerWaver);`
            );

          if (isShroud) {
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                uniform float uShadowTime;
                varying vec3 vShadowLocalPos;`
              )
              .replace(
                '#include <dithering_fragment>',
                `#include <dithering_fragment>
                float sw1 = sin(vShadowLocalPos.x * 8.5 + uShadowTime * 1.15 + sin(vShadowLocalPos.y * 5.2 - uShadowTime * 0.8));
                float sw2 = cos(vShadowLocalPos.z * 9.5 - uShadowTime * 0.9 + vShadowLocalPos.y * 6.0);
                float smokeWave = 0.5 + 0.28 * sw1 + 0.22 * sw2;
                float verticalFade = smoothstep(-0.74, 0.50, vShadowLocalPos.y + (smokeWave - 0.5) * 0.38);
                gl_FragColor.rgb *= 0.22;
                gl_FragColor.a *= verticalFade * (0.52 + 0.48 * smokeWave);
                if (gl_FragColor.a < 0.012) discard;`
              );
          } else {
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                uniform float uShadowTime;
                varying vec3 vShadowLocalPos;`
              )
              .replace(
                '#include <dithering_fragment>',
                `#include <dithering_fragment>
                float rimFade = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.1);
                float memDrift = 0.92 + 0.08 * sin(vShadowLocalPos.y * 4.2 - uShadowTime * 1.1 + vShadowLocalPos.x * 2.8);
                gl_FragColor.rgb = gl_FragColor.rgb * (0.96 - rimFade * 0.14) * memDrift + vec3(0.035, 0.025, 0.015) * rimFade;`
              );
          }
        };

        processedMats.set(cacheKey, mat);
        return mat;
      });

      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });
  }

  buildConductorShadowMist() {
    this.conductorSmokeSprites.length = 0;
    this.conductorDustSprites.length = 0;

    if (!this._shadowPuffTex) {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
      g.addColorStop(0.0, 'rgba(6, 5, 8, 0.68)');
      g.addColorStop(0.45, 'rgba(10, 8, 12, 0.30)');
      g.addColorStop(1.0, 'rgba(10, 8, 12, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      this._shadowPuffTex = new THREE.CanvasTexture(c);
      this._shadowPuffTex.userData = { cached: true };
    }

    if (!this._memoryDustTex) {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 32;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
      g.addColorStop(0.0, 'rgba(186, 154, 108, 0.62)');
      g.addColorStop(0.5, 'rgba(132, 104, 72, 0.22)');
      g.addColorStop(1.0, 'rgba(90, 70, 48, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 32, 32);
      this._memoryDustTex = new THREE.CanvasTexture(c);
      this._memoryDustTex.userData = { cached: true };
    }

    const mistGroup = new THREE.Group();
    this.conductor.add(mistGroup);

    // 10 Subtle Shadow-Smoke Wisps strictly BEHIND his shoulders & lower hem (never obscuring his chest/buttons!)
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this._shadowPuffTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.22
      });
      const sp = new THREE.Sprite(mat);
      sp.renderOrder = 3;
      const lowerBias = i < 6;
      const baseX = (Math.random() - 0.5) * (lowerBias ? 0.55 : 0.90);
      const baseY = lowerBias ? -0.65 + Math.random() * 0.45 : 0.45 + Math.random() * 0.70;
      const baseZ = -0.24 + (Math.random() - 0.5) * 0.14;
      const scale = lowerBias ? 0.42 + Math.random() * 0.25 : 0.34 + Math.random() * 0.22;
      sp.position.set(baseX, baseY, baseZ);
      sp.scale.set(scale, scale, 1);
      sp.userData = {
        baseX,
        baseY,
        baseZ,
        baseScale: scale,
        phase: Math.random() * Math.PI * 2,
        speed: 0.40 + Math.random() * 0.32,
        maxAlpha: lowerBias ? 0.26 : 0.16
      };
      mistGroup.add(sp);
      this.conductorSmokeSprites.push(sp);
    }

    // 14 Faint Sepia-Ash Motes drifting slowly like dust off a century-old forgotten memory
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this._memoryDustTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.24
      });
      const sp = new THREE.Sprite(mat);
      sp.renderOrder = 4;
      const baseX = (Math.random() - 0.5) * 1.45;
      const baseY = -0.35 + Math.random() * 2.35;
      const baseZ = (Math.random() - 0.5) * 0.55 + 0.12;
      const scale = 0.032 + Math.random() * 0.028;
      sp.position.set(baseX, baseY, baseZ);
      sp.scale.set(scale, scale, 1);
      sp.userData = {
        baseX,
        baseY,
        baseZ,
        phase: Math.random() * Math.PI * 2,
        speed: 0.28 + Math.random() * 0.25
      };
      mistGroup.add(sp);
      this.conductorDustSprites.push(sp);
    }
  }

  buildTableProps() {
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe0b864,
      roughness: 0.22,
      metalness: 0.88
    });

    // 1. Interactive 3D Brass Service Bell (Click to start combat, like Inscryption's bell!)
    this.serviceBell = new THREE.Group();
    this.serviceBell.position.set(3.68, 0.01, 0.22);
    const bellBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.40, 0.07, 24),
      new THREE.MeshStandardMaterial({ color: 0x1b1110, roughness: 0.5, metalness: 0.4 })
    );
    bellBase.position.y = 0.035;
    const bellDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
      brassMat
    );
    bellDome.position.y = 0.06;
    bellDome.castShadow = true;
    this.bellPlunger = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), brassMat);
    this.bellPlunger.position.y = 0.40;
    this.bellPlungerRestY = 0.40;
    this.serviceBell.add(bellBase, bellDome, this.bellPlunger);
    this.serviceBell.traverse((child) => {
      if (child.isMesh) child.userData = { type: 'serviceBell' };
    });
    this.carriageGroup.add(this.serviceBell);
    this.exploreRaycastTargets.push(this.serviceBell);
    this.rebuildBoardRaycastTargets();

    // Upgrade Service Bell with Blender GLB model when available
    loadPropModel('service_bell', { castShadow: true, receiveShadow: true }).then((model) => {
      if (!model || !this.serviceBell) return;
      this.disposeGroup(this.serviceBell);
      this.serviceBell.clear();
      model.traverse((child) => {
        if (child.isMesh) child.userData = { type: 'serviceBell' };
      });
      this.serviceBell.add(model);
      const plunger = model.getObjectByName('Bell_Plunger');
      if (plunger) {
        this.bellPlunger = plunger;
        this.bellPlungerRestY = plunger.position.y;
      }
      this.rebuildBoardRaycastTargets();
    });

    // 2. Physical Soul Ticket on right front of table (dynamically updates punched holes!)
    this.ticketCanvas = document.createElement('canvas');
    this.ticketCanvas.width = 256;
    this.ticketCanvas.height = 128;
    this.ticketTexture = new THREE.CanvasTexture(this.ticketCanvas);
    this.ticketTexture.colorSpace = THREE.SRGBColorSpace;
    this.ticketTexture.generateMipmaps = false;
    this.ticketTexture.minFilter = THREE.LinearFilter;
    const ticketGeo = new THREE.BoxGeometry(0.88, 0.025, 0.50);
    const ticketMat = new THREE.MeshStandardMaterial({
      map: this.ticketTexture,
      roughness: 0.45,
      metalness: 0.2
    });
    this.ticketMesh = new THREE.Mesh(ticketGeo, ticketMat);
    this.ticketMesh.position.set(3.66, 0.02, 1.22);
    this.ticketMesh.rotation.y = -0.16;
    this.ticketMesh.receiveShadow = true;
    this.carriageGroup.add(this.ticketMesh);
    this.updateTicketVisual(4, 4);

    // 3. Brass Obol Coins Group
    this.coinStackGroup = new THREE.Group();
    this.coinStackGroup.position.set(3.68, 0.01, -0.76);
    this.carriageGroup.add(this.coinStackGroup);
    this.updateObolsVisual(8);
  }

  updateTicketVisual(remaining, max = 4) {
    const ctx = this.ticketCanvas.getContext('2d');
    ctx.fillStyle = '#e7d3a8';
    ctx.fillRect(0, 0, 256, 128);

    ctx.strokeStyle = '#7a5426';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 112);

    ctx.fillStyle = '#2d1812';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('BILHETE DA ALMA', 128, 36);

    ctx.font = '13px monospace';
    ctx.fillStyle = '#5c3b28';
    ctx.fillText('EXPRESSO DO ALÉM · Nº 1924', 128, 56);

    // Draw 4 stamp circles: gold intact vs dark punched hole
    const used = max - remaining;
    for (let i = 0; i < max; i++) {
      const cx = 52 + i * 50;
      const cy = 90;
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      if (i < used) {
        ctx.fillStyle = '#14080a';
        ctx.fill();
        ctx.strokeStyle = '#a83242';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#d4af63';
        ctx.fill();
        ctx.strokeStyle = '#6e4e1e';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    this.ticketTexture.needsUpdate = true;
  }

  updateObolsVisual(count) {
    const visible = Math.min(20, Math.max(0, count));
    if (this.lastObolsCount === visible) return;
    this.lastObolsCount = visible;

    while (this.coinStackGroup.children.length) {
      this.coinStackGroup.remove(this.coinStackGroup.children[0]);
    }
    for (let i = 0; i < visible; i++) {
      const stackIdx = Math.floor(i / 7);
      const heightIdx = i % 7;
      const coin = new THREE.Mesh(this.sharedCoinGeo, this.sharedCoinMat);
      coin.position.set(
        (stackIdx - 1) * 0.34 + ((i * 37) % 7 - 3) * 0.008,
        0.02 + heightIdx * 0.038,
        (stackIdx % 2) * 0.18
      );
      coin.castShadow = true;
      this.coinStackGroup.add(coin);
    }
  }

  triggerBellPress() {
    if (!this.bellPlunger) return;
    const restY = this.bellPlungerRestY ?? 0.40;
    this.bellPlunger.position.y = restY - 0.07;
    setTimeout(() => {
      if (this.bellPlunger) this.bellPlunger.position.y = restY;
    }, 180);
  }

  setConductorDreadLevel(level) {
    this.conductorDreadLevel = Math.max(0, Math.min(1, Number(level) || 0));
  }

  triggerConductorPunch() {
    this.conductorPunchAnim = 1.0;
    this.shakeIntensity = 0.14;
    this.lampDipDuration = 0.75;
    this.lampDipTimer = 0.75;
    this.lampDipStrength = 0.28;
  }

  triggerConductorSpeak(duration = 0.55, strength = 0.24) {
    this.conductorNod = 1.0;
    this.lampDipDuration = duration;
    this.lampDipTimer = duration;
    this.lampDipStrength = strength;
  }

  triggerConductorNod() {
    this.triggerConductorSpeak(0.50, 0.22);
  }

  createPlaqueTexture(def, tier, sigilId, forceRebuild = false) {
    const cacheKey = `card2d_${def.id}_${tier}_${sigilId || 'none'}`;
    if (!forceRebuild && this.plaqueTextureCache.has(cacheKey)) {
      return this.plaqueTextureCache.get(cacheKey);
    }

    const oldTexture = this.plaqueTextureCache.get(cacheKey);
    const canvas = renderInscryptionCardCanvas(def, tier, sigilId, {
      width: 420,
      height: 560
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData = { cached: true };
    this.plaqueTextureCache.set(cacheKey, tex);

    // Explicitly release previous GPU texture to prevent VRAM leaks on async .webp reload
    if (oldTexture && oldTexture !== tex) {
      oldTexture.dispose();
    }
    return tex;
  }

  refreshPlaqueTexturesForRelic(relicId) {
    if (!relicId) return;
    const def = RELICS[relicId];
    if (!def) return;

    this.liveCardVfx.refreshBaseForRelic(relicId);

    // Invalidate & dispose any cached textures for this relicId that aren't currently bound
    const prefix = `card2d_${relicId}_`;
    const activeKeys = new Set();

    for (const [, grp] of this.relicMeshes) {
      const ud = grp.userData;
      if (ud.relicId !== relicId || !ud.topMat) continue;
      if (ud.topMat.map?.userData?.riveOwned || ud.topMat.map?.userData?.liveVfxOwned) continue;

      const key = `card2d_${ud.relicId}_${ud.tier}_${ud.sigil || 'none'}`;
      activeKeys.add(key);
      const freshTex = this.createPlaqueTexture(def, ud.tier, ud.sigil, true);
      ud.topMat.map = freshTex;
      ud.topMat.needsUpdate = true;
    }

    for (const [key, oldTex] of [...this.plaqueTextureCache.entries()]) {
      if (key.startsWith(prefix) && !activeKeys.has(key)) {
        if (oldTex) oldTex.dispose();
        this.plaqueTextureCache.delete(key);
      }
    }
  }

  getSharedCardGeos(size) {
    if (this.sharedCardGeos.has(size)) {
      return this.sharedCardGeos.get(size);
    }
    const width = size * SLOT_W - 0.04;
    const depth = SLOT_D - 0.04;
    const cardThickness = 0.026;
    const barW = width - 0.10;

    const baseGeo = new THREE.BoxGeometry(width, cardThickness, depth);
    const cdTrackGeo = new THREE.BoxGeometry(barW, 0.012, 0.055);
    const cdFillGeo = new THREE.BoxGeometry(barW, 0.016, 0.042);
    const iceGeo = new THREE.BoxGeometry(width + 0.03, 0.06, depth + 0.03);
    const selGeo = new THREE.BoxGeometry(width + 0.07, 0.014, depth + 0.07);

    for (const g of [baseGeo, cdTrackGeo, cdFillGeo, iceGeo, selGeo]) {
      g.userData = { shared: true };
    }
    const entry = { baseGeo, cdTrackGeo, cdFillGeo, iceGeo, selGeo, width, depth, cardThickness, barW };
    this.sharedCardGeos.set(size, entry);
    return entry;
  }

  syncBoards(playerBoard, enemyBoardEntries, selectedUid = null) {
    // Stop any in-flight GSAP card animations & detach Rive / Live VFX textures cleanly
    killAllCardAnimations();
    this.riveCards.disposeAll();
    this.liveCardVfx.disposeAll();

    // Clear and dispose existing relic meshes cleanly
    for (const [, grp] of this.relicMeshes) {
      this.carriageGroup.remove(grp);
      this.disposeGroup(grp);
    }
    this.relicMeshes.clear();

    // Compute active Synergy 3+ tags per side using DISTINCT relic IDs (matches computeBoardSynergies)
    const countTagSynergy3 = (entries, isEnemy = false) => {
      const idsByTag = new Map();
      for (const entry of entries || []) {
        const id = isEnemy ? entry.id : entry.instance?.id;
        const tag = RELICS[id]?.tag;
        if (!tag) continue;
        if (!idsByTag.has(tag)) idsByTag.set(tag, new Set());
        idsByTag.get(tag).add(id);
      }
      const glowTags = new Set();
      for (const [tag, idSet] of idsByTag) {
        if (idSet.size >= 3) glowTags.add(tag);
      }
      return glowTags;
    };

    const playerSynergy3 = countTagSynergy3(playerBoard, false);
    const enemySynergy3 = countTagSynergy3(enemyBoardEntries, true);

    // Build Player Relics
    for (const entry of playerBoard) {
      const inst = entry.instance;
      const hasSynergy3 = playerSynergy3.has(RELICS[inst.id]?.tag);
      const mesh = this.createRelicGroup(inst.uid, inst.id, inst.tier, inst.sigil, entry.slot, 'player', inst.uid === selectedUid, hasSynergy3);
      this.carriageGroup.add(mesh);
      this.relicMeshes.set(inst.uid, mesh);
    }

    // Build Enemy Relics (when previewing or fighting passenger)
    if (enemyBoardEntries) {
      for (const entry of enemyBoardEntries) {
        const uid = entry.uid || `enemy_${entry.slot}_${entry.id}`;
        const hasSynergy3 = enemySynergy3.has(RELICS[entry.id]?.tag);
        const mesh = this.createRelicGroup(uid, entry.id, entry.tier || 0, entry.sigil || null, entry.slot, 'enemy', false, hasSynergy3);
        this.carriageGroup.add(mesh);
        this.relicMeshes.set(uid, mesh);
      }
    }

    this.rebuildBoardRaycastTargets();
  }

  createRelicGroup(uid, relicId, tier, sigil, slot, side, isSelected, hasSynergy3 = false) {
    const def = RELICS[relicId];
    const { baseGeo, cdTrackGeo, cdFillGeo, iceGeo, selGeo, depth, cardThickness, barW } = this.getSharedCardGeos(def.size);
    const zPos = side === 'player' ? PLAYER_Z : ENEMY_Z;
    const xPos = this.slotCenterX(slot, def.size);

    const root = new THREE.Group();
    root.position.set(xPos, 0.035, zPos);

    // Flat 2D Card Stock Edges + Inscryption Parchment Face on Top
    const tierEdgeColors = [0x4a2c18, 0x6e7f91, 0xb88928];
    const isResonant = hasSigilResonance(def, sigil);
    const hasEdgeGlow = !isSelected && (isResonant || hasSynergy3);
    const edgeGlowColor = isSelected
      ? 0x4a320c
      : (hasEdgeGlow ? new THREE.Color(def.accent || '#f5d88c') : 0x000000);

    const sideMat = new THREE.MeshStandardMaterial({
      color: tierEdgeColors[tier] || tierEdgeColors[0],
      roughness: 0.72,
      metalness: 0.15,
      emissive: edgeGlowColor,
      emissiveIntensity: isSelected ? 1.0 : (hasEdgeGlow ? 0.55 : 0.0)
    });

    const plaqueTex = this.createPlaqueTexture(def, tier, sigil);
    const topMat = new THREE.MeshStandardMaterial({
      map: plaqueTex,
      roughness: 0.62,
      metalness: 0.06
    });

    const baseMesh = new THREE.Mesh(
      baseGeo,
      [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
    );
    baseMesh.position.y = cardThickness * 0.5;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    root.add(baseMesh);

    // Slim 2D Card Cooldown Track & Fill Bar along front edge of card
    const cdTrack = new THREE.Mesh(cdTrackGeo, this.sharedCdTrackMat);
    const barZ = side === 'player' ? depth * 0.5 - 0.038 : -depth * 0.5 + 0.038;
    cdTrack.position.set(0, cardThickness + 0.007, barZ);
    root.add(cdTrack);

    const cdFillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(def.accent) });
    const cdFill = new THREE.Mesh(cdFillGeo, cdFillMat);
    cdFill.position.set(-barW * 0.5, cardThickness + 0.009, barZ);
    cdFill.scale.x = 0.001;
    root.add(cdFill);

    // Flat Translucent Frost Sheet over the 2D Card (visible when Frozen!)
    const iceBlock = new THREE.Mesh(iceGeo, this.sharedIceMat);
    iceBlock.position.y = 0.035;
    iceBlock.visible = false;
    root.add(iceBlock);

    // Selection Halo Outline under the 2D Card
    if (isSelected) {
      const selOutline = new THREE.Mesh(selGeo, this.sharedSelOutlineMat);
      selOutline.position.y = 0.006;
      root.add(selOutline);
      root.position.y = 0.11;
    }

    root.userData = {
      type: 'relic',
      uid,
      relicId,
      tier,
      sigil,
      side,
      slot,
      size: def.size,
      barW,
      baseMesh,
      sideMat,
      topMat,
      hasEdgeGlow,
      cdFill,
      cdFillMat,
      iceBlock,
      baseX: xPos,
      baseY: isSelected ? 0.11 : 0.035,
      baseZ: zPos,
      hopTimer: 0,
      isAnimating: false,
      defaultAccent: new THREE.Color(def.accent)
    };

    // Attach built-in live procedural VFX (e.g. Isqueiro de Latão flame) if available
    this.liveCardVfx.attachToCardMaterial(uid, relicId, tier, sigil, topMat);

    // Upgrade card face to live Rive CanvasTexture if registered in ./animations/cards/manifest.json
    // Release procedural LiveCardVfx texture from VRAM once Rive takes over.
    this.riveCards.attachToCardMaterial(
      uid,
      relicId,
      topMat,
      {
        tier,
        hover: false,
        frozen: false,
        haste: false
      },
      () => this.liveCardVfx.detach(uid)
    );

    baseMesh.userData = { type: 'relicChild', parentGroup: root };
    return root;
  }

  _updateRelicCombatItem(item) {
    const grp = this.relicMeshes.get(item.uid);
    if (!grp) return;
    const ud = grp.userData;
    const pct = Math.max(0.001, Math.min(1, item.progress / item.cooldown));
    ud.cdFill.scale.x = pct;
    ud.cdFill.position.x = -ud.barW * 0.5 + (ud.barW * pct) * 0.5;

    if (item.freezeTimer > 0) {
      ud.iceBlock.visible = true;
      ud.cdFillMat.color.setHex(0x6fd6ff);
    } else {
      ud.iceBlock.visible = false;
      if (item.hasteTimer > 0) {
        ud.cdFillMat.color.setHex(0xffe066);
      } else {
        ud.cdFillMat.color.copy(ud.defaultAccent);
      }
    }

    this.riveCards.setInput(item.uid, 'frozen', item.freezeTimer > 0);
    this.riveCards.setInput(item.uid, 'haste', item.hasteTimer > 0);
    this.liveCardVfx.setState(item.uid, 'frozen', item.freezeTimer > 0);
    this.liveCardVfx.setState(item.uid, 'haste', item.hasteTimer > 0);
  }

  updateCombatVisuals(combatEngine) {
    if (!combatEngine) return;
    for (const item of combatEngine.player.items) {
      this._updateRelicCombatItem(item);
    }
    for (const item of combatEngine.enemy.items) {
      this._updateRelicCombatItem(item);
    }
  }

  getSharedVfxMaterial(colorHex = '#ff8c42') {
    const key = String(colorHex).toLowerCase();
    if (this.sharedVfxMatCache.has(key)) {
      return this.sharedVfxMatCache.get(key);
    }
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex) });
    mat.userData = { shared: true };
    this.sharedVfxMatCache.set(key, mat);
    return mat;
  }

  spawnCardSparkBurst(worldPos, colorHex = '#ff8c42', count = 10) {
    const mat = this.getSharedVfxMaterial(colorHex);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sharedSparkGeo, mat);
      mesh.position.set(
        worldPos.x + (Math.random() - 0.5) * 0.36,
        worldPos.y + 0.12 + Math.random() * 0.14,
        worldPos.z + (Math.random() - 0.5) * 0.36
      );
      this.carriageGroup.add(mesh);
      this.cardSparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 1.15,
        vy: 0.95 + Math.random() * 1.35,
        vz: (Math.random() - 0.5) * 1.15,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.35
      });
    }
  }

  animateRelicActivation(uid, targetSide, colorHex = '#ffd166', timeScale = 1.0) {
    const grp = this.relicMeshes.get(uid);
    if (!grp) return;

    // Fire Rive & built-in Live VFX 'attack' trigger
    this.riveCards.trigger(uid, 'attack');
    this.liveCardVfx.trigger(uid, 'attack');

    // Launch glowing arc orb + 3D ember burst toward target side
    const spawnOrb = () => {
      const start = grp.position.clone().add(new THREE.Vector3(0, 0.35, 0));
      const endZ = targetSide === 'enemy' ? ENEMY_Z - 0.25 : PLAYER_Z + 0.25;
      const end = new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.35, endZ);

      const orbMat = this.getSharedVfxMaterial(colorHex);
      const orb = new THREE.Mesh(this.sharedOrbGeo, orbMat);
      orb.position.copy(start);
      this.carriageGroup.add(orb);
      this.projectiles.push({ mesh: orb, start, end, t: 0, speed: 3.6 * Math.max(1, timeScale) });

      const def = RELICS[grp.userData?.relicId];
      if (def?.tag === 'Chama' || def?.tag === 'Tempo' || def?.tag === 'Miasma' || def?.tag === 'Armadura' || def?.tag === 'Oculto' || def?.tag === 'Relíquia') {
        this.spawnCardSparkBurst(grp.position, colorHex, 12);
      }
    };

    playCardAttackAnimation(grp, targetSide, {
      onImpact: spawnOrb,
      timeScale
    });
  }

  animateRelicHit(uid, intensity = 1.0) {
    const grp = this.relicMeshes.get(uid);
    if (!grp) return;
    this.riveCards.trigger(uid, 'hit');
    playCardHitAnimation(grp, intensity);
  }

  triggerImpactShake(heavy = false) {
    this.shakeIntensity = Math.max(this.shakeIntensity, heavy ? 0.11 : 0.05);
  }

  projectToScreen(worldPos) {
    const v = this._tmpVecC.copy(worldPos).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight
    };
  }

  getRelicScreenPos(uid, fallbackSide = 'enemy') {
    const grp = this.relicMeshes.get(uid);
    if (grp) {
      grp.getWorldPosition(this._tmpVecA);
      this._tmpVecA.y += 0.55;
      return this.projectToScreen(this._tmpVecA);
    }
    const z = fallbackSide === 'enemy' ? ENEMY_Z : PLAYER_Z;
    return this.projectToScreen(this._tmpVecA.set(0, 0.6, z));
  }

  getSideScreenPos(side) {
    const z = side === 'enemy' ? ENEMY_Z - 0.3 : PLAYER_Z + 0.3;
    return this.projectToScreen(this._tmpVecA.set(-0.2 + (Math.random() - 0.5) * 0.8, 0.75, z));
  }

  setPlacementPreview(size, adjacencyMode = null, positionalMode = null) {
    this.selectedPreviewSize = size || 0;
    this.selectedAdjacencyMode = adjacencyMode || null;
    this.selectedPositionalMode = positionalMode || null;
    this.refreshSlotHighlights();
  }

  refreshSlotHighlights() {
    for (let i = 0; i < BOARD_SLOTS; i++) {
      const slotMesh = this.playerSlotMeshes[i];
      if (!slotMesh) continue;
      slotMesh.material.emissive.setHex(0x000000);
      slotMesh.material.color.setHex(0x261116);
    }
    // Highlight preferred Edge or Center slots whenever a positional card is selected
    if (this.selectedPreviewSize > 0 && !this.inCombat && this.selectedPositionalMode) {
      for (let i = 0; i < BOARD_SLOTS; i++) {
        const slotMesh = this.playerSlotMeshes[i];
        if (!slotMesh) continue;
        if (this.selectedPositionalMode === 'edge' && (i === 0 || i === BOARD_SLOTS - 1)) {
          slotMesh.material.emissive.setHex(0x5e4110);
        } else if (this.selectedPositionalMode === 'center' && i > 0 && i < BOARD_SLOTS - 1) {
          slotMesh.material.emissive.setHex(0x1f523b);
        }
      }
    }
    if (this.hoveredSlot !== null && this.selectedPreviewSize > 0 && !this.inCombat) {
      const fits = this.hoveredSlot + this.selectedPreviewSize <= BOARD_SLOTS;
      const isPreferredPos =
        (this.selectedPositionalMode === 'edge' && (this.hoveredSlot === 0 || this.hoveredSlot + this.selectedPreviewSize >= BOARD_SLOTS)) ||
        (this.selectedPositionalMode === 'center' && this.hoveredSlot > 0 && this.hoveredSlot + this.selectedPreviewSize < BOARD_SLOTS);
      for (let k = 0; k < this.selectedPreviewSize; k++) {
        const idx = this.hoveredSlot + k;
        if (idx < BOARD_SLOTS && this.playerSlotMeshes[idx]) {
          const hex = !fits ? 0x6e1b26 : (isPreferredPos ? 0x9e741c : 0x2d5a27);
          this.playerSlotMeshes[idx].material.emissive.setHex(hex);
        }
      }
      // Subtle golden adjacency preview on immediate neighbor slots when placing combo relics
      if (fits && this.selectedAdjacencyMode) {
        const leftIdx = this.hoveredSlot - 1;
        const rightIdx = this.hoveredSlot + this.selectedPreviewSize;
        if (this.selectedAdjacencyMode === 'both' && leftIdx >= 0 && this.playerSlotMeshes[leftIdx]) {
          this.playerSlotMeshes[leftIdx].material.emissive.setHex(0x6b5114);
        }
        if ((this.selectedAdjacencyMode === 'both' || this.selectedAdjacencyMode === 'right') && rightIdx < BOARD_SLOTS && this.playerSlotMeshes[rightIdx]) {
          this.playerSlotMeshes[rightIdx].material.emissive.setHex(0x6b5114);
        }
      }
    } else if (this.hoveredSlot !== null && !this.inCombat && this.playerSlotMeshes[this.hoveredSlot]) {
      this.playerSlotMeshes[this.hoveredSlot].material.emissive.setHex(0x2c2015);
    }
  }

  requestCanvasPointerLock() {
    const dom = this.renderer?.domElement;
    if (dom && document.pointerLockElement !== dom) {
      try {
        const res = dom.requestPointerLock?.();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore browser pointer lock restrictions gracefully
      }
    }
  }

  setExploring(active, opts = {}) {
    if (this.exploring === active) return;

    // Capture current camera pose for a silky-smooth transition (no teleport cut!)
    this.camTransFromPos.copy(this.camera.position);
    this.camTransFromQuat.copy(this.camera.quaternion);
    this.camTransition = 1.0;

    this.exploring = active;
    if (!opts.preserveKeys) {
      this.resetMoveKeys();
    }
    this.velX = 0;
    this.velZ = 0;
    this.turnVel = 0;
    this.isDraggingLook = false;
    this.holdingLookRightKey = false;

    if (active) {
      this.hoveredSlot = null;
      this.hoveredRelicData = null;
      this.refreshSlotHighlights();
      this.doorOpenTarget = 1;
      // Start aligned directly with the wide Z=3.20 open doorway so W walks straight into the Corridor!
      this.fpPos.set(3.75, 2.22, 3.20);
      this.targetYaw = -Math.PI * 0.5;
      this.targetPitch = -0.02;
      this.fpYaw = -Math.PI * 0.5;
      this.fpPitch = -0.02;
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
      if (opts.lockPointer) {
        this.requestCanvasPointerLock();
      }
    } else {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.rightPeekBlend = 0;
      this.doorOpenTarget = 0;
      this.hoveredInteractable = null;
      if (this.callbacks.onHoverInteractable) {
        this.callbacks.onHoverInteractable(null);
      }
      if (this.callbacks.onRightPeekChange) {
        this.callbacks.onRightPeekChange(false);
      }
      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
    }
  }

  setSafeOpened(opened) {
    this.safeOpened = Boolean(opened);
  }

  toggleGramophoneSpin() {
    this.gramophoneSpinning = !this.gramophoneSpinning;
    return this.gramophoneSpinning;
  }

  resetMoveKeys() {
    for (const k of Object.keys(this.moveKeys)) {
      this.moveKeys[k] = false;
    }
  }

  setMoveKey(code, pressed) {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        this.moveKeys.forward = pressed;
        return true;
      case 'KeyS':
      case 'ArrowDown':
        this.moveKeys.backward = pressed;
        return true;
      case 'KeyA':
        this.moveKeys.left = pressed;
        return true;
      case 'KeyD':
        this.moveKeys.right = pressed;
        return true;
      case 'ArrowLeft':
      case 'KeyQ':
        this.moveKeys.turnLeft = pressed;
        return true;
      case 'ArrowRight':
      case 'KeyE':
        this.moveKeys.turnRight = pressed;
        return true;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.moveKeys.sprint = pressed;
        return true;
      default:
        return false;
    }
  }

  isPointWalkable(x, z) {
    // 1. Cabin rear aisle behind table (left & center)
    const inCabinAisle = x >= -4.60 && x <= 2.30 && z >= 2.68 && z <= 4.12;
    // 2. Generous Cabin foyer in front of Compartment XIII Door
    const inCabinFoyer = x >= 2.10 && x <= 5.28 && z >= 2.25 && z <= 4.78;
    // 2B. Side passage around the right end of the table + open booth walkway beside O Bilheteiro!
    const inTableSidePass = x >= 4.46 && x <= 5.16 && z >= -2.55 && z <= 2.45;
    const inBoothPass = x >= 0.72 && x <= 5.16 && z >= -2.62 && z <= -2.14;
    // 3. Wide Compartment XIII Doorway threshold (Z = 2.05..4.35 physical opening -> 2.38..4.02 walkable!)
    const inDoorway = x >= 4.75 && x <= 6.85 && z >= 2.38 && z <= 4.02;
    // 4. Longitudinal Train Side Corridor
    let inCorridor = x >= 6.45 && x <= 9.00 && z >= -14.65 && z <= 14.65;
    if (inCorridor) {
      // Push out from Mechanical Brass Safe pedestal (X ~ 6.38, Z ~ 6.40)
      if (x < 7.08 && z > 5.76 && z < 7.04) inCorridor = false;
      // Push out from Gramophone Console Table (X ~ 8.95, Z ~ -6.00)
      if (x > 8.20 && z > -6.92 && z < -5.08) inCorridor = false;
    }
    return inCabinAisle || inCabinFoyer || inTableSidePass || inBoothPass || inDoorway || inCorridor;
  }

  resolveWalkableMove(dx, dz, dt = 0.016) {
    const curX = this.fpPos.x;
    const curZ = this.fpPos.z;
    let nextX = curX;
    let nextZ = curZ;

    if (this.isPointWalkable(curX + dx, curZ + dz)) {
      nextX = curX + dx;
      nextZ = curZ + dz;
    } else {
      if (this.isPointWalkable(curX + dx, curZ)) {
        nextX = curX + dx;
      }
      if (this.isPointWalkable(nextX, curZ + dz)) {
        nextZ = curZ + dz;
      }

      // Doorway Funnel Assist: if pushing toward/from doorway near X=[4.2..6.9] while slightly off-Z, glide smoothly toward Z=3.20!
      if (Math.abs(dx) > 0.0005 && nextX === curX && curX >= 3.9 && curX <= 7.0 && curZ >= 1.8 && curZ <= 4.8) {
        const zDiff = 3.20 - curZ;
        if (Math.abs(zDiff) > 0.02) {
          const nudgeZ = Math.sign(zDiff) * Math.min(Math.abs(zDiff), dt * 4.8);
          if (this.isPointWalkable(curX, curZ + nudgeZ)) {
            nextZ = curZ + nudgeZ;
            if (this.isPointWalkable(curX + dx * 0.65, nextZ)) {
              nextX = curX + dx * 0.65;
            }
          }
        }
      }
    }

    const moved = Math.hypot(nextX - curX, nextZ - curZ);
    this.fpPos.x = nextX;
    this.fpPos.z = nextZ;
    return moved;
  }

  raycastExploration(ndcX, ndcY) {
    if (this.exploreRaycastTargets.length === 0) return null;
    this._rayNDC.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this._rayNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.exploreRaycastTargets, true);
    for (const h of hits) {
      if (h.distance > 6.2) break;
      const ud = h.object.userData;
      if (ud?.type === 'interactable') {
        return { interactId: ud.interactId, label: ud.label, distance: h.distance };
      }
      if (ud?.type === 'serviceBell') {
        return { interactId: 'return_table', label: 'Voltar à Mesa de Duelo', distance: h.distance };
      }
    }
    return null;
  }

  bindPointerEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointermove', (e) => {
      this.mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;

      if (this.exploring) {
        const locked = document.pointerLockElement === dom;
        if (locked) {
          this.targetYaw -= (e.movementX || 0) * 0.0023;
          this.targetPitch = Math.max(-0.80, Math.min(0.74, this.targetPitch - (e.movementY || 0) * 0.0020));
        } else if (this.isDraggingLook) {
          const dx = e.clientX - this.lastLookX;
          const dy = e.clientY - this.lastLookY;
          this.lastLookX = e.clientX;
          this.lastLookY = e.clientY;
          this.lookDragDist += Math.hypot(dx, dy);
          this.targetYaw -= dx * 0.0045;
          this.targetPitch = Math.max(-0.80, Math.min(0.74, this.targetPitch - dy * 0.0038));
        }
        const ndcX = locked ? 0 : this.mouseNDC.x;
        const ndcY = locked ? 0 : this.mouseNDC.y;
        const hit = this.raycastExploration(ndcX, ndcY);
        this.hoveredInteractable = hit;
        document.body.style.cursor = !locked && hit ? 'pointer' : (this.isDraggingLook ? 'grabbing' : 'crosshair');
        if (this.callbacks.onHoverInteractable) {
          this.callbacks.onHoverInteractable(hit);
        }
        return;
      }
      this.updatePointerFromClient(e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', () => {
      this.isDraggingLook = false;
    });

    dom.addEventListener('pointerleave', () => {
      this.mouseNDC.set(0, 0);
      if (this.exploring) {
        this.isDraggingLook = false;
        return;
      }
      this.hoveredSlot = null;
      this.hoveredRelicData = null;
      this.refreshSlotHighlights();
      document.body.style.cursor = 'default';
      if (this.callbacks.onHoverRelic) {
        this.callbacks.onHoverRelic(null, 0, 0);
      }
    });

    dom.addEventListener('pointerdown', (e) => {
      if (this.exploring) {
        const locked = document.pointerLockElement === dom;
        if (e.button === 0) {
          const ndcX = locked ? 0 : (e.clientX / window.innerWidth) * 2 - 1;
          const ndcY = locked ? 0 : -(e.clientY / window.innerHeight) * 2 + 1;
          const hit = this.raycastExploration(ndcX, ndcY);
          if (hit && this.callbacks.onInteract) {
            this.callbacks.onInteract(hit);
            return;
          }
          if (!locked) {
            this.isDraggingLook = true;
            this.lastLookX = e.clientX;
            this.lastLookY = e.clientY;
            this.lookDragDist = 0;
            this.requestCanvasPointerLock();
          }
        } else if (e.button === 2 && !locked) {
          this.isDraggingLook = true;
          this.lastLookX = e.clientX;
          this.lastLookY = e.clientY;
        }
        return;
      }

      if (e.button === 2) {
        const { foundRelic } = this.raycastBoardAt(e.clientX, e.clientY);
        if (foundRelic && this.callbacks.onInspectRelic) {
          this.callbacks.onInspectRelic(foundRelic);
        } else if (this.callbacks.onCancelSelection) {
          this.callbacks.onCancelSelection();
        }
        return;
      }
      if (e.button !== 0) return;
      this.mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;

      // If player is glancing right toward the Corridor and clicks the doorway/right view -> enter Free-Walk!
      if (this.rightPeekBlend > 0.38) {
        const { foundRelic, foundSlot, overBell } = this.raycastBoardAt(e.clientX, e.clientY);
        if (!foundRelic && foundSlot === null && !overBell && this.callbacks.onRequestExploreFromPeek) {
          this.callbacks.onRequestExploreFromPeek();
          return;
        }
      }

      this.handleRaycastPointerDown(e);
    });

    dom.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
  }

  updatePointerFromClient(clientX, clientY) {
    if (this.exploring) return { foundSlot: null, foundRelic: null, overBell: false };
    this.mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
    this.mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    return this.handleRaycastHover(clientX, clientY);
  }

  raycastBoardAt(clientX, clientY) {
    this.mouseNDC.x = (clientX / window.innerWidth) * 2 - 1;
    this.mouseNDC.y = -(clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.mouseNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.boardRaycastTargets, true);

    let foundSlot = null;
    let foundRelic = null;
    let foundRelicPoint = null;
    let overBell = false;
    let overCabinDoor = false;

    for (const h of hits) {
      const ud = h.object.userData;
      if (!ud) continue;
      if (ud.type === 'serviceBell') {
        overBell = true;
        break;
      }
      if (ud.type === 'interactable' && ud.interactId === 'cabin_door') {
        overCabinDoor = true;
        break;
      }
      if (ud.type === 'relicChild' && ud.parentGroup && !foundRelic) {
        foundRelic = ud.parentGroup.userData;
        foundRelicPoint = h.point;
      }
      if (ud.type === 'playerSlot' && foundSlot === null) {
        foundSlot = ud.slotIndex;
      }
    }

    if (foundRelic && foundRelic.side === 'player' && foundSlot === null) {
      foundSlot = foundRelicPoint ? this.slotFromWorldX(foundRelicPoint.x) : foundRelic.slot;
    }

    return { foundSlot, foundRelic, overBell, overCabinDoor };
  }

  handleRaycastHover(clientX, clientY) {
    const { foundSlot, foundRelic, overBell, overCabinDoor } = this.raycastBoardAt(clientX, clientY);

    this.hoveredSlot = foundSlot;
    this.hoveredRelicData = foundRelic;
    this.refreshSlotHighlights();

    document.body.style.cursor = (overBell || overCabinDoor || foundRelic || (foundSlot !== null && this.selectedPreviewSize > 0))
      ? 'pointer'
      : 'default';

    if (this.callbacks.onHoverRelic) {
      this.callbacks.onHoverRelic(foundRelic, clientX, clientY);
    }
    return { foundSlot, foundRelic, overBell, overCabinDoor };
  }

  handleRaycastPointerDown(e) {
    const { foundSlot, foundRelic, overBell, overCabinDoor } = this.raycastBoardAt(e.clientX, e.clientY);

    if (overCabinDoor && this.callbacks.onInteract) {
      this.callbacks.onInteract({ interactId: 'cabin_door', label: 'Porta da Cabine XIII' });
      return;
    }
    if (overBell) {
      if (this.callbacks.onBellClick) this.callbacks.onBellClick();
      return;
    }
    if (foundRelic) {
      if (this.callbacks.onRelicPointerDown) {
        this.callbacks.onRelicPointerDown(foundRelic, foundSlot ?? foundRelic.slot, e);
      } else if (this.callbacks.onRelicClick) {
        this.callbacks.onRelicClick(foundRelic, foundSlot ?? foundRelic.slot);
      }
      return;
    }
    if (foundSlot !== null) {
      if (this.callbacks.onSlotClick) this.callbacks.onSlotClick(foundSlot);
    }
  }

  update(dt) {
    this.clockTime += dt;
    const t = this.clockTime;

    // 1. Gentle Rhythmic Train Carriage Sway & Vibration
    const swaySpeed = this.inCombat ? 3.2 : 2.1;
    this.carriageGroup.rotation.z = Math.sin(t * swaySpeed) * 0.0045;
    this.carriageGroup.position.y = Math.abs(Math.sin(t * swaySpeed * 2.1)) * 0.008;

    // Smooth Conductor dread interpolation (0..1)
    this.conductorDreadSmooth += (this.conductorDreadLevel - this.conductorDreadSmooth) * Math.min(1, dt * 2.5);
    const dread = this.conductorDreadSmooth;

    // Swaying overhead lamp, dread instability & speech/punch light dip (20%-30% drop)
    this.chandelier.rotation.z = Math.sin(t * 2.3) * (0.022 + dread * 0.014);
    const baseFlicker = Math.sin(t * 17.0) * 0.18 + Math.cos(t * 7.3) * 0.15;
    const dreadFlicker = dread * (Math.sin(t * 31.0) * 0.42 + Math.cos(t * 23.0) * 0.28);
    let lampMul = 1.0;
    if (this.lampDipTimer > 0) {
      this.lampDipTimer = Math.max(0, this.lampDipTimer - dt);
      const dipCurve = Math.sin((this.lampDipTimer / Math.max(0.01, this.lampDipDuration)) * Math.PI);
      lampMul = 1.0 - dipCurve * this.lampDipStrength;
    }
    this.lampLight.intensity = Math.max(2.2, (6.0 + baseFlicker + dreadFlicker) * lampMul);
    if (this.bankerLight) {
      this.bankerLight.intensity = 2.4 * (0.85 + 0.15 * lampMul);
    }

    // Keep vaulted cabin ceiling visible everywhere EXCEPT high top-down tactical view (Mode 1)
    if (this.cabinCeiling) {
      this.cabinCeiling.visible = this.exploring || this.cameraModeIndex !== 1 || this.rightPeekBlend > 0.15;
    }

    // Corridor visibility & shader PointLight culling when seated looking at table!
    const corridorVisible = this.exploring || this.rightPeekBlend > 0.015 || this.doorOpenAmount > 0.05;
    if (this.corridorGroup) {
      this.corridorGroup.visible = corridorVisible;
    }

    // Corridor animated props: Sliding Door, Safe Door, Gramophone Vinyl, Midnight Clock Pendulum & Lantern flicker
    const desiredDoorOpen = (this.exploring || this.rightPeekBlend > 0.22) ? 1 : this.doorOpenTarget;
    if (Math.abs(desiredDoorOpen - this.doorOpenAmount) > 0.001) {
      this.doorOpenAmount += (desiredDoorOpen - this.doorOpenAmount) * Math.min(1, dt * 8.5);
      if (this.slidingDoor) {
        this.slidingDoor.position.z = this.slidingDoorRestZ - this.doorOpenAmount * 2.22;
      }
    }
    if (corridorVisible) {
      if (this.safeDoorPivot) {
        const targetSafeRot = this.safeOpened ? 1.28 : 0.0;
        if (Math.abs(targetSafeRot - this.safeDoorPivot.rotation.y) > 0.001) {
          this.safeDoorPivot.rotation.y += (targetSafeRot - this.safeDoorPivot.rotation.y) * Math.min(1, dt * 5.0);
        }
      }
      if (this.corridorRecord && this.gramophoneSpinning) {
        this.corridorRecord.rotation.y += dt * 1.9;
      }
      if (this.clockPendulum) {
        this.clockPendulum.rotation.x = Math.sin(t * 2.6) * 0.16;
      }
    }
    if (this.corridorLights) {
      for (let i = 0; i < this.corridorLights.length; i++) {
        const cl = this.corridorLights[i];
        cl.visible = corridorVisible;
        if (corridorVisible) {
          cl.intensity = 3.6 + Math.sin(t * 11.0 + i * 2.1) * 0.18;
        }
      }
    }

    // 2. Evolving 4-Biome Exterior Landscape & Multi-Layer Parallax
    this.updateOutsideLandscape(dt, t);

    // 3. Shadow-Memory Conductor Drift, Broken Clock Relic, Smoke Wisps & Dust of Forgotten Time
    if (this.conductorShaderUniforms) {
      this.conductorShaderUniforms.uShadowTime.value = t;
    }
    if (this.conductor) {
      this.conductor.position.y = 0.028 + Math.sin(t * 1.05) * 0.005;
      this.conductor.position.z = -2.84 + dread * 0.24;
      this.conductor.rotation.z = Math.sin(t * 0.72) * 0.009;
    }
    const gearSpeedMul = 1.0 + dread * 2.6;
    if (this.cosmicHaloOuter) {
      this.cosmicHaloOuter.rotation.z = (this.cosmicHaloOuter.rotation.z || 0) + dt * 0.11 * gearSpeedMul;
      this.cosmicHaloOuter.rotation.x = Math.sin(t * 0.5) * 0.04;
    }
    if (this.cosmicHaloInner) {
      this.cosmicHaloInner.rotation.z = (this.cosmicHaloInner.rotation.z || 0) - dt * 0.19 * gearSpeedMul;
      this.cosmicHaloInner.rotation.y = Math.cos(t * 0.6) * 0.05;
    }
    if (this.cosmicSoulOrb) {
      this.cosmicSoulOrb.rotation.y = Math.sin(t * 0.85) * 0.35;
      this.cosmicSoulOrb.rotation.z = Math.cos(t * 0.65) * 0.14;
      this.cosmicSoulOrb.position.y = 0.05 + Math.sin(t * 1.6) * 0.010;
    }
    for (let i = 0; i < this.conductorSmokeSprites.length; i++) {
      const sp = this.conductorSmokeSprites[i];
      const u = sp.userData;
      const cycle = (t * u.speed + u.phase) % (Math.PI * 2);
      const lift = (cycle / (Math.PI * 2));
      sp.position.x = u.baseX + Math.sin(t * 0.9 + u.phase) * 0.06;
      sp.position.y = u.baseY + lift * 0.38;
      sp.position.z = u.baseZ + Math.cos(t * 0.75 + u.phase) * 0.04;
      const s = u.baseScale * (0.92 + lift * 0.32);
      sp.scale.set(s, s, 1);
      sp.material.opacity = Math.sin(lift * Math.PI) * u.maxAlpha;
    }
    for (let i = 0; i < this.conductorDustSprites.length; i++) {
      const sp = this.conductorDustSprites[i];
      const u = sp.userData;
      const lift = ((t * u.speed + u.phase) % 1.0);
      sp.position.x = u.baseX + Math.sin(t * 0.65 + u.phase) * 0.08;
      sp.position.y = u.baseY + lift * 0.52;
      sp.material.opacity = Math.sin(lift * Math.PI) * 0.26;
    }
    if (this.conductorHead) {
      // Uncanny Head Micro-Twitch (random 5s-12s -> rapid snap ±12°-20° -> freeze 1.2s -> slow eerie return)
      if (this.conductorTwitchPhase === 'idle') {
        this.conductorTwitchCooldown -= dt * (1.0 + dread * 0.6);
        if (this.conductorTwitchCooldown <= 0) {
          const sign = Math.random() < 0.5 ? -1 : 1;
          const deg = 12 + Math.random() * 8;
          this.conductorTwitchTargetZ = sign * ((deg * Math.PI) / 180);
          this.conductorTwitchPhase = 'snap';
          this.conductorTwitchTimer = 0.055;
        }
      } else if (this.conductorTwitchPhase === 'snap') {
        this.conductorTwitchZ += (this.conductorTwitchTargetZ - this.conductorTwitchZ) * Math.min(1, dt * 38.0);
        this.conductorTwitchTimer -= dt;
        if (this.conductorTwitchTimer <= 0) {
          this.conductorTwitchZ = this.conductorTwitchTargetZ;
          this.conductorTwitchPhase = 'hold';
          this.conductorTwitchTimer = 1.2;
        }
      } else if (this.conductorTwitchPhase === 'hold') {
        this.conductorTwitchTimer -= dt;
        if (this.conductorTwitchTimer <= 0) {
          this.conductorTwitchPhase = 'return';
        }
      } else if (this.conductorTwitchPhase === 'return') {
        this.conductorTwitchZ += (0 - this.conductorTwitchZ) * Math.min(1, dt * 2.1);
        if (Math.abs(this.conductorTwitchZ) < 0.004) {
          this.conductorTwitchZ = 0;
          this.conductorTwitchPhase = 'idle';
          this.conductorTwitchCooldown = 5.0 + Math.random() * 7.0;
        }
      }

      // Predatory Delayed Gaze with rapid Snap-Lock when hovered card changes
      const currHoverUid = this.hoveredRelicData ? this.hoveredRelicData.uid : null;
      if (currHoverUid && currHoverUid !== this.lastGazeRelicUid) {
        this.conductorSnapBoost = 0.26;
      }
      this.lastGazeRelicUid = currHoverUid;
      if (this.conductorSnapBoost > 0) {
        this.conductorSnapBoost = Math.max(0, this.conductorSnapBoost - dt);
      }

      this.conductorHead.position.y = 1.335 + Math.sin(t * 1.6) * 0.010;
      if (this.exploring) {
        const dxToPlayer = this.fpPos.x - (-0.42);
        const dzToPlayer = this.fpPos.z - (-2.84 + dread * 0.24);
        const targetYaw = Math.max(-0.88, Math.min(0.88, Math.atan2(dxToPlayer, Math.max(0.35, dzToPlayer))));
        this.conductorGazeYaw += (targetYaw - this.conductorGazeYaw) * Math.min(1, dt * 4.5);
        this.conductorGazePitch += (0.0 - this.conductorGazePitch) * Math.min(1, dt * 4.5);
      } else {
        const targetYaw = this.mouseNDC.x * 0.22;
        const nodOffset = this.conductorNod > 0 ? Math.sin(this.conductorNod * Math.PI * 2) * 0.14 : 0;
        const targetPitch = 0.0 - this.mouseNDC.y * 0.09 + nodOffset;
        const trackRate = this.conductorSnapBoost > 0 ? 18.0 : 2.3;
        this.conductorGazeYaw += (targetYaw - this.conductorGazeYaw) * Math.min(1, dt * trackRate);
        this.conductorGazePitch += (targetPitch - this.conductorGazePitch) * Math.min(1, dt * trackRate);
      }
      this.conductorHead.rotation.set(this.conductorGazePitch, this.conductorGazeYaw, this.conductorTwitchZ);
    }
    if (this.conductorNod > 0) this.conductorNod = Math.max(0, this.conductorNod - dt * 1.8);

    if (this.rightHand) {
      if (this.conductorPunchAnim > 0) {
        this.conductorPunchAnim = Math.max(0, this.conductorPunchAnim - dt * 2.2);
        const p = Math.sin(this.conductorPunchAnim * Math.PI);
        // Levitate puncher across the booth & mahogany table toward the player's Soul Ticket on the right
        this.rightHand.position.set(-0.32 + p * 2.75, 0.30 - p * 0.26, 0.58 + p * 1.68);
        this.rightHand.rotation.set(p * 0.28, -p * 0.45, 0);
      } else {
        this.rightHand.position.set(
          -0.32 + Math.cos(t * 1.6) * 0.010,
          0.30 + Math.sin(t * 2.1 + 0.6) * 0.014,
          0.58 + dread * 0.06
        );
        this.rightHand.rotation.set(Math.sin(t * 1.5) * 0.025, 0, 0);
      }
    }

    if (this.leftHand) {
      this.leftHand.position.x = 0.44 + Math.sin(t * 1.4 + 1.2) * 0.005;
      this.leftHand.position.y = 0.025 + Math.sin(t * 1.9 + 2.1) * 0.003;
      this.leftHand.position.z = 0.53 + dread * 0.04;
      this.leftHand.rotation.x = Math.sin(t * 2.1) * 0.020;
    }

    // 4. 2D Card Hover Lift, Tilt, Combat Animations & Live/Rive Texture Tick
    const pauseCardFx = this.exploring || this.contextLost || (typeof document !== 'undefined' && document.hidden);
    this.riveCards.setPaused(pauseCardFx);
    this.riveCards.update(dt);
    this.liveCardVfx.setPaused(pauseCardFx);
    this.liveCardVfx.update(dt);

    for (const [uid, grp] of this.relicMeshes) {
      const ud = grp.userData;
      const isHovered = Boolean(this.hoveredRelicData && this.hoveredRelicData.uid === uid && !this.inCombat && !this.exploring);
      this.riveCards.setInput(uid, 'hover', isHovered);
      this.liveCardVfx.setState(uid, 'hover', isHovered);

      // Subtle 3D border emissive pulse for Sigil Resonance or Synergy 3+
      if (ud.hasEdgeGlow && ud.sideMat) {
        ud.sideMat.emissiveIntensity = 0.42 + Math.sin(t * 2.8 + ud.slot * 0.7) * 0.22;
      }

      if (ud.isAnimating) continue;

      const hoverLift = isHovered ? 0.085 : 0;
      const targetRotX = isHovered ? 0.14 : 0;

      if (ud.hopTimer > 0) {
        ud.hopTimer = Math.max(0, ud.hopTimer - dt * 4.2);
        grp.position.y = ud.baseY + Math.sin(ud.hopTimer * Math.PI) * 0.24;
        grp.rotation.x = Math.sin(ud.hopTimer * Math.PI) * (ud.side === 'player' ? -0.18 : 0.18);
      } else {
        grp.position.y += ((ud.baseY + hoverLift) - grp.position.y) * Math.min(1, dt * 14);
        grp.rotation.x += (targetRotX - grp.rotation.x) * Math.min(1, dt * 14);
      }
    }

    // 5. Projectiles Arcing Across the Table & 3D Card Attack Sparks
    for (let i = this.cardSparks.length - 1; i >= 0; i--) {
      const sp = this.cardSparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this.carriageGroup.remove(sp.mesh);
        if (sp.mesh.material && !sp.mesh.material.userData?.shared) sp.mesh.material.dispose();
        this.cardSparks.splice(i, 1);
      } else {
        const p = sp.life / sp.maxLife;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.vy -= 1.8 * dt;
        sp.mesh.scale.setScalar(Math.max(0.05, 1 - p * 0.92));
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.t += dt * p.speed;
      if (p.t >= 1) {
        this.carriageGroup.remove(p.mesh);
        if (p.mesh.material && !p.mesh.material.userData?.shared) p.mesh.material.dispose();
        this.projectiles.splice(i, 1);
      } else {
        p.mesh.position.lerpVectors(p.start, p.end, p.t);
        p.mesh.position.y += Math.sin(p.t * Math.PI) * 0.65;
      }
    }

    // 6. Camera: Silky-Smooth First-Person Exploration OR Seated Table + Look-Right-at-Corridor Peek
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 0.65);

    if (this.exploring) {
      const dom = this.renderer.domElement;
      const locked = document.pointerLockElement === dom;

      // Smooth keyboard turning (Q / E / Left & Right Arrows) + gentle unlocked screen-edge turn
      let turnInput = (this.moveKeys.turnLeft ? 1 : 0) - (this.moveKeys.turnRight ? 1 : 0);
      if (!locked && !this.isDraggingLook && Math.abs(this.mouseNDC.x) > 0.76 && Math.abs(this.mouseNDC.y) < 0.78) {
        const edgeStrength = (Math.abs(this.mouseNDC.x) - 0.76) / 0.24;
        turnInput -= Math.sign(this.mouseNDC.x) * edgeStrength * 0.85;
      }
      const targetTurnVel = turnInput * 2.45;
      this.turnVel += (targetTurnVel - this.turnVel) * (1 - Math.exp(-16 * dt));
      this.targetYaw += this.turnVel * dt;

      // Frame-rate-independent exponential look smoothing (zero jitter!)
      const lookSmooth = 1 - Math.exp(-24 * dt);
      this.fpYaw += (this.targetYaw - this.fpYaw) * lookSmooth;
      this.fpPitch += (this.targetPitch - this.fpPitch) * lookSmooth;

      // Velocity-smoothed WASD / Arrow movement relative to fpYaw
      const fwdInput = (this.moveKeys.forward ? 1 : 0) - (this.moveKeys.backward ? 1 : 0);
      const strafeInput = (this.moveKeys.right ? 1 : 0) - (this.moveKeys.left ? 1 : 0);
      const maxSpeed = this.moveKeys.sprint ? 7.6 : 5.4;

      let desiredVx = 0;
      let desiredVz = 0;
      if (fwdInput !== 0 || strafeInput !== 0) {
        const len = Math.hypot(fwdInput, strafeInput);
        const nf = fwdInput / len;
        const ns = strafeInput / len;
        const forwardX = -Math.sin(this.fpYaw);
        const forwardZ = -Math.cos(this.fpYaw);
        const rightX = Math.cos(this.fpYaw);
        const rightZ = -Math.sin(this.fpYaw);
        desiredVx = (forwardX * nf + rightX * ns) * maxSpeed;
        desiredVz = (forwardZ * nf + rightZ * ns) * maxSpeed;
      }

      const accelRate = (fwdInput !== 0 || strafeInput !== 0) ? 18 : 14;
      const velBlend = 1 - Math.exp(-accelRate * dt);
      this.velX += (desiredVx - this.velX) * velBlend;
      this.velZ += (desiredVz - this.velZ) * velBlend;

      if (Math.hypot(this.velX, this.velZ) > 0.02) {
        const moved = this.resolveWalkableMove(this.velX * dt, this.velZ * dt, dt);
        if (moved > 0.0008) {
          this.bobTimer += moved * 2.15;
          this.stepDistAccum += moved;
          if (this.stepDistAccum >= 1.65) {
            this.stepDistAccum = 0;
            const onCarpet = (this.fpPos.x > 6.65 && this.fpPos.x < 8.85) || this.fpPos.x < 4.5;
            if (this.callbacks.onFootstep) this.callbacks.onFootstep(onCarpet);
          }
        }
      }

      // Throttled 20Hz passive reticle raycast (clicks remain instant!)
      this.exploreRaycastTimer += dt;
      if (this.exploreRaycastTimer >= 0.05) {
        this.exploreRaycastTimer = 0;
        const hit = this.raycastExploration(locked ? 0 : this.mouseNDC.x, locked ? 0 : this.mouseNDC.y);
        if (hit?.interactId !== this.hoveredInteractable?.interactId) {
          this.hoveredInteractable = hit;
          if (this.callbacks.onHoverInteractable) {
            this.callbacks.onHoverInteractable(hit);
          }
        }
      }

      const speedFactor = Math.min(1, Math.hypot(this.velX, this.velZ) / 5.4);
      const bobY = Math.sin(this.bobTimer * 2.0) * 0.036 * speedFactor;
      const bobX = Math.cos(this.bobTimer) * 0.016 * speedFactor;

      const goalPos = this._tmpVecA.set(
        this.fpPos.x + bobX + shakeX,
        this.fpPos.y + bobY + shakeY,
        this.fpPos.z
      );
      this.fpEuler.set(this.fpPitch, this.fpYaw + this.carriageGroup.rotation.z * 0.3, 0, 'YXZ');
      const goalQuat = this._tmpQuat.setFromEuler(this.fpEuler);

      if (this.camTransition > 0.001) {
        this.camTransition = Math.max(0, this.camTransition - dt * 2.8);
        const ease = 1 - (this.camTransition * this.camTransition * (3 - 2 * this.camTransition));
        this.camera.position.lerpVectors(this.camTransFromPos, goalPos, ease);
        this.camera.quaternion.slerpQuaternions(this.camTransFromQuat, goalQuat, ease);
      } else {
        this.camera.position.copy(goalPos);
        this.camera.quaternion.copy(goalQuat);
      }
      if (Math.abs(54 - this.camera.fov) > 0.02) {
        this.camera.fov += (54 - this.camera.fov) * (1 - Math.exp(-8.5 * dt));
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Seated at Table: Check if glancing right toward the Corridor Door!
      const cursorGlancingRight = !this.inCombat &&
        this.selectedPreviewSize === 0 &&
        this.mouseNDC.x > 0.68 &&
        this.mouseNDC.y > -0.62 &&
        this.mouseNDC.y < 0.72 &&
        !this.hoveredRelicData;
      const wantPeek = !this.inCombat && (this.holdingLookRightKey || cursorGlancingRight);
      const prevPeekActive = this.rightPeekBlend > 0.38;
      this.rightPeekBlend += ((wantPeek ? 1 : 0) - this.rightPeekBlend) * (1 - Math.exp(-7.5 * dt));
      const nowPeekActive = this.rightPeekBlend > 0.38;
      if (prevPeekActive !== nowPeekActive && this.callbacks.onRightPeekChange) {
        this.callbacks.onRightPeekChange(nowPeekActive);
      }

      const mode = this.cameraModes[this.cameraModeIndex];
      const basePos = this._tmpVecA.set(
        mode.pos.x + this.mouseNDC.x * 0.22 + shakeX,
        mode.pos.y + this.mouseNDC.y * 0.14 + shakeY,
        mode.pos.z
      );
      const peekPos = this._tmpVecB.set(1.85 + shakeX, 2.48 + shakeY, 3.55);
      basePos.lerp(peekPos, this.rightPeekBlend);

      const baseLook = this._tmpLookA.copy(mode.look);
      const peekLook = this._tmpLookB.set(6.8, 1.85, 3.20);
      baseLook.lerp(peekLook, this.rightPeekBlend);

      if (this.camTransition > 0.001) {
        this.camTransition = Math.max(0, this.camTransition - dt * 2.8);
      }
      const targetFov = mode.fov || 56;
      if (Math.abs(targetFov - this.camera.fov) > 0.02) {
        this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8.5 * dt));
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.lerp(basePos, 1 - Math.exp(-8.5 * dt));
      this.camera.lookAt(baseLook);
    }

    this.renderer.render(this.scene, this.camera);
  }

  _applyBiomeColors(curB, nxtB, blend) {
    if (blend <= 0.0001) {
      this.scene.background.copy(curB.skyCol);
      this.scene.fog.color.copy(curB.fogCol);
      this.windowLight.color.copy(curB.windowCol);
      if (this.moonMat) this.moonMat.color.copy(curB.moonCol);
      if (this.moonHaloMat) this.moonHaloMat.color.copy(curB.haloCol);
      if (this.ridgeMat) this.ridgeMat.color.copy(curB.fogCol).multiplyScalar(0.62);
      if (this.emberMat) this.emberMat.color.copy(curB.emberCol);
    } else {
      this.scene.background.copy(curB.skyCol).lerp(nxtB.skyCol, blend);
      this.scene.fog.color.copy(curB.fogCol).lerp(nxtB.fogCol, blend);
      this.windowLight.color.copy(curB.windowCol).lerp(nxtB.windowCol, blend);
      if (this.moonMat) this.moonMat.color.copy(curB.moonCol).lerp(nxtB.moonCol, blend);
      if (this.moonHaloMat) this.moonHaloMat.color.copy(curB.haloCol).lerp(nxtB.haloCol, blend);
      if (this.ridgeMat) this.ridgeMat.color.copy(this.scene.fog.color).multiplyScalar(0.62);
      if (this.emberMat) this.emberMat.color.copy(curB.emberCol).lerp(nxtB.emberCol, blend);
    }
  }

  updateOutsideLandscape(dt, t) {
    const trainSpeed = this.inCombat ? 21.0 : 13.5;

    // 1. Cycle smoothly across the 4 Supernatural Biomes over time (zero heap allocations!)
    this.biomeTimer += dt;
    const cycleDuration = 34.0;
    const transitionDuration = 8.0;
    let switchedBiome = false;
    if (this.biomeTimer >= cycleDuration) {
      this.biomeTimer -= cycleDuration;
      this.currentBiomeIdx = this.nextBiomeIdx;
      this.nextBiomeIdx = (this.currentBiomeIdx + 1) % OUTSIDE_BIOMES.length;
      switchedBiome = true;
      if (this.callbacks.onBiomeChange) {
        this.callbacks.onBiomeChange(OUTSIDE_BIOMES[this.currentBiomeIdx].name);
      }
    }

    const fadeStart = cycleDuration - transitionDuration;
    const newBlend = this.biomeTimer > fadeStart
      ? (this.biomeTimer - fadeStart) / transitionDuration
      : 0;

    if (switchedBiome || newBlend > 0 || this.biomeBlend > 0 || !this._biomeColorsInitialized) {
      this._biomeColorsInitialized = true;
      this._applyBiomeColors(OUTSIDE_BIOMES[this.currentBiomeIdx], OUTSIDE_BIOMES[this.nextBiomeIdx], newBlend);
    }
    this.biomeBlend = newBlend;
    const activeSpawnBiome = newBlend > 0.45 ? this.nextBiomeIdx : this.currentBiomeIdx;

    if (this.moonHaloMat) {
      this.moonHaloMat.opacity = 0.22 + Math.sin(t * 1.4) * 0.04;
    }

    // Subtle celestial drift on Moon
    if (this.moonGroupL) {
      this.moonGroupL.position.y = 13.5 + Math.sin(t * 0.25) * 0.8;
    }

    // 2. Scroll Trackside Catenary Poles (1.0x train speed)
    for (const pole of this.catenaryPoles) {
      pole.position.z += dt * trainSpeed;
      if (pole.position.z > 42) {
        pole.position.z -= 84;
      }
    }

    // 3. Scroll Major Biome Setpieces (0.85x speed) & morph into new Biome seamlessly off-screen!
    for (const slotGrp of this.biomeSlots) {
      slotGrp.position.z += dt * trainSpeed * 0.85;
      if (slotGrp.position.z > 48) {
        slotGrp.position.z -= 96;
        if (slotGrp.userData.biomeIdx !== activeSpawnBiome) {
          this.populateBiomeSlot(slotGrp, activeSpawnBiome);
        }
      }
    }

    // 4. Scroll Distant Horizon Mountain Silhouettes (0.22x parallax speed)
    for (const ridge of this.horizonRidges) {
      ridge.position.z += dt * trainSpeed * 0.22;
      if (ridge.position.z > 65) {
        ridge.position.z -= 122;
      }
    }

    // 5. Animate Swirling Spirit Embers / Mist Particles
    if (this.spiritEmbers) {
      const posAttr = this.spiritEmbers.geometry.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i < posAttr.count; i++) {
        arr[i * 3 + 2] += dt * trainSpeed * 0.68;
        arr[i * 3 + 1] += Math.sin(t * 1.8 + i) * dt * 0.35;
        if (arr[i * 3 + 2] > 42) {
          arr[i * 3 + 2] -= 84;
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}

