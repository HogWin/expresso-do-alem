// Real-time Auto-Battler Engine (The Bazaar Cooldown + Adjacency + Inscryption Sigils)

import { RELICS, BOARD_SLOTS, computeBoardSynergies, hasSigilResonance } from './data.js';

export const MIN_COOLDOWN = 0.9;

export class CombatEngine {
  constructor({ playerMaxHp, playerBoard, enemyDef, onEvent, modifier = null, playerBuff = null, missingNotches = 0 }) {
    this.onEvent = onEvent || (() => {});
    this.modifier = modifier || null;
    this.playerBuff = playerBuff || null;
    this.missingNotches = Math.max(0, Math.floor(missingNotches || 0));
    this.mistStartTime = modifier && typeof modifier.mistStartTime === 'number'
      ? modifier.mistStartTime
      : 24.0;
    this.modifierApplied = false;
    this.time = 0;
    this.statusTickTimer = 0;
    this.finished = false;
    this.winner = null;

    this.player = {
      side: 'player',
      maxHp: playerMaxHp,
      hp: playerMaxHp,
      shield: 0,
      burn: 0,
      poison: 0,
      items: this.buildRuntimeItems(playerBoard, 'player')
    };

    this.enemy = {
      side: 'enemy',
      name: enemyDef.name,
      maxHp: enemyDef.hp,
      hp: enemyDef.hp,
      shield: 0,
      burn: 0,
      poison: 0,
      items: this.buildRuntimeItems(enemyDef.board, 'enemy')
    };

    this.playerSynergies = computeBoardSynergies(playerBoard);
    this.enemySynergies = computeBoardSynergies(enemyDef.board);
    this.bossMechanic = enemyDef.bossMechanic || null;
    this.bossMechanicTimer = 0;
    this.enemyPhase2Triggered = false;
    this.startEffectsApplied = false;

    this.stats = {
      duration: 0,
      player: this.initItemStats(this.player.items),
      enemy: this.initItemStats(this.enemy.items)
    };
  }

  initItemStats(items) {
    const map = {};
    for (const item of items) {
      map[item.uid] = {
        uid: item.uid,
        id: item.id,
        name: item.def.name,
        tier: item.tier,
        sigil: item.sigil,
        activations: 0,
        damageDealt: 0,
        shieldGained: 0,
        healDone: 0,
        burnApplied: 0,
        poisonApplied: 0
      };
    }
    return map;
  }

  getItemStat(fromItem) {
    if (!fromItem) return null;
    return this.stats[fromItem.side]?.[fromItem.uid] || null;
  }

  getCombatSummary() {
    const score = (row) =>
      row.damageDealt + row.shieldGained + row.healDone + (row.burnApplied + row.poisonApplied) * 3;
    const formatRows = (bucket) =>
      Object.values(bucket)
        .map((r) => ({ ...r, impact: score(r) }))
        .sort((a, b) => b.impact - a.impact || b.activations - a.activations);

    const playerRows = formatRows(this.stats.player);
    const enemyRows = formatRows(this.stats.enemy);
    return {
      duration: this.stats.duration,
      winner: this.winner,
      playerRows,
      enemyRows,
      mvp: playerRows[0] || null
    };
  }

  buildRuntimeItems(boardEntries, side) {
    // boardEntries: array of { slot, instance } or { slot, id, tier, sigil }
    const sorted = [...boardEntries].sort((a, b) => a.slot - b.slot);
    return sorted.map((entry) => {
      const id = entry.instance ? entry.instance.id : entry.id;
      const tier = entry.instance ? entry.instance.tier : (entry.tier || 0);
      const sigil = entry.instance ? entry.instance.sigil : (entry.sigil || null);
      const uid = entry.instance ? entry.instance.uid : `${side}_${entry.slot}_${id}`;
      const def = RELICS[id];
      const baseCooldown = sigil === 'sobrecarga'
        ? Math.max(MIN_COOLDOWN, Number((def.cooldown * 0.85).toFixed(2)))
        : Math.max(MIN_COOLDOWN, def.cooldown);
      return {
        uid,
        side,
        id,
        def,
        tier,
        sigil,
        slot: entry.slot,
        size: def.size,
        cooldown: baseCooldown,
        progress: 0,
        bonusPower: hasSigilResonance(def, sigil) ? 2 : 0,
        hasteTimer: 0,
        freezeTimer: 0,
        firstCastDone: false,
        pendingCasts: 0,
        castDelayTimer: 0
      };
    });
  }

