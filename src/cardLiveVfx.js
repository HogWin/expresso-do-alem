// Procedural Live Card VFX Manager (Canvas 2D -> Three.js CanvasTexture)
// Brings cards to life (flickering flames, embers, attack bursts) directly inside
// the Inscryption card frame while preserving full stats, tiers, and sigils.
// Automatically yields if a card has an external .riv file registered in RiveCardManager.

import * as THREE from 'three';
import { RELICS } from './data.js';
import { renderInscryptionCardCanvas } from './card2d.js';

const CARD_W = 420;
const CARD_H = 560;
const ART_X = 32;
const ART_Y = 118;
const ART_W = CARD_W - 64; // 356
const ART_H = 224;

// Registry of cards with built-in procedural live animations (expanded per Etapa)
const LIVE_ANIMATORS = {
  isqueiro_latao: createLighterFireAnimator,
  lanterna_neblina: createFogLanternAnimator,
  candelabro_veludo: createCandelabraAnimator,
  caldeira_instavel: createBoilerAnimator,
  locomotiva_miniatura: createLocomotiveAnimator
};

export function hasBuiltInCardAnimator(relicId) {
  return Boolean(LIVE_ANIMATORS[relicId]);
}

/**
 * Etapa 1.1 — Isqueiro de Latão
 * Organic flickering spectral flame + rising embers + warm candlelight glow,
 * reacting to hover, attack flare, haste, and freeze states.
 */
