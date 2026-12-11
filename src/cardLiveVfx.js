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
  locomotiva_miniatura: createLocomotiveAnimator,
  relogio_bolso: createPocketWatchAnimator,
  apito_condutor: createSilverWhistleAnimator,
  espelho_trincado: createCrackedMirrorAnimator,
  relogio_carrilhao: createChimeClockAnimator,
  frasco_lagrimas: createTearsVialAnimator,
  cinzeiro_prata: createSilverAshtrayAnimator,
  gramofone: createGramophoneAnimator,
  orgao_tubos: createLocomotivePipesAnimator,
  bilhete_dourado: createGoldenPassAnimator,
  mala_diplomatica: createDiplomaticCaseAnimator,
  bau_acorrentado: createChainedChestAnimator,
  chave_quarto13: createCabin13KeyAnimator,
  lamina_latao: createBrassBladeAnimator,
  picotador_almas: createSoulPunchAnimator,
  sinete_condutor: createConductorSignetAnimator,
  urna_obsidiana: createObsidianUrnAnimator,
  pacto_maquinista: createEngineerPactAnimator,
  campainha_hotel: createBoardingBellAnimator,
  bussola_quebrada: createSurveyorCompassAnimator,
  caixinha_musica: createMusicBoxAnimator,
  diario_maquinista: createRouteLogbookAnimator,
  vitrola_imperial: createImperialRadioAnimator,
  bilhete_rasgado: createTornTicketAnimator,
  corrente_enferrujada: createRustedChainAnimator,
  ampulheta_vazia: createEmptyHourglassAnimator
};

export function hasBuiltInCardAnimator(relicId) {
  return Boolean(LIVE_ANIMATORS[relicId]);
}