  getNeighbors(actor, item) {
    const leftSlot = item.slot - 1;
    const rightSlot = item.slot + item.size;
    let left = null;
    let right = null;
    for (const other of actor.items) {
      if (other === item) continue;
      if (leftSlot >= other.slot && leftSlot < other.slot + other.size) left = other;
      if (rightSlot >= other.slot && rightSlot < other.slot + other.size) right = other;
    }
    return { left, right, both: [left, right].filter(Boolean) };
  }

  applyStartModifier() {
    if (this.modifierApplied || !this.modifier) return;
    this.modifierApplied = true;
    const mod = this.modifier;
    if (mod.startBurn > 0) {
      this.player.burn += mod.startBurn;
      this.enemy.burn += mod.startBurn;
      this.onEvent({ type: 'status', targetSide: 'player', status: 'burn', amount: mod.startBurn, fromItem: null });
      this.onEvent({ type: 'status', targetSide: 'enemy', status: 'burn', amount: mod.startBurn, fromItem: null });
    }
    if (mod.startFreeze > 0) {
      this.freezeRandomItems(this.player, 1, mod.startFreeze);
      this.freezeRandomItems(this.enemy, 1, mod.startFreeze);
    }
    if (mod.startHasteAll > 0) {
      for (const item of this.player.items) {
        this.applyHaste(item, mod.startHasteAll);
      }
      for (const item of this.enemy.items) {
        this.applyHaste(item, mod.startHasteAll);
      }
    }
  }

  applyStartSynergiesForSide(actor, opponent, synergies) {
    if (!synergies) return;
    const tempoTier = synergies.Tempo?.activeTier;
    if (tempoTier?.startHaste) {
      for (const item of actor.items) {
        if (item.def.tag === 'Tempo') {
          this.applyHaste(item, tempoTier.startHaste);
        }
      }
    }
    const miasmaTier = synergies.Miasma?.activeTier;
    if (miasmaTier?.enemyStartPoison) {
      opponent.poison += miasmaTier.enemyStartPoison;
      this.onEvent({
        type: 'status',
        targetSide: opponent.side,
        status: 'poison',
        amount: miasmaTier.enemyStartPoison,
        fromItem: null
      });
    }
    const armaduraTier = synergies.Armadura?.activeTier;
    if (armaduraTier?.startShield) {
      this.addShield(actor, armaduraTier.startShield, null);
    }
    const reliquiaTier = synergies.Relíquia?.activeTier;
    if (reliquiaTier?.relicStartPower) {
      for (const item of actor.items) {
        if (item.def.tag === 'Relíquia') {
          item.bonusPower += reliquiaTier.relicStartPower;
        }
      }
    }
  }

  update(dt) {
    if (this.finished) return;
    if (!this.startEffectsApplied) {
      this.startEffectsApplied = true;
      this.applyStartSynergiesForSide(this.player, this.enemy, this.playerSynergies);
      this.applyStartSynergiesForSide(this.enemy, this.player, this.enemySynergies);
      if (this.playerBuff) {
        if (this.playerBuff.shield > 0) {
          this.addShield(this.player, this.playerBuff.shield, null);
        }
        if (this.playerBuff.firstHaste > 0 && this.player.items.length > 0) {
          this.applyHaste(this.player.items[0], this.playerBuff.firstHaste);
        }
      }
    }
    if (!this.modifierApplied && this.modifier) {
      this.applyStartModifier();
    }
    this.time += dt;
    this.stats.duration = this.time;
    this.statusTickTimer += dt;

    // 1. Periodic Burn / Miasma / Midnight Fatigue every 1.0s
    while (this.statusTickTimer >= 1.0 && !this.finished) {
      this.statusTickTimer -= 1.0;
      this.processPeriodicEffects(this.player);
      this.processPeriodicEffects(this.enemy);
      if (this.checkEnd()) return;

      // Midnight Mist fatigue (default 24s, or earlier with Neblina dos Ciprestes modifier)
      if (this.time >= this.mistStartTime) {
        const mistDmg = Math.floor(6 + (this.time - this.mistStartTime) * 3.5);
        this.dealDamage(this.player, mistDmg, true, 'Névoa');
        this.dealDamage(this.enemy, mistDmg, true, 'Névoa');
        if (this.checkEnd()) return;
      }
    }

    // 2. Advance Item Cooldowns & Multicasts
    this.stepActorItems(this.player, this.enemy, dt);
    if (this.checkEnd()) return;
    this.stepActorItems(this.enemy, this.player, dt);
    if (this.checkEnd()) return;

    // 3. Boss Exclusive Periodic Mechanics
    this.stepBossMechanic(dt);
    this.checkEnd();
  }

