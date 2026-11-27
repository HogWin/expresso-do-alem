// Real-time Auto-Battler Engine (The Bazaar Cooldown + Adjacency + Inscryption Sigils)

import { RELICS, SIGILS } from './data.js';

export class CombatEngine {
  constructor({ playerMaxHp, playerBoard, enemyDef, onEvent }) {
    this.onEvent = onEvent || (() => {});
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
      return {
        uid,
        side,
        id,
        def,
        tier,
        sigil,
        slot: entry.slot,
        size: def.size,
        cooldown: def.cooldown,
        progress: 0,
        bonusPower: 0,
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

  update(dt) {
    if (this.finished) return;
    this.time += dt;
    this.statusTickTimer += dt;

    // 1. Periodic Burn / Miasma / Midnight Fatigue every 1.0s
    while (this.statusTickTimer >= 1.0 && !this.finished) {
      this.statusTickTimer -= 1.0;
      this.processPeriodicEffects(this.player);
      if (this.checkEnd()) return;
      this.processPeriodicEffects(this.enemy);
      if (this.checkEnd()) return;

      // Midnight Mist fatigue after 24s (prevents infinite stalemates, like The Bazaar sandstorm)
      if (this.time >= 24.0) {
        const mistDmg = Math.floor(6 + (this.time - 24.0) * 3.5);
        this.dealDamage(this.player, mistDmg, true, 'Névoa');
        this.dealDamage(this.enemy, mistDmg, true, 'Névoa');
        if (this.checkEnd()) return;
      }
    }

    // 2. Advance Item Cooldowns & Multicasts
    this.stepActorItems(this.player, this.enemy, dt);
    if (this.checkEnd()) return;
    this.stepActorItems(this.enemy, this.player, dt);
    this.checkEnd();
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

      if (item.freezeTimer > 0) {
        item.freezeTimer = Math.max(0, item.freezeTimer - dt);
        continue;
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
    if (item.id === 'campainha_hotel') {
      const { both } = this.getNeighbors(actor, item);
      if (both.some((n) => n.def.tag === 'Tempo')) {
        casts = 2;
      }
    }
    if (item.sigil === 'eco') {
      casts += 1;
    }
    return casts;
  }

  triggerItemEffect(actor, opponent, item, isEcho) {
    const t = item.tier;
    const s = item.def.stats;
    const bonus = item.bonusPower;
    const { right, both } = this.getNeighbors(actor, item);

    this.onEvent({
      type: 'activate',
      side: actor.side,
      item,
      isEcho
    });

    // Direct Damage
    if (s.damage) {
      this.dealDamage(opponent, s.damage[t] + bonus, false, item.def.name, item);
    }

    // Shield Gain (before shield-slam!)
    if (s.shield) {
      this.addShield(actor, s.shield[t] + bonus, item);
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

    // Burn
    if (s.burn) {
      this.applyStatus(actor, opponent, 'burn', s.burn[t] + Math.floor(bonus * 0.5), item);
    }

    // Poison / Miasma
    if (s.poison) {
      this.applyStatus(actor, opponent, 'poison', s.poison[t] + Math.floor(bonus * 0.5), item);
    }

    // Crescendo wave (Órgão dos Suspiros)
    if (s.crescendoDmg && (opponent.burn + opponent.poison) >= 15) {
      this.dealDamage(opponent, s.crescendoDmg[t] + bonus, false, 'Crescendo', item);
    }

    // Heal / Drain
    if (s.heal) {
      this.healActor(actor, s.heal[t] + Math.floor(bonus * 0.5), item);
    }

    // Haste Adjacents
    if (s.hasteAdj) {
      both.forEach((n) => this.applyHaste(n, s.hasteAdj[t]));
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

    // Freeze Enemy Item(s)
    if (s.freezeDur) {
      const count = s.freezeTargets ? s.freezeTargets[t] : 1;
      this.freezeRandomItems(opponent, count, s.freezeDur[t]);
    }

    // Self-Accelerate Cooldown (Locomotiva em Miniatura)
    if (s.accelPct) {
      item.cooldown = Math.max(1.2, item.cooldown * (1 - s.accelPct));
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
    this.onEvent({
      type: 'damage',
      targetSide: target.side,
      amount: Math.round(amount),
      hpDamage: remaining,
      ignoreShield,
      source,
      fromItem
    });
  }

  addShield(actor, amount, fromItem = null) {
    const val = Math.round(amount);
    actor.shield += val;
    this.onEvent({ type: 'shield', side: actor.side, amount: val, fromItem });
  }

  healActor(actor, amount, fromItem = null) {
    const before = actor.hp;
    actor.hp = Math.min(actor.maxHp, actor.hp + Math.round(amount));
    const gained = actor.hp - before;
    if (gained > 0) {
      this.onEvent({ type: 'heal', side: actor.side, amount: gained, fromItem });
    }
  }

  applyStatus(actor, target, status, amount, fromItem = null) {
    if (amount <= 0) return;
    target[status] += amount;
    this.onEvent({ type: 'status', targetSide: target.side, status, amount, fromItem });

    // Urna de Obsidiana grows whenever friendly side applies Burn or Poison
    for (const other of actor.items) {
      if (other.def.stats.growOnStatus) {
        const gain = other.def.stats.growOnStatus[other.tier];
        other.bonusPower += gain;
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
    const pool = [...opponent.items].sort(() => Math.random() - 0.5);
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

