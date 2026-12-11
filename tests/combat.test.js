import { describe, it, expect } from 'vitest';
import { CombatEngine, MIN_COOLDOWN } from '../src/combat.js';
import { buildBossEncounter } from '../src/data.js';

describe('CombatEngine — Core Rules, Edge Cases, Bosses & Synergies', () => {
  it('absorbs normal damage with Shield while Miasma ignores Shield', () => {
    const c = new CombatEngine({
      playerMaxHp: 100,
      playerBoard: [{ slot: 0, id: 'relogio_bolso', tier: 0 }],
      enemyDef: { name: 'Dummy', hp: 100, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });

    c.addShield(c.player, 20);
    c.dealDamage(c.player, 15, false, 'Ataque');
    expect(c.player.shield).toBe(5);
    expect(c.player.hp).toBe(100);

    // Miasma periodic damage ignores Shield
    c.player.poison = 8;
    c.processPeriodicEffects(c.player);
    expect(c.player.shield).toBe(5);
    expect(c.player.hp).toBe(92);
  });

  it('decays Burn by 1 per tick while Miasma does not decay', () => {
    const c = new CombatEngine({
      playerMaxHp: 100,
      playerBoard: [{ slot: 0, id: 'relogio_bolso', tier: 0 }],
      enemyDef: { name: 'Dummy', hp: 100, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });

    c.enemy.burn = 6;
    c.enemy.poison = 5;
    c.processPeriodicEffects(c.enemy);
    expect(c.enemy.burn).toBe(5);
    expect(c.enemy.poison).toBe(5);
    expect(c.enemy.hp).toBe(100 - 6 - 5);
  });

  it('pauses cooldown, pendingCasts, and hasteTimer while frozen, and respects sigil === ancora', () => {
    const c = new CombatEngine({
      playerMaxHp: 150,
      playerBoard: [
        { slot: 0, id: 'candelabro_veludo', tier: 0 },
        { slot: 2, id: 'relogio_bolso', tier: 0, sigil: 'ancora' }
      ],
      enemyDef: { name: 'Dummy', hp: 200, board: [{ slot: 0, id: 'isqueiro_latao', tier: 0 }] }
    });

    const candelabro = c.player.items[0];
    const relogioAncora = c.player.items[1];
    candelabro.progress = 2.0;
    candelabro.pendingCasts = 1;
    candelabro.castDelayTimer = 0.05;
    candelabro.hasteTimer = 2.0;
    candelabro.freezeTimer = 1.5;

    c.stepActorItems(c.player, c.enemy, 0.5);
    expect(candelabro.freezeTimer).toBeCloseTo(1.0, 5);
    expect(candelabro.progress).toBe(2.0);
    expect(candelabro.pendingCasts).toBe(1);
    expect(candelabro.hasteTimer).toBe(2.0);

    // Freeze immunity with sigil === 'ancora'
    c.freezeRandomItems({ side: 'player', items: [relogioAncora] }, 1, 2.0);
    expect(relogioAncora.freezeTimer).toBe(0);
  });

  it('requires prior saturation (>= 15 burn + poison) for Órgão dos Suspiros crescendoDmg', () => {
    const events = [];
    const c = new CombatEngine({
      playerMaxHp: 200,
      playerBoard: [{ slot: 0, id: 'orgao_tubos', tier: 0 }],
      enemyDef: { name: 'Dummy', hp: 300, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] },
      onEvent: (ev) => events.push(ev)
    });

    const organ = c.player.items[0];
    // First cast against target with 0 burn/poison: applies 8+8=16, should NOT trigger Crescendo yet
    c.triggerItemEffect(c.player, c.enemy, organ, false);
    expect(events.filter((e) => e.type === 'damage' && e.source === 'Crescendo').length).toBe(0);

    // Second cast against target now at 16 >= 15: MUST trigger Crescendo
    c.triggerItemEffect(c.player, c.enemy, organ, false);
    expect(events.filter((e) => e.type === 'damage' && e.source === 'Crescendo').length).toBe(1);
  });

  it('handles simultaneous periodic lethal tie symmetrically (player wins checkEnd tie-break)', () => {
    const c = new CombatEngine({
      playerMaxHp: 5,
      playerBoard: [{ slot: 0, id: 'relogio_bolso', tier: 0 }],
      enemyDef: { name: 'Dummy', hp: 5, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });
    c.player.poison = 10;
    c.enemy.poison = 10;
    c.update(1.0);
    expect(c.finished).toBe(true);
    expect(c.player.hp).toBe(0);
    expect(c.enemy.hp).toBe(0);
    expect(c.winner).toBe('player');
  });

  it('triggers Boss Phase 2 exactly once when crossing 50% HP', () => {
    const boss = buildBossEncounter(5, () => 0.9);
    const events = [];
    const c = new CombatEngine({
      playerMaxHp: 500,
      playerBoard: [{ slot: 0, id: 'relogio_bolso', tier: 0 }],
      enemyDef: boss,
      onEvent: (ev) => events.push(ev)
    });

    c.dealDamage(c.enemy, Math.ceil(c.enemy.maxHp * 0.55), true, 'Burst');
    c.dealDamage(c.enemy, 10, true, 'Followup');
    const p2Events = events.filter((e) => e.type === 'boss_mechanic' && e.isPhase2);
    expect(p2Events.length).toBe(1);
    expect(c.enemyPhase2Triggered).toBe(true);
    expect(c.mistStartTime).toBe(20.0);
  });

  it('applies TAG_SYNERGIES and collects per-relic telemetry in getCombatSummary()', () => {
    const c = new CombatEngine({
      playerMaxHp: 150,
      playerBoard: [
        { slot: 0, id: 'bilhete_dourado', tier: 0 },
        { slot: 1, id: 'mala_diplomatica', tier: 0 },
        { slot: 3, id: 'frasco_lagrimas', tier: 0 },
        { slot: 4, id: 'gramofone', tier: 0 }
      ],
      enemyDef: { name: 'Dummy', hp: 250, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });

    c.update(0.1);
    expect(c.player.shield).toBeGreaterThanOrEqual(18); // Armadura 2+
    expect(c.enemy.poison).toBeGreaterThanOrEqual(3); // Miasma 2+

    for (let i = 0; i < 60; i++) c.update(0.1);
    const summary = c.getCombatSummary();
    expect(summary.duration).toBeGreaterThan(5);
    expect(summary.playerRows.length).toBe(4);
    expect(summary.mvp).not.toBeNull();
    expect(summary.mvp.activations).toBeGreaterThan(0);
  });

  it('supports Sigil Resonance (+2 starting bonusPower), cleanseSelf (Cinzeiro de Prata), and executeBonusPct (Sinete do Condutor)', () => {
    const c = new CombatEngine({
      playerMaxHp: 150,
      playerBoard: [
        { slot: 0, id: 'cinzeiro_prata', tier: 0, sigil: 'dreno' },
        { slot: 1, id: 'sinete_condutor', tier: 0, sigil: 'eco' }
      ],
      enemyDef: { name: 'Dummy', hp: 100, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });

    const cinzeiro = c.player.items[0];
    const sinete = c.player.items[1];
    expect(cinzeiro.bonusPower).toBe(2);
    expect(sinete.bonusPower).toBe(2);

    c.player.burn = 3;
    c.player.poison = 4;
    c.triggerItemEffect(c.player, c.enemy, cinzeiro, false);
    expect(c.player.burn).toBe(1);
    expect(c.player.poison).toBe(2);
    expect(c.enemy.poison).toBe(5); // 4 base + floor(2*0.5)

    // Enemy at 30/100 HP (<40%) triggers Execute (+50% on 14+2 = 24)
    c.enemy.hp = 30;
    c.triggerItemEffect(c.player, c.enemy, sinete, false);
    expect(c.enemy.hp).toBe(6);
  });

  it('does not resurrect an actor killed by selfDamage via dreno sigil in the same cast', () => {
    const c = new CombatEngine({
      playerMaxHp: 100,
      playerBoard: [{ slot: 0, id: 'lamina_latao', tier: 0, sigil: 'dreno' }],
      enemyDef: { name: 'Dummy', hp: 100, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });

    c.player.hp = 3; // lamina_latao deals 5 selfDamage
    const lamina = c.player.items[0];
    c.triggerItemEffect(c.player, c.enemy, lamina, false);
    expect(c.player.hp).toBe(0);
  });

  it('triggers edgeBonus only on edge slots (0 or BOARD_SLOTS - 1)', () => {
    const c = new CombatEngine({
      playerMaxHp: 100,
      playerBoard: [
        { slot: 0, id: 'lamina_latao', tier: 0 }, // edge: 15 + 5 = 20
        { slot: 2, id: 'lamina_latao', tier: 0 }, // middle: 15
        { slot: 4, id: 'lamina_latao', tier: 0 }  // edge: 15 + 5 = 20
      ],
      enemyDef: { name: 'Dummy', hp: 200, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });

    const [leftEdge, mid, rightEdge] = c.player.items;
    c.triggerItemEffect(c.player, c.enemy, leftEdge, false);
    expect(c.enemy.hp).toBe(180);

    c.triggerItemEffect(c.player, c.enemy, mid, false);
    expect(c.enemy.hp).toBe(165);

    c.triggerItemEffect(c.player, c.enemy, rightEdge, false);
    expect(c.enemy.hp).toBe(145);
  });

  it('triggers centerBonus only when surrounded on both left and right', () => {
    const cSurrounded = new CombatEngine({
      playerMaxHp: 100,
      playerBoard: [
        { slot: 1, id: 'relogio_bolso', tier: 0 },
        { slot: 2, id: 'diario_maquinista', tier: 0 }, // center: +12+6 shield = 18, +6+4 heal = 10
        { slot: 3, id: 'isqueiro_latao', tier: 0 }
      ],
      enemyDef: { name: 'Dummy', hp: 100, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });
    cSurrounded.player.hp = 50;
    cSurrounded.triggerItemEffect(cSurrounded.player, cSurrounded.enemy, cSurrounded.player.items[1], false);
    expect(cSurrounded.player.shield).toBe(18);
    expect(cSurrounded.player.hp).toBe(60);

    const cAlone = new CombatEngine({
      playerMaxHp: 100,
      playerBoard: [
        { slot: 1, id: 'relogio_bolso', tier: 0 },
        { slot: 2, id: 'diario_maquinista', tier: 0 } // no right neighbor: base +12 shield, +6 heal
      ],
      enemyDef: { name: 'Dummy', hp: 100, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });
    cAlone.player.hp = 50;
    cAlone.triggerItemEffect(cAlone.player, cAlone.enemy, cAlone.player.items[1], false);
    expect(cAlone.player.shield).toBe(12);
    expect(cAlone.player.hp).toBe(56);
  });

  it('triggers burnDetonate, shieldConvert, and notchScaling with missingNotches', () => {
    const c = new CombatEngine({
      playerMaxHp: 200,
      missingNotches: 2,
      playerBoard: [
        { slot: 0, id: 'caldeira_instavel', tier: 0 },
        { slot: 1, id: 'bau_acorrentado', tier: 0 },
        { slot: 2, id: 'pacto_maquinista', tier: 0 }
      ],
      enemyDef: { name: 'Dummy', hp: 300, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });

    const [caldeira, bau, pacto] = c.player.items;

    // Burn Detonate: target at 4 burn + 10 applied = 14 >= 12 -> round(14 * 1.2) = 17 dmg & consumes 7 burn
    c.enemy.burn = 4;
    c.triggerItemEffect(c.player, c.enemy, caldeira, false);
    expect(c.enemy.hp).toBe(300 - 17);
    expect(c.enemy.burn).toBe(7);

    // Shield Convert: player starts with 20 shield + 32 from bau = 52 >= 45 -> heals round(52 * 0.22) = 11
    c.player.hp = 100;
    c.player.shield = 20;
    c.triggerItemEffect(c.player, c.enemy, bau, false);
    expect(c.player.shield).toBe(52);
    expect(c.player.hp).toBe(111);

    // Notch Scaling: 2 missingNotches * 6 = +12 bonus power on pacto (48 + 12 = 60 dmg)
    const hpBeforePacto = c.enemy.hp;
    c.triggerItemEffect(c.player, c.enemy, pacto, false);
    expect(c.enemy.hp).toBe(hpBeforePacto - 60);
  });

  it('enforces global MIN_COOLDOWN (>= 0.9s) floor under sobrecarga + repeated accelPct', () => {
    const c = new CombatEngine({
      playerMaxHp: 200,
      playerBoard: [{ slot: 0, id: 'locomotiva_miniatura', tier: 0, sigil: 'sobrecarga' }],
      enemyDef: { name: 'Dummy', hp: 5000, board: [{ slot: 0, id: 'relogio_bolso', tier: 0 }] }
    });
    const loco = c.player.items[0];
    for (let i = 0; i < 30; i++) {
      c.triggerItemEffect(c.player, c.enemy, loco, false);
    }
    expect(loco.cooldown).toBeGreaterThanOrEqual(MIN_COOLDOWN);
    expect(loco.cooldown).toBeCloseTo(0.9, 2);
  });
});