  stepBossMechanic(dt) {
    if (!this.bossMechanic || this.finished) return;
    const interval = this.bossMechanic.interval || 0;
    if (interval <= 0) return;

    this.bossMechanicTimer += dt;
    while (this.bossMechanicTimer >= interval && !this.finished) {
      this.bossMechanicTimer -= interval;
      const mech = this.bossMechanic;
      switch (mech.id) {
        case 'veu_corrosivo':
          this.applyStatus(this.enemy, this.player, 'poison', 2, null);
          this.onEvent({
            type: 'boss_mechanic',
            id: mech.id,
            name: mech.name,
            text: '+2 Miasma (Véu Corrosivo)',
            isPhase2: false
          });
          break;
        case 'pendulo_descompassado': {
          const targets = this.player.items.filter((it) => it.sigil !== 'ancora');
          if (targets.length > 0) {
            const fastest = [...targets].sort((a, b) => a.cooldown - b.cooldown)[0];
            fastest.freezeTimer = Math.max(fastest.freezeTimer, 1.4);
            this.onEvent({ type: 'freeze', side: 'player', item: fastest, duration: 1.4 });
            this.onEvent({
              type: 'boss_mechanic',
              id: mech.id,
              name: mech.name,
              text: `${fastest.def.name} congelado!`,
              isPhase2: false
            });
          }
          break;
        }
        case 'aria_crescendo':
          for (const item of this.enemy.items) {
            item.bonusPower += 3;
            this.onEvent({ type: 'buff', side: 'enemy', item, amount: 3 });
          }
          this.onEvent({
            type: 'boss_mechanic',
            id: mech.id,
            name: mech.name,
            text: '+3 Poder em toda a mesa inimiga!',
            isPhase2: false
          });
          break;
        case 'picotador_final': {
          if (this.player.items.length > 0) {
            const victim = this.player.items[Math.floor(Math.random() * this.player.items.length)];
            victim.progress = Math.max(0, victim.progress - 1.5);
          }
          if (this.enemy.items.length > 0) {
            const boosted = this.enemy.items[Math.floor(Math.random() * this.enemy.items.length)];
            this.applyHaste(boosted, 1.5);
          }
          this.onEvent({
            type: 'boss_mechanic',
            id: mech.id,
            name: mech.name,
            text: 'Ritmo picotado (-1.5s carga / +1.5s Pressa)!',
            isPhase2: false
          });
          break;
        }
      }
    }
  }

