import { describe, it, expect, vi } from 'vitest';
import {
  getCardArtUrl,
  subscribeCardArtLoaded,
  _setCardArtManifestForTest,
  renderCardBackCanvas
} from '../src/card2d.js';

function createMockCanvas2D() {
  const calls = [];
  const grad = { addColorStop: vi.fn() };
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    createRadialGradient: vi.fn(() => grad),
    fillRect: vi.fn((...a) => calls.push(['fillRect', ...a])),
    strokeRect: vi.fn((...a) => calls.push(['strokeRect', ...a])),
    beginPath: vi.fn(),
    arc: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    setLineDash: vi.fn(),
    fillText: vi.fn((...a) => calls.push(['fillText', ...a]))
  };
  return {
    width: 0,
    height: 0,
    getContext: () => ctx,
    _ctx: ctx,
    _calls: calls
  };
}

describe('card2d Fase 10 (Async .webp manifest & Card Back)', () => {
  it('resolves registered .webp URLs and returns null for unregistered cards', () => {
    _setCardArtManifestForTest({
      cards: {
        isqueiro_latao: 'isqueiro_latao.webp',
        relogio_bolso: { file: '/custom/relogio.webp' }
      }
    });

    expect(getCardArtUrl('isqueiro_latao')).toBe('./cards/isqueiro_latao.webp');
    expect(getCardArtUrl('relogio_bolso')).toBe('/custom/relogio.webp');
    expect(getCardArtUrl('carta_sem_arte')).toBeNull();

    const unsub = subscribeCardArtLoaded(() => {});
    expect(typeof unsub).toBe('function');
    unsub();
  });

  it('renders the official 1924 Art Deco card back canvas', () => {
    const mockCanvas = createMockCanvas2D();
    const out = renderCardBackCanvas({ canvas: mockCanvas, width: 420, height: 560 });

    expect(out).toBe(mockCanvas);
    expect(mockCanvas.width).toBe(420);
    expect(mockCanvas.height).toBe(560);

    const texts = mockCanvas._calls
      .filter((c) => c[0] === 'fillText')
      .map((c) => c[1]);
    expect(texts).toContain('EXPRESSO DO ALÉM');
    expect(texts).toContain('— LINHA NOTURNA · 1924 —');
  });
});

