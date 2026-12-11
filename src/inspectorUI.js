// Tooltips & 2D Inscryption Card Inspector UI Controller

import {
  RELICS,
  SIGILS,
  TIERS,
  CARD_STORY_META,
  KEYWORD_GLOSSARY,
  hasSigilResonance,
  getRelicRarityMeta
} from './data.js';
import {
  CARD_LORE_AND_TIPS,
  extractPrimaryBadges,
  extractCardKeywords,
  renderInscryptionCardCanvas
} from './card2d.js';
import { createBuiltInCardAnimator } from './cardLiveVfx.js';

export function createInspectorUI({ dom, audio, getCombat, getCurrentPassenger }) {
  let open = false;
  let rafId = null;
  let lastFrameTs = 0;
  let animClock = 0;
  let activeBaseCanvas = null;
  let activeAnimator = null;
  let activeDef = null;
  let activeRuntimeItem = null;
  const liveState = {
    hover: false,
    frozen: false,
    haste: false,
    attackFlare: 0
  };

  function stopLiveLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    activeAnimator = null;
    activeBaseCanvas = null;
    activeDef = null;
    activeRuntimeItem = null;
    liveState.hover = false;
    liveState.frozen = false;
    liveState.haste = false;
    liveState.attackFlare = 0;
  }

  function startLiveLoop() {
    if (rafId !== null || !activeAnimator || !activeBaseCanvas) return;
    const ctx = dom.inspectorCanvas.getContext('2d');
    if (!ctx) return;
    lastFrameTs = performance.now();

    const step = (ts) => {
      if (!open || !activeAnimator || !activeBaseCanvas) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000));
      lastFrameTs = ts;
      animClock += dt;

      if (activeRuntimeItem) {
        liveState.haste = (activeRuntimeItem.hasteTimer || 0) > 0;
        liveState.frozen = (activeRuntimeItem.freezeTimer || 0) > 0;
      }
      if (liveState.attackFlare > 0) {
        liveState.attackFlare = Math.max(0, liveState.attackFlare - dt * 1.45);
      }

      ctx.clearRect(0, 0, dom.inspectorCanvas.width, dom.inspectorCanvas.height);
      ctx.drawImage(activeBaseCanvas, 0, 0);
      activeAnimator.render(ctx, animClock, dt, liveState);

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  }

  function hideTooltip() {
    dom.tooltip.classList.add('hidden');
  }

  function positionTooltip(x, y) {
    const left = Math.max(14, Math.min(window.innerWidth - 305, x + 16));
    const top = Math.max(14, Math.min(window.innerHeight - 210, y - 40));
    dom.tooltip.style.left = `${left}px`;
    dom.tooltip.style.top = `${top}px`;
  }

  function showTooltipForInstance(inst, x, y) {
    const def = RELICS[inst.id];
    if (!def) return;
    const sig = inst.sigil ? SIGILS[inst.sigil] : null;
    const defaultSig = SIGILS[def.defaultSigil];
    const story = CARD_STORY_META[inst.id];
    const resonant = hasSigilResonance(def, inst.sigil);

    dom.tooltip.innerHTML = `
      <div class="tt-header">
        <span class="tt-title">${def.name}</span>
        <span class="choice-tag tier-${TIERS[inst.tier]}">${TIERS[inst.tier]}</span>
      </div>
      ${story ? `<div style="font-size:0.74rem;color:#b8a58b;margin-bottom:4px;font-style:italic">${story.origin}</div>` : ''}
      <div class="tt-badges">
        <span class="tt-badge">⚖ ${def.weight || 1}</span>
        <span class="tt-badge">⏱ ${def.cooldown.toFixed(1)}s</span>
        <span class="tt-badge" style="color:${def.accent}">${def.tag}</span>
        ${def.cursed ? `<span class="tt-badge" style="color:#fda4af;border-color:#be185d">Maldição</span>` : ''}
      </div>
      <div class="tt-desc">${def.describe(inst.tier)}</div>
      ${sig ? `<div class="tt-sigil"><strong>${sig.glyph} ${sig.name}:</strong> ${sig.desc}${resonant ? ' <span style="color:#f5d88c">(◈ Ressonância +2 Poder)</span>' : ''}</div>` : `<div style="font-size:0.8rem;color:#9c8d78">Sigilo latente no Altar: ${defaultSig.glyph} ${defaultSig.name}</div>`}
      <div style="margin-top:6px;padding-top:5px;border-top:1px solid rgba(212,175,99,0.2);font-size:0.75rem;color:#d4af63">🔍 Botão Direito ou Tecla [I] para Analisar Carta 2D</div>
    `;

    positionTooltip(x, y);
    dom.tooltip.classList.remove('hidden');
  }

  function closeCardInspector() {
    if (!open) return;
    open = false;
    stopLiveLoop();
    dom.inspectorOverlay.classList.add('hidden');
    dom.inspectorCanvas.style.transform = 'rotateY(0deg) rotateX(0deg) scale(1)';
  }

  function openCardInspector(inst, meta = {}) {
    if (!inst || !RELICS[inst.id]) return;
    open = true;
    hideTooltip();
    audio.playSelect();

    const def = RELICS[inst.id];
    const rarMeta = getRelicRarityMeta(def);
    const activeSig = inst.sigil ? SIGILS[inst.sigil] : null;
    const latentSig = SIGILS[def.defaultSigil];
    const resonant = hasSigilResonance(def, inst.sigil);
    const story = CARD_STORY_META[inst.id] || {
      origin: 'Expresso do Além',
      whisper: '“Uma lembrança deixada sobre o mogno do vagão.”'
    };
    const analysis = CARD_LORE_AND_TIPS[inst.id] || {
      lore: '“Uma lembrança deixada sobre o mogno do Expresso.”',
      positioning: 'Posicione estrategicamente considerando seus vizinhos.',
      synergies: []
    };
    const keywords = extractCardKeywords(def, inst.sigil);
    const keywordsHtml = keywords
      .map((kw) => {
        const g = KEYWORD_GLOSSARY[kw];
        if (!g) return '';
        return `<div style="font-size:0.84rem;color:#e5d8c3;line-height:1.3"><strong style="color:${g.color}">${g.icon} ${kw}:</strong> ${g.desc}</div>`;
      })
      .filter(Boolean)
      .join('');

    // Check if there is a live runtime combat item for extra real-time metrics
    let runtimeItem = null;
    const combat = getCombat ? getCombat() : null;
    if (combat && inst.uid) {
      const pool = [...combat.player.items, ...combat.enemy.items];
      runtimeItem = pool.find((it) => it.uid === inst.uid) || null;
    }

    const renderPreviewTier = (previewTier) => {
      activeBaseCanvas = renderInscryptionCardCanvas(def, previewTier, inst.sigil, {
        width: 420,
        height: 560,
        bonusPower: runtimeItem ? runtimeItem.bonusPower : 0
      });
      const ctx = dom.inspectorCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, dom.inspectorCanvas.width, dom.inspectorCanvas.height);
        ctx.drawImage(activeBaseCanvas, 0, 0);
      }
    };

    stopLiveLoop();
    activeDef = def;
    activeRuntimeItem = runtimeItem;
    activeAnimator = createBuiltInCardAnimator(inst.id);
    liveState.haste = Boolean(runtimeItem && runtimeItem.hasteTimer > 0);
    liveState.frozen = Boolean(runtimeItem && runtimeItem.freezeTimer > 0);
    liveState.attackFlare = 0;

    renderPreviewTier(inst.tier);
    startLiveLoop();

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

    dom.inspectorDetails.innerHTML = `
      <div>
        <div class="inspector-eyebrow">${(meta.owner || 'INSPEÇÃO DE CARTA 2D').toUpperCase()} · ⚖ ${def.weight || 1} · ⏱ ${def.cooldown.toFixed(1)}s</div>
        <h2 class="inspector-title">${def.name} <span class="choice-tag tier-${TIERS[inst.tier]}" style="vertical-align:middle;font-size:0.8rem">${TIERS[inst.tier]}</span></h2>
        <div style="font-size:0.82rem;color:#c9b493;margin-top:2px">🚂 <strong>Origem:</strong> ${story.origin}</div>
      </div>

      <div class="inspector-lore">
        <div>${analysis.lore}</div>
        <div style="margin-top:6px;font-size:0.84rem;color:#d4af63;font-style:italic">💬 Memória da peça: ${story.whisper}</div>
      </div>

      <div class="synergy-chips">${badgesHtml}<span class="synergy-chip" style="border-color:${rarMeta.color};color:${rarMeta.color}">✦ Raridade: <strong>${rarMeta.label}</strong></span><span class="synergy-chip">Tag: <strong>${def.tag}</strong></span><span class="synergy-chip">Valor Base: <strong>${def.cost} ◈</strong></span></div>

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
        ${resonant
          ? `<p style="margin-bottom:6px;color:#f5d88c;font-size:0.88rem"><strong>◈ Ressonância Ativa:</strong> este Sigilo tem afinidade com ${def.name} e concede <strong>+2 Poder inicial</strong> no duelo!</p>`
          : ''
        }
        <p style="font-size:0.9rem;color:#d6c8b4">
          <strong>Se sacrificada no Altar:</strong> concede <span style="color:${latentSig.color}">${latentSig.glyph} ${latentSig.name}</span> (<em>${latentSig.desc}</em>)
        </p>
      </div>

      ${keywordsHtml ? `
      <div class="inspector-section">
        <h4>📖 GLOSSÁRIO DE PALAVRAS-CHAVE</h4>
        <div style="display:flex;flex-direction:column;gap:4px">${keywordsHtml}</div>
      </div>` : ''}

      <div class="inspector-section">
        <h4>🧭 ANÁLISE TÁTICA & SINERGIAS</h4>
        <p style="font-size:0.94rem;color:#efe4ce;line-height:1.35">${analysis.positioning}</p>
        <div class="synergy-chips">
          ${analysis.synergies.map((syn) => `<span class="synergy-chip">✦ ${syn}</span>`).join('')}
        </div>
      </div>
    `;

    const tierRows = dom.inspectorDetails.querySelectorAll('.tier-compare-row');
    tierRows.forEach((row) => {
      row.addEventListener('click', () => {
        const tIdx = parseInt(row.dataset.previewTier, 10);
        tierRows.forEach((r) => r.classList.toggle('active-tier', r === row));
        audio.playSelect();
        renderPreviewTier(tIdx);
      });
    });

    dom.inspectorOverlay.classList.remove('hidden');
  }

  function openCardInspectorFrom3D(rud) {
    if (!rud) return;
    const passenger = getCurrentPassenger ? getCurrentPassenger() : null;
    const owner = rud.side === 'enemy'
      ? `Carta de ${passenger ? passenger.name : 'Oponente'} (Slot ${rud.slot + 1})`
      : `Sua Mesa (Slot ${rud.slot + 1})`;
    openCardInspector(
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

  // Bind inspector close & interactive 2.5D card tilt listeners
  dom.btnCloseInspector.addEventListener('click', () => closeCardInspector());
  dom.inspectorOverlay.addEventListener('click', (ev) => {
    if (ev.target === dom.inspectorOverlay) closeCardInspector();
  });
  dom.inspectorOverlay.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
    closeCardInspector();
  });
  dom.inspectorStage.addEventListener('pointerenter', () => {
    liveState.hover = true;
  });
  dom.inspectorStage.addEventListener('pointermove', (ev) => {
    liveState.hover = true;
    const rect = dom.inspectorCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
    dom.inspectorCanvas.style.transform = `rotateY(${(nx * 14).toFixed(2)}deg) rotateX(${(-ny * 12).toFixed(2)}deg) scale(1.02)`;
  });
  dom.inspectorStage.addEventListener('pointerleave', () => {
    liveState.hover = false;
    dom.inspectorCanvas.style.transform = 'rotateY(0deg) rotateX(0deg) scale(1)';
  });
  dom.inspectorCanvas.addEventListener('click', () => {
    if (!open || !activeAnimator) return;
    liveState.attackFlare = 1.0;
    if (typeof activeAnimator.onTrigger === 'function') {
      activeAnimator.onTrigger('attack');
    }
    if (activeDef && audio?.playActivate) {
      audio.playActivate(activeDef.tag, activeDef.id, Boolean(activeDef.cursed));
    }
  });

  return {
    openCardInspector,
    openCardInspectorFrom3D,
    closeCardInspector,
    isOpen: () => open,
    showTooltipForInstance,
    positionTooltip,
    hideTooltip
  };
}