function createLighterFireAnimator() {
  const embers = [];
  const maxEmbers = 22;
  const maxBurstEmbers = 36;

  // Wick origin positioned inside the art window (aligned with isqueiro_latao.webp & woodcut)
  const wickX = CARD_W * 0.50;
  const wickY = ART_Y + ART_H * 0.44;

  function spawnEmber(burst = false) {
    const spread = burst ? 54 : 26;
    const speedY = burst ? (95 + Math.random() * 120) : (32 + Math.random() * 52);
    embers.push({
      x: wickX + (Math.random() - 0.5) * spread,
      y: wickY - 8 + (Math.random() - 0.5) * 18,
      vx: (Math.random() - 0.5) * (burst ? 95 : 28),
      vy: -speedY,
      life: 0,
      maxLife: burst ? (0.45 + Math.random() * 0.45) : (0.7 + Math.random() * 0.9),
      size: burst ? (2.2 + Math.random() * 3.0) : (1.3 + Math.random() * 2.2),
      hue: 22 + Math.random() * 28
    });
  }

  // Seed initial ambient embers
  for (let i = 0; i < 8; i++) {
    spawnEmber(false);
    embers[i].life = Math.random() * embers[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstEmbers - embers.length);
        const toSpawn = Math.min(14, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnEmber(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare; // 0..1 decaying after attack
      const hoverBoost = state.hover ? 0.28 : 0;
      const hasteBoost = state.haste ? 0.32 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.35);

      const speed = frozen ? 2.0 : (state.haste ? 12.0 : 7.5);
      const sway = Math.sin(t * speed) * 4.5 + Math.cos(t * speed * 1.7) * 2.5;
      const flicker = 0.88 + Math.sin(t * speed * 2.1) * 0.12 + Math.cos(t * speed * 3.3) * 0.06;

      ctx.save();
      // Clip strictly inside the card's illustration window
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Warm radial candlelight aura radiating from the wick
      const auraR = (78 + flare * 70) * intensity * flicker;
      const aura = ctx.createRadialGradient(
        wickX + sway * 0.4, wickY - 14, 4,
        wickX, wickY - 10, Math.max(18, auraR)
      );
      if (frozen) {
        aura.addColorStop(0, 'rgba(140, 225, 255, 0.42)');
        aura.addColorStop(0.5, 'rgba(65, 165, 235, 0.16)');
        aura.addColorStop(1, 'rgba(20, 60, 110, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 210, 105, ${Math.min(0.68, 0.42 * intensity)})`);
        aura.addColorStop(0.45, `rgba(255, 110, 30, ${Math.min(0.42, 0.24 * intensity)})`);
        aura.addColorStop(1, 'rgba(180, 40, 5, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Layered organic flame tongues (outer crimson/orange -> mid amber -> white-gold core)
      const flameH = (50 + flare * 46) * intensity * flicker;
      const flameW = (20 + flare * 16) * Math.min(1.5, intensity);

      const drawTongue = (scaleW, scaleH, offsetX, colorTop, colorBot) => {
        const fh = flameH * scaleH;
        const fw = flameW * scaleW;
        const tipX = wickX + sway * scaleH + offsetX;
        const tipY = wickY - fh;

        const g = ctx.createLinearGradient(wickX, wickY + 6, tipX, tipY);
        g.addColorStop(0, colorBot);
        g.addColorStop(1, colorTop);

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(wickX, wickY + 5);
        ctx.bezierCurveTo(
          wickX - fw, wickY - fh * 0.22,
          tipX - fw * 0.55, wickY - fh * 0.72,
          tipX, tipY
        );
        ctx.bezierCurveTo(
          tipX + fw * 0.55, wickY - fh * 0.72,
          wickX + fw, wickY - fh * 0.22,
          wickX, wickY + 5
        );
        ctx.fill();
      };

      if (frozen) {
        drawTongue(0.85, 0.85, 0, 'rgba(150, 235, 255, 0.0)', 'rgba(90, 195, 255, 0.55)');
        drawTongue(0.45, 0.55, 0, 'rgba(235, 252, 255, 0.0)', 'rgba(220, 248, 255, 0.75)');
      } else {
        drawTongue(1.18, 1.08, sway * 0.25, 'rgba(255, 70, 10, 0.0)', 'rgba(255, 92, 22, 0.58)');
        drawTongue(0.82, 0.88, -sway * 0.15, 'rgba(255, 175, 45, 0.05)', 'rgba(255, 195, 65, 0.72)');
        drawTongue(0.44, 0.56, 0, 'rgba(255, 250, 210, 0.15)', 'rgba(255, 252, 225, 0.88)');
      }

      // 3. Rising embers / sparks
      if (!frozen && embers.length < maxEmbers && Math.random() < dt * (7 + (state.hover ? 6 : 0))) {
        spawnEmber(false);
      }

      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife) {
          embers.splice(i, 1);
          continue;
        }
        e.x += (e.vx + Math.sin(t * 6 + i) * 14) * dt;
        e.y += e.vy * dt;
        e.vx *= Math.max(0, 1 - dt * 1.4);

        const p = e.life / e.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.35 : 0.92);
        const r = Math.max(0.5, e.size * (1 - p * 0.5));

        ctx.fillStyle = frozen
          ? `rgba(170, 235, 255, ${alpha})`
          : `hsla(${e.hue}, 100%, ${65 + (1 - p) * 25}%, ${alpha})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Attack burst flash across the illustration border
      if (flare > 0.05) {
        ctx.fillStyle = `rgba(255, 160, 50, ${flare * 0.24})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 1.2 — Lanterna de Neblina
 * Pulsing brass lantern beacon + volumetric amber light rays cutting through
 * drifting ghostly fog wisps + rising warm ember motes, reactive to hover,
 * attack flare, haste, and freeze states.
 */
function createFogLanternAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.48;

  const mists = Array.from({ length: 7 }, (_, i) => ({
    x: ART_X + ((i / 7) * (ART_W + 120)) - 60,
    y: ART_Y + ART_H * (0.56 + (i % 3) * 0.14),
    rx: 68 + (i % 3) * 26,
    ry: 18 + (i % 2) * 10,
    speed: 14 + (i % 4) * 7,
    phase: i * 1.15
  }));

  const motes = [];
  const maxMotes = 18;
  const maxBurstMotes = 34;

  function spawnMote(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (65 + Math.random() * 110) : (18 + Math.random() * 34);
    motes.push({
      x: cx + (Math.random() - 0.5) * (burst ? 44 : 110),
      y: cy + (Math.random() - 0.5) * (burst ? 36 : 70),
      vx: burst ? Math.cos(angle) * speed : (10 + Math.random() * 18),
      vy: burst ? Math.sin(angle) * speed - 25 : -(14 + Math.random() * 24),
      life: 0,
      maxLife: burst ? (0.45 + Math.random() * 0.4) : (1.1 + Math.random() * 1.1),
      size: burst ? (2.0 + Math.random() * 2.8) : (1.2 + Math.random() * 2.0)
    });
  }

  for (let i = 0; i < 8; i++) {
    spawnMote(false);
    motes[i].life = Math.random() * motes[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstMotes - motes.length);
        const toSpawn = Math.min(14, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnMote(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.32 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.36
        : (1.0 + hoverBoost + hasteBoost + flare * 1.4);
      const speedMul = frozen ? 0.3 : (state.haste ? 1.7 : 1.0);
      const pulse = 0.90 + Math.sin(t * 4.2 * speedMul) * 0.08 + Math.cos(t * 9.5 * speedMul) * 0.04;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      // 1. Volumetric sweeping light rays radiating from the lantern glass
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const raySpread = (115 + flare * 85) * intensity;
      for (let i = -1; i <= 1; i++) {
        const angle = i * 0.48 + Math.sin(t * 1.3 * speedMul + i) * 0.08;
        const endX = cx + Math.sin(angle) * raySpread * 1.5;
        const endY = cy + Math.cos(angle) * raySpread * 0.65;
        const rayGrad = ctx.createLinearGradient(cx, cy, endX, endY);
        if (frozen) {
          rayGrad.addColorStop(0, `rgba(145, 225, 255, ${0.22 * intensity})`);
          rayGrad.addColorStop(1, 'rgba(60, 150, 220, 0)');
        } else {
          rayGrad.addColorStop(0, `rgba(255, 198, 92, ${Math.min(0.45, 0.24 * intensity * pulse)})`);
          rayGrad.addColorStop(1, 'rgba(255, 110, 28, 0)');
        }
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(endX - 42, endY + 26);
        ctx.lineTo(endX + 42, endY - 26);
        ctx.closePath();
        ctx.fill();
      }

      // 2. Intense inner lantern beacon glow
      const glowR = (74 + flare * 82) * intensity * pulse;
      const beacon = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(20, glowR));
      if (frozen) {
        beacon.addColorStop(0, 'rgba(210, 248, 255, 0.55)');
        beacon.addColorStop(0.45, 'rgba(95, 195, 245, 0.22)');
        beacon.addColorStop(1, 'rgba(20, 60, 110, 0)');
      } else {
        beacon.addColorStop(0, `rgba(255, 238, 165, ${Math.min(0.75, 0.48 * intensity * pulse)})`);
        beacon.addColorStop(0.42, `rgba(255, 136, 42, ${Math.min(0.48, 0.28 * intensity)})`);
        beacon.addColorStop(1, 'rgba(185, 52, 10, 0)');
      }
      ctx.fillStyle = beacon;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      ctx.restore();

      // 3. Drifting ghostly fog wisps across the lower lantern frame
      for (const m of mists) {
        m.x += m.speed * speedMul * dt;
        if (m.x - m.rx > ART_X + ART_W + 20) {
          m.x = ART_X - m.rx - 20;
        }
        const bobY = m.y + Math.sin(t * 1.4 * speedMul + m.phase) * 5;
        const mg = ctx.createRadialGradient(m.x, bobY, 4, m.x, bobY, m.rx);
        if (frozen) {
          mg.addColorStop(0, 'rgba(165, 220, 245, 0.20)');
          mg.addColorStop(1, 'rgba(110, 175, 215, 0)');
        } else {
          mg.addColorStop(0, `rgba(235, 196, 148, ${0.16 + flare * 0.12})`);
          mg.addColorStop(1, 'rgba(160, 120, 90, 0)');
        }
        ctx.save();
        ctx.translate(m.x, bobY);
        ctx.scale(1, m.ry / m.rx);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. Floating ember motes & attack flare shockwave ring
      ctx.globalCompositeOperation = 'lighter';
      if (!frozen && motes.length < maxMotes && Math.random() < dt * (5 + (state.hover ? 5 : 0))) {
        spawnMote(false);
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const p = motes[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const ratio = p.life / p.maxLife;
        const alpha = Math.sin(ratio * Math.PI) * (frozen ? 0.4 : 0.9);
        ctx.fillStyle = frozen
          ? `rgba(175, 238, 255, ${alpha})`
          : `rgba(255, ${Math.round(170 + (1 - ratio) * 70)}, 75, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.6, p.size * (1 - ratio * 0.45)), 0, Math.PI * 2);
        ctx.fill();
      }

      if (flare > 0.05) {
        const ringR = (1 - flare) * 150 + 26;
        ctx.strokeStyle = `rgba(255, 190, 80, ${flare * 0.55})`;
        ctx.lineWidth = 3.5 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 1.3 — Candelabro Carmesim
 * Three independent flickering crimson-gold candle flames (left, tall center, right)
 * with velvet-crimson candlelight aura, rising ember sparks, and a surging 3-flame
 * attack flare reactive to hover, attack, haste, and freeze states.
 */
function createCandelabraAnimator() {
  // Three candle wick positions aligned with a classic 3-branch candelabra
  const candles = [
    { x: CARD_W * 0.34, y: ART_Y + ART_H * 0.36, scale: 0.86, phase: 0.0 },
    { x: CARD_W * 0.50, y: ART_Y + ART_H * 0.27, scale: 1.06, phase: 2.1 },
    { x: CARD_W * 0.66, y: ART_Y + ART_H * 0.36, scale: 0.86, phase: 4.3 }
  ];

  const sparks = [];
  const maxSparks = 20;
  const maxBurstSparks = 36;

  function spawnSpark(burst = false) {
    const c = candles[Math.floor(Math.random() * candles.length)];
    sparks.push({
      x: c.x + (Math.random() - 0.5) * (burst ? 26 : 12),
      y: c.y - 6 + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * (burst ? 80 : 22),
      vy: -(burst ? (80 + Math.random() * 110) : (26 + Math.random() * 44)),
      life: 0,
      maxLife: burst ? (0.45 + Math.random() * 0.4) : (0.75 + Math.random() * 0.85),
      size: burst ? (2.0 + Math.random() * 2.6) : (1.1 + Math.random() * 1.8),
      crimson: Math.random() < 0.45
    });
  }

  for (let i = 0; i < 8; i++) {
    spawnSpark(false);
    sparks[i].life = Math.random() * sparks[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstSparks - sparks.length);
        const toSpawn = Math.min(15, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnSpark(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.28 : 0;
      const hasteBoost = state.haste ? 0.32 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.35);
      const speed = frozen ? 2.2 : (state.haste ? 12.5 : 7.8);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Ambient crimson-gold velvet glow across the candelabra
      const bgGlowR = (135 + flare * 70) * intensity;
      const bgGlow = ctx.createRadialGradient(
        CARD_W * 0.5, ART_Y + ART_H * 0.34, 8,
        CARD_W * 0.5, ART_Y + ART_H * 0.40, Math.max(30, bgGlowR)
      );
      if (frozen) {
        bgGlow.addColorStop(0, 'rgba(145, 225, 255, 0.32)');
        bgGlow.addColorStop(1, 'rgba(20, 60, 110, 0)');
      } else {
        bgGlow.addColorStop(0, `rgba(255, 165, 70, ${Math.min(0.45, 0.25 * intensity)})`);
        bgGlow.addColorStop(0.5, `rgba(220, 45, 65, ${Math.min(0.36, 0.18 * intensity)})`);
        bgGlow.addColorStop(1, 'rgba(120, 12, 28, 0)');
      }
      ctx.fillStyle = bgGlow;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Three dancing candle flames + per-candle halos
      for (const c of candles) {
        const sway = Math.sin(t * speed + c.phase) * 3.2 + Math.cos(t * speed * 1.9 + c.phase) * 1.8;
        const flick = 0.88 + Math.sin(t * speed * 2.3 + c.phase) * 0.12;
        const fh = (34 + flare * 34) * c.scale * intensity * flick;
        const fw = (12 + flare * 9) * c.scale * Math.min(1.45, intensity);

        // Local warm candle halo
        const haloR = (40 + flare * 32) * c.scale * intensity * flick;
        const halo = ctx.createRadialGradient(c.x + sway * 0.3, c.y - fh * 0.35, 2, c.x, c.y - fh * 0.2, Math.max(10, haloR));
        if (frozen) {
          halo.addColorStop(0, 'rgba(185, 240, 255, 0.45)');
          halo.addColorStop(1, 'rgba(50, 140, 210, 0)');
        } else {
          halo.addColorStop(0, `rgba(255, 225, 130, ${Math.min(0.65, 0.40 * intensity)})`);
          halo.addColorStop(0.55, `rgba(255, 75, 55, ${Math.min(0.35, 0.20 * intensity)})`);
          halo.addColorStop(1, 'rgba(160, 18, 30, 0)');
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(c.x, c.y - fh * 0.25, haloR, 0, Math.PI * 2);
        ctx.fill();

        const drawCandleFlame = (wMul, hMul, colTop, colBot) => {
          const h = fh * hMul;
          const w = fw * wMul;
          const tipX = c.x + sway * hMul;
          const tipY = c.y - h;
          const g = ctx.createLinearGradient(c.x, c.y + 4, tipX, tipY);
          g.addColorStop(0, colBot);
          g.addColorStop(1, colTop);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(c.x, c.y + 3);
          ctx.bezierCurveTo(c.x - w, c.y - h * 0.25, tipX - w * 0.5, c.y - h * 0.72, tipX, tipY);
          ctx.bezierCurveTo(tipX + w * 0.5, c.y - h * 0.72, c.x + w, c.y - h * 0.25, c.x, c.y + 3);
          ctx.fill();
        };

        if (frozen) {
          drawCandleFlame(0.85, 0.85, 'rgba(150, 235, 255, 0)', 'rgba(95, 195, 255, 0.6)');
          drawCandleFlame(0.42, 0.55, 'rgba(235, 252, 255, 0.1)', 'rgba(225, 250, 255, 0.8)');
        } else {
          drawCandleFlame(1.15, 1.08, 'rgba(235, 35, 55, 0)', 'rgba(235, 55, 45, 0.58)');
          drawCandleFlame(0.78, 0.86, 'rgba(255, 180, 55, 0.08)', 'rgba(255, 195, 70, 0.78)');
          drawCandleFlame(0.40, 0.52, 'rgba(255, 252, 220, 0.2)', 'rgba(255, 252, 230, 0.92)');
        }
      }

      // 3. Rising crimson & gold sparks
      if (!frozen && sparks.length < maxSparks && Math.random() < dt * (6 + (state.hover ? 5 : 0))) {
        spawnSpark(false);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.x += (sp.vx + Math.sin(t * 5.5 + i) * 12) * dt;
        sp.y += sp.vy * dt;
        const p = sp.life / sp.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.35 : 0.92);
        ctx.fillStyle = frozen
          ? `rgba(170, 235, 255, ${alpha})`
          : (sp.crimson
            ? `rgba(255, 78, 92, ${alpha})`
            : `rgba(255, 210, 95, ${alpha})`);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.5, sp.size * (1 - p * 0.45)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Crimson-gold surge flash on attack
      if (flare > 0.05) {
        ctx.fillStyle = `rgba(245, 72, 66, ${flare * 0.22})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 1.4 — Caldeira Instável
 * Erratically throbbing molten firebox grate + pressurized steam puffs hissing
 * from side relief valves + white-hot furnace sparks, with an overpressure
 * eruption on attack.
 */
function createBoilerAnimator() {
  const furnaceX = CARD_W * 0.50;
  const furnaceY = ART_Y + ART_H * 0.62;
  const valves = [
    { x: CARD_W * 0.30, y: ART_Y + ART_H * 0.42, dir: -1 },
    { x: CARD_W * 0.70, y: ART_Y + ART_H * 0.42, dir: 1 }
  ];

  const steamPuffs = [];
  const maxSteam = 16;
  const sparks = [];
  const maxSparks = 18;
  const maxBurstSparks = 34;

  function spawnSteam(valve, burst = false) {
    steamPuffs.push({
      x: valve.x,
      y: valve.y + (Math.random() - 0.5) * 10,
      vx: valve.dir * (burst ? (75 + Math.random() * 65) : (32 + Math.random() * 32)),
      vy: -(burst ? (45 + Math.random() * 45) : (18 + Math.random() * 24)),
      life: 0,
      maxLife: burst ? (0.48 + Math.random() * 0.32) : (0.75 + Math.random() * 0.55),
      r0: burst ? 10 : 7,
      r1: burst ? 42 : 28
    });
  }

  function spawnSpark(burst = false) {
    sparks.push({
      x: furnaceX + (Math.random() - 0.5) * (burst ? 74 : 46),
      y: furnaceY + (Math.random() - 0.5) * 24,
      vx: (Math.random() - 0.5) * (burst ? 140 : 42),
      vy: -(burst ? (95 + Math.random() * 130) : (34 + Math.random() * 55)),
      life: 0,
      maxLife: burst ? (0.4 + Math.random() * 0.4) : (0.65 + Math.random() * 0.75),
      size: burst ? (2.0 + Math.random() * 2.8) : (1.2 + Math.random() * 1.9)
    });
  }

  for (let i = 0; i < 6; i++) {
    spawnSteam(valves[i % 2], false);
    steamPuffs[i].life = Math.random() * steamPuffs[i].maxLife;
    spawnSpark(false);
    sparks[i].life = Math.random() * sparks[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        for (const v of valves) {
          for (let i = 0; i < 4; i++) {
            if (steamPuffs.length < 26) spawnSteam(v, true);
          }
        }
        const room = Math.max(0, maxBurstSparks - sparks.length);
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnSpark(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.28 : 0;
      const hasteBoost = state.haste ? 0.38 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.30
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.32 : (state.haste ? 1.85 : 1.0);

      // Erratic unstable boiler heartbeat
      const throb = 0.84 + Math.sin(t * 7.5 * speedMul) * 0.12 + Math.sin(t * 19.0 * speedMul) * 0.06;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      // 1. Pressurized steam puffs hissing from side valves
      if (steamPuffs.length < maxSteam && Math.random() < dt * (7 * speedMul + (state.hover ? 4 : 0))) {
        spawnSteam(valves[Math.random() < 0.5 ? 0 : 1], false);
      }

      for (let i = steamPuffs.length - 1; i >= 0; i--) {
        const st = steamPuffs[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          steamPuffs.splice(i, 1);
          continue;
        }
        const p = st.life / st.maxLife;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.vx *= Math.max(0, 1 - dt * 1.8);

        const r = st.r0 + (st.r1 - st.r0) * p;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.16 : (0.24 + flare * 0.14));
        const g = ctx.createRadialGradient(st.x, st.y, 1, st.x, st.y, r);
        if (frozen) {
          g.addColorStop(0, `rgba(180, 232, 255, ${alpha})`);
          g.addColorStop(1, 'rgba(120, 185, 225, 0)');
        } else {
          g.addColorStop(0, `rgba(245, 224, 198, ${alpha})`);
          g.addColorStop(0.55, `rgba(215, 160, 118, ${alpha * 0.5})`);
          g.addColorStop(1, 'rgba(140, 95, 70, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(st.x, st.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Molten firebox grate glow (overheating core)
      ctx.globalCompositeOperation = 'lighter';
      const coreR = (68 + flare * 78) * intensity * throb;
      const core = ctx.createRadialGradient(furnaceX, furnaceY, 4, furnaceX, furnaceY, Math.max(18, coreR));
      if (frozen) {
        core.addColorStop(0, 'rgba(175, 238, 255, 0.45)');
        core.addColorStop(0.5, 'rgba(70, 165, 235, 0.18)');
        core.addColorStop(1, 'rgba(20, 60, 110, 0)');
      } else {
        core.addColorStop(0, `rgba(255, 235, 150, ${Math.min(0.75, 0.48 * intensity * throb)})`);
        core.addColorStop(0.42, `rgba(255, 100, 24, ${Math.min(0.52, 0.32 * intensity)})`);
        core.addColorStop(1, 'rgba(180, 22, 5, 0)');
      }
      ctx.fillStyle = core;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 3. Furnace sparks erupting from boiler seams
      if (!frozen && sparks.length < maxSparks && Math.random() < dt * (7 * speedMul + (state.hover ? 5 : 0))) {
        spawnSpark(false);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 45 * dt; // slight gravity arc
        const p = sp.life / sp.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.35 : 0.95);
        ctx.fillStyle = frozen
          ? `rgba(175, 238, 255, ${alpha})`
          : `rgba(255, ${Math.round(145 + (1 - p) * 105)}, ${Math.round(40 + (1 - p) * 120)}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.6, sp.size * (1 - p * 0.45)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Overpressure eruption flash
      if (flare > 0.05) {
        ctx.fillStyle = `rgba(255, 115, 32, ${flare * 0.28})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 1.5 — Locomotiva em Miniatura
 * Blazing front headlamp beam + rhythmic chimney smoke plumes + under-wheel
 * track sparks + acceleration speed lines, with a full-throttle surge on attack.
 */
function createLocomotiveAnimator() {
  const lampX = CARD_W * 0.36;
  const lampY = ART_Y + ART_H * 0.44;
  const stackX = CARD_W * 0.48;
  const stackY = ART_Y + ART_H * 0.24;
  const wheelY = ART_Y + ART_H * 0.74;

  const smoke = [];
  const maxSmoke = 16;
  const sparks = [];
  const maxSparks = 20;
  const maxBurstSparks = 36;

  function spawnSmoke(burst = false) {
    smoke.push({
      x: stackX + (Math.random() - 0.5) * 14,
      y: stackY + (Math.random() - 0.5) * 8,
      vx: burst ? (72 + Math.random() * 65) : (36 + Math.random() * 34),
      vy: -(burst ? (38 + Math.random() * 36) : (18 + Math.random() * 20)),
      life: 0,
      maxLife: burst ? (0.55 + Math.random() * 0.35) : (0.95 + Math.random() * 0.65),
      r0: burst ? 12 : 8,
      r1: burst ? 46 : 34
    });
  }

  function spawnSpark(burst = false) {
    const fromStack = Math.random() < 0.45;
    sparks.push({
      x: fromStack ? stackX + (Math.random() - 0.5) * 18 : CARD_W * (0.34 + Math.random() * 0.34),
      y: fromStack ? stackY : wheelY + (Math.random() - 0.5) * 14,
      vx: (burst ? 110 : 55) + Math.random() * (burst ? 95 : 55),
      vy: -(burst ? (40 + Math.random() * 85) : (18 + Math.random() * 42)),
      life: 0,
      maxLife: burst ? (0.38 + Math.random() * 0.36) : (0.55 + Math.random() * 0.55),
      size: burst ? (2.0 + Math.random() * 2.5) : (1.1 + Math.random() * 1.8)
    });
  }

  for (let i = 0; i < 6; i++) {
    spawnSmoke(false);
    smoke[i].life = Math.random() * smoke[i].maxLife;
    spawnSpark(false);
    sparks[i].life = Math.random() * sparks[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        for (let i = 0; i < 5; i++) {
          if (smoke.length < 24) spawnSmoke(true);
        }
        const room = Math.max(0, maxBurstSparks - sparks.length);
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnSpark(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.28 : 0;
      const hasteBoost = state.haste ? 0.42 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.25 : (state.haste ? 1.9 : 1.0 + flare * 1.2);
      const chug = 0.88 + Math.sin(t * 10.5 * speedMul) * 0.12;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      // 1. Billowing ember-lit chimney smoke plumes drifting backward
      if (smoke.length < maxSmoke && Math.random() < dt * (7 * speedMul + (state.hover ? 4 : 0))) {
        spawnSmoke(false);
      }
      for (let i = smoke.length - 1; i >= 0; i--) {
        const sm = smoke[i];
        sm.life += dt;
        if (sm.life >= sm.maxLife) {
          smoke.splice(i, 1);
          continue;
        }
        const p = sm.life / sm.maxLife;
        sm.x += sm.vx * speedMul * dt;
        sm.y += sm.vy * dt;
        const r = sm.r0 + (sm.r1 - sm.r0) * p;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.15 : (0.24 + flare * 0.12));
        const g = ctx.createRadialGradient(sm.x, sm.y, 2, sm.x, sm.y, r);
        if (frozen) {
          g.addColorStop(0, `rgba(170, 225, 250, ${alpha})`);
          g.addColorStop(1, 'rgba(90, 155, 200, 0)');
        } else {
          g.addColorStop(0, `rgba(245, 175, 110, ${alpha})`);
          g.addColorStop(0.55, `rgba(145, 90, 68, ${alpha * 0.55})`);
          g.addColorStop(1, 'rgba(40, 22, 18, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Blazing front headlamp cone + under-wheel furnace glow
      ctx.globalCompositeOperation = 'lighter';
      const beamLen = (155 + flare * 95) * intensity;
      const beamGrad = ctx.createLinearGradient(lampX, lampY, lampX - beamLen, lampY + 34);
      if (frozen) {
        beamGrad.addColorStop(0, `rgba(185, 240, 255, ${0.42 * intensity})`);
        beamGrad.addColorStop(1, 'rgba(60, 150, 220, 0)');
      } else {
        beamGrad.addColorStop(0, `rgba(255, 242, 175, ${Math.min(0.75, 0.48 * intensity * chug)})`);
        beamGrad.addColorStop(0.45, `rgba(255, 150, 48, ${Math.min(0.42, 0.24 * intensity)})`);
        beamGrad.addColorStop(1, 'rgba(200, 65, 12, 0)');
      }
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(lampX, lampY - 5);
      ctx.lineTo(lampX - beamLen, lampY - 46);
      ctx.lineTo(lampX - beamLen, lampY + 62);
      ctx.lineTo(lampX, lampY + 7);
      ctx.closePath();
      ctx.fill();

      // Headlamp core flare
      const coreR = (28 + flare * 32) * intensity * chug;
      const lampCore = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY, Math.max(10, coreR));
      lampCore.addColorStop(0, frozen ? 'rgba(220, 250, 255, 0.7)' : `rgba(255, 250, 210, ${Math.min(0.88, 0.62 * intensity)})`);
      lampCore.addColorStop(1, 'rgba(255, 130, 30, 0)');
      ctx.fillStyle = lampCore;
      ctx.beginPath();
      ctx.arc(lampX, lampY, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Under-wheel molten firebox glow
      const underGlow = ctx.createRadialGradient(CARD_W * 0.52, wheelY, 6, CARD_W * 0.52, wheelY, 96 * intensity);
      underGlow.addColorStop(0, frozen ? 'rgba(120, 210, 255, 0.28)' : `rgba(255, 105, 24, ${Math.min(0.55, 0.34 * intensity * chug)})`);
      underGlow.addColorStop(1, 'rgba(180, 25, 5, 0)');
      ctx.fillStyle = underGlow;
      ctx.fillRect(ART_X, ART_Y + ART_H * 0.45, ART_W, ART_H * 0.55);

      // 3. Speed lines whipping past (stronger on Haste / Attack)
      const lineAlpha = frozen ? 0.06 : Math.min(0.45, 0.12 + (state.haste ? 0.14 : 0) + flare * 0.28);
      ctx.strokeStyle = frozen ? `rgba(170, 232, 255, ${lineAlpha})` : `rgba(255, 205, 115, ${lineAlpha})`;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 5; i++) {
        const progress = ((t * 1.8 * speedMul + i * 0.23) % 1);
        const lx = ART_X + progress * (ART_W + 90) - 45;
        const ly = ART_Y + 26 + ((i * 41) % (ART_H - 44));
        const len = 34 + flare * 46;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + len, ly);
        ctx.stroke();
      }

      // 4. Flying track & chimney embers
      if (!frozen && sparks.length < maxSparks && Math.random() < dt * (8 * speedMul + (state.hover ? 5 : 0))) {
        spawnSpark(false);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 35 * dt;
        const p = sp.life / sp.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.35 : 0.95);
        ctx.fillStyle = frozen
          ? `rgba(175, 238, 255, ${alpha})`
          : `rgba(255, ${Math.round(160 + (1 - p) * 90)}, ${Math.round(55 + (1 - p) * 120)}, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.6, sp.size * (1 - p * 0.45)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Full-throttle attack flash
      if (flare > 0.05) {
        ctx.fillStyle = `rgba(255, 175, 65, ${flare * 0.26})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

export class LiveCardVfxManager {
  constructor() {
    // uid -> { relicId, tier, sigil, baseCanvas, liveCanvas, liveCtx, texture, material, animator, state, accumDt, activeUntil }
    this.instances = new Map();
    this.clockTime = 0;
    this.globalPaused = false;
  }

  /**
   * Attaches a live animated CanvasTexture to a card material if the relic
   * has a built-in procedural animator (and isn't already driven by a .riv file).
   */
  attachToCardMaterial(uid, relicId, tier, sigil, material) {
    const factory = LIVE_ANIMATORS[relicId];
    const def = RELICS[relicId];
    if (!factory || !def || !material || typeof document === 'undefined') return null;

    this.detach(uid);

    const baseCanvas = renderInscryptionCardCanvas(def, tier, sigil, {
      width: CARD_W,
      height: CARD_H
    });

    const liveCanvas = document.createElement('canvas');
    liveCanvas.width = CARD_W;
    liveCanvas.height = CARD_H;
    const liveCtx = liveCanvas.getContext('2d');
    liveCtx.drawImage(baseCanvas, 0, 0);

    const texture = new THREE.CanvasTexture(liveCanvas);
    texture.anisotropy = 4;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.userData = { liveVfxOwned: true };

    const record = {
      uid,
      relicId,
      tier,
      sigil,
      baseCanvas,
      liveCanvas,
      liveCtx,
      texture,
      material,
      animator: factory(),
      state: {
        hover: false,
        frozen: false,
        haste: false,
        attackFlare: 0
      },
      accumDt: 0,
      activeUntil: 0
    };

    material.map = texture;
    material.needsUpdate = true;
    texture.needsUpdate = true;

    this.instances.set(uid, record);
    return record;
  }

  /**
   * Re-renders the static card base (e.g., when a .webp illustration finishes loading)
   * without losing the live animation state.
   */
  refreshBaseForRelic(relicId) {
    const def = RELICS[relicId];
    if (!def) return;
    for (const rec of this.instances.values()) {
      if (rec.relicId !== relicId) continue;
      rec.baseCanvas = renderInscryptionCardCanvas(def, rec.tier, rec.sigil, {
        width: CARD_W,
        height: CARD_H
      });
      rec.liveCtx.drawImage(rec.baseCanvas, 0, 0);
      rec.accumDt = 1; // force redraw on next tick
    }
  }

  setState(uid, key, value) {
    const rec = this.instances.get(uid);
    if (!rec) return false;
    if (rec.state[key] !== value) {
      rec.state[key] = value;
      rec.activeUntil = Math.max(rec.activeUntil, this.clockTime + 0.4);
    }
    return true;
  }

  trigger(uid, name) {
    const rec = this.instances.get(uid);
    if (!rec) return false;
    if (name === 'attack') {
      rec.state.attackFlare = 1.0;
      rec.activeUntil = Math.max(rec.activeUntil, this.clockTime + 0.85);
    }
    if (rec.animator.onTrigger) {
      rec.animator.onTrigger(name);
    }
    return true;
  }

  setPaused(paused) {
    this.globalPaused = Boolean(paused);
  }

  update(dt) {
    if (this.globalPaused || this.instances.size === 0) return;
    this.clockTime += dt;

    for (const rec of this.instances.values()) {
      // Yield immediately if an external Rive .riv file took over this material
      if (rec.material.map?.userData?.riveOwned) continue;

      if (rec.state.attackFlare > 0) {
        rec.state.attackFlare = Math.max(0, rec.state.attackFlare - dt * 2.4);
      }

      const targetFps = this.clockTime < rec.activeUntil ? 60 : 30;
      const interval = 1 / targetFps;
      rec.accumDt += dt;
      if (rec.accumDt < interval) continue;
      const stepDt = Math.min(0.1, rec.accumDt);
      rec.accumDt = 0;

      const ctx = rec.liveCtx;
      // Only repaint the clipped illustration rectangle (saves ~65% pixel copy overhead vs full card)
      ctx.drawImage(rec.baseCanvas, ART_X, ART_Y, ART_W, ART_H, ART_X, ART_Y, ART_W, ART_H);
      rec.animator.render(ctx, this.clockTime, stepDt, rec.state);
      rec.texture.needsUpdate = true;
    }
  }

  detach(uid) {
    const rec = this.instances.get(uid);
    if (!rec) return;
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

