import { describe, it, expect, vi } from 'vitest';
import {
  playCardAttackAnimation,
  playCardHitAnimation,
  playCardPlaceAnimation,
  killCardAnimation,
  killAllCardAnimations
} from '../src/cardAnimations.js';
import { RiveCardManager } from '../src/riveCardManager.js';
import { LiveCardVfxManager, hasBuiltInCardAnimator, createBuiltInCardAnimator } from '../src/cardLiveVfx.js';

function createMockCardGroup(uid = 'card_1') {
  return {
    position: { x: 0, y: 0.035, z: 1.04 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: {
      x: 1,
      y: 1,
      z: 1,
      set(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
      }
    },
    userData: {
      uid,
      baseX: 0,
      baseY: 0.035,
      baseZ: 1.04,
      isAnimating: false
    }
  };
}

describe('cardAnimations (GSAP)', () => {
  it('creates an attack timeline, locks isAnimating, and releases on kill', () => {
    const grp = createMockCardGroup('attack_1');
    const onImpact = vi.fn();
    const tl = playCardAttackAnimation(grp, 'enemy', { onImpact });

    expect(tl).not.toBeNull();
    expect(grp.userData.isAnimating).toBe(true);

    // Advance timeline to completion
    tl.progress(1);
    expect(onImpact).toHaveBeenCalledTimes(1);
    expect(grp.userData.isAnimating).toBe(false);
    expect(grp.position.x).toBeCloseTo(0, 4);
    expect(grp.position.y).toBeCloseTo(0.035, 4);
    expect(grp.position.z).toBeCloseTo(1.04, 4);
  });

  it('supports hit and placement animations and cleans up cleanly', () => {
    const grpA = createMockCardGroup('hit_1');
    const grpB = createMockCardGroup('place_1');

    const hitTl = playCardHitAnimation(grpA, 1.0);
    const placeTl = playCardPlaceAnimation(grpB);

    expect(hitTl).not.toBeNull();
    expect(placeTl).not.toBeNull();
    expect(grpA.userData.isAnimating).toBe(true);
    expect(grpB.userData.isAnimating).toBe(true);

    killCardAnimation(grpA);
    expect(grpA.userData.isAnimating).toBe(false);

    killAllCardAnimations();
    placeTl.kill();
  });

  it('restores baseZ, rotation, and scale when hit interrupts an active attack and applies timeScale', () => {
    const grp = createMockCardGroup('interrupt_1');
    const attackTl = playCardAttackAnimation(grp, 'enemy', { timeScale: 2 });
    expect(attackTl.timeScale()).toBe(2);

    // Interrupt mid-lunge
    attackTl.progress(0.45);
    const hitTl = playCardHitAnimation(grp, 1.0);
    hitTl.progress(1);

    expect(grp.userData.isAnimating).toBe(false);
    expect(grp.position.z).toBeCloseTo(1.04, 4);
    expect(grp.rotation.x).toBeCloseTo(0, 4);
    expect(grp.rotation.z).toBeCloseTo(0, 4);
    expect(grp.scale.x).toBeCloseTo(1, 4);
  });
});

describe('RiveCardManager', () => {
  it('resolves card configs from manifest and returns null for unregistered cards', () => {
    const mgr = new RiveCardManager();
    mgr.manifest = {
      defaults: { stateMachine: 'CardStateMachine', width: 384, height: 512, idleFps: 30, activeFps: 60 },
      cards: {
        isqueiro_latao: { file: 'isqueiro_latao.riv' },
        relogio_bolso: 'relogio_bolso.riv'
      }
    };
    mgr.manifestLoaded = true;

    expect(mgr.hasRiveCard('isqueiro_latao')).toBe(true);
    expect(mgr.hasRiveCard('carta_inexistente')).toBe(false);

    const cfg = mgr.getCardConfig('isqueiro_latao');
    expect(cfg.src).toBe('./animations/cards/isqueiro_latao.riv');
    expect(cfg.stateMachine).toBe('CardStateMachine');
    expect(cfg.width).toBe(384);
    expect(cfg.height).toBe(512);

    const shorthandCfg = mgr.getCardConfig('relogio_bolso');
    expect(shorthandCfg.src).toBe('./animations/cards/relogio_bolso.riv');
  });

  it('triggers inputs, updates values, pauses, and throttles texture updates safely', () => {
    const mgr = new RiveCardManager();
    const fire = vi.fn();
    const pause = vi.fn();
    const play = vi.fn();
    const cleanup = vi.fn();
    const dispose = vi.fn();

    const hoverInput = { name: 'hover', value: false };
    const attackInput = { name: 'attack', fire };
    const texture = { needsUpdate: false, dispose };

    mgr.instances.set('uid_1', {
      uid: 'uid_1',
      relicId: 'isqueiro_latao',
      cfg: { idleFps: 30, activeFps: 60 },
      texture,
      rive: { pause, play, cleanup },
      inputs: new Map([
        ['hover', hoverInput],
        ['attack', attackInput]
      ]),
      activeUntil: 0,
      accumDt: 0,
      visible: true,
      paused: false,
      ready: true
    });

    expect(mgr.setInput('uid_1', 'hover', true)).toBe(true);
    expect(hoverInput.value).toBe(true);

    expect(mgr.trigger('uid_1', 'attack')).toBe(true);
    expect(fire).toHaveBeenCalledTimes(1);

    texture.needsUpdate = false;
    mgr.update(0.05);
    expect(texture.needsUpdate).toBe(true);

    mgr.setPaused(true);
    expect(pause).toHaveBeenCalledTimes(1);
    mgr.setPaused(true); // no-op when already paused
    expect(pause).toHaveBeenCalledTimes(1);

    mgr.setPaused(false);
    expect(play).toHaveBeenCalledTimes(1);

    mgr.disposeAll();
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(mgr.instances.size).toBe(0);
  });
});

describe('LiveCardVfxManager (Bloco 1 Chama + Bloco 2 Tempo)', () => {
  it('registers all implemented Chama & Tempo cards as built-in live animators and tracks states/triggers', () => {
    expect(hasBuiltInCardAnimator('isqueiro_latao')).toBe(true);
    expect(hasBuiltInCardAnimator('lanterna_neblina')).toBe(true);
    expect(hasBuiltInCardAnimator('candelabro_veludo')).toBe(true);
    expect(hasBuiltInCardAnimator('caldeira_instavel')).toBe(true);
    expect(hasBuiltInCardAnimator('locomotiva_miniatura')).toBe(true);
    expect(hasBuiltInCardAnimator('relogio_bolso')).toBe(true);
    expect(hasBuiltInCardAnimator('apito_condutor')).toBe(true);
    expect(hasBuiltInCardAnimator('espelho_trincado')).toBe(true);
    expect(hasBuiltInCardAnimator('relogio_carrilhao')).toBe(true);
    expect(hasBuiltInCardAnimator('frasco_lagrimas')).toBe(true);
    expect(hasBuiltInCardAnimator('cinzeiro_prata')).toBe(true);
    expect(hasBuiltInCardAnimator('gramofone')).toBe(true);
    expect(hasBuiltInCardAnimator('orgao_tubos')).toBe(true);
    expect(hasBuiltInCardAnimator('bilhete_dourado')).toBe(true);
    expect(hasBuiltInCardAnimator('mala_diplomatica')).toBe(true);
    expect(hasBuiltInCardAnimator('bau_acorrentado')).toBe(true);
    expect(hasBuiltInCardAnimator('chave_quarto13')).toBe(true);
    expect(hasBuiltInCardAnimator('lamina_latao')).toBe(true);
    expect(hasBuiltInCardAnimator('picotador_almas')).toBe(true);
    expect(hasBuiltInCardAnimator('sinete_condutor')).toBe(true);
    expect(hasBuiltInCardAnimator('urna_obsidiana')).toBe(true);
    expect(hasBuiltInCardAnimator('pacto_maquinista')).toBe(true);
    expect(hasBuiltInCardAnimator('campainha_hotel')).toBe(true);
    expect(hasBuiltInCardAnimator('lamina_latao')).toBe(true);
    expect(hasBuiltInCardAnimator('picotador_almas')).toBe(true);
    expect(hasBuiltInCardAnimator('sinete_condutor')).toBe(true);
    expect(hasBuiltInCardAnimator('urna_obsidiana')).toBe(true);
    expect(hasBuiltInCardAnimator('pacto_maquinista')).toBe(true);
    expect(hasBuiltInCardAnimator('campainha_hotel')).toBe(true);
    expect(hasBuiltInCardAnimator('bussola_quebrada')).toBe(true);
    expect(hasBuiltInCardAnimator('caixinha_musica')).toBe(true);
    expect(hasBuiltInCardAnimator('diario_maquinista')).toBe(true);
    expect(hasBuiltInCardAnimator('vitrola_imperial')).toBe(true);
    expect(hasBuiltInCardAnimator('bilhete_rasgado')).toBe(true);
    expect(hasBuiltInCardAnimator('corrente_enferrujada')).toBe(true);
    expect(hasBuiltInCardAnimator('ampulheta_vazia')).toBe(true);
    expect(hasBuiltInCardAnimator('caixinha_musica')).toBe(true);
    expect(hasBuiltInCardAnimator('diario_maquinista')).toBe(true);
    expect(hasBuiltInCardAnimator('vitrola_imperial')).toBe(true);
    expect(hasBuiltInCardAnimator('bilhete_rasgado')).toBe(true);
    expect(hasBuiltInCardAnimator('corrente_enferrujada')).toBe(true);
    expect(hasBuiltInCardAnimator('ampulheta_vazia')).toBe(true);
    expect(hasBuiltInCardAnimator('carta_inexistente')).toBe(false);

    const previewAnim = createBuiltInCardAnimator('isqueiro_latao');
    expect(previewAnim).not.toBeNull();
    expect(typeof previewAnim.render).toBe('function');
    expect(typeof previewAnim.onTrigger).toBe('function');
    expect(createBuiltInCardAnimator('carta_inexistente')).toBeNull();

    const mgr = new LiveCardVfxManager();
    const onTrigger = vi.fn();
    const render = vi.fn();
    const dispose = vi.fn();
    const texture = { needsUpdate: false, dispose };
    const clearRect = vi.fn();
    const drawImage = vi.fn();

    mgr.instances.set('uid_lighter', {
      uid: 'uid_lighter',
      relicId: 'isqueiro_latao',
      tier: 0,
      sigil: null,
      baseCanvas: {},
      liveCtx: { clearRect, drawImage },
      texture,
      material: { map: texture },
      animator: { onTrigger, render },
      state: { hover: false, frozen: false, haste: false, attackFlare: 0 },
      accumDt: 0,
      activeUntil: 0
    });

    expect(mgr.setState('uid_lighter', 'hover', true)).toBe(true);
    expect(mgr.trigger('uid_lighter', 'attack')).toBe(true);
    expect(onTrigger).toHaveBeenCalledWith('attack');

    mgr.update(0.04);
    expect(render).toHaveBeenCalledTimes(1);
    expect(texture.needsUpdate).toBe(true);

    mgr.disposeAll();
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(mgr.instances.size).toBe(0);
  });
});

