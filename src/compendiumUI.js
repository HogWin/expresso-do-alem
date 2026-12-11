// Decoupled Illustrated 1924 Compendium Gallery for Travel Journal
// Renders clickable relic cards with .webp thumbnails, rarity badges, and victory crowns.

import { RELIC_LIST, getRelicRarityMeta } from './data.js';
import { renderRelicThumbCanvas } from './card2d.js';

/**
 * Populates `containerEl` with an interactive Compendium grid of all 30 relics.
 * Clicking any discovered relic invokes `onInspectRelic(def)` to open the live 2D Inspector.
 */
export function renderCompendiumGallery(containerEl, { discoveredRelics = [], cardsWonWith = [], onInspectRelic = null } = {}) {
  if (!containerEl || typeof document === 'undefined') return;
  const discoveredSet = new Set(discoveredRelics);
  const wonSet = new Set(cardsWonWith);

  containerEl.innerHTML = '';
  containerEl.className = 'compendium-grid';

  for (const def of RELIC_LIST) {
    const seen = discoveredSet.has(def.id);
    const won = wonSet.has(def.id);
    const rarMeta = getRelicRarityMeta(def);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `compendium-card${seen ? ' discovered' : ' undiscovered'}${won ? ' won-card' : ''}`;
    card.disabled = !seen;
    card.title = seen
      ? `${def.name} (${rarMeta.label}) — Clique para abrir no Inspetor 2D`
      : 'Relíquia ainda não descoberta nas suas viagens';

    if (seen) {
      card.innerHTML = `
        <div class="compendium-thumb-wrap">
          <canvas class="compendium-thumb card2d-mini-canvas" width="64" height="64"></canvas>
          ${won ? '<span class="compendium-crown" title="Levada à vitória no Vagão V">★</span>' : ''}
        </div>
        <div class="compendium-info">
          <div class="compendium-name">${def.name}</div>
          <div class="compendium-sub" style="color:${rarMeta.color}">${rarMeta.label} · ${def.tag}</div>
        </div>
      `;
      const cv = card.querySelector('.compendium-thumb');
      if (cv) {
        cv.dataset.relicId = def.id;
        renderRelicThumbCanvas(cv, def);
      }
      if (typeof onInspectRelic === 'function') {
        card.addEventListener('click', () => onInspectRelic(def));
      }
    } else {
      card.innerHTML = `
        <div class="compendium-thumb-wrap locked">?</div>
        <div class="compendium-info">
          <div class="compendium-name">???</div>
          <div class="compendium-sub">Não descoberta</div>
        </div>
      `;
    }

    containerEl.appendChild(card);
  }
}

