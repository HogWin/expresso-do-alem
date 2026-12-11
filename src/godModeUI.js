// God Mode / QA Testing Overlay — browse all 30 cards and place any directly on the 3D board

import { RELIC_LIST, SIGILS, TIERS } from './data.js';
import { renderInscryptionCardCanvas, subscribeCardArtLoaded } from './card2d.js';

const CATEGORIES = [
  { id: 'all', label: 'Todas' },
  { id: 'Chama', label: '🔥 Chama' },
  { id: 'Tempo', label: '⏱ Tempo' },
  { id: 'Miasma', label: '☠ Miasma' },
  { id: 'Armadura', label: '🛡 Armadura' },
  { id: 'Oculto', label: '👁 Oculto' },
  { id: 'Relíquia', label: '✦ Relíquia' },
  { id: 'cursed', label: '🕯 Amaldiçoadas' }
];

export function createGodModeUI({
  overlayEl,
  gridEl,
  filtersEl,
  searchEl,
  tierSelectEl,
  sigilSelectEl,
  slotsBadgeEl,
  statusEl,
  btnCloseEl,
  btnClearBoardEl,
  btnTestAttackEl,
  btnAddObolsEl,
  getBoardUsedSlots,
  onPlaceOnBoard,
  onAddToStash,
  onClearBoard,
  onTestBoardAttacks,
  onAddObols,
  onInspectCard
}) {
  let activeCategory = 'all';
  let searchQuery = '';
  let selectedTier = 0;
  let selectedSigilMode = 'none'; // 'none' | 'default' | <sigilId>
  let isOpen = false;
  const thumbCache = new Map(); // `${id}_${tier}_${sigil}` -> dataURL

  subscribeCardArtLoaded((relicId) => {
    for (const key of [...thumbCache.keys()]) {
      if (key.startsWith(`${relicId}_`)) thumbCache.delete(key);
    }
    if (isOpen) renderGrid();
  });

  // Populate sigil select options once
  if (sigilSelectEl) {
    sigilSelectEl.innerHTML = [
      '<option value="none">Sigilo: Nenhum</option>',
      '<option value="default">Sigilo: Padrão da carta</option>',
      ...Object.values(SIGILS).map(
        (s) => `<option value="${s.id}">${s.glyph} ${s.name}</option>`
      )
    ].join('');
  }

  function resolveSigilFor(def) {
    if (selectedSigilMode === 'none') return null;
    if (selectedSigilMode === 'default') return def.defaultSigil || null;
    return SIGILS[selectedSigilMode] ? selectedSigilMode : null;
  }

  function getCardThumb(def, tier, sigilId) {
    const key = `${def.id}_${tier}_${sigilId || 'none'}`;
    if (thumbCache.has(key)) return thumbCache.get(key);
    const canvas = renderInscryptionCardCanvas(def, tier, sigilId, {
      width: 210,
      height: 280
    });
    const url = canvas.toDataURL('image/webp', 0.82);
    thumbCache.set(key, url);
    return url;
  }

  function setStatus(msg, isError = false) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.classList.toggle('error', Boolean(isError));
  }

  function updateSlotsBadge() {
    if (!slotsBadgeEl || typeof getBoardUsedSlots !== 'function') return;
    const used = getBoardUsedSlots();
    slotsBadgeEl.textContent = `⚖ Carga: ${used} / 8`;
    slotsBadgeEl.classList.toggle('full', used >= 8);
  }

  function renderFilters() {
    if (!filtersEl) return;
    filtersEl.innerHTML = '';
    for (const cat of CATEGORIES) {
      const count = RELIC_LIST.filter((r) => matchesCategory(r, cat.id)).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gm-filter-pill${activeCategory === cat.id ? ' active' : ''}`;
      btn.textContent = `${cat.label} (${count})`;
      btn.addEventListener('click', () => {
        activeCategory = cat.id;
        renderFilters();
        renderGrid();
      });
      filtersEl.appendChild(btn);
    }
  }

  function matchesCategory(def, catId) {
    if (catId === 'all') return true;
    if (catId === 'cursed') return Boolean(def.cursed);
    return !def.cursed && def.tag === catId;
  }

  function renderGrid() {
    if (!gridEl) return;
    gridEl.innerHTML = '';

    const q = searchQuery.trim().toLowerCase();
    const filtered = RELIC_LIST.filter((def) => {
      if (!matchesCategory(def, activeCategory)) return false;
      if (!q) return true;
      return (
        def.name.toLowerCase().includes(q) ||
        def.id.toLowerCase().includes(q) ||
        def.tag.toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'gm-empty';
      empty.textContent = 'Nenhuma carta encontrada para esse filtro.';
      gridEl.appendChild(empty);
      return;
    }

    for (const def of filtered) {
      const sigilId = resolveSigilFor(def);
      const card = document.createElement('div');
      card.className = `gm-card${def.cursed ? ' cursed' : ''}`;
      card.style.setProperty('--gm-accent', def.accent || '#d8b468');

      const thumbUrl = getCardThumb(def, selectedTier, sigilId);

      card.innerHTML = `
        <div class="gm-card-thumb-wrap" title="Clique para inspecionar em 2D">
          <img class="gm-card-thumb" src="${thumbUrl}" alt="${def.name}" loading="lazy" />
          <span class="gm-size-badge">⚖${def.weight || 1}</span>
        </div>
        <div class="gm-card-info">
          <div class="gm-card-name">${def.name}</div>
          <div class="gm-card-meta">
            <code>${def.id}</code> · <span>${def.cursed ? 'Amaldiçoada' : def.tag}</span>
          </div>
          <div class="gm-card-actions">
            <button type="button" class="gm-btn primary" data-action="board">＋ Mesa</button>
            <button type="button" class="gm-btn secondary" data-action="stash" title="Enviar para a Maleta">🎒</button>
          </div>
        </div>
      `;

      const thumbWrap = card.querySelector('.gm-card-thumb-wrap');
      if (thumbWrap && onInspectCard) {
        thumbWrap.addEventListener('click', () => {
          onInspectCard(def.id, selectedTier, sigilId);
        });
      }

      const btnBoard = card.querySelector('[data-action="board"]');
      btnBoard.addEventListener('click', () => {
        const res = onPlaceOnBoard(def.id, selectedTier, sigilId);
        updateSlotsBadge();
        if (res?.ok) {
          setStatus(`✓ ${def.name} (${TIERS[selectedTier]} · ⚖${def.weight || 1}) colocada no slot ${res.slot + 1}.`);
        } else {
          setStatus(
            res?.message || `Carga insuficiente (⚖${def.weight || 1}) ou mesa cheia. Limpe a mesa ou envie para a Maleta.`,
            true
          );
        }
      });

      const btnStash = card.querySelector('[data-action="stash"]');
      btnStash.addEventListener('click', () => {
        const res = onAddToStash(def.id, selectedTier, sigilId);
        if (res?.ok) {
          setStatus(`🎒 ${def.name} (${TIERS[selectedTier]}) adicionada à maleta.`);
        } else {
          setStatus(res?.message || 'Não foi possível adicionar à maleta.', true);
        }
      });

      gridEl.appendChild(card);
    }
  }

  function open() {
    if (!overlayEl) return;
    isOpen = true;
    const titleEl = overlayEl.querySelector('.gm-title');
    if (titleEl) titleEl.textContent = `Catálogo de Cartas (${RELIC_LIST.length})`;
    overlayEl.classList.remove('hidden');
    updateSlotsBadge();
    renderFilters();
    renderGrid();
    setStatus('Escolha uma carta para colocar direto na mesa 3D ou testar animações.');
  }

  function close() {
    if (!overlayEl) return;
    isOpen = false;
    overlayEl.classList.add('hidden');
  }

  function toggle() {
    if (isOpen) close();
    else open();
  }

  // Bind controls
  if (btnCloseEl) btnCloseEl.addEventListener('click', close);
  if (overlayEl) {
    overlayEl.addEventListener('click', (e) => {
      if (e.target === overlayEl) close();
    });
  }
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      renderGrid();
    });
  }
  if (tierSelectEl) {
    tierSelectEl.addEventListener('change', (e) => {
      selectedTier = Number(e.target.value) || 0;
      thumbCache.clear();
      renderGrid();
    });
  }
  if (sigilSelectEl) {
    sigilSelectEl.addEventListener('change', (e) => {
      selectedSigilMode = e.target.value || 'none';
      thumbCache.clear();
      renderGrid();
    });
  }
  if (btnClearBoardEl) {
    btnClearBoardEl.addEventListener('click', () => {
      if (onClearBoard) onClearBoard();
      updateSlotsBadge();
      setStatus('🧹 Mesa limpa! Todos os 5 slots estão livres.');
    });
  }
  if (btnTestAttackEl) {
    btnTestAttackEl.addEventListener('click', () => {
      close();
      if (onTestBoardAttacks) onTestBoardAttacks();
    });
  }
  if (btnAddObolsEl) {
    btnAddObolsEl.addEventListener('click', () => {
      if (onAddObols) onAddObols(50);
      setStatus('◈ +50 Óbolos adicionados.');
    });
  }

  return {
    open,
    close,
    toggle,
    isOpen: () => isOpen,
    refresh: () => {
      if (!isOpen) return;
      updateSlotsBadge();
      renderGrid();
    }
  };
}