  checkBossPhase2() {
    if (this.enemyPhase2Triggered || !this.bossMechanic || this.finished) return;
    if (this.enemy.hp <= 0 || this.enemy.hp > this.enemy.maxHp * 0.5) return;

    this.enemyPhase2Triggered = true;
    const mech = this.bossMechanic;
    let text = `FASE 2: ${mech.name.toUpperCase()}!`;
    let punchConductor = false;

    switch (mech.id) {
      case 'veu_corrosivo':
        this.addShield(this.enemy, 25, null);
        this.applyStatus(this.enemy, this.player, 'poison', 3, null);
        text = 'FASE 2 · VÉU CORROSIVO (+25 Escudo & +3 Miasma)!';
        break;
      case 'pendulo_descompassado':
        for (const item of this.enemy.items) {
          this.applyHaste(item, 2.5);
        }
        text = 'FASE 2 · PÊNDULO DESCOMPASSADO (Pressa Global)!';
        break;
      case 'fornalha_1924': {
        const burst = Math.floor(this.player.burn * 0.5);
        if (burst > 0) {
          this.dealDamage(this.player, burst, false, 'Fornalha de 1924', null);
        }
        this.addShield(this.enemy, 30, null);
        text = `FASE 2 · FORNALHA DE 1924 (${burst > 0 ? `${burst} Dano de Chama + ` : ''}+30 Escudo)!`;
        break;
      }
      case 'aria_crescendo':
        for (const item of this.enemy.items) {
          this.chargeItem(item, 1.5);
        }
        text = 'FASE 2 · ÁRIA DO CRESCENDO (+1.5s Carga Global)!';
        break;
      case 'picotador_final':
        this.addShield(this.enemy, 60, null);
        this.mistStartTime = Math.max(8.0, this.mistStartTime - 4.0);
        punchConductor = true;
        text = 'FASE 2 · FÚRIA DA LOCOMOTIVA (+60 Escudo & Névoa -4s)!';
        break;
    }

    this.onEvent({
      type: 'boss_mechanic',
      id: mech.id,
      name: mech.name,
      text,
      isPhase2: true,
      quote: mech.phase2Quote || '',
      punchConductor
    });
  }

  processPeriodicEffects(target) {
    if (target.burn > 0) {
      const dmg = target.burn;
      target.burn = Math.max(0, target.burn - 1);
      this.dealDamage(target, dmg, false, 'Chama');
    }
    if (target.poison > 0 && target.hp > 0) {
      const dmg = target.poison;
      this.dealDamage(target, dmg, true, 'Miasma');
    }
  }

  stepActorItems(actor, opponent, dt) {
    for (const item of actor.items) {
      if (this.finished) return;

      if (item.freezeTimer > 0) {
        item.freezeTimer = Math.max(0, item.freezeTimer - dt);
        continue;
      }

      // Follow-up multicast bursts
      if (item.pendingCasts > 0) {
        item.castDelayTimer -= dt;
        if (item.castDelayTimer <= 0) {
          item.pendingCasts--;
          item.castDelayTimer = 0.22;
          this.triggerItemEffect(actor, opponent, item, true);
          if (this.checkEnd()) return;
        }
      }

      if (item.hasteTimer > 0) {
        item.hasteTimer = Math.max(0, item.hasteTimer - dt);
      }

      const rate = item.hasteTimer > 0 ? 2.0 : 1.0;
      item.progress += dt * rate;

      if (item.progress >= item.cooldown) {
        item.progress -= item.cooldown;
        const totalCasts = this.computeCastCount(actor, item);
        this.triggerItemEffect(actor, opponent, item, false);
        if (totalCasts > 1) {
          item.pendingCasts += totalCasts - 1;
          item.castDelayTimer = 0.22;
        }
        if (this.checkEnd()) return;
      }
    }
  }

  computeCastCount(actor, item) {
    let casts = item.def.stats.multicast || 1;
    const tagCond = item.def.stats.multicastIfTagAdj;
    if (tagCond) {
      const { both } = this.getNeighbors(actor, item);
      if (both.some((n) => n.def.tag === tagCond.tag)) {
        casts = Math.max(casts, tagCond.casts);
      }
    }
    if (item.sigil === 'eco') {
      casts += 1;
    }
    return casts;
  }

  isEdgeSlot(item) {
    return item.slot === 0 || (item.slot + item.size) >= BOARD_SLOTS;
  }

  isCenterSurrounded(actor, item) {
    const { left, right } = this.getNeighbors(actor, item);
    return Boolean(left && right);
  }