export function createBuiltInCardAnimator(relicId) {
  const factory = LIVE_ANIMATORS[relicId];
  return factory ? factory() : null;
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

/**
 * Etapa 2.1 — Relógio Parado (`relogio_bolso`)
 * Counter-rotating golden Art Deco temporal rings + haunted 23:59 trembling
 * hand tick + orbital golden dust motes + expanding temporal shockwave on attack.
 */
function createPocketWatchAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.51;

  const motes = [];
  const maxMotes = 18;
  const maxBurstMotes = 34;

  function spawnMote(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const dist = burst ? (14 + Math.random() * 28) : (48 + Math.random() * 56);
    motes.push({
      angle,
      dist,
      angVel: (burst ? 2.6 : 0.75) * (Math.random() < 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.8),
      radialVel: burst ? (75 + Math.random() * 95) : (Math.random() - 0.5) * 8,
      life: 0,
      maxLife: burst ? (0.48 + Math.random() * 0.35) : (1.4 + Math.random() * 1.2),
      size: burst ? (2.0 + Math.random() * 2.4) : (1.2 + Math.random() * 1.7)
    });
  }

  for (let i = 0; i < 10; i++) {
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
      const hasteBoost = state.haste ? 0.38 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.35
        : (1.0 + hoverBoost + hasteBoost + flare * 1.35);
      const speedMul = frozen ? 0.0 : (state.haste ? 2.1 : 1.0 + hoverBoost * 0.8 + flare * 2.4);
      const pulse = 0.90 + Math.sin(t * 3.8) * 0.10;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Warm golden temporal halo behind the watch dial
      const haloR = (92 + flare * 76) * intensity * pulse;
      const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(22, haloR));
      if (frozen) {
        halo.addColorStop(0, 'rgba(175, 238, 255, 0.36)');
        halo.addColorStop(0.55, 'rgba(80, 175, 235, 0.14)');
        halo.addColorStop(1, 'rgba(20, 60, 110, 0)');
      } else {
        halo.addColorStop(0, `rgba(255, 230, 135, ${Math.min(0.55, 0.30 * intensity * pulse)})`);
        halo.addColorStop(0.52, `rgba(218, 165, 58, ${Math.min(0.32, 0.16 * intensity)})`);
        halo.addColorStop(1, 'rgba(130, 88, 18, 0)');
      }
      ctx.fillStyle = halo;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Counter-rotating dashed temporal clockwork rings
      const outerAngle = t * 0.55 * speedMul;
      const innerAngle = -t * 0.92 * speedMul;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(outerAngle);
      ctx.strokeStyle = frozen
        ? 'rgba(165, 232, 255, 0.35)'
        : `rgba(255, 224, 118, ${Math.min(0.68, 0.34 * intensity)})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 86, 0, Math.PI * 2);
      ctx.stroke();

      // 12 subtle clock-hour tick marks on the outer temporal ring
      ctx.setLineDash([]);
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 80, Math.sin(a) * 80);
        ctx.lineTo(Math.cos(a) * 90, Math.sin(a) * 90);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(innerAngle);
      ctx.strokeStyle = frozen
        ? 'rgba(195, 244, 255, 0.32)'
        : `rgba(255, 240, 175, ${Math.min(0.58, 0.28 * intensity)})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3. Haunted 23:59 ticking golden hand sweep (twitches at top, snaps back)
      const secCycle = (t * (state.haste ? 2.2 : 1.0)) % 1.0;
      const twitch = frozen ? 0 : (secCycle < 0.14 ? Math.sin((secCycle / 0.14) * Math.PI) * 0.14 : 0);
      const handAngle = -Math.PI * 0.5 - 0.12 + twitch + flare * Math.PI * 2;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = frozen
        ? 'rgba(205, 248, 255, 0.65)'
        : `rgba(255, 242, 175, ${Math.min(0.92, 0.58 * intensity)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(handAngle) * 58, Math.sin(handAngle) * 58);
      ctx.stroke();

      ctx.fillStyle = frozen ? 'rgba(220, 252, 255, 0.85)' : 'rgba(255, 248, 205, 0.92)';
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Orbital golden temporal dust motes
      if (!frozen && motes.length < maxMotes && Math.random() < dt * (5 + (state.hover ? 5 : 0))) {
        spawnMote(false);
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        m.angle += m.angVel * (frozen ? 0.05 : (state.haste ? 1.8 : 1.0)) * dt;
        m.dist += m.radialVel * dt;
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.35 : 0.88);
        const mx = cx + Math.cos(m.angle) * m.dist;
        const my = cy + Math.sin(m.angle) * m.dist;
        ctx.fillStyle = frozen
          ? `rgba(180, 238, 255, ${alpha})`
          : `rgba(255, ${Math.round(215 + (1 - p) * 35)}, 120, ${alpha})`;
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(0.6, m.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Twin expanding golden temporal shockwave rings on attack
      if (flare > 0.04) {
        const r1 = (1 - flare) * 145 + 24;
        const r2 = (1 - flare) * 95 + 14;
        ctx.strokeStyle = `rgba(255, 230, 125, ${flare * 0.72})`;
        ctx.lineWidth = 3.2 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, r1, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 248, 200, ${flare * 0.48})`;
        ctx.lineWidth = 1.8 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, r2, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 2.2 — Apito de Prata (`apito_condutor`)
 * Expanding silver-cyan acoustic sound-wave arcs + drifting frost breath
 * crystals + piercing sonic freeze shockwave on attack.
 */
function createSilverWhistleAnimator() {
  const originX = CARD_W * 0.56;
  const originY = ART_Y + ART_H * 0.46;

  const crystals = [];
  const maxCrystals = 20;
  const maxBurstCrystals = 36;

  function spawnCrystal(burst = false) {
    const angle = (Math.random() - 0.5) * (burst ? 2.4 : 1.5);
    const speed = burst ? (85 + Math.random() * 125) : (24 + Math.random() * 40);
    crystals.push({
      x: originX + (Math.random() - 0.5) * 26,
      y: originY + (Math.random() - 0.5) * 24,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (burst ? 10 : 8),
      life: 0,
      maxLife: burst ? (0.45 + Math.random() * 0.4) : (0.9 + Math.random() * 0.9),
      size: burst ? (2.2 + Math.random() * 2.6) : (1.2 + Math.random() * 2.0)
    });
  }

  for (let i = 0; i < 8; i++) {
    spawnCrystal(false);
    crystals[i].life = Math.random() * crystals[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstCrystals - crystals.length);
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnCrystal(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.36 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.35
        : (1.0 + hoverBoost + hasteBoost + flare * 1.4);
      const speedMul = frozen ? 0.25 : (state.haste ? 1.85 : 1.0 + hoverBoost * 0.5);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Cold silver-cyan ambient frost aura around the whistle
      const auraR = (88 + flare * 80) * intensity;
      const aura = ctx.createRadialGradient(originX, originY, 6, originX, originY, Math.max(20, auraR));
      aura.addColorStop(0, `rgba(185, 240, 255, ${Math.min(0.58, 0.30 * intensity)})`);
      aura.addColorStop(0.52, `rgba(95, 195, 245, ${Math.min(0.32, 0.16 * intensity)})`);
      aura.addColorStop(1, 'rgba(20, 65, 115, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Rhythmic expanding acoustic sound-wave arcs
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.68 * speedMul + i / 3) % 1;
        const r = 18 + p * 118;
        const alpha = Math.sin(p * Math.PI) * Math.min(0.75, 0.42 * intensity);
        ctx.strokeStyle = `rgba(145, 228, 255, ${alpha})`;
        ctx.lineWidth = 2.0 * (1 - p * 0.45);
        ctx.beginPath();
        ctx.arc(originX, originY, r, -0.78, 0.78);
        ctx.stroke();

        // Echo wave on opposite side (softer)
        ctx.strokeStyle = `rgba(215, 245, 255, ${alpha * 0.45})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(originX, originY, r * 0.78, Math.PI - 0.65, Math.PI + 0.65);
        ctx.stroke();
      }

      // 3. Crystalline frost motes drifting out on the sound wave
      if (!frozen && crystals.length < maxCrystals && Math.random() < dt * (6 * speedMul + (state.hover ? 5 : 0))) {
        spawnCrystal(false);
      }
      for (let i = crystals.length - 1; i >= 0; i--) {
        const c = crystals[i];
        c.life += dt;
        if (c.life >= c.maxLife) {
          crystals.splice(i, 1);
          continue;
        }
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        const p = c.life / c.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        const s = Math.max(0.7, c.size * (1 - p * 0.4));

        // 4-point ice diamond sparkle
        ctx.fillStyle = `rgba(190, 244, 255, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - s * 1.4);
        ctx.lineTo(c.x + s, c.y);
        ctx.lineTo(c.x, c.y + s * 1.4);
        ctx.lineTo(c.x - s, c.y);
        ctx.closePath();
        ctx.fill();
      }

      // 4. Piercing sonic frost blast on attack
      if (flare > 0.04) {
        for (let k = 0; k < 2; k++) {
          const r = (1 - flare) * (155 - k * 40) + 22;
          ctx.strokeStyle = `rgba(165, 238, 255, ${flare * (0.78 - k * 0.22)})`;
          ctx.lineWidth = (3.4 - k) * flare;
          ctx.beginPath();
          ctx.arc(originX, originY, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(145, 225, 255, ${flare * 0.22})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 2.3 — Espelho de Camarim (`espelho_trincado`)
 * Sweeping silver-cyan glass reflection glint + glowing spiderweb frost fissures
 * + drifting prism shards, with a shattering frost-light burst on attack.
 */
function createCrackedMirrorAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.48;

  // Spiderweb crack polylines radiating from the mirror fracture point
  const cracks = [
    [[0, 0], [-22, -26], [-56, -42], [-78, -68]],
    [[0, 0], [24, -18], [58, -36], [84, -22]],
    [[0, 0], [18, 28], [46, 54], [64, 82]],
    [[0, 0], [-28, 16], [-62, 34], [-86, 60]],
    [[0, 0], [4, -36], [-10, -74]],
    [[0, 0], [-12, 34], [6, 76]]
  ];

  const shards = [];
  const maxShards = 16;
  const maxBurstShards = 34;

  function spawnShard(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (85 + Math.random() * 120) : (16 + Math.random() * 28);
    shards.push({
      x: cx + (Math.random() - 0.5) * (burst ? 36 : 90),
      y: cy + (Math.random() - 0.5) * (burst ? 36 : 90),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: Math.random() * Math.PI,
      vRot: (Math.random() - 0.5) * 4,
      life: 0,
      maxLife: burst ? (0.48 + Math.random() * 0.35) : (1.1 + Math.random() * 1.1),
      size: burst ? (3.4 + Math.random() * 3.8) : (1.8 + Math.random() * 2.4)
    });
  }

  for (let i = 0; i < 8; i++) {
    spawnShard(false);
    shards[i].life = Math.random() * shards[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstShards - shards.length);
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnShard(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.36 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.42
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.2 : (state.haste ? 1.85 : 1.0);
      const breath = 0.78 + Math.sin(t * 3.2 * speedMul) * 0.22;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Cold spectral reflection aura
      const auraR = (96 + flare * 84) * intensity;
      const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, Math.max(20, auraR));
      aura.addColorStop(0, `rgba(195, 242, 255, ${Math.min(0.55, 0.26 * intensity * breath)})`);
      aura.addColorStop(0.55, `rgba(105, 195, 245, ${Math.min(0.30, 0.14 * intensity)})`);
      aura.addColorStop(1, 'rgba(20, 55, 105, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Diagonal specular reflection sweep gliding across the glass
      const sweepP = (t * 0.36 * speedMul) % 1;
      const sweepX = ART_X - 80 + sweepP * (ART_W + 160);
      const sweepGrad = ctx.createLinearGradient(sweepX - 36, ART_Y, sweepX + 36, ART_Y + ART_H);
      sweepGrad.addColorStop(0, 'rgba(180, 238, 255, 0)');
      sweepGrad.addColorStop(0.5, `rgba(225, 248, 255, ${Math.min(0.42, 0.18 * intensity)})`);
      sweepGrad.addColorStop(1, 'rgba(180, 238, 255, 0)');
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(sweepX - 18, ART_Y);
      ctx.lineTo(sweepX + 42, ART_Y);
      ctx.lineTo(sweepX - 10, ART_Y + ART_H);
      ctx.lineTo(sweepX - 70, ART_Y + ART_H);
      ctx.closePath();
      ctx.fill();

      // 3. Glowing frost-cracks pulsing from center
      const crackAlpha = Math.min(0.92, (0.32 + flare * 0.65) * intensity * breath);
      ctx.strokeStyle = `rgba(185, 242, 255, ${crackAlpha})`;
      ctx.lineWidth = 1.4 + flare * 1.6;
      for (const poly of cracks) {
        ctx.beginPath();
        ctx.moveTo(cx + poly[0][0], cy + poly[0][1]);
        for (let k = 1; k < poly.length; k++) {
          ctx.lineTo(cx + poly[k][0], cy + poly[k][1]);
        }
        ctx.stroke();
      }

      // 4. Drifting triangular mirror prism shards
      if (!frozen && shards.length < maxShards && Math.random() < dt * (4.5 * speedMul + (state.hover ? 4 : 0))) {
        spawnShard(false);
      }
      for (let i = shards.length - 1; i >= 0; i--) {
        const sh = shards[i];
        sh.life += dt;
        if (sh.life >= sh.maxLife) {
          shards.splice(i, 1);
          continue;
        }
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.rot += sh.vRot * dt;
        const p = sh.life / sh.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        const s = Math.max(0.8, sh.size * (1 - p * 0.35));

        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = `rgba(210, 248, 255, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.85, s * 0.75);
        ctx.lineTo(-s * 0.7, s * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 5. Shattering frost-reflection flash on attack
      if (flare > 0.04) {
        ctx.fillStyle = `rgba(185, 240, 255, ${flare * 0.28})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 2.4 — Relógio de Carrilhão (`relogio_carrilhao`)
 * Swinging brass pendulum with golden arc trail + interlocking rotating
 * clockwork rings + midnight chime sunburst & double shockwave on attack.
 */
function createChimeClockAnimator() {
  const dialX = CARD_W * 0.50;
  const dialY = ART_Y + ART_H * 0.34;
  const pivotX = CARD_W * 0.50;
  const pivotY = ART_Y + ART_H * 0.48;
  const pendLen = 78;

  const chimes = [];
  const maxChimes = 18;
  const maxBurstChimes = 36;

  function spawnChimeMote(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (90 + Math.random() * 130) : (18 + Math.random() * 32);
    chimes.push({
      x: dialX + (Math.random() - 0.5) * (burst ? 34 : 110),
      y: dialY + (Math.random() - 0.5) * (burst ? 34 : 70),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (burst ? 12 : 8),
      life: 0,
      maxLife: burst ? (0.48 + Math.random() * 0.36) : (1.1 + Math.random() * 1.0),
      size: burst ? (2.2 + Math.random() * 2.6) : (1.2 + Math.random() * 1.8)
    });
  }

  for (let i = 0; i < 8; i++) {
    spawnChimeMote(false);
    chimes[i].life = Math.random() * chimes[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstChimes - chimes.length);
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnChimeMote(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.42 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.0 : (state.haste ? 2.0 : 1.0 + hoverBoost * 0.5);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Warm midnight-gold resonance aura around the chime dial
      const auraR = (105 + flare * 88) * intensity;
      const aura = ctx.createRadialGradient(dialX, dialY, 8, dialX, dialY, Math.max(24, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(175, 238, 255, 0.36)');
        aura.addColorStop(1, 'rgba(20, 60, 110, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 235, 145, ${Math.min(0.62, 0.32 * intensity)})`);
        aura.addColorStop(0.5, `rgba(235, 175, 55, ${Math.min(0.36, 0.18 * intensity)})`);
        aura.addColorStop(1, 'rgba(130, 80, 14, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Interlocking rotating golden gear rings around the dial
      for (const gear of [
        { x: dialX - 38, y: dialY + 8, r: 30, dir: 1 },
        { x: dialX + 38, y: dialY + 8, r: 24, dir: -1.25 }
      ]) {
        ctx.save();
        ctx.translate(gear.x, gear.y);
        ctx.rotate(t * 0.85 * speedMul * gear.dir);
        ctx.strokeStyle = frozen
          ? 'rgba(175, 235, 255, 0.32)'
          : `rgba(255, 224, 118, ${Math.min(0.65, 0.32 * intensity)})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, gear.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Swinging luminous brass pendulum in the lower chamber
      const swingAngle = Math.sin(t * 2.5 * (frozen ? 0 : (state.haste ? 1.85 : 1.0))) * 0.42;
      const bobX = pivotX + Math.sin(swingAngle) * pendLen;
      const bobY = pivotY + Math.cos(swingAngle) * pendLen;

      // Subtle golden pendulum sweep arc
      ctx.strokeStyle = frozen
        ? 'rgba(165, 230, 255, 0.22)'
        : `rgba(255, 224, 118, ${Math.min(0.45, 0.22 * intensity)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, pendLen, Math.PI * 0.5 - 0.46, Math.PI * 0.5 + 0.46);
      ctx.stroke();

      // Pendulum rod & glowing brass bob
      ctx.strokeStyle = frozen ? 'rgba(195, 244, 255, 0.6)' : 'rgba(255, 234, 148, 0.72)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      const bobGlow = ctx.createRadialGradient(bobX, bobY, 2, bobX, bobY, 18 * intensity);
      bobGlow.addColorStop(0, frozen ? 'rgba(220, 252, 255, 0.88)' : 'rgba(255, 248, 198, 0.95)');
      bobGlow.addColorStop(0.55, frozen ? 'rgba(110, 205, 250, 0.35)' : 'rgba(255, 195, 65, 0.45)');
      bobGlow.addColorStop(1, 'rgba(255, 180, 40, 0)');
      ctx.fillStyle = bobGlow;
      ctx.beginPath();
      ctx.arc(bobX, bobY, 18 * intensity, 0, Math.PI * 2);
      ctx.fill();

      // 4. Golden chime dust motes
      if (!frozen && chimes.length < maxChimes && Math.random() < dt * (5.5 + (state.hover ? 5 : 0))) {
        spawnChimeMote(false);
      }
      for (let i = chimes.length - 1; i >= 0; i--) {
        const m = chimes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          chimes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.35 : 0.92);
        ctx.fillStyle = frozen
          ? `rgba(180, 238, 255, ${alpha})`
          : `rgba(255, ${Math.round(212 + (1 - p) * 38)}, 105, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(0.6, m.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Midnight Double-Chime sunburst & twin golden shockwaves on attack
      if (flare > 0.04) {
        for (let k = 0; k < 2; k++) {
          const r = (1 - flare) * (165 - k * 45) + 20;
          ctx.strokeStyle = `rgba(255, 232, 128, ${flare * (0.82 - k * 0.22)})`;
          ctx.lineWidth = (3.6 - k) * flare;
          ctx.beginPath();
          ctx.arc(dialX, dialY, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(255, 224, 115, ${flare * 0.24})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 3.1 — Frasco de Lágrimas (`frasco_lagrimas`)
 * Faceted 1924 smelling-salts vial with breathing emerald liquid glow,
 * curling toxic-emerald miasma vapor wisps, rising tear droplets, and
 * a corrosive jade mist burst on attack.
 */
function createTearsVialAnimator() {
  const coreX = CARD_W * 0.50;
  const coreY = ART_Y + ART_H * 0.56;
  const neckY = ART_Y + ART_H * 0.30;

  const vapors = [];
  const maxVapors = 14;
  const drops = [];
  const maxDrops = 18;
  const maxBurstDrops = 34;

  function spawnVapor(burst = false) {
    vapors.push({
      x: coreX + (Math.random() - 0.5) * (burst ? 48 : 26),
      y: (burst ? coreY : neckY) + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * (burst ? 95 : 22),
      vy: -(burst ? (42 + Math.random() * 58) : (16 + Math.random() * 24)),
      life: 0,
      maxLife: burst ? (0.55 + Math.random() * 0.35) : (1.1 + Math.random() * 0.8),
      r0: burst ? 12 : 8,
      r1: burst ? 48 : 34
    });
  }

  function spawnDrop(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (70 + Math.random() * 110) : (16 + Math.random() * 28);
    drops.push({
      x: coreX + (Math.random() - 0.5) * (burst ? 40 : 54),
      y: coreY + (Math.random() - 0.5) * (burst ? 34 : 46),
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 14,
      vy: burst ? Math.sin(angle) * speed - 22 : -(18 + Math.random() * 30),
      life: 0,
      maxLife: burst ? (0.48 + Math.random() * 0.36) : (0.95 + Math.random() * 0.85),
      size: burst ? (2.2 + Math.random() * 2.5) : (1.3 + Math.random() * 2.0)
    });
  }

  for (let i = 0; i < 6; i++) {
    spawnVapor(false);
    vapors[i].life = Math.random() * vapors[i].maxLife;
    spawnDrop(false);
    drops[i].life = Math.random() * drops[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        for (let i = 0; i < 6; i++) {
          if (vapors.length < 24) spawnVapor(true);
        }
        const room = Math.max(0, maxBurstDrops - drops.length);
        const toSpawn = Math.min(14, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnDrop(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.36 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.4);
      const speedMul = frozen ? 0.25 : (state.haste ? 1.85 : 1.0);
      const pulse = 0.88 + Math.sin(t * 3.6 * speedMul) * 0.12;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      // 1. Curling toxic-emerald miasma vapor wisps
      if (vapors.length < maxVapors && Math.random() < dt * (5.5 * speedMul + (state.hover ? 4 : 0))) {
        spawnVapor(false);
      }
      for (let i = vapors.length - 1; i >= 0; i--) {
        const v = vapors[i];
        v.life += dt;
        if (v.life >= v.maxLife) {
          vapors.splice(i, 1);
          continue;
        }
        const p = v.life / v.maxLife;
        v.x += (v.vx + Math.sin(t * 3.2 + i) * 14) * dt;
        v.y += v.vy * dt;
        const r = v.r0 + (v.r1 - v.r0) * p;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.16 : (0.24 + flare * 0.16));
        const g = ctx.createRadialGradient(v.x, v.y, 2, v.x, v.y, r);
        if (frozen) {
          g.addColorStop(0, `rgba(155, 232, 245, ${alpha})`);
          g.addColorStop(1, 'rgba(60, 150, 195, 0)');
        } else {
          g.addColorStop(0, `rgba(110, 242, 158, ${alpha})`);
          g.addColorStop(0.55, `rgba(48, 175, 98, ${alpha * 0.5})`);
          g.addColorStop(1, 'rgba(12, 68, 36, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(v.x, v.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Luminous emerald liquid heart inside the faceted crystal
      ctx.globalCompositeOperation = 'lighter';
      const coreR = (72 + flare * 76) * intensity * pulse;
      const core = ctx.createRadialGradient(coreX, coreY, 6, coreX, coreY, Math.max(18, coreR));
      if (frozen) {
        core.addColorStop(0, 'rgba(175, 242, 255, 0.42)');
        core.addColorStop(1, 'rgba(20, 75, 115, 0)');
      } else {
        core.addColorStop(0, `rgba(145, 255, 185, ${Math.min(0.62, 0.34 * intensity * pulse)})`);
        core.addColorStop(0.48, `rgba(72, 212, 126, ${Math.min(0.36, 0.20 * intensity)})`);
        core.addColorStop(1, 'rgba(16, 92, 48, 0)');
      }
      ctx.fillStyle = core;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 3. Rising glowing tear droplets & effervescent bubbles
      if (!frozen && drops.length < maxDrops && Math.random() < dt * (6 * speedMul + (state.hover ? 5 : 0))) {
        spawnDrop(false);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          drops.splice(i, 1);
          continue;
        }
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        const p = d.life / d.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.38 : 0.92);
        const s = Math.max(0.7, d.size * (1 - p * 0.4));

        // Teardrop silhouette
        ctx.fillStyle = frozen
          ? `rgba(180, 242, 255, ${alpha})`
          : `rgba(130, 255, 178, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y - s * 1.5);
        ctx.quadraticCurveTo(d.x + s * 1.1, d.y + s * 0.3, d.x, d.y + s);
        ctx.quadraticCurveTo(d.x - s * 1.1, d.y + s * 0.3, d.x, d.y - s * 1.5);
        ctx.fill();
      }

      // 4. Corrosive jade mist shockwave on attack
      if (flare > 0.04) {
        const ringR = (1 - flare) * 145 + 24;
        ctx.strokeStyle = `rgba(110, 245, 162, ${flare * 0.72})`;
        ctx.lineWidth = 3.0 * flare;
        ctx.beginPath();
        ctx.arc(coreX, coreY, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(82, 224, 138, ${flare * 0.22})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 3.2 — Cinzeiro de Prata (`cinzeiro_prata`)
 * Ornate smoking-lounge ashtray with a smoldering ember tip, curling silver-
 * emerald smoke plumes, drifting ash flakes, and a purifying miasma swirl on attack.
 */
function createSilverAshtrayAnimator() {
  const bowlX = CARD_W * 0.50;
  const bowlY = ART_Y + ART_H * 0.60;
  const emberX = CARD_W * 0.57;
  const emberY = ART_Y + ART_H * 0.55;

  const smoke = [];
  const maxSmoke = 16;
  const ashes = [];
  const maxAshes = 18;
  const maxBurstAshes = 34;

  function spawnSmoke(burst = false) {
    smoke.push({
      x: emberX + (Math.random() - 0.5) * (burst ? 44 : 18),
      y: emberY + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * (burst ? 78 : 18),
      vy: -(burst ? (48 + Math.random() * 62) : (18 + Math.random() * 26)),
      life: 0,
      maxLife: burst ? (0.55 + Math.random() * 0.35) : (1.15 + Math.random() * 0.85),
      r0: burst ? 10 : 7,
      r1: burst ? 44 : 32,
      toxic: burst || Math.random() < 0.55
    });
  }

  function spawnAsh(burst = false) {
    ashes.push({
      x: bowlX + (Math.random() - 0.5) * (burst ? 64 : 84),
      y: bowlY + (Math.random() - 0.5) * 24,
      vx: (Math.random() - 0.5) * (burst ? 110 : 24),
      vy: -(burst ? (65 + Math.random() * 95) : (16 + Math.random() * 32)),
      life: 0,
      maxLife: burst ? (0.48 + Math.random() * 0.35) : (1.0 + Math.random() * 0.9),
      size: burst ? (2.0 + Math.random() * 2.4) : (1.1 + Math.random() * 1.7)
    });
  }

  for (let i = 0; i < 6; i++) {
    spawnSmoke(false);
    smoke[i].life = Math.random() * smoke[i].maxLife;
    spawnAsh(false);
    ashes[i].life = Math.random() * ashes[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        for (let i = 0; i < 6; i++) {
          if (smoke.length < 24) spawnSmoke(true);
        }
        const room = Math.max(0, maxBurstAshes - ashes.length);
        const toSpawn = Math.min(14, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnAsh(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.28 : 0;
      const hasteBoost = state.haste ? 0.36 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.38);
      const speedMul = frozen ? 0.25 : (state.haste ? 1.85 : 1.0);
      const emberPulse = 0.82 + Math.sin(t * 4.8 * speedMul) * 0.18;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      // 1. Curling silver & toxic-emerald smoke plumes
      if (smoke.length < maxSmoke && Math.random() < dt * (6 * speedMul + (state.hover ? 4 : 0))) {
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
        sm.x += (sm.vx + Math.sin(t * 3.8 + i) * 16) * dt;
        sm.y += sm.vy * dt;
        const r = sm.r0 + (sm.r1 - sm.r0) * p;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.16 : (0.24 + flare * 0.14));
        const g = ctx.createRadialGradient(sm.x, sm.y, 2, sm.x, sm.y, r);
        if (frozen) {
          g.addColorStop(0, `rgba(170, 232, 248, ${alpha})`);
          g.addColorStop(1, 'rgba(70, 140, 185, 0)');
        } else if (sm.toxic) {
          g.addColorStop(0, `rgba(110, 238, 162, ${alpha})`);
          g.addColorStop(0.55, `rgba(72, 165, 118, ${alpha * 0.45})`);
          g.addColorStop(1, 'rgba(20, 62, 42, 0)');
        } else {
          g.addColorStop(0, `rgba(218, 224, 228, ${alpha})`);
          g.addColorStop(1, 'rgba(110, 120, 128, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Smoldering cigar ember glow + silver purifying halo
      ctx.globalCompositeOperation = 'lighter';
      const emberR = (28 + flare * 38) * intensity * emberPulse;
      const emberGlow = ctx.createRadialGradient(emberX, emberY, 2, emberX, emberY, Math.max(10, emberR));
      if (frozen) {
        emberGlow.addColorStop(0, 'rgba(185, 242, 255, 0.45)');
        emberGlow.addColorStop(1, 'rgba(40, 120, 185, 0)');
      } else {
        emberGlow.addColorStop(0, `rgba(255, 175, 92, ${Math.min(0.75, 0.48 * intensity * emberPulse)})`);
        emberGlow.addColorStop(0.5, `rgba(235, 85, 42, ${Math.min(0.38, 0.22 * intensity)})`);
        emberGlow.addColorStop(1, 'rgba(140, 25, 10, 0)');
      }
      ctx.fillStyle = emberGlow;
      ctx.beginPath();
      ctx.arc(emberX, emberY, emberR, 0, Math.PI * 2);
      ctx.fill();

      // 3. Drifting silver & emerald ash flakes
      if (!frozen && ashes.length < maxAshes && Math.random() < dt * (5.5 * speedMul + (state.hover ? 4 : 0))) {
        spawnAsh(false);
      }
      for (let i = ashes.length - 1; i >= 0; i--) {
        const a = ashes[i];
        a.life += dt;
        if (a.life >= a.maxLife) {
          ashes.splice(i, 1);
          continue;
        }
        a.x += (a.vx + Math.sin(t * 5 + i) * 12) * dt;
        a.y += a.vy * dt;
        const p = a.life / a.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.36 : 0.88);
        ctx.fillStyle = frozen
          ? `rgba(180, 238, 255, ${alpha})`
          : (i % 2 === 0 ? `rgba(130, 248, 175, ${alpha})` : `rgba(225, 232, 238, ${alpha * 0.8})`);
        ctx.beginPath();
        ctx.arc(a.x, a.y, Math.max(0.6, a.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Purifying silver-emerald swirl on attack
      if (flare > 0.04) {
        const r = (1 - flare) * 140 + 22;
        ctx.strokeStyle = `rgba(180, 248, 210, ${flare * 0.72})`;
        ctx.lineWidth = 2.8 * flare;
        ctx.beginPath();
        ctx.arc(bowlX, bowlY, r, t * 4, t * 4 + Math.PI * 1.4);
        ctx.stroke();

        ctx.fillStyle = `rgba(120, 235, 168, ${flare * 0.20})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 3.3 — Gramofone Espectral (`gramofone`)
 * Expanding emerald-gold acoustic arcs from the brass horn + floating spectral
 * musical notes drifting in waltz waves + vinyl platter shimmer + crescendo on attack.
 */
function createGramophoneAnimator() {
  const hornX = CARD_W * 0.56;
  const hornY = ART_Y + ART_H * 0.36;
  const discX = CARD_W * 0.46;
  const discY = ART_Y + ART_H * 0.72;

  const notes = [];
  const maxNotes = 14;
  const maxBurstNotes = 26;

  function spawnNote(burst = false) {
    notes.push({
      x: hornX + (Math.random() - 0.5) * 20,
      y: hornY + (Math.random() - 0.5) * 18,
      vx: (burst ? 72 : 28) + Math.random() * (burst ? 75 : 32),
      vy: -(burst ? (42 + Math.random() * 58) : (16 + Math.random() * 24)),
      glyph: Math.random() < 0.5 ? '♪' : '♫',
      life: 0,
      maxLife: burst ? (0.55 + Math.random() * 0.38) : (1.1 + Math.random() * 0.9),
      size: burst ? (16 + Math.random() * 8) : (12 + Math.random() * 6),
      phase: Math.random() * Math.PI * 2
    });
  }

  for (let i = 0; i < 6; i++) {
    spawnNote(false);
    notes[i].life = Math.random() * notes[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstNotes - notes.length);
        const toSpawn = Math.min(10, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnNote(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.38 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.4);
      const speedMul = frozen ? 0.15 : (state.haste ? 1.85 : 1.0);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Emerald-gold spectral resonance glow at the horn mouth
      const glowR = (92 + flare * 82) * intensity;
      const glow = ctx.createRadialGradient(hornX, hornY, 6, hornX, hornY, Math.max(20, glowR));
      if (frozen) {
        glow.addColorStop(0, 'rgba(175, 240, 255, 0.38)');
        glow.addColorStop(1, 'rgba(20, 65, 110, 0)');
      } else {
        glow.addColorStop(0, `rgba(130, 250, 175, ${Math.min(0.58, 0.30 * intensity)})`);
        glow.addColorStop(0.55, `rgba(218, 195, 95, ${Math.min(0.28, 0.14 * intensity)})`);
        glow.addColorStop(1, 'rgba(16, 72, 42, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Spinning elliptical vinyl platter shimmer
      ctx.save();
      ctx.translate(discX, discY);
      ctx.scale(1, 0.32);
      ctx.rotate(t * 2.4 * speedMul);
      ctx.strokeStyle = frozen
        ? 'rgba(175, 238, 255, 0.35)'
        : `rgba(145, 248, 185, ${Math.min(0.62, 0.34 * intensity)})`;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3. Rhythmic acoustic sound arcs radiating from the horn
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.62 * speedMul + i / 3) % 1;
        const r = 18 + p * 116;
        const alpha = Math.sin(p * Math.PI) * Math.min(0.75, 0.42 * intensity);
        ctx.strokeStyle = frozen
          ? `rgba(170, 235, 255, ${alpha})`
          : `rgba(115, 245, 168, ${alpha})`;
        ctx.lineWidth = 2.0 * (1 - p * 0.4);
        ctx.beginPath();
        ctx.arc(hornX, hornY, r, -0.92, 0.62);
        ctx.stroke();
      }

      // 4. Floating spectral musical notes drifting in waltz waves
      if (!frozen && notes.length < maxNotes && Math.random() < dt * (4.5 * speedMul + (state.hover ? 4 : 0))) {
        spawnNote(false);
      }
      ctx.textAlign = 'center';
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        n.life += dt;
        if (n.life >= n.maxLife) {
          notes.splice(i, 1);
          continue;
        }
        const p = n.life / n.maxLife;
        n.x += n.vx * dt;
        n.y += (n.vy + Math.sin(t * 5.2 + n.phase) * 18) * dt;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.4 : 0.92);
        ctx.fillStyle = frozen
          ? `rgba(185, 242, 255, ${alpha})`
          : (i % 2 === 0 ? `rgba(135, 255, 180, ${alpha})` : `rgba(255, 232, 138, ${alpha})`);
        ctx.font = `bold ${Math.round(n.size)}px Georgia, serif`;
        ctx.fillText(n.glyph, n.x, n.y);
      }

      // 5. Haunting waltz crescendo burst on attack
      if (flare > 0.04) {
        const r = (1 - flare) * 155 + 24;
        ctx.strokeStyle = `rgba(145, 255, 188, ${flare * 0.78})`;
        ctx.lineWidth = 3.2 * flare;
        ctx.beginPath();
        ctx.arc(hornX, hornY, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(105, 238, 160, ${flare * 0.22})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 3.4 — Apito de Tubos da Locomotiva (`orgao_tubos`)
 * Five blackened brass locomotive whistle pipes venting toxic-emerald miasma
 * plumes above a smoldering molten-soot base (Chama + Miasma), with a massive
 * 5-pipe crescendo eruption on attack.
 */
function createLocomotivePipesAnimator() {
  const pipes = [
    { x: CARD_W * 0.30, y: ART_Y + ART_H * 0.40 },
    { x: CARD_W * 0.40, y: ART_Y + ART_H * 0.31 },
    { x: CARD_W * 0.50, y: ART_Y + ART_H * 0.24 },
    { x: CARD_W * 0.60, y: ART_Y + ART_H * 0.31 },
    { x: CARD_W * 0.70, y: ART_Y + ART_H * 0.40 }
  ];
  const baseX = CARD_W * 0.50;
  const baseY = ART_Y + ART_H * 0.74;

  const plumes = [];
  const maxPlumes = 18;
  const sparks = [];
  const maxSparks = 22;
  const maxBurstSparks = 38;

  function spawnPlume(pipe, burst = false) {
    plumes.push({
      x: pipe.x + (Math.random() - 0.5) * 8,
      y: pipe.y,
      vx: (Math.random() - 0.5) * (burst ? 48 : 16),
      vy: -(burst ? (72 + Math.random() * 68) : (26 + Math.random() * 32)),
      life: 0,
      maxLife: burst ? (0.48 + Math.random() * 0.32) : (0.85 + Math.random() * 0.6),
      r0: burst ? 10 : 6,
      r1: burst ? 42 : 28
    });
  }

  function spawnSpark(burst = false) {
    const isEmber = Math.random() < 0.48;
    const src = isEmber
      ? { x: baseX + (Math.random() - 0.5) * 90, y: baseY + (Math.random() - 0.5) * 18 }
      : pipes[Math.floor(Math.random() * pipes.length)];
    sparks.push({
      x: src.x + (Math.random() - 0.5) * 14,
      y: src.y,
      vx: (Math.random() - 0.5) * (burst ? 115 : 28),
      vy: -(burst ? (80 + Math.random() * 115) : (28 + Math.random() * 48)),
      life: 0,
      maxLife: burst ? (0.45 + Math.random() * 0.36) : (0.75 + Math.random() * 0.75),
      size: burst ? (2.1 + Math.random() * 2.5) : (1.2 + Math.random() * 1.9),
      isEmber
    });
  }

  for (let i = 0; i < 8; i++) {
    spawnPlume(pipes[i % pipes.length], false);
    plumes[i].life = Math.random() * plumes[i].maxLife;
    spawnSpark(false);
    sparks[i].life = Math.random() * sparks[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        for (const p of pipes) {
          if (plumes.length < 28) spawnPlume(p, true);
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
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.38 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.22 : (state.haste ? 1.85 : 1.0);
      const pulse = 0.88 + Math.sin(t * 5.2 * speedMul) * 0.12;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      // 1. Toxic-emerald miasma plumes venting from all 5 whistle pipes
      if (plumes.length < maxPlumes && Math.random() < dt * (9 * speedMul + (state.hover ? 5 : 0))) {
        spawnPlume(pipes[Math.floor(Math.random() * pipes.length)], false);
      }
      for (let i = plumes.length - 1; i >= 0; i--) {
        const pl = plumes[i];
        pl.life += dt;
        if (pl.life >= pl.maxLife) {
          plumes.splice(i, 1);
          continue;
        }
        const p = pl.life / pl.maxLife;
        pl.x += (pl.vx + Math.sin(t * 4.5 + i) * 10) * dt;
        pl.y += pl.vy * dt;
        const r = pl.r0 + (pl.r1 - pl.r0) * p;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.16 : (0.25 + flare * 0.16));
        const g = ctx.createRadialGradient(pl.x, pl.y, 1, pl.x, pl.y, r);
        if (frozen) {
          g.addColorStop(0, `rgba(170, 234, 250, ${alpha})`);
          g.addColorStop(1, 'rgba(60, 145, 195, 0)');
        } else {
          g.addColorStop(0, `rgba(105, 244, 155, ${alpha})`);
          g.addColorStop(0.55, `rgba(48, 170, 95, ${alpha * 0.45})`);
          g.addColorStop(1, 'rgba(14, 60, 32, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Incandescent soot-ember base glow (Chama) + emerald upper aura (Miasma)
      ctx.globalCompositeOperation = 'lighter';
      const baseGlow = ctx.createRadialGradient(baseX, baseY, 8, baseX, baseY, (86 + flare * 68) * intensity * pulse);
      if (frozen) {
        baseGlow.addColorStop(0, 'rgba(165, 232, 255, 0.34)');
        baseGlow.addColorStop(1, 'rgba(20, 60, 110, 0)');
      } else {
        baseGlow.addColorStop(0, `rgba(255, 128, 42, ${Math.min(0.62, 0.34 * intensity * pulse)})`);
        baseGlow.addColorStop(0.55, `rgba(215, 58, 18, ${Math.min(0.32, 0.16 * intensity)})`);
        baseGlow.addColorStop(1, 'rgba(120, 20, 5, 0)');
      }
      ctx.fillStyle = baseGlow;
      ctx.fillRect(ART_X, ART_Y + ART_H * 0.38, ART_W, ART_H * 0.62);

      // 3. Dual-element rising motes (molten embers + toxic emerald sparks)
      if (!frozen && sparks.length < maxSparks && Math.random() < dt * (7.5 * speedMul + (state.hover ? 5 : 0))) {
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
        const p = sp.life / sp.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.36 : 0.94);
        ctx.fillStyle = frozen
          ? `rgba(175, 238, 255, ${alpha})`
          : (sp.isEmber
            ? `rgba(255, ${Math.round(145 + (1 - p) * 90)}, 55, ${alpha})`
            : `rgba(115, 252, 168, ${alpha})`);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.6, sp.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Dual Chama + Miasma crescendo shockwave on attack
      if (flare > 0.04) {
        const rOuter = (1 - flare) * 160 + 22;
        const rInner = (1 - flare) * 105 + 16;
        ctx.strokeStyle = `rgba(105, 245, 160, ${flare * 0.78})`;
        ctx.lineWidth = 3.2 * flare;
        ctx.beginPath();
        ctx.arc(baseX, ART_Y + ART_H * 0.48, rOuter, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 145, 52, ${flare * 0.68})`;
        ctx.lineWidth = 2.4 * flare;
        ctx.beginPath();
        ctx.arc(baseX, ART_Y + ART_H * 0.48, rInner, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(120, 228, 132, ${flare * 0.22})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 4.1 — Selo de Passagem (`bilhete_dourado`)
 * Gleaming 1924 first-class golden seal with diagonal metallic sheen,
 * Art Deco protective steel-gold ward frame, floating golden glints, and
 * a fortified bastion flash on attack.
 */
function createGoldenPassAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.50;

  const glints = [];
  const maxGlints = 16;
  const maxBurstGlints = 32;

  function spawnGlint(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (85 + Math.random() * 120) : (14 + Math.random() * 26);
    glints.push({
      x: cx + (Math.random() - 0.5) * (burst ? 38 : 110),
      y: cy + (Math.random() - 0.5) * (burst ? 38 : 88),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (burst ? 14 : 6),
      life: 0,
      maxLife: burst ? (0.46 + Math.random() * 0.34) : (1.0 + Math.random() * 1.0),
      size: burst ? (2.4 + Math.random() * 2.6) : (1.3 + Math.random() * 2.0)
    });
  }

  for (let i = 0; i < 8; i++) {
    spawnGlint(false);
    glints[i].life = Math.random() * glints[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstGlints - glints.length);
        const toSpawn = Math.min(14, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnGlint(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.36 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.36
        : (1.0 + hoverBoost + hasteBoost + flare * 1.4);
      const speedMul = frozen ? 0.2 : (state.haste ? 1.85 : 1.0);
      const pulse = 0.88 + Math.sin(t * 3.4 * speedMul) * 0.12;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Gilded steel-gold bastion aura
      const auraR = (96 + flare * 82) * intensity * pulse;
      const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(22, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 240, 255, 0.42)');
        aura.addColorStop(1, 'rgba(25, 70, 120, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 234, 145, ${Math.min(0.58, 0.30 * intensity * pulse)})`);
        aura.addColorStop(0.52, `rgba(158, 197, 254, ${Math.min(0.30, 0.16 * intensity)})`);
        aura.addColorStop(1, 'rgba(30, 52, 85, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Diagonal metallic gold sheen gliding across the medallion
      const sweepP = (t * 0.38 * speedMul) % 1;
      const sx = ART_X - 75 + sweepP * (ART_W + 150);
      const sheen = ctx.createLinearGradient(sx - 30, ART_Y, sx + 30, ART_Y + ART_H);
      sheen.addColorStop(0, 'rgba(255, 232, 145, 0)');
      sheen.addColorStop(0.5, frozen
        ? `rgba(205, 245, 255, ${0.22 * intensity})`
        : `rgba(255, 242, 178, ${Math.min(0.45, 0.22 * intensity)})`);
      sheen.addColorStop(1, 'rgba(255, 232, 145, 0)');
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.moveTo(sx - 16, ART_Y);
      ctx.lineTo(sx + 38, ART_Y);
      ctx.lineTo(sx - 12, ART_Y + ART_H);
      ctx.lineTo(sx - 66, ART_Y + ART_H);
      ctx.closePath();
      ctx.fill();

      // 3. Protective Art Deco diamond shield ring pulsing gently
      const shieldR = 74 + Math.sin(t * 2.6 * speedMul) * 3 + flare * 28;
      ctx.strokeStyle = frozen
        ? 'rgba(175, 238, 255, 0.42)'
        : `rgba(255, 224, 120, ${Math.min(0.72, 0.32 * intensity)})`;
      ctx.lineWidth = 1.8 + flare * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy - shieldR);
      ctx.lineTo(cx + shieldR * 0.86, cy);
      ctx.lineTo(cx, cy + shieldR);
      ctx.lineTo(cx - shieldR * 0.86, cy);
      ctx.closePath();
      ctx.stroke();

      // 4. Gleaming golden star glints
      if (!frozen && glints.length < maxGlints && Math.random() < dt * (5 * speedMul + (state.hover ? 4 : 0))) {
        spawnGlint(false);
      }
      for (let i = glints.length - 1; i >= 0; i--) {
        const g = glints[i];
        g.life += dt;
        if (g.life >= g.maxLife) {
          glints.splice(i, 1);
          continue;
        }
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        const p = g.life / g.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        const s = Math.max(0.7, g.size * (1 - p * 0.35));
        ctx.fillStyle = frozen
          ? `rgba(190, 244, 255, ${alpha})`
          : (i % 3 === 0 ? `rgba(165, 212, 255, ${alpha})` : `rgba(255, 232, 132, ${alpha})`);
        ctx.beginPath();
        ctx.moveTo(g.x, g.y - s * 1.5);
        ctx.lineTo(g.x + s, g.y);
        ctx.lineTo(g.x, g.y + s * 1.5);
        ctx.lineTo(g.x - s, g.y);
        ctx.closePath();
        ctx.fill();
      }

      // 5. Fortified bastion flash on attack
      if (flare > 0.04) {
        ctx.fillStyle = `rgba(255, 225, 130, ${flare * 0.24})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 4.2 — Mala Diplomática (`mala_diplomatica`)
 * Heavy lead-sealed diplomatic briefcase with twin glowing steel-blue lock
 * clasps, fortified bastion ward pulse, metallic sparks, and a kinetic
 * Shield Slam shockwave on attack.
 */
function createDiplomaticCaseAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.52;
  const locks = [
    { x: CARD_W * 0.37, y: ART_Y + ART_H * 0.44 },
    { x: CARD_W * 0.63, y: ART_Y + ART_H * 0.44 }
  ];

  const sparks = [];
  const maxSparks = 16;
  const maxBurstSparks = 34;

  function spawnSpark(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (95 + Math.random() * 135) : (16 + Math.random() * 28);
    sparks.push({
      x: cx + (Math.random() - 0.5) * (burst ? 64 : 110),
      y: cy + (Math.random() - 0.5) * (burst ? 44 : 74),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: burst ? (0.42 + Math.random() * 0.34) : (0.95 + Math.random() * 0.9),
      size: burst ? (2.2 + Math.random() * 2.6) : (1.2 + Math.random() * 1.8)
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
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnSpark(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.38 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.36
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.2 : (state.haste ? 1.85 : 1.0);
      const pulse = 0.86 + Math.sin(t * 3.2 * speedMul) * 0.14;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Fortified steel-blue bastion aura
      const auraR = (102 + flare * 86) * intensity * pulse;
      const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(24, auraR));
      aura.addColorStop(0, `rgba(175, 214, 255, ${Math.min(0.58, 0.28 * intensity * pulse)})`);
      aura.addColorStop(0.55, `rgba(98, 152, 224, ${Math.min(0.32, 0.15 * intensity)})`);
      aura.addColorStop(1, 'rgba(20, 42, 78, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Twin glowing steel-brass lock clasps
      for (let i = 0; i < locks.length; i++) {
        const lk = locks[i];
        const lPulse = 0.82 + Math.sin(t * 4.5 * speedMul + i * Math.PI) * 0.18;
        const lr = (20 + flare * 24) * intensity * lPulse;
        const lg = ctx.createRadialGradient(lk.x, lk.y, 1, lk.x, lk.y, Math.max(8, lr));
        lg.addColorStop(0, `rgba(225, 244, 255, ${Math.min(0.85, 0.55 * intensity)})`);
        lg.addColorStop(0.5, `rgba(135, 192, 255, ${Math.min(0.45, 0.24 * intensity)})`);
        lg.addColorStop(1, 'rgba(40, 88, 155, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lk.x, lk.y, lr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Armored corner-bracket ward pulsing around the case
      const bw = 94 + flare * 38;
      const bh = 66 + flare * 26;
      const cornerLen = 18;
      ctx.strokeStyle = `rgba(168, 212, 255, ${Math.min(0.82, 0.36 * intensity * pulse)})`;
      ctx.lineWidth = 2.0 + flare * 1.6;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = cx + sx * bw;
        const y = cy + sy * bh;
        ctx.beginPath();
        ctx.moveTo(x - sx * cornerLen, y);
        ctx.lineTo(x, y);
        ctx.lineTo(x, y - sy * cornerLen);
        ctx.stroke();
      }

      // 4. Metallic sparks
      if (!frozen && sparks.length < maxSparks && Math.random() < dt * (4.5 * speedMul + (state.hover ? 4 : 0))) {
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
        const p = sp.life / sp.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        ctx.fillStyle = i % 3 === 0
          ? `rgba(255, 224, 145, ${alpha})`
          : `rgba(175, 222, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.6, sp.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Kinetic Shield Slam shockwave on attack
      if (flare > 0.04) {
        const r = (1 - flare) * 155 + 24;
        ctx.strokeStyle = `rgba(175, 220, 255, ${flare * 0.80})`;
        ctx.lineWidth = 3.4 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(158, 197, 254, ${flare * 0.24})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 4.3 — Baú Acorrentado (`bau_acorrentado`)
 * Heavy iron-bound steamer trunk with a rattling luminous lid seam,
 * crackling chain-tension arcs, rising kinetic sparks, and a chain-break
 * rupture blast on attack.
 */
function createChainedChestAnimator() {
  const cx = CARD_W * 0.50;
  const seamY = ART_Y + ART_H * 0.48;

  const sparks = [];
  const maxSparks = 20;
  const maxBurstSparks = 38;

  function spawnSpark(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (105 + Math.random() * 145) : (20 + Math.random() * 34);
    sparks.push({
      x: cx + (Math.random() - 0.5) * (burst ? 110 : 120),
      y: seamY + (Math.random() - 0.5) * (burst ? 26 : 16),
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 34,
      vy: burst ? Math.sin(angle) * speed - 18 : -(18 + Math.random() * 32),
      life: 0,
      maxLife: burst ? (0.44 + Math.random() * 0.34) : (0.85 + Math.random() * 0.8),
      size: burst ? (2.3 + Math.random() * 2.8) : (1.2 + Math.random() * 1.9)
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
        const toSpawn = Math.min(18, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnSpark(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.42 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.5);
      const speedMul = frozen ? 0.2 : (state.haste ? 1.9 : 1.0);

      // Periodic heavy rattle pulse (like something banging inside the trunk)
      const rattle = 0.80 + Math.pow(Math.abs(Math.sin(t * 2.4 * speedMul)), 4) * 0.32;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Trapped energy leaking from the horizontal lid seam
      const seamW = 112 + flare * 56;
      const seamH = (12 + flare * 24) * intensity * rattle;
      const seamGrad = ctx.createRadialGradient(cx, seamY, 4, cx, seamY, seamW);
      seamGrad.addColorStop(0, `rgba(215, 240, 255, ${Math.min(0.85, 0.48 * intensity * rattle)})`);
      seamGrad.addColorStop(0.5, `rgba(130, 188, 255, ${Math.min(0.45, 0.24 * intensity)})`);
      seamGrad.addColorStop(1, 'rgba(25, 58, 110, 0)');
      ctx.save();
      ctx.translate(cx, seamY);
      ctx.scale(1, Math.max(0.18, seamH / seamW));
      ctx.fillStyle = seamGrad;
      ctx.beginPath();
      ctx.arc(0, 0, seamW, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Crackling diagonal chain-tension energy lines
      const chainAlpha = Math.min(0.75, (0.22 + flare * 0.55) * intensity * rattle);
      ctx.strokeStyle = `rgba(175, 222, 255, ${chainAlpha})`;
      ctx.lineWidth = 1.6 + flare * 1.6;
      const jitter = frozen ? 0 : Math.sin(t * 24 * speedMul) * (1.8 + flare * 4.5);
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx - dir * 88, seamY - 54);
        ctx.lineTo(cx + jitter, seamY + jitter * 0.5);
        ctx.lineTo(cx + dir * 88, seamY + 58);
        ctx.stroke();
      }

      // 3. Central padlock flare
      const lockR = (24 + flare * 30) * intensity * rattle;
      const lockG = ctx.createRadialGradient(cx, seamY + 4, 2, cx, seamY + 4, Math.max(10, lockR));
      lockG.addColorStop(0, `rgba(255, 238, 175, ${Math.min(0.85, 0.48 * intensity)})`);
      lockG.addColorStop(0.55, `rgba(148, 200, 255, ${Math.min(0.42, 0.22 * intensity)})`);
      lockG.addColorStop(1, 'rgba(30, 62, 120, 0)');
      ctx.fillStyle = lockG;
      ctx.beginPath();
      ctx.arc(cx, seamY + 4, lockR, 0, Math.PI * 2);
      ctx.fill();

      // 4. Heavy kinetic sparks bursting from the lid seam
      if (!frozen && sparks.length < maxSparks && Math.random() < dt * (6.5 * speedMul + (state.hover ? 5 : 0))) {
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
        const p = sp.life / sp.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.94;
        ctx.fillStyle = i % 3 === 0
          ? `rgba(255, 224, 138, ${alpha})`
          : `rgba(175, 224, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(0.6, sp.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Chain-Break Slam shockwave on attack
      if (flare > 0.04) {
        const r = (1 - flare) * 168 + 22;
        ctx.strokeStyle = `rgba(180, 224, 255, ${flare * 0.85})`;
        ctx.lineWidth = 3.8 * flare;
        ctx.beginPath();
        ctx.arc(cx, seamY, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(165, 210, 255, ${flare * 0.28})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 5.1 — Chave da Cabine 13 (`chave_quarto13`)
 * Haunted violet keyhole aura pulsing behind the skeleton key + spiraling
 * amethyst occult wisps + rotating arcane lock ring + phantom turn surge on attack.
 */
function createCabin13KeyAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.46;

  const wisps = [];
  const maxWisps = 18;
  const maxBurstWisps = 36;

  function spawnWisp(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (90 + Math.random() * 130) : (18 + Math.random() * 32);
    wisps.push({
      x: cx + (Math.random() - 0.5) * (burst ? 40 : 88),
      y: cy + (Math.random() - 0.5) * (burst ? 40 : 84),
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 18,
      vy: burst ? Math.sin(angle) * speed - 15 : -(22 + Math.random() * 34),
      life: 0,
      maxLife: burst ? (0.46 + Math.random() * 0.36) : (1.0 + Math.random() * 0.9),
      size: burst ? (2.3 + Math.random() * 2.6) : (1.3 + Math.random() * 2.0)
    });
  }

  for (let i = 0; i < 8; i++) {
    spawnWisp(false);
    wisps[i].life = Math.random() * wisps[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstWisps - wisps.length);
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnWisp(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.38 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.2 : (state.haste ? 1.85 : 1.0);
      const pulse = 0.86 + Math.sin(t * 3.8 * speedMul) * 0.14;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Amethyst occult keyhole aura
      const auraR = (94 + flare * 86) * intensity * pulse;
      const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, Math.max(22, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(185, 232, 255, 0.42)');
        aura.addColorStop(1, 'rgba(30, 65, 120, 0)');
      } else {
        aura.addColorStop(0, `rgba(218, 155, 255, ${Math.min(0.62, 0.32 * intensity * pulse)})`);
        aura.addColorStop(0.5, `rgba(148, 72, 224, ${Math.min(0.36, 0.18 * intensity)})`);
        aura.addColorStop(1, 'rgba(55, 14, 98, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Rotating occult lock-tumbler dashed ring (snaps sharply on attack!)
      const rot = t * 0.72 * speedMul + flare * Math.PI * 1.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.strokeStyle = frozen
        ? 'rgba(180, 232, 255, 0.38)'
        : `rgba(212, 145, 255, ${Math.min(0.76, 0.36 * intensity)})`;
      ctx.lineWidth = 1.8 + flare * 1.4;
      ctx.setLineDash([10, 7, 3, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, 74 + flare * 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3. Ethereal violet wisps spiraling upward around the key
      if (!frozen && wisps.length < maxWisps && Math.random() < dt * (6 * speedMul + (state.hover ? 5 : 0))) {
        spawnWisp(false);
      }
      for (let i = wisps.length - 1; i >= 0; i--) {
        const w = wisps[i];
        w.life += dt;
        if (w.life >= w.maxLife) {
          wisps.splice(i, 1);
          continue;
        }
        w.x += (w.vx + Math.sin(t * 5.2 + i) * 16) * dt;
        w.y += w.vy * dt;
        const p = w.life / w.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.38 : 0.92);
        ctx.fillStyle = frozen
          ? `rgba(185, 238, 255, ${alpha})`
          : (i % 3 === 0 ? `rgba(245, 210, 255, ${alpha})` : `rgba(199, 125, 255, ${alpha})`);
        ctx.beginPath();
        ctx.arc(w.x, w.y, Math.max(0.6, w.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Phantom lock-turn occult shockwave on attack
      if (flare > 0.04) {
        const r = (1 - flare) * 155 + 22;
        ctx.strokeStyle = `rgba(215, 145, 255, ${flare * 0.82})`;
        ctx.lineWidth = 3.2 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(199, 125, 255, ${flare * 0.24})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 5.2 — Lâmina de Latão (`lamina_latao`)
 * Razor-sharp 1920s brass letter-opener with rapid diagonal metallic glints,
 * crimson-rose tribute droplets, and a fierce diagonal slash arc on attack.
 */
function createBrassBladeAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.50;

  const drops = [];
  const maxDrops = 16;
  const maxBurstDrops = 34;

  function spawnDrop(burst = false) {
    const angle = burst ? (-0.75 + (Math.random() - 0.5) * 0.9) : (Math.random() * Math.PI * 2);
    const speed = burst ? (115 + Math.random() * 145) : (16 + Math.random() * 28);
    drops.push({
      x: cx + (Math.random() - 0.5) * (burst ? 90 : 74),
      y: cy + (Math.random() - 0.5) * (burst ? 70 : 64),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: burst ? (0.38 + Math.random() * 0.30) : (0.85 + Math.random() * 0.8),
      size: burst ? (2.2 + Math.random() * 2.5) : (1.2 + Math.random() * 1.8)
    });
  }

  for (let i = 0; i < 6; i++) {
    spawnDrop(false);
    drops[i].life = Math.random() * drops[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstDrops - drops.length);
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnDrop(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.42 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.5);
      const speedMul = frozen ? 0.2 : (state.haste ? 2.0 : 1.0);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Subtle crimson-rose occult edge aura
      const auraR = (88 + flare * 80) * intensity;
      const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, Math.max(20, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 112, 152, ${Math.min(0.58, 0.28 * intensity)})`);
        aura.addColorStop(0.55, `rgba(185, 36, 78, ${Math.min(0.32, 0.14 * intensity)})`);
        aura.addColorStop(1, 'rgba(85, 10, 28, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Fast honed-blade metallic glint sweeping diagonally
      const sweep = (t * 0.65 * speedMul) % 1;
      const gx = ART_X + sweep * ART_W;
      const gy = ART_Y + (1 - sweep) * ART_H;
      const glint = ctx.createRadialGradient(gx, gy, 1, gx, gy, 34 * intensity);
      glint.addColorStop(0, frozen ? 'rgba(220, 250, 255, 0.72)' : 'rgba(255, 235, 220, 0.78)');
      glint.addColorStop(0.5, frozen ? 'rgba(130, 215, 255, 0.25)' : 'rgba(255, 95, 145, 0.32)');
      glint.addColorStop(1, 'rgba(255, 80, 120, 0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(gx, gy, 34 * intensity, 0, Math.PI * 2);
      ctx.fill();

      // 3. Crimson-rose tribute sparks
      if (!frozen && drops.length < maxDrops && Math.random() < dt * (5.5 * speedMul + (state.hover ? 5 : 0))) {
        spawnDrop(false);
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          drops.splice(i, 1);
          continue;
        }
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        const p = d.life / d.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.94;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : (i % 3 === 0 ? `rgba(255, 228, 175, ${alpha})` : `rgba(255, 95, 142, ${alpha})`);
        ctx.beginPath();
        ctx.arc(d.x, d.y, Math.max(0.6, d.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Fierce crimson diagonal slash arc on attack
      if (flare > 0.04) {
        const slashProg = 1 - flare;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 115, 155, ${flare * 0.92})`;
        ctx.lineWidth = 6.5 * flare;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ART_X + 24, ART_Y + ART_H - 28);
        ctx.quadraticCurveTo(
          cx - 18 + slashProg * 36,
          cy - 26,
          ART_X + ART_W - 24,
          ART_Y + 26
        );
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 242, 245, ${flare * 0.85})`;
        ctx.lineWidth = 2.4 * flare;
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = `rgba(255, 85, 132, ${flare * 0.24})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 5.3 — Alicate de Almas (`picotador_almas`)
 * Conductor's oxidized ticket-punch with inward-spiraling crimson-violet soul
 * drain wisps, glowing jaw pinch point, and a soul-punch snap burst on attack.
 */
function createSoulPunchAnimator() {
  const jawX = CARD_W * 0.50;
  const jawY = ART_Y + ART_H * 0.44;

  const wisps = [];
  const maxWisps = 18;
  const maxBurstWisps = 36;

  function spawnWisp(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    if (burst) {
      const speed = 95 + Math.random() * 135;
      wisps.push({
        x: jawX + (Math.random() - 0.5) * 20,
        y: jawY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        inward: false,
        life: 0,
        maxLife: 0.44 + Math.random() * 0.34,
        size: 2.5 + Math.random() * 2.5
      });
    } else {
      const dist = 70 + Math.random() * 55;
      wisps.push({
        x: jawX + Math.cos(angle) * dist,
        y: jawY + Math.sin(angle) * dist * 0.8,
        vx: -Math.cos(angle) * (42 + Math.random() * 34),
        vy: -Math.sin(angle) * (34 + Math.random() * 28),
        inward: true,
        life: 0,
        maxLife: 1.0 + Math.random() * 0.7,
        size: 1.4 + Math.random() * 2.0
      });
    }
  }

  for (let i = 0; i < 8; i++) {
    spawnWisp(false);
    wisps[i].life = Math.random() * wisps[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstWisps - wisps.length);
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnWisp(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.38 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.2 : (state.haste ? 1.85 : 1.0);
      const pulse = 0.86 + Math.sin(t * 4.4 * speedMul) * 0.14;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Crimson-violet soul core glowing between the punch jaws
      const auraR = (88 + flare * 84) * intensity * pulse;
      const aura = ctx.createRadialGradient(jawX, jawY, 4, jawX, jawY, Math.max(18, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(185, 238, 255, 0.42)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 128, 172, ${Math.min(0.65, 0.36 * intensity * pulse)})`);
        aura.addColorStop(0.5, `rgba(178, 65, 215, ${Math.min(0.36, 0.18 * intensity)})`);
        aura.addColorStop(1, 'rgba(72, 12, 85, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Inward-draining soul motes + outward punched confetti sparks
      if (!frozen && wisps.length < maxWisps && Math.random() < dt * (6.5 * speedMul + (state.hover ? 5 : 0))) {
        spawnWisp(false);
      }
      for (let i = wisps.length - 1; i >= 0; i--) {
        const w = wisps[i];
        w.life += dt;
        if (w.life >= w.maxLife) {
          wisps.splice(i, 1);
          continue;
        }
        w.x += w.vx * (w.inward ? speedMul : 1) * dt;
        w.y += w.vy * (w.inward ? speedMul : 1) * dt;
        const p = w.life / w.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.36 : 0.94);
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : (i % 2 === 0 ? `rgba(255, 110, 158, ${alpha})` : `rgba(205, 130, 255, ${alpha})`);
        ctx.beginPath();
        ctx.arc(w.x, w.y, Math.max(0.6, w.size * (w.inward ? (1 - p * 0.5) : (1 - p * 0.35))), 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Soul-punch snap shockwave & punched circle flash on attack
      if (flare > 0.04) {
        const r = (1 - flare) * 150 + 18;
        ctx.strokeStyle = `rgba(255, 120, 170, ${flare * 0.85})`;
        ctx.lineWidth = 3.4 * flare;
        ctx.beginPath();
        ctx.arc(jawX, jawY, r, 0, Math.PI * 2);
        ctx.stroke();

        // Sharp inner punch circle
        ctx.fillStyle = `rgba(255, 232, 242, ${flare * 0.72})`;
        ctx.beginPath();
        ctx.arc(jawX, jawY, 12 * flare, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(218, 82, 165, ${flare * 0.24})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 5.4 — Sinete do Condutor (`sinete_condutor`)
 * Heavy 1920s wax-seal signet stamp with a pulsing violet-crimson eclipse
 * medallion, rotating Art Deco seal notches, rising wax embers, and an
 * Execution stamp crossflash on attack.
 */
function createConductorSignetAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.56;

  const motes = [];
  const maxMotes = 18;
  const maxBurstMotes = 36;

  function spawnMote(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (95 + Math.random() * 140) : (16 + Math.random() * 28);
    motes.push({
      x: cx + (Math.random() - 0.5) * (burst ? 44 : 88),
      y: cy + (Math.random() - 0.5) * (burst ? 34 : 58),
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 20,
      vy: burst ? Math.sin(angle) * speed - 12 : -(20 + Math.random() * 34),
      life: 0,
      maxLife: burst ? (0.46 + Math.random() * 0.34) : (0.95 + Math.random() * 0.9),
      size: burst ? (2.3 + Math.random() * 2.6) : (1.2 + Math.random() * 1.9)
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
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnMote(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.38 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.5);
      const speedMul = frozen ? 0.18 : (state.haste ? 1.85 : 1.0);
      const pulse = 0.86 + Math.sin(t * 3.6 * speedMul) * 0.14;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Molten violet-crimson wax seal aura
      const auraR = (92 + flare * 86) * intensity * pulse;
      const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, Math.max(20, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 236, 255, 0.42)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(225, 152, 255, ${Math.min(0.65, 0.34 * intensity * pulse)})`);
        aura.addColorStop(0.5, `rgba(182, 48, 128, ${Math.min(0.38, 0.18 * intensity)})`);
        aura.addColorStop(1, 'rgba(65, 10, 58, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Rotating occult execution seal ring with 4 cardinal notches
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.52 * speedMul);
      const sealR = 64 + flare * 22;
      ctx.strokeStyle = frozen
        ? 'rgba(180, 236, 255, 0.38)'
        : `rgba(218, 148, 255, ${Math.min(0.82, 0.38 * intensity)})`;
      ctx.lineWidth = 2.0 + flare * 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, sealR, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (sealR - 9), Math.sin(a) * (sealR - 9));
        ctx.lineTo(Math.cos(a) * (sealR + 9), Math.sin(a) * (sealR + 9));
        ctx.stroke();
      }
      ctx.restore();

      // 3. Rising molten violet-gold wax motes
      if (!frozen && motes.length < maxMotes && Math.random() < dt * (5.5 * speedMul + (state.hover ? 5 : 0))) {
        spawnMote(false);
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.94;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : (i % 3 === 0 ? `rgba(255, 224, 145, ${alpha})` : `rgba(215, 132, 255, ${alpha})`);
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(0.6, m.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Execution stamp slam & blazing X-crossflash on attack
      if (flare > 0.04) {
        const r = (1 - flare) * 158 + 20;
        ctx.strokeStyle = `rgba(225, 142, 255, ${flare * 0.85})`;
        ctx.lineWidth = 3.5 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        // Execution X mark
        const arm = 58 * (1 - flare * 0.25);
        ctx.strokeStyle = `rgba(255, 120, 175, ${flare * 0.88})`;
        ctx.lineWidth = 4.2 * flare;
        ctx.beginPath();
        ctx.moveTo(cx - arm, cy - arm);
        ctx.lineTo(cx + arm, cy + arm);
        ctx.moveTo(cx + arm, cy - arm);
        ctx.lineTo(cx - arm, cy + arm);
        ctx.stroke();

        ctx.fillStyle = `rgba(199, 108, 255, ${flare * 0.24})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 5.5 — Urna de Obsidiana (`urna_obsidiana`)
 * 1924 Art Deco black obsidian funerary urn with breathing violet-emerald
 * fissure glow, swirling cursed ash plumes, and a dual violet-miasma eruption
 * on attack.
 */
function createObsidianUrnAnimator() {
  const cx = CARD_W * 0.50;
  const lidY = ART_Y + ART_H * 0.36;
  const bodyY = ART_Y + ART_H * 0.56;

  const fumes = [];
  const maxFumes = 16;
  const motes = [];
  const maxMotes = 20;
  const maxBurstMotes = 38;

  function spawnFume(burst = false) {
    fumes.push({
      x: cx + (Math.random() - 0.5) * (burst ? 62 : 34),
      y: (burst ? bodyY : lidY) + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * (burst ? 92 : 24),
      vy: -(burst ? (56 + Math.random() * 64) : (20 + Math.random() * 28)),
      life: 0,
      maxLife: burst ? (0.52 + Math.random() * 0.34) : (1.05 + Math.random() * 0.75),
      r0: burst ? 11 : 7,
      r1: burst ? 46 : 32,
      emerald: Math.random() < 0.45
    });
  }

  function spawnMote(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (95 + Math.random() * 135) : (16 + Math.random() * 28);
    motes.push({
      x: cx + (Math.random() - 0.5) * (burst ? 48 : 88),
      y: bodyY + (Math.random() - 0.5) * (burst ? 44 : 66),
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 18,
      vy: burst ? Math.sin(angle) * speed - 18 : -(20 + Math.random() * 34),
      life: 0,
      maxLife: burst ? (0.46 + Math.random() * 0.36) : (0.95 + Math.random() * 0.85),
      size: burst ? (2.2 + Math.random() * 2.6) : (1.2 + Math.random() * 1.9),
      emerald: Math.random() < 0.45
    });
  }

  for (let i = 0; i < 6; i++) {
    spawnFume(false);
    fumes[i].life = Math.random() * fumes[i].maxLife;
    spawnMote(false);
    motes[i].life = Math.random() * motes[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        for (let i = 0; i < 6; i++) {
          if (fumes.length < 26) spawnFume(true);
        }
        const room = Math.max(0, maxBurstMotes - motes.length);
        const toSpawn = Math.min(16, room);
        for (let i = 0; i < toSpawn; i++) {
          spawnMote(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.30 : 0;
      const hasteBoost = state.haste ? 0.38 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.34
        : (1.0 + hoverBoost + hasteBoost + flare * 1.48);
      const speedMul = frozen ? 0.2 : (state.haste ? 1.85 : 1.0);
      const pulse = 0.86 + Math.sin(t * 3.5 * speedMul) * 0.14;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      // 1. Violet-amethyst & toxic-emerald fumes rising from the obsidian lid
      if (fumes.length < maxFumes && Math.random() < dt * (6.5 * speedMul + (state.hover ? 4 : 0))) {
        spawnFume(false);
      }
      for (let i = fumes.length - 1; i >= 0; i--) {
        const f = fumes[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          fumes.splice(i, 1);
          continue;
        }
        const p = f.life / f.maxLife;
        f.x += (f.vx + Math.sin(t * 4.0 + i) * 14) * dt;
        f.y += f.vy * dt;
        const r = f.r0 + (f.r1 - f.r0) * p;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.16 : (0.24 + flare * 0.16));
        const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
        if (frozen) {
          g.addColorStop(0, `rgba(175, 232, 250, ${alpha})`);
          g.addColorStop(1, 'rgba(60, 145, 195, 0)');
        } else if (f.emerald) {
          g.addColorStop(0, `rgba(105, 240, 158, ${alpha})`);
          g.addColorStop(1, 'rgba(14, 65, 36, 0)');
        } else {
          g.addColorStop(0, `rgba(195, 118, 255, ${alpha})`);
          g.addColorStop(1, 'rgba(55, 12, 95, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Breathing obsidian core aura
      ctx.globalCompositeOperation = 'lighter';
      const auraR = (94 + flare * 86) * intensity * pulse;
      const aura = ctx.createRadialGradient(cx, bodyY, 6, cx, bodyY, Math.max(20, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(205, 132, 255, ${Math.min(0.60, 0.32 * intensity * pulse)})`);
        aura.addColorStop(0.55, `rgba(88, 224, 145, ${Math.min(0.32, 0.15 * intensity)})`);
        aura.addColorStop(1, 'rgba(42, 10, 72, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 3. Cursed ash & miasma motes rising
      if (!frozen && motes.length < maxMotes && Math.random() < dt * (6.5 * speedMul + (state.hover ? 5 : 0))) {
        spawnMote(false);
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.94;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : (m.emerald ? `rgba(110, 248, 165, ${alpha})` : `rgba(212, 138, 255, ${alpha})`);
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(0.6, m.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Dual violet + emerald cursed shockwave on attack
      if (flare > 0.04) {
        const r1 = (1 - flare) * 162 + 22;
        const r2 = (1 - flare) * 105 + 16;
        ctx.strokeStyle = `rgba(210, 135, 255, ${flare * 0.82})`;
        ctx.lineWidth = 3.4 * flare;
        ctx.beginPath();
        ctx.arc(cx, bodyY, r1, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(105, 245, 162, ${flare * 0.72})`;
        ctx.lineWidth = 2.4 * flare;
        ctx.beginPath();
        ctx.arc(cx, bodyY, r2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(185, 118, 245, ${flare * 0.24})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 5.6 — Pacto do Maquinista (`pacto_maquinista`)
 * Soot-stained 1924 railway blood-pact scroll with a pulsing crimson wax sigil,
 * rotating 6-point crimson-gold Art Deco occult star, rising furnace soot embers,
 * and a Blood-Pact Overdrive shockwave on attack.
 */
function createEngineerPactAnimator() {
  const sealX = CARD_W * 0.50;
  const sealY = ART_Y + ART_H * 0.53;

  const embers = [];
  const maxEmbers = 22;
  const maxBurstEmbers = 42;

  function spawnEmber(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (65 + Math.random() * 125) : (14 + Math.random() * 28);
    embers.push({
      x: sealX + (Math.random() - 0.5) * (burst ? 44 : 140),
      y: burst ? sealY + (Math.random() - 0.5) * 32 : ART_Y + ART_H - 12 - Math.random() * 35,
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 20,
      vy: burst ? Math.sin(angle) * speed - 22 : -(26 + Math.random() * 42),
      life: 0,
      maxLife: burst ? (0.45 + Math.random() * 0.35) : (0.95 + Math.random() * 0.85),
      size: burst ? (2.2 + Math.random() * 2.6) : (1.3 + Math.random() * 2.0),
      crimson: Math.random() < 0.62
    });
  }

  for (let i = 0; i < 10; i++) {
    spawnEmber(false);
    embers[i].life = Math.random() * embers[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstEmbers - embers.length);
        for (let i = 0; i < Math.min(20, room); i++) {
          spawnEmber(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.44 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.55);
      const speedMul = frozen ? 0.12 : (state.haste ? 2.1 : 1.0 + hoverBoost * 0.55);
      const heartbeat = frozen ? 1.0 : (0.90 + 0.14 * Math.sin(t * 3.1 * speedMul) + 0.06 * Math.sin(t * 6.2 * speedMul));

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Pulsing crimson-gold blood-pact aura around the wax sigil
      const auraR = (102 + flare * 95) * intensity * heartbeat;
      const aura = ctx.createRadialGradient(sealX, sealY, 6, sealX, sealY, Math.max(22, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 92, 92, ${Math.min(0.66, 0.36 * intensity * heartbeat)})`);
        aura.addColorStop(0.48, `rgba(232, 162, 62, ${Math.min(0.36, 0.18 * intensity)})`);
        aura.addColorStop(1, 'rgba(72, 10, 14, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Rotating 6-point crimson-gold Art Deco pact star & occult seal ring
      ctx.save();
      ctx.translate(sealX, sealY);

      const outerR = (54 + flare * 20) * heartbeat;
      ctx.rotate(t * 0.42 * speedMul);
      ctx.strokeStyle = frozen
        ? 'rgba(175, 235, 255, 0.36)'
        : `rgba(255, 118, 102, ${Math.min(0.75, 0.36 * intensity)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Twin counter-rotating Art Deco triangles (6-point occult star)
      const starR = (38 + flare * 14) * heartbeat;
      for (let tri = 0; tri < 2; tri++) {
        ctx.save();
        ctx.rotate((tri === 0 ? 1 : -1) * t * 0.28 * speedMul + (tri * Math.PI) / 3);
        ctx.strokeStyle = frozen
          ? 'rgba(185, 240, 255, 0.34)'
          : (tri === 0
            ? `rgba(255, 96, 88, ${Math.min(0.78, 0.34 * intensity)})`
            : `rgba(255, 212, 118, ${Math.min(0.72, 0.30 * intensity)})`);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let v = 0; v < 3; v++) {
          const a = (v * Math.PI * 2) / 3 - Math.PI / 2;
          const px = Math.cos(a) * starR;
          const py = Math.sin(a) * starR;
          if (v === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 3. Rising crimson & furnace-gold soot embers
      if (!frozen && embers.length < maxEmbers && Math.random() < dt * (7.5 * speedMul + (state.hover ? 6 : 0))) {
        spawnEmber(false);
      }
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife) {
          embers.splice(i, 1);
          continue;
        }
        e.x += e.vx * dt + Math.sin(t * 4.5 + i) * 8 * dt;
        e.y += e.vy * dt;
        const p = e.life / e.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.95;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : (e.crimson ? `rgba(255, 88, 78, ${alpha})` : `rgba(255, 214, 115, ${alpha})`);
        ctx.beginPath();
        ctx.arc(e.x, e.y, Math.max(0.6, e.size * (1 - p * 0.42)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Blood-Pact Overdrive twin crimson-gold shockwave & diagonal pact flash on attack
      if (flare > 0.04) {
        const r1 = (1 - flare) * 172 + 20;
        const r2 = (1 - flare) * 116 + 14;
        ctx.strokeStyle = `rgba(255, 82, 74, ${flare * 0.88})`;
        ctx.lineWidth = 3.8 * flare;
        ctx.beginPath();
        ctx.arc(sealX, sealY, r1, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 214, 118, ${flare * 0.78})`;
        ctx.lineWidth = 2.4 * flare;
        ctx.beginPath();
        ctx.arc(sealX, sealY, r2, 0, Math.PI * 2);
        ctx.stroke();

        // Burning crimson pact signature flare
        ctx.fillStyle = `rgba(235, 62, 54, ${flare * 0.28})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 6.1 — Sineta de Embarque (`campainha_hotel`)
 * Polished 1924 Art Deco brass counter bell with warm champagne-gold dome sheen,
 * expanding concentric acoustic chime rings, floating brass dust motes, and a
 * crisp double-chime resonance shockwave on attack (mirroring Tempo multicast).
 */
function createBoardingBellAnimator() {
  const bellX = CARD_W * 0.50;
  const bellY = ART_Y + ART_H * 0.54;
  const plungerY = ART_Y + ART_H * 0.30;

  const motes = [];
  const maxMotes = 18;
  const maxBurstMotes = 36;

  function spawnMote(burst = false) {
    const angle = burst ? (Math.random() * Math.PI * 2) : (-Math.PI * 0.15 - Math.random() * Math.PI * 0.7);
    const speed = burst ? (58 + Math.random() * 110) : (14 + Math.random() * 26);
    motes.push({
      x: bellX + (Math.random() - 0.5) * (burst ? 40 : 120),
      y: burst ? bellY - 8 + (Math.random() - 0.5) * 24 : bellY + 18 - Math.random() * 64,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (burst ? 10 : 8),
      life: 0,
      maxLife: burst ? (0.42 + Math.random() * 0.32) : (0.95 + Math.random() * 0.85),
      size: burst ? (2.1 + Math.random() * 2.4) : (1.2 + Math.random() * 1.8)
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
        for (let i = 0; i < Math.min(18, room); i++) {
          spawnMote(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.44 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.12 : (state.haste ? 2.0 : 1.0 + hoverBoost * 0.5);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Warm champagne-gold brass aura over the service bell dome
      const auraR = (96 + flare * 86) * intensity;
      const aura = ctx.createRadialGradient(bellX, bellY - 6, 8, bellX, bellY - 6, Math.max(20, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 240, 178, ${Math.min(0.62, 0.34 * intensity)})`);
        aura.addColorStop(0.5, `rgba(245, 202, 108, ${Math.min(0.32, 0.16 * intensity)})`);
        aura.addColorStop(1, 'rgba(138, 92, 24, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Ambient expanding acoustic chime arcs around the dome
      const ringCount = 3;
      for (let i = 0; i < ringCount; i++) {
        const phase = ((t * 0.58 * speedMul + i / ringCount) % 1);
        const r = 34 + phase * (92 + flare * 38);
        const alpha = Math.sin(phase * Math.PI) * (frozen ? 0.18 : Math.min(0.55, 0.28 * intensity));
        ctx.strokeStyle = frozen
          ? `rgba(175, 236, 255, ${alpha})`
          : `rgba(255, 228, 148, ${alpha})`;
        ctx.lineWidth = 1.6 - phase * 0.8;
        ctx.beginPath();
        ctx.arc(bellX, bellY, r, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      }

      // 3. Plunger spark glint (pulses when ready / pressed on attack)
      const glintR = (10 + Math.sin(t * 4.2 * speedMul) * 3 + flare * 16) * (frozen ? 0.5 : 1.0);
      const glint = ctx.createRadialGradient(bellX, plungerY, 1, bellX, plungerY, Math.max(6, glintR));
      glint.addColorStop(0, frozen ? 'rgba(220, 250, 255, 0.78)' : `rgba(255, 252, 220, ${Math.min(0.95, 0.62 * intensity)})`);
      glint.addColorStop(0.55, frozen ? 'rgba(120, 210, 250, 0.28)' : 'rgba(248, 206, 112, 0.35)');
      glint.addColorStop(1, 'rgba(248, 206, 112, 0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(bellX, plungerY, Math.max(6, glintR), 0, Math.PI * 2);
      ctx.fill();

      // 4. Floating champagne-gold chime dust motes
      if (!frozen && motes.length < maxMotes && Math.random() < dt * (6.0 * speedMul + (state.hover ? 5 : 0))) {
        spawnMote(false);
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : `rgba(255, ${Math.round(224 + (1 - p) * 28)}, 142, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(0.6, m.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Double-Chime Boarding Bell shockwave on attack
      if (flare > 0.04) {
        for (let k = 0; k < 2; k++) {
          const r = (1 - flare) * (168 - k * 46) + 22;
          ctx.strokeStyle = `rgba(255, 236, 152, ${flare * (0.86 - k * 0.24)})`;
          ctx.lineWidth = (3.4 - k) * flare;
          ctx.beginPath();
          ctx.arc(bellX, bellY - 4, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(255, 224, 132, ${flare * 0.22})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 6.2 — Bússola de Agrimensor (`bussola_quebrada`)
 * Cracked 1924 railway surveyor's brass compass with rotating degree bezel,
 * erratically trembling magnetized golden needle that whips around on attack,
 * floating champagne-gold sparks, and a 4-point cardinal pulse shockwave.
 */
function createSurveyorCompassAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.52;

  const motes = [];
  const maxMotes = 18;
  const maxBurstMotes = 36;

  function spawnMote(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (60 + Math.random() * 115) : (12 + Math.random() * 24);
    motes.push({
      x: cx + Math.cos(angle) * (burst ? 16 : 36 + Math.random() * 44),
      y: cy + Math.sin(angle) * (burst ? 16 : 28 + Math.random() * 34),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (burst ? 6 : 10),
      life: 0,
      maxLife: burst ? (0.42 + Math.random() * 0.32) : (0.95 + Math.random() * 0.85),
      size: burst ? (2.1 + Math.random() * 2.4) : (1.2 + Math.random() * 1.8)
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
        for (let i = 0; i < Math.min(18, room); i++) {
          spawnMote(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.44 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.08 : (state.haste ? 2.1 : 1.0 + hoverBoost * 0.55);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Warm brass-champagne magnetic aura
      const auraR = (94 + flare * 88) * intensity;
      const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, Math.max(20, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 238, 168, ${Math.min(0.60, 0.32 * intensity)})`);
        aura.addColorStop(0.5, `rgba(240, 192, 92, ${Math.min(0.32, 0.16 * intensity)})`);
        aura.addColorStop(1, 'rgba(128, 84, 18, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Rotating surveyor degree bezel ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.35 * speedMul);
      const bezelR = 56 + flare * 12;
      ctx.strokeStyle = frozen
        ? 'rgba(175, 235, 255, 0.32)'
        : `rgba(255, 226, 138, ${Math.min(0.70, 0.34 * intensity)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, bezelR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 3. Trembling magnetized compass needle (whips rapidly on attack flare)
      const jitter = frozen
        ? -0.35
        : (Math.sin(t * 2.4 * speedMul) * 0.45 + Math.sin(t * 7.3 * speedMul) * 0.14 + flare * Math.PI * 3.5);
      const needleLen = 44 + flare * 10;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(jitter - Math.PI * 0.5);

      // Luminous north half of needle
      ctx.strokeStyle = frozen
        ? 'rgba(205, 248, 255, 0.72)'
        : `rgba(255, 244, 182, ${Math.min(0.95, 0.68 * intensity)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(needleLen, 0);
      ctx.stroke();

      // Subtle south counterweight
      ctx.strokeStyle = frozen
        ? 'rgba(145, 215, 255, 0.42)'
        : `rgba(245, 178, 76, ${Math.min(0.65, 0.38 * intensity)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-needleLen * 0.65, 0);
      ctx.stroke();

      // Glowing pivot pin
      ctx.fillStyle = frozen ? 'rgba(220, 252, 255, 0.85)' : 'rgba(255, 250, 215, 0.95)';
      ctx.beginPath();
      ctx.arc(0, 0, 3.6 + flare * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Floating champagne-gold motes
      if (!frozen && motes.length < maxMotes && Math.random() < dt * (5.8 * speedMul + (state.hover ? 5 : 0))) {
        spawnMote(false);
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : `rgba(255, ${Math.round(220 + (1 - p) * 32)}, 135, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(0.6, m.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. 4-point cardinal compass starburst & magnetic pulse ring on attack
      if (flare > 0.04) {
        const ringR = (1 - flare) * 164 + 20;
        ctx.strokeStyle = `rgba(255, 234, 146, ${flare * 0.86})`;
        ctx.lineWidth = 3.2 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Cardinal cross rays (N/E/S/W haste pulse)
        const rayLen = (1 - flare) * 120 + 48;
        ctx.strokeStyle = `rgba(255, 244, 185, ${flare * 0.78})`;
        ctx.lineWidth = 2.2 * flare;
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
          ctx.lineTo(cx + Math.cos(a) * rayLen, cy + Math.sin(a) * rayLen);
          ctx.stroke();
        }

        ctx.fillStyle = `rgba(255, 224, 128, ${flare * 0.22})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 6.3 — Caixinha de Música (`caixinha_musica`)
 * Ornate 1924 mahogany & brass wind-up music box with warm champagne-ivory
 * lullaby aura, gently waltzing golden musical notes & stardust motes,
 * spinning brass cylinder glints, and a harmonic crescendo shockwave on activation.
 */
function createMusicBoxAnimator() {
  const boxX = CARD_W * 0.50;
  const boxY = ART_Y + ART_H * 0.58;

  const notes = [];
  const maxNotes = 10;
  const maxBurstNotes = 20;
  const motes = [];
  const maxMotes = 18;
  const maxBurstMotes = 34;

  function spawnNote(burst = false) {
    notes.push({
      x: boxX + (Math.random() - 0.5) * (burst ? 74 : 56),
      y: boxY - 6 + (Math.random() - 0.5) * 18,
      vx: (Math.random() - 0.5) * (burst ? 68 : 16),
      vy: -(burst ? (42 + Math.random() * 54) : (20 + Math.random() * 22)),
      swayPhase: Math.random() * Math.PI * 2,
      life: 0,
      maxLife: burst ? (0.65 + Math.random() * 0.45) : (1.35 + Math.random() * 0.9),
      double: Math.random() < 0.4,
      scale: burst ? (0.95 + Math.random() * 0.35) : (0.75 + Math.random() * 0.3)
    });
  }

  function spawnMote(burst = false) {
    const angle = burst ? (Math.random() * Math.PI * 2) : (-Math.PI * 0.2 - Math.random() * Math.PI * 0.6);
    const speed = burst ? (52 + Math.random() * 98) : (12 + Math.random() * 22);
    motes.push({
      x: boxX + (Math.random() - 0.5) * (burst ? 44 : 110),
      y: boxY - 8 + (Math.random() - 0.5) * 32,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (burst ? 12 : 10),
      life: 0,
      maxLife: burst ? (0.48 + Math.random() * 0.35) : (1.0 + Math.random() * 0.85),
      size: burst ? (2.0 + Math.random() * 2.2) : (1.2 + Math.random() * 1.7)
    });
  }

  for (let i = 0; i < 4; i++) {
    spawnNote(false);
    notes[i].life = Math.random() * notes[i].maxLife;
  }
  for (let i = 0; i < 8; i++) {
    spawnMote(false);
    motes[i].life = Math.random() * motes[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const noteRoom = Math.max(0, maxBurstNotes - notes.length);
        for (let i = 0; i < Math.min(8, noteRoom); i++) {
          spawnNote(true);
        }
        const moteRoom = Math.max(0, maxBurstMotes - motes.length);
        for (let i = 0; i < Math.min(16, moteRoom); i++) {
          spawnMote(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.44 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.1 : (state.haste ? 2.0 : 1.0 + hoverBoost * 0.5);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Warm champagne-ivory lullaby glow emerging from the open box
      const auraR = (98 + flare * 90) * intensity;
      const aura = ctx.createRadialGradient(boxX, boxY - 12, 8, boxX, boxY - 12, Math.max(22, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 244, 198, ${Math.min(0.62, 0.34 * intensity)})`);
        aura.addColorStop(0.5, `rgba(242, 200, 112, ${Math.min(0.32, 0.16 * intensity)})`);
        aura.addColorStop(1, 'rgba(128, 86, 22, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Gentle spinning filigree halo & brass cylinder pin glints
      ctx.save();
      ctx.translate(boxX, boxY - 10);
      ctx.rotate(t * 0.65 * speedMul);
      ctx.strokeStyle = frozen
        ? 'rgba(175, 236, 255, 0.28)'
        : `rgba(255, 234, 162, ${Math.min(0.60, 0.28 * intensity)})`;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 48 + flare * 14, 18 + flare * 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 3. Waltzing golden musical notes
      if (!frozen && notes.length < maxNotes && Math.random() < dt * (2.6 * speedMul + (state.hover ? 2.5 : 0))) {
        spawnNote(false);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        n.life += dt;
        if (n.life >= n.maxLife) {
          notes.splice(i, 1);
          continue;
        }
        n.x += (n.vx + Math.sin(t * 3.2 + n.swayPhase) * 14) * dt;
        n.y += n.vy * dt;
        const p = n.life / n.maxLife;
        const alpha = Math.sin(p * Math.PI) * (frozen ? 0.35 : 0.92);
        const fontSize = Math.round(16 * n.scale * (0.9 + p * 0.25));
        ctx.font = `bold ${fontSize}px Georgia, serif`;
        ctx.fillStyle = frozen
          ? `rgba(190, 244, 255, ${alpha})`
          : `rgba(255, 240, 178, ${alpha})`;
        ctx.fillText(n.double ? '♫' : '♪', n.x, n.y);
      }

      // 4. Floating golden stardust motes
      if (!frozen && motes.length < maxMotes && Math.random() < dt * (5.6 * speedMul + (state.hover ? 5 : 0))) {
        spawnMote(false);
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.90;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : `rgba(255, ${Math.round(226 + (1 - p) * 26)}, 150, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(0.6, m.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Harmonic Lullaby Crescendo twin waves on activation
      if (flare > 0.04) {
        for (let k = 0; k < 2; k++) {
          const r = (1 - flare) * (166 - k * 46) + 20;
          ctx.strokeStyle = `rgba(255, 240, 176, ${flare * (0.84 - k * 0.22)})`;
          ctx.lineWidth = (3.2 - k) * flare;
          ctx.beginPath();
          ctx.arc(boxX, boxY - 10, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(255, 234, 162, ${flare * 0.22})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 6.4 — Diário de Bordo (`diario_maquinista`)
 * Open 1924 leather railway route logbook with warm parchment-gold spine glow,
 * sequential luminous railway-route constellation nodes, ascending golden ink
 * memory motes, and a page-turn luminous sheen + protective pulse on activation.
 */
function createRouteLogbookAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.54;

  // Stylized route-map station nodes curving gently across both open pages
  const stations = [
    { x: cx - 86, y: cy + 16 },
    { x: cx - 48, y: cy - 12 },
    { x: cx - 12, y: cy + 8 },
    { x: cx + 28, y: cy - 16 },
    { x: cx + 68, y: cy - 4 },
    { x: cx + 96, y: cy + 18 }
  ];

  const motes = [];
  const maxMotes = 20;
  const maxBurstMotes = 38;

  function spawnMote(burst = false) {
    motes.push({
      x: cx + (Math.random() - 0.5) * (burst ? 160 : 180),
      y: cy + (Math.random() - 0.5) * (burst ? 44 : 56),
      vx: (Math.random() - 0.5) * (burst ? 72 : 14),
      vy: -(burst ? (42 + Math.random() * 64) : (16 + Math.random() * 24)),
      life: 0,
      maxLife: burst ? (0.48 + Math.random() * 0.36) : (1.05 + Math.random() * 0.85),
      size: burst ? (2.1 + Math.random() * 2.2) : (1.2 + Math.random() * 1.8)
    });
  }

  for (let i = 0; i < 9; i++) {
    spawnMote(false);
    motes[i].life = Math.random() * motes[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstMotes - motes.length);
        for (let i = 0; i < Math.min(18, room); i++) {
          spawnMote(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.44 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.45);
      const speedMul = frozen ? 0.1 : (state.haste ? 2.0 : 1.0 + hoverBoost * 0.5);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Warm parchment-gold aura radiating from the open book spine
      const auraR = (108 + flare * 90) * intensity;
      const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(24, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 240, 186, ${Math.min(0.58, 0.30 * intensity)})`);
        aura.addColorStop(0.5, `rgba(235, 186, 92, ${Math.min(0.30, 0.15 * intensity)})`);
        aura.addColorStop(1, 'rgba(118, 78, 18, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Luminous dotted railway route & sequentially pulsing station nodes
      ctx.strokeStyle = frozen
        ? 'rgba(175, 235, 255, 0.28)'
        : `rgba(255, 226, 146, ${Math.min(0.65, 0.28 * intensity)})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      stations.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      const activeWave = (t * 1.4 * speedMul) % stations.length;
      for (let i = 0; i < stations.length; i++) {
        const pt = stations[i];
        const dist = Math.min(
          Math.abs(activeWave - i),
          stations.length - Math.abs(activeWave - i)
        );
        const nodeGlow = Math.max(0.25, 1 - dist * 0.55) + flare * 0.65;
        const r = 2.6 + nodeGlow * 2.8;
        const g = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, r * 2.4);
        if (frozen) {
          g.addColorStop(0, `rgba(215, 250, 255, ${Math.min(0.85, 0.45 * nodeGlow)})`);
          g.addColorStop(1, 'rgba(90, 180, 240, 0)');
        } else {
          g.addColorStop(0, `rgba(255, 250, 214, ${Math.min(0.95, 0.55 * nodeGlow)})`);
          g.addColorStop(0.5, `rgba(248, 206, 112, ${Math.min(0.55, 0.28 * nodeGlow)})`);
          g.addColorStop(1, 'rgba(248, 206, 112, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Ascending golden ink & memory motes
      if (!frozen && motes.length < maxMotes && Math.random() < dt * (6.2 * speedMul + (state.hover ? 5 : 0))) {
        spawnMote(false);
      }
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const p = m.life / m.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.90;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : `rgba(255, ${Math.round(224 + (1 - p) * 28)}, 148, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(0.6, m.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Page-turn luminous sheen & protective memory pulse on activation
      if (flare > 0.04) {
        const sweepX = ART_X + (1 - flare) * ART_W;
        const sheen = ctx.createLinearGradient(sweepX - 48, ART_Y, sweepX + 48, ART_Y);
        sheen.addColorStop(0, 'rgba(255, 240, 178, 0)');
        sheen.addColorStop(0.5, `rgba(255, 246, 204, ${flare * 0.55})`);
        sheen.addColorStop(1, 'rgba(255, 240, 178, 0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

        const ringR = (1 - flare) * 165 + 20;
        ctx.strokeStyle = `rgba(255, 236, 162, ${flare * 0.82})`;
        ctx.lineWidth = 3.0 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 6.5 — Rádio Imperial de 1922 (`vitrola_imperial`)
 * Art Deco 1922 vacuum-tube radio receiver with three breathing amber-gold
 * filament tubes, live shimmering radio-frequency sine wave across the grille,
 * rising golden static sparks, and an Imperial Broadcast shockwave on attack.
 */
function createImperialRadioAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.54;
  const tubes = [
    { x: cx - 44, y: ART_Y + ART_H * 0.27, phase: 0.0 },
    { x: cx,      y: ART_Y + ART_H * 0.23, phase: 1.9 },
    { x: cx + 44, y: ART_Y + ART_H * 0.27, phase: 3.7 }
  ];

  const sparks = [];
  const maxSparks = 20;
  const maxBurstSparks = 40;

  function spawnSpark(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (65 + Math.random() * 120) : (14 + Math.random() * 26);
    sparks.push({
      x: cx + (Math.random() - 0.5) * (burst ? 70 : 140),
      y: burst ? cy + (Math.random() - 0.5) * 34 : cy + 12 - Math.random() * 76,
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 20,
      vy: burst ? Math.sin(angle) * speed - 12 : -(18 + Math.random() * 28),
      life: 0,
      maxLife: burst ? (0.44 + Math.random() * 0.34) : (0.95 + Math.random() * 0.8),
      size: burst ? (2.2 + Math.random() * 2.4) : (1.2 + Math.random() * 1.9)
    });
  }

  for (let i = 0; i < 9; i++) {
    spawnSpark(false);
    sparks[i].life = Math.random() * sparks[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstSparks - sparks.length);
        for (let i = 0; i < Math.min(20, room); i++) {
          spawnSpark(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.45 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.55);
      const speedMul = frozen ? 0.1 : (state.haste ? 2.1 : 1.0 + hoverBoost * 0.55);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Warm vacuum-tube amber-gold broadcast aura
      const auraR = (108 + flare * 96) * intensity;
      const aura = ctx.createRadialGradient(cx, cy - 6, 8, cx, cy - 6, Math.max(24, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 224, 142, ${Math.min(0.62, 0.34 * intensity)})`);
        aura.addColorStop(0.5, `rgba(240, 166, 62, ${Math.min(0.34, 0.18 * intensity)})`);
        aura.addColorStop(1, 'rgba(112, 62, 12, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Three breathing vacuum-tube filament glows along the top gallery
      for (const tb of tubes) {
        const pulse = frozen ? 0.65 : (0.82 + 0.18 * Math.sin(t * 3.8 * speedMul + tb.phase));
        const r = (22 + flare * 18) * pulse;
        const g = ctx.createRadialGradient(tb.x, tb.y, 1, tb.x, tb.y, r);
        if (frozen) {
          g.addColorStop(0, 'rgba(215, 250, 255, 0.72)');
          g.addColorStop(1, 'rgba(80, 175, 240, 0)');
        } else {
          g.addColorStop(0, `rgba(255, 246, 200, ${Math.min(0.95, 0.72 * pulse * intensity)})`);
          g.addColorStop(0.45, `rgba(255, 178, 66, ${Math.min(0.62, 0.40 * pulse * intensity)})`);
          g.addColorStop(1, 'rgba(220, 110, 20, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(tb.x, tb.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Live shimmering radio-frequency sine wave across the speaker grille
      const waveW = ART_W - 72;
      const startX = cx - waveW * 0.5;
      const amp = (frozen ? 2.5 : (7 + flare * 20)) * (1 + hoverBoost * 0.4);
      ctx.strokeStyle = frozen
        ? 'rgba(180, 238, 255, 0.42)'
        : `rgba(255, 236, 158, ${Math.min(0.90, 0.46 * intensity)})`;
      ctx.lineWidth = 1.6 + flare * 1.4;
      ctx.beginPath();
      const steps = 36;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = startX + u * waveW;
        const env = Math.sin(u * Math.PI);
        const y = cy + Math.sin(u * Math.PI * 6 - t * 6.5 * speedMul) * amp * env;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 4. Rising golden static sparks
      if (!frozen && sparks.length < maxSparks && Math.random() < dt * (6.4 * speedMul + (state.hover ? 5 : 0))) {
        spawnSpark(false);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const p = s.life / s.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.94;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : `rgba(255, ${Math.round(212 + (1 - p) * 38)}, 125, ${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(0.6, s.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Imperial Broadcast twin golden-amber shockwaves on attack
      if (flare > 0.04) {
        for (let k = 0; k < 2; k++) {
          const r = (1 - flare) * (174 - k * 50) + 22;
          ctx.strokeStyle = `rgba(255, 224, 128, ${flare * (0.88 - k * 0.24)})`;
          ctx.lineWidth = (3.6 - k) * flare;
          ctx.beginPath();
          ctx.arc(cx, cy - 4, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(255, 208, 108, ${flare * 0.26})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 7.1 — Bilhete Rasgado (`bilhete_rasgado`)
 * Cursed magenta-violet half-punched ticket with an erratically pulsing hex aura,
 * a flickering jagged tear-seam energy crack across the center, drifting cursed
 * paper ash specks, and a sharp magenta-crimson rip backlash on activation.
 */
function createTornTicketAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.52;

  const specks = [];
  const maxSpecks = 18;
  const maxBurstSpecks = 36;

  function spawnSpeck(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (60 + Math.random() * 115) : (12 + Math.random() * 24);
    specks.push({
      x: cx + (Math.random() - 0.5) * (burst ? 65 : 130),
      y: cy + (Math.random() - 0.5) * (burst ? 45 : 75),
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 18,
      vy: burst ? Math.sin(angle) * speed : -(16 + Math.random() * 26),
      life: 0,
      maxLife: burst ? (0.42 + Math.random() * 0.34) : (0.95 + Math.random() * 0.85),
      size: burst ? (2.2 + Math.random() * 2.5) : (1.3 + Math.random() * 2.0),
      crimson: Math.random() < 0.4
    });
  }

  for (let i = 0; i < 8; i++) {
    spawnSpeck(false);
    specks[i].life = Math.random() * specks[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstSpecks - specks.length);
        for (let i = 0; i < Math.min(18, room); i++) {
          spawnSpeck(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.44 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.5);
      const speedMul = frozen ? 0.1 : (state.haste ? 2.0 : 1.0 + hoverBoost * 0.5);
      const flicker = frozen ? 0.85 : (0.80 + 0.20 * Math.sin(t * 7.5 * speedMul) * Math.cos(t * 3.1));

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Eerie cursed magenta-violet aura
      const auraR = (96 + flare * 90) * intensity * flicker;
      const aura = ctx.createRadialGradient(cx, cy, 6, cx, cy, Math.max(20, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(218, 62, 192, ${Math.min(0.62, 0.34 * intensity * flicker)})`);
        aura.addColorStop(0.55, `rgba(148, 24, 128, ${Math.min(0.32, 0.16 * intensity)})`);
        aura.addColorStop(1, 'rgba(48, 6, 42, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Jagged flickering tear-seam fissure cutting diagonally across the ticket
      ctx.strokeStyle = frozen
        ? 'rgba(185, 240, 255, 0.45)'
        : `rgba(248, 98, 212, ${Math.min(0.92, (0.34 + flare * 0.62) * flicker)})`;
      ctx.lineWidth = 1.6 + flare * 2.2;
      ctx.beginPath();
      const segs = 9;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const x = ART_X + 46 + u * (ART_W - 92);
        const jag = (i % 2 === 0 ? -1 : 1) * (5 + Math.sin(t * 9 * speedMul + i * 1.7) * (2.5 + flare * 5));
        const y = ART_Y + ART_H - 36 - u * (ART_H - 72) + jag;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 3. Drifting cursed paper-ash & hex specks
      if (!frozen && specks.length < maxSpecks && Math.random() < dt * (5.8 * speedMul + (state.hover ? 5 : 0))) {
        spawnSpeck(false);
      }
      for (let i = specks.length - 1; i >= 0; i--) {
        const s = specks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          specks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const p = s.life / s.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : (s.crimson ? `rgba(255, 76, 126, ${alpha})` : `rgba(226, 98, 232, ${alpha})`);
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(0.6, s.size * (1 - p * 0.42)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Cursed Rip Backlash shockwave on activation
      if (flare > 0.04) {
        const ringR = (1 - flare) * 162 + 18;
        ctx.strokeStyle = `rgba(248, 72, 188, ${flare * 0.86})`;
        ctx.lineWidth = 3.4 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(215, 38, 148, ${flare * 0.26})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 7.2 — Corrente Enferrujada (`corrente_enferrujada`)
 * Scorched 1924 railway coupling chain cursed with smoldering embers:
 * dual rust-amber & cursed-magenta heat aura, crossed glowing chain-tension
 * links vibrating under stress, rising slag sparks, and a searing forge backlash.
 */
function createRustedChainAnimator() {
  const cx = CARD_W * 0.50;
  const cy = ART_Y + ART_H * 0.52;

  const sparks = [];
  const maxSparks = 20;
  const maxBurstSparks = 38;

  function spawnSpark(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (62 + Math.random() * 118) : (14 + Math.random() * 26);
    sparks.push({
      x: cx + (Math.random() - 0.5) * (burst ? 75 : 150),
      y: burst ? cy + (Math.random() - 0.5) * 44 : ART_Y + ART_H - 18 - Math.random() * 64,
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 20,
      vy: burst ? Math.sin(angle) * speed - 14 : -(22 + Math.random() * 36),
      life: 0,
      maxLife: burst ? (0.44 + Math.random() * 0.34) : (0.9 + Math.random() * 0.8),
      size: burst ? (2.2 + Math.random() * 2.5) : (1.3 + Math.random() * 2.0),
      ember: Math.random() < 0.58
    });
  }

  for (let i = 0; i < 9; i++) {
    spawnSpark(false);
    sparks[i].life = Math.random() * sparks[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstSparks - sparks.length);
        for (let i = 0; i < Math.min(18, room); i++) {
          spawnSpark(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.44 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.32
        : (1.0 + hoverBoost + hasteBoost + flare * 1.5);
      const speedMul = frozen ? 0.1 : (state.haste ? 2.0 : 1.0 + hoverBoost * 0.5);
      const smolder = frozen ? 0.85 : (0.86 + 0.14 * Math.sin(t * 4.2 * speedMul));

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Smoldering rust-ember & cursed-magenta heat aura
      const auraR = (102 + flare * 92) * intensity * smolder;
      const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, Math.max(22, auraR));
      if (frozen) {
        aura.addColorStop(0, 'rgba(180, 238, 255, 0.38)');
        aura.addColorStop(1, 'rgba(25, 65, 115, 0)');
      } else {
        aura.addColorStop(0, `rgba(255, 118, 56, ${Math.min(0.62, 0.34 * intensity * smolder)})`);
        aura.addColorStop(0.52, `rgba(196, 38, 162, ${Math.min(0.34, 0.18 * intensity)})`);
        aura.addColorStop(1, 'rgba(54, 10, 32, 0)');
      }
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Crossed glowing iron chain-tension lines vibrating under furnace heat
      const vib = frozen ? 0 : Math.sin(t * 24 * speedMul) * (1.2 + flare * 3.5);
      for (const dir of [-1, 1]) {
        ctx.strokeStyle = frozen
          ? 'rgba(180, 238, 255, 0.32)'
          : `rgba(255, 148, 72, ${Math.min(0.84, (0.30 + flare * 0.52) * smolder)})`;
        ctx.lineWidth = 1.8 + flare * 1.6;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(ART_X + 36, cy + dir * 56 + vib);
        ctx.quadraticCurveTo(cx, cy - dir * 10 - vib, ART_X + ART_W - 36, cy - dir * 56 + vib);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 3. Rising rust-ember & cursed-magenta slag sparks
      if (!frozen && sparks.length < maxSparks && Math.random() < dt * (6.4 * speedMul + (state.hover ? 5 : 0))) {
        spawnSpark(false);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const p = s.life / s.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.94;
        ctx.fillStyle = frozen
          ? `rgba(185, 240, 255, ${alpha})`
          : (s.ember ? `rgba(255, 134, 58, ${alpha})` : `rgba(228, 78, 206, ${alpha})`);
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(0.6, s.size * (1 - p * 0.4)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Searing Forge Backlash twin shockwave on activation
      if (flare > 0.04) {
        const r1 = (1 - flare) * 164 + 18;
        const r2 = (1 - flare) * 112 + 12;
        ctx.strokeStyle = `rgba(255, 128, 54, ${flare * 0.86})`;
        ctx.lineWidth = 3.4 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, r1, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(232, 68, 196, ${flare * 0.72})`;
        ctx.lineWidth = 2.2 * flare;
        ctx.beginPath();
        ctx.arc(cx, cy, r2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(235, 92, 58, ${flare * 0.25})`;
        ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);
      }

      ctx.restore();
    }
  };
}

/**
 * Etapa 7.3 — Ampulheta Vazia (`ampulheta_vazia`)
 * Cursed frost-magenta empty hourglass with a suspended temporal neck vortex,
 * eerily drifting & reverse-falling phantom sand grains, fractured frost-violet
 * halo ring, and a Temporal Frost Curse twin shockwave on activation.
 */
function createEmptyHourglassAnimator() {
  const cx = CARD_W * 0.50;
  const neckY = ART_Y + ART_H * 0.52;

  const grains = [];
  const maxGrains = 22;
  const maxBurstGrains = 40;

  function spawnGrain(burst = false) {
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? (60 + Math.random() * 115) : (8 + Math.random() * 18);
    const reverse = Math.random() < 0.65;
    grains.push({
      x: cx + (Math.random() - 0.5) * (burst ? 48 : 34),
      y: burst ? neckY + (Math.random() - 0.5) * 44 : neckY + (reverse ? 48 : -48) + (Math.random() - 0.5) * 20,
      vx: burst ? Math.cos(angle) * speed : (Math.random() - 0.5) * 14,
      vy: burst ? Math.sin(angle) * speed : (reverse ? -(14 + Math.random() * 20) : (12 + Math.random() * 16)),
      life: 0,
      maxLife: burst ? (0.46 + Math.random() * 0.34) : (1.1 + Math.random() * 0.9),
      size: burst ? (2.1 + Math.random() * 2.3) : (1.2 + Math.random() * 1.8),
      icy: Math.random() < 0.55
    });
  }

  for (let i = 0; i < 10; i++) {
    spawnGrain(false);
    grains[i].life = Math.random() * grains[i].maxLife;
  }

  return {
    onTrigger(name) {
      if (name === 'attack') {
        const room = Math.max(0, maxBurstGrains - grains.length);
        for (let i = 0; i < Math.min(18, room); i++) {
          spawnGrain(true);
        }
      }
    },

    render(ctx, t, dt, state) {
      const flare = state.attackFlare;
      const hoverBoost = state.hover ? 0.32 : 0;
      const hasteBoost = state.haste ? 0.44 : 0;
      const frozen = state.frozen;

      const intensity = frozen
        ? 0.36
        : (1.0 + hoverBoost + hasteBoost + flare * 1.5);
      const speedMul = frozen ? 0.08 : (state.haste ? 2.0 : 1.0 + hoverBoost * 0.5);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ART_X + 2, ART_Y + 2, ART_W - 4, ART_H - 4);
      ctx.clip();

      ctx.globalCompositeOperation = 'lighter';

      // 1. Cursed frost-cyan & magenta-violet temporal aura
      const auraR = (98 + flare * 92) * intensity;
      const aura = ctx.createRadialGradient(cx, neckY, 6, cx, neckY, Math.max(22, auraR));
      aura.addColorStop(0, `rgba(148, 228, 255, ${Math.min(0.62, 0.34 * intensity)})`);
      aura.addColorStop(0.52, `rgba(196, 48, 174, ${Math.min(0.36, 0.18 * intensity)})`);
      aura.addColorStop(1, 'rgba(32, 12, 58, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(ART_X, ART_Y, ART_W, ART_H);

      // 2. Fractured reverse-rotating temporal frost halo around the neck
      ctx.save();
      ctx.translate(cx, neckY);
      ctx.rotate(-t * 0.55 * speedMul);
      ctx.strokeStyle = `rgba(165, 232, 255, ${Math.min(0.75, 0.34 * intensity)})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 48 + flare * 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle hourglass pinch glints (top & bottom crystal cones)
      ctx.strokeStyle = `rgba(228, 92, 212, ${Math.min(0.65, 0.28 * intensity)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-26, -42);
      ctx.lineTo(26, 42);
      ctx.moveTo(26, -42);
      ctx.lineTo(-26, 42);
      ctx.stroke();
      ctx.restore();

      // 3. Eerily suspended / reverse-drifting phantom sand grains
      if (!frozen && grains.length < maxGrains && Math.random() < dt * (6.2 * speedMul + (state.hover ? 5 : 0))) {
        spawnGrain(false);
      }
      for (let i = grains.length - 1; i >= 0; i--) {
        const g = grains[i];
        g.life += dt;
        if (g.life >= g.maxLife) {
          grains.splice(i, 1);
          continue;
        }
        g.x += g.vx * dt + Math.sin(t * 3.5 + i) * 6 * dt;
        g.y += g.vy * dt;
        const p = g.life / g.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.92;
        ctx.fillStyle = g.icy
          ? `rgba(175, 240, 255, ${alpha})`
          : `rgba(226, 98, 228, ${alpha})`;
        ctx.beginPath();
        ctx.arc(g.x, g.y, Math.max(0.6, g.size * (1 - p * 0.38)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Temporal Frost Curse twin shockwave on activation
      if (flare > 0.04) {
        const r1 = (1 - flare) * 166 + 18;
        const r2 = (1 - flare) * 114 + 12;
        ctx.strokeStyle = `rgba(158, 236, 255, ${flare * 0.86})`;
        ctx.lineWidth = 3.4 * flare;
        ctx.beginPath();
        ctx.arc(cx, neckY, r1, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(226, 74, 204, ${flare * 0.74})`;
        ctx.lineWidth = 2.2 * flare;
        ctx.beginPath();
        ctx.arc(cx, neckY, r2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(148, 224, 255, ${flare * 0.24})`;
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

