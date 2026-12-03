// Art Deco Aged-Paper Itinerary / Manifesto Map UI (SVG Renderer)

import { MAP_NODE_META, getReachableNodeIds } from './mapGenerator.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export function createMapUI({ panelEl, titleEl, subtitleEl, modifierEl, bodyEl, toggleBtnEl, onSelectNode }) {
  let minimized = false;

  if (toggleBtnEl) {
    toggleBtnEl.addEventListener('click', () => {
      minimized = !minimized;
      panelEl.classList.toggle('minimized', minimized);
      toggleBtnEl.textContent = minimized ? '🗺 Voltar ao Itinerário' : '👁 Ver Mesa 3D';
    });
  }

  function show() {
    minimized = false;
    panelEl.classList.remove('hidden', 'minimized');
    if (toggleBtnEl) toggleBtnEl.textContent = '👁 Ver Mesa 3D';
  }

  function hide() {
    panelEl.classList.add('hidden');
  }

  function render(wagonMap, currentNodeId, { wagonRoman = 'I', bossName = '', modifier = null } = {}) {
    if (!wagonMap) return;

    titleEl.textContent = `ITINERÁRIO DO VAGÃO ${wagonRoman}`;
    subtitleEl.textContent = currentNodeId
      ? `Escolha a próxima cabine conectada até ${bossName || 'o Chefe do Vagão'}.`
      : `Selecione uma cabine de entrada para iniciar sua travessia até ${bossName || 'o Chefe do Vagão'}.`;

    if (modifierEl) {
      if (modifier) {
        modifierEl.textContent = `${modifier.icon} ${modifier.name} — ${modifier.shortDesc}`;
        modifierEl.title = modifier.desc;
        modifierEl.classList.remove('hidden');
      } else {
        modifierEl.classList.add('hidden');
      }
    }

    bodyEl.innerHTML = '';

    const reachableSet = new Set(getReachableNodeIds(wagonMap, currentNodeId));
    const rows = wagonMap.rows;

    // Horizontal left-to-right layout (Row 0 on left -> Boss on right) for widescreen cabins
    const width = 820;
    const height = 310;
    const padX = 68;
    const padY = 46;
    const stepX = (width - padX * 2) / Math.max(1, rows - 1);

    const coords = {};
    for (let r = 0; r < rows; r++) {
      const layer = wagonMap.layers[r];
      const count = layer.length;
      const x = padX + r * stepX;
      for (let c = 0; c < count; c++) {
        const y = count === 1
          ? height / 2
          : padY + (c / (count - 1)) * (height - padY * 2);
        coords[layer[c]] = { x, y };
      }
    }

    const svg = svgEl('svg', {
      viewBox: `0 0 ${width} ${height}`,
      class: 'itinerary-svg',
      role: 'img',
      'aria-label': `Itinerário do Vagão ${wagonRoman}`
    });

    // Subtle Art Deco horizontal guide lines & step labels
    for (let r = 0; r < rows; r++) {
      const x = padX + r * stepX;
      const guide = svgEl('line', {
        x1: x,
        y1: 18,
        x2: x,
        y2: height - 18,
        class: 'map-row-guide'
      });
      svg.appendChild(guide);

      const stepLabel = svgEl('text', {
        x,
        y: 14,
        'text-anchor': 'middle',
        class: 'map-step-label'
      });
      stepLabel.textContent = r === rows - 1 ? 'CHEFE' : `PARADA ${r + 1}`;
      svg.appendChild(stepLabel);
    }

    // Draw edges first (behind nodes)
    const edgesGroup = svgEl('g', { class: 'map-edges-layer' });
    for (let r = 0; r < rows - 1; r++) {
      for (const id of wagonMap.layers[r]) {
        const u = wagonMap.nodes[id];
        const p1 = coords[id];
        for (const targetId of u.edges) {
          const v = wagonMap.nodes[targetId];
          const p2 = coords[targetId];
          if (!p1 || !p2) continue;

          const isTraversed = u.visited && v.visited;
          const isAvailableEdge = id === currentNodeId && reachableSet.has(targetId);
          const midX = (p1.x + p2.x) / 2;
          const path = svgEl('path', {
            d: `M ${p1.x} ${p1.y} C ${midX} ${p1.y}, ${midX} ${p2.y}, ${p2.x} ${p2.y}`,
            class: `map-edge${isTraversed ? ' traversed' : ''}${isAvailableEdge ? ' available' : ''}`
          });
          edgesGroup.appendChild(path);
        }
      }
    }
    svg.appendChild(edgesGroup);

    // Draw nodes
    const nodesGroup = svgEl('g', { class: 'map-nodes-layer' });
    for (let r = 0; r < rows; r++) {
      for (const id of wagonMap.layers[r]) {
        const node = wagonMap.nodes[id];
        const pos = coords[id];
        const meta = MAP_NODE_META[node.type] || MAP_NODE_META.event;
        const isCurrent = id === currentNodeId;
        const isVisited = Boolean(node.visited);
        const isReachable = reachableSet.has(id);
        const isBoss = node.type === 'boss';
        const isElite = node.type === 'elite';

        const stateClasses = ['map-node'];
        if (isBoss) stateClasses.push('is-boss');
        if (isElite) stateClasses.push('is-elite');
        if (isCurrent) stateClasses.push('is-current');
        else if (isVisited) stateClasses.push('is-visited');
        else if (isReachable) stateClasses.push('is-reachable');
        else stateClasses.push('is-locked');

        const g = svgEl('g', {
          class: stateClasses.join(' '),
          transform: `translate(${pos.x}, ${pos.y})`,
          'data-node-id': id
        });

        const titleTag = svgEl('title');
        titleTag.textContent = `${meta.label}: ${meta.desc}`;
        g.appendChild(titleTag);

        const radius = isBoss ? 27 : 21;

        if (isReachable) {
          const pulseRing = svgEl('circle', {
            r: radius + 7,
            class: 'map-node-pulse'
          });
          g.appendChild(pulseRing);
        }

        const circle = svgEl('circle', {
          r: radius,
          class: 'map-node-circle'
        });
        g.appendChild(circle);

        if (isVisited && !isCurrent) {
          // Ticket punch-hole cutout aesthetic
          const punchOuter = svgEl('circle', {
            r: 8.5,
            class: 'map-punch-ring'
          });
          const punchHole = svgEl('circle', {
            r: 5.5,
            class: 'map-punch-hole'
          });
          g.appendChild(punchOuter);
          g.appendChild(punchHole);
        } else {
          const icon = svgEl('text', {
            x: 0,
            y: isBoss ? 7 : 6,
            'text-anchor': 'middle',
            class: 'map-node-icon'
          });
          icon.textContent = meta.icon;
          g.appendChild(icon);
        }

        const label = svgEl('text', {
          x: 0,
          y: radius + 15,
          'text-anchor': 'middle',
          class: 'map-node-label'
        });
        label.textContent = isCurrent ? `★ ${meta.label}` : meta.label;
        g.appendChild(label);

        if (isReachable) {
          g.addEventListener('click', () => {
            if (onSelectNode) onSelectNode(node);
          });
        }

        nodesGroup.appendChild(g);
      }
    }
    svg.appendChild(nodesGroup);

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'itinerary-canvas-wrap';
    canvasWrap.appendChild(svg);
    bodyEl.appendChild(canvasWrap);

    // Compact legend footer
    const legend = document.createElement('div');
    legend.className = 'itinerary-legend';
    const legendTypes = ['shop', 'duel', 'elite', 'event', 'treasure', 'altar', 'forge', 'rest', 'pact', 'boss'];
    legend.innerHTML = legendTypes
      .map((t) => {
        const m = MAP_NODE_META[t];
        return `<span class="legend-chip" title="${m.desc}">${m.icon} ${m.label}</span>`;
      })
      .join('');
    bodyEl.appendChild(legend);
  }

  return {
    show,
    hide,
    render
  };
}