  triggerItemEffect(actor, opponent, item, isEcho) {
    const t = item.tier;
    const s = item.def.stats;
    const notchBonus = (s.notchScaling && actor.side === 'player' && this.missingNotches > 0)
      ? this.missingNotches * s.notchScaling[t]
      : 0;
    const edgeActive = Boolean(s.edgeBonus && this.isEdgeSlot(item));
    const centerActive = Boolean(s.centerBonus && this.isCenterSurrounded(actor, item));
    const bonus = item.bonusPower + notchBonus
      + (edgeActive && s.edgeBonus.power ? s.edgeBonus.power[t] : 0)
      + (centerActive && s.centerBonus.power ? s.centerBonus.power[t] : 0);
    const { right, both } = this.getNeighbors(actor, item);

    const stat = this.getItemStat(item);
    if (stat) stat.activations += 1;

    this.onEvent({
      type: 'activate',
      side: actor.side,
      item,
      isEcho
    });

    // Direct Damage (with optional Execute bonus below 40% HP + Edge/Center bonus)
    if (s.damage) {
      let dmgAmt = s.damage[t] + bonus
        + (edgeActive && s.edgeBonus.damage ? s.edgeBonus.damage[t] : 0)
        + (centerActive && s.centerBonus.damage ? s.centerBonus.damage[t] : 0);
      if (s.executeBonusPct && opponent.hp < opponent.maxHp * 0.4) {
        dmgAmt = Math.round(dmgAmt * (1 + s.executeBonusPct[t]));
      }
      this.dealDamage(opponent, dmgAmt, false, item.def.name, item);
    } else if ((edgeActive && s.edgeBonus.damage) || (centerActive && s.centerBonus.damage)) {
      const posDmg = (edgeActive && s.edgeBonus.damage ? s.edgeBonus.damage[t] : 0)
        + (centerActive && s.centerBonus.damage ? s.centerBonus.damage[t] : 0)
        + bonus;
      this.dealDamage(opponent, posDmg, false, item.def.name, item);
    }

    // Tag-Count Scaling Damage (e.g. Vitrola Imperial)
    if (s.dmgPerTagOnBoard) {
      const count = actor.items.filter((it) => it.def.tag === s.dmgPerTagOnBoard.tag).length;
      if (count > 0) {
        this.dealDamage(opponent, count * s.dmgPerTagOnBoard.amount[t], false, item.def.name, item);
      }
    }

    // Shield Gain (before shield-slam! + Edge/Center bonus)
    let shieldGainedThisCast = 0;
    if (s.shield) {
      const gained = Math.round(
        s.shield[t] + bonus
        + (edgeActive && s.edgeBonus.shield ? s.edgeBonus.shield[t] : 0)
        + (centerActive && s.centerBonus.shield ? s.centerBonus.shield[t] : 0)
      );
      this.addShield(actor, gained, item);
      shieldGainedThisCast += gained;
    }

    // Shield Conversion (e.g. Baú Acorrentado: excess shield -> heal/damage)
    if (s.shieldConvert && actor.shield >= s.shieldConvert.threshold) {
      if (s.shieldConvert.healPct) {
        const healAmt = Math.max(1, Math.round(actor.shield * s.shieldConvert.healPct[t]));
        this.healActor(actor, healAmt, item);
      }
      if (s.shieldConvert.dmgPct) {
        const convDmg = Math.max(1, Math.round(actor.shield * s.shieldConvert.dmgPct[t]));
        this.dealDamage(opponent, convDmg, false, 'Conversão', item);
      }
    }

    // Shield Slam (Mala Diplomática)
    if (s.shieldSlamPct) {
      const slam = Math.max(4, Math.round(actor.shield * s.shieldSlamPct[t]) + bonus);
      this.dealDamage(opponent, slam, false, item.def.name, item);
    }

    // Bonus damage if target already burning (Lanterna de Neblina)
    if (s.bonusBurnDmg && opponent.burn > 0) {
      this.dealDamage(opponent, s.bonusBurnDmg[t] + bonus, false, item.def.name, item);
    }

    const alreadySaturated = (opponent.burn + opponent.poison) >= 15;

    // Burn
    if (s.burn) {
      const burnAmt = s.burn[t] + Math.floor(bonus * 0.5)
        + (edgeActive && s.edgeBonus.burn ? s.edgeBonus.burn[t] : 0)
        + (centerActive && s.centerBonus.burn ? s.centerBonus.burn[t] : 0);
      this.applyStatus(actor, opponent, 'burn', burnAmt, item);
    }

    // Burn Detonation (e.g. Manômetro da Caldeira: >= threshold burn -> burst damage & consume)
    if (s.burnDetonate && opponent.burn >= s.burnDetonate.threshold) {
      const detDmg = Math.max(1, Math.round(opponent.burn * s.burnDetonate.mult[t]) + bonus);
      const consume = Math.floor(opponent.burn * (s.burnDetonate.consumeRatio ?? 0.5));
      opponent.burn = Math.max(0, opponent.burn - consume);
      this.dealDamage(opponent, detDmg, false, 'Detonação', item);
    }

    // Poison / Miasma
    if (s.poison) {
      const poisonAmt = s.poison[t] + Math.floor(bonus * 0.5)
        + (edgeActive && s.edgeBonus.poison ? s.edgeBonus.poison[t] : 0)
        + (centerActive && s.centerBonus.poison ? s.centerBonus.poison[t] : 0);
      this.applyStatus(actor, opponent, 'poison', poisonAmt, item);
    }

    // Crescendo wave (Órgão dos Suspiros)
    if (s.crescendoDmg && alreadySaturated) {
      this.dealDamage(opponent, s.crescendoDmg[t] + bonus, false, 'Crescendo', item);
    }

    // Heal / Drain (+ Edge/Center bonus)
    if (s.heal) {
      const healAmt = s.heal[t] + Math.floor(bonus * 0.5)
        + (edgeActive && s.edgeBonus.heal ? s.edgeBonus.heal[t] : 0)
        + (centerActive && s.centerBonus.heal ? s.centerBonus.heal[t] : 0);
      this.healActor(actor, healAmt, item);
    }

    // Cleanse Self (Burn & Miasma)
    if (s.cleanseSelf) {
      const amt = s.cleanseSelf[t];
      const burnCleared = Math.min(actor.burn, amt);
      const poisonCleared = Math.min(actor.poison, amt);
      actor.burn -= burnCleared;
      actor.poison -= poisonCleared;
      if (burnCleared + poisonCleared > 0) {
        this.onEvent({ type: 'buff', side: actor.side, item, amount: burnCleared + poisonCleared });
      }
    }

    // Haste Adjacents
    if (s.hasteAdj) {
      both.forEach((n) => this.applyHaste(n, s.hasteAdj[t]));
    }

    // Haste Adjacents matching Tag (e.g. Bússola Quebrada)
    if (s.hasteAdjByTag) {
      both
        .filter((n) => n.def.tag === s.hasteAdjByTag.tag)
        .forEach((n) => this.applyHaste(n, s.hasteAdjByTag.duration[t]));
    }

    // Haste All
    if (s.hasteAll) {
      actor.items.forEach((n) => this.applyHaste(n, s.hasteAll[t]));
    }

    // Charge Right Neighbor
    if (s.chargeRight && right) {
      this.chargeItem(right, s.chargeRight[t]);
    }

    // Charge Both Neighbors
    if (s.chargeAdj) {
      both.forEach((n) => this.chargeItem(n, s.chargeAdj[t]));
    }

    // Buff Neighbors Power
    if (s.buffNeighbors) {
      both.forEach((n) => {
        n.bonusPower += s.buffNeighbors[t];
        this.onEvent({ type: 'buff', side: actor.side, item: n, amount: s.buffNeighbors[t] });
      });
    }

    // Buff Adjacents matching Tag (e.g. Caixinha de Música)
    if (s.buffAdjByTag) {
      both
        .filter((n) => n.def.tag === s.buffAdjByTag.tag)
        .forEach((n) => {
          n.bonusPower += s.buffAdjByTag.power[t];
          this.onEvent({ type: 'buff', side: actor.side, item: n, amount: s.buffAdjByTag.power[t] });
        });
    }

    // Freeze Enemy Item(s)
    if (s.freezeDur) {
      const count = s.freezeTargets ? s.freezeTargets[t] : 1;
      this.freezeRandomItems(opponent, count, s.freezeDur[t]);
    }

    // Self-Accelerate Cooldown (Locomotiva em Miniatura — clamped by global MIN_COOLDOWN)
    if (s.accelPct) {
      item.cooldown = Math.max(MIN_COOLDOWN, Number((item.cooldown * (1 - s.accelPct)).toFixed(2)));
    }

    // === RISK / SELF-COST EFFECTS ===
    if (s.selfDamage) {
      this.dealDamage(actor, s.selfDamage[t], true, 'Custo', item);
    }
    if (s.selfBurn) {
      this.applyStatus(actor, actor, 'burn', s.selfBurn[t], item);
    }
    if (s.selfFreezeAlly) {
      const otherAllies = actor.items.filter((it) => it !== item);
      const freezeTargetPool = otherAllies.length > 0 ? otherAllies : actor.items;
      this.freezeRandomItems({ side: actor.side, items: freezeTargetPool }, 1, s.selfFreezeAlly[t]);
    }

    // === SIGIL EFFECTS ===
    if (item.sigil === 'pressa' && right) {
      this.applyHaste(right, 1.6);
    }
    if (item.sigil === 'brasa') {
      this.applyStatus(actor, opponent, 'burn', 4, item);
    }
    if (item.sigil === 'geada' && !item.firstCastDone) {
      this.freezeRandomItems(opponent, 1, 2.0);
    }
    if (item.sigil === 'dreno') {
      this.healActor(actor, 9, item);
    }
    if (item.sigil === 'bastiao') {
      this.addShield(actor, 14, item);
      shieldGainedThisCast += 14;
    }
    if (item.sigil === 'sobrecarga') {
      this.dealDamage(actor, 4, true, 'Sobrecarga', item);
    }
    if (item.sigil === 'espelho' && shieldGainedThisCast > 0) {
      this.dealDamage(opponent, Math.max(1, Math.round(shieldGainedThisCast * 0.5)), false, 'Espelho', item);
    }
    if (item.sigil === 'sifao') {
      if (opponent.items.length > 0) {
        const victim = opponent.items[Math.floor(Math.random() * opponent.items.length)];
        victim.progress = Math.max(0, victim.progress - 0.6);
      }
      if (right) {
        this.chargeItem(right, 0.6);
      }
    }

    // === TAG SYNERGY: OCULTO (grow on Occult item activation) ===
    const actorSyn = actor.side === 'player' ? this.playerSynergies : this.enemySynergies;
    const occultGrow = actorSyn?.Oculto?.activeTier?.occultGrow || 0;
    if (occultGrow > 0 && item.def.tag === 'Oculto') {
      item.bonusPower += occultGrow;
      this.onEvent({ type: 'buff', side: actor.side, item, amount: occultGrow });
    }

    item.firstCastDone = true;

    // === REACTIVE BOARD PASSIVES ===
    // 1. Chave do Quarto 13 grows when an adjacent item activates
    both.forEach((neighbor) => {
      if (neighbor.def.stats.growOnAdj) {
        const gain = neighbor.def.stats.growOnAdj[neighbor.tier];
        neighbor.bonusPower += gain;
        this.onEvent({ type: 'buff', side: actor.side, item: neighbor, amount: gain });
      }
    });

    // 2. Baú Acorrentado charges whenever any other friendly item activates
    for (const other of actor.items) {
      if (other !== item && other.def.stats.selfChargeOnAny) {
        this.chargeItem(other, other.def.stats.selfChargeOnAny[other.tier]);
      }
    }
  }

  dealDamage(target, amount, ignoreShield = false, source = '', fromItem = null) {
    if (amount <= 0 || this.finished) return;
    let remaining = Math.round(amount);
    if (!ignoreShield && target.shield > 0) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      target.hp = Math.max(0, target.hp - remaining);
    }
    const roundedAmt = Math.round(amount);
    if (fromItem && target.side !== fromItem.side) {
      const stat = this.getItemStat(fromItem);
      if (stat) stat.damageDealt += roundedAmt;
    }
    this.onEvent({
      type: 'damage',
      targetSide: target.side,
      amount: roundedAmt,
      hpDamage: remaining,
      ignoreShield,
      source,
      fromItem
    });
    if (target === this.enemy && remaining > 0) {
      this.checkBossPhase2();
    }
  }

  addShield(actor, amount, fromItem = null) {
    const val = Math.round(amount);
    actor.shield += val;
    if (fromItem && val > 0) {
      const stat = this.getItemStat(fromItem);
      if (stat) stat.shieldGained += val;
    }
    this.onEvent({ type: 'shield', side: actor.side, amount: val, fromItem });
    if (actor === this.enemy && val > 0 && this.bossMechanic?.id === 'fornalha_1924' && !this.finished) {
      this.applyStatus(this.enemy, this.player, 'burn', 2, null);
    }
  }

  healActor(actor, amount, fromItem = null) {
    if (this.finished || actor.hp <= 0 || amount <= 0) return;
    const before = actor.hp;
    actor.hp = Math.min(actor.maxHp, actor.hp + Math.round(amount));
    const gained = actor.hp - before;
    if (gained > 0) {
      if (fromItem) {
        const stat = this.getItemStat(fromItem);
        if (stat) stat.healDone += gained;
      }
      this.onEvent({ type: 'heal', side: actor.side, amount: gained, fromItem });
    }
  }

  applyStatus(actor, target, status, amount, fromItem = null) {
    if (amount <= 0) return;
    let total = amount;
    if (status === 'burn' && target !== actor) {
      const actorSyn = actor.side === 'player' ? this.playerSynergies : this.enemySynergies;
      total += actorSyn?.Chama?.activeTier?.extraBurn || 0;
    }
    target[status] += total;
    if (fromItem && target !== actor) {
      const stat = this.getItemStat(fromItem);
      if (stat) {
        if (status === 'burn') stat.burnApplied += total;
        else if (status === 'poison') stat.poisonApplied += total;
      }
    }
    this.onEvent({ type: 'status', targetSide: target.side, status, amount: total, fromItem });

    // Urna de Obsidiana grows whenever friendly side applies Burn or Poison to an opponent
    if (target !== actor) {
      for (const other of actor.items) {
        if (other.def.stats.growOnStatus) {
          const gain = other.def.stats.growOnStatus[other.tier];
          other.bonusPower += gain;
          this.onEvent({ type: 'buff', side: actor.side, item: other, amount: gain });
        }
      }
    }
  }

  applyHaste(item, duration) {
    item.hasteTimer = Math.max(item.hasteTimer, duration);
    this.onEvent({ type: 'haste', side: item.side, item, duration });
  }

  chargeItem(item, seconds) {
    if (item.freezeTimer > 0) return;
    item.progress = Math.min(item.cooldown, item.progress + seconds);
    this.onEvent({ type: 'charge', side: item.side, item, seconds });
  }

  freezeRandomItems(opponent, count, duration) {
    if (!opponent.items.length) return;
    const eligible = opponent.items.filter((it) => it.sigil !== 'ancora');
    if (!eligible.length) return;
    const shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };
    const unfrozen = shuffle(eligible.filter((it) => it.freezeTimer <= 0));
    const frozen = shuffle(eligible.filter((it) => it.freezeTimer > 0));
    const pool = [...unfrozen, ...frozen];
    pool.slice(0, count).forEach((targetItem) => {
      targetItem.freezeTimer = Math.max(targetItem.freezeTimer, duration);
      this.onEvent({ type: 'freeze', side: opponent.side, item: targetItem, duration });
    });
  }

  checkEnd() {
    if (this.finished) return true;
    if (this.enemy.hp <= 0) {
      this.finished = true;
      this.winner = 'player';
      this.onEvent({ type: 'end', winner: 'player' });
      return true;
    }
    if (this.player.hp <= 0) {
      this.finished = true;
      this.winner = 'enemy';
      this.onEvent({ type: 'end', winner: 'enemy' });
      return true;
    }
    return false;
  }
}

