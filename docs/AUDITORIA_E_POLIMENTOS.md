# Auditoria & Lista de Polimentos — Expresso do Além

Registro do pente-fino realizado em **11/12/2026** em todo o repositório (`src/`, `index.html`, `vite.config.js`, `scripts/` e `tests/`).

---

## Prioridade Alta (Bugs, Consistência & Game Feel)

- [x] **A1.** Remover bloco duplicado de `#map-panel` com IDs repetidos em `index.html`.
- [x] **A2.** Subir `z-index` de `#card-inspector-overlay` acima de `#godmode-overlay` em `src/style.css` para que clicar numa carta no God Mode abra o Inspetor 2D na frente.
- [x] **A3.** Trocar paths absolutos `/cards/...` (`src/card2d.js`) e `/animations/cards/...` (`src/riveCardManager.js`) por paths relativos `./cards/...` e `./animations/cards/...` compatíveis com `base: './'` do `vite.config.js`.
- [x] **A4.** Bloquear abertura do God Mode em `title`/`gameover` e respeitar limite de 6 slots da Maleta em `godModeAddToStash` (`src/main.js`).
- [x] **A5.** Impedir em `src/combat.js` que `healActor` (ex.: sigilo `dreno`) ressuscite um ator que chegou a `hp <= 0` por `selfDamage` no mesmo disparo.
- [x] **A6.** Conectar `playCardPlaceAnimation` ao posicionamento/arrasto normal de cartas e `scene3d.animateRelicHit` em eventos de combate (`freeze` / impacto) em `src/main.js`.
- [x] **A7.** Remover caminhos pessoais hardcoded (`D:\Felipe`, `D:\Felipe\Blender`) de `scripts/build-models.mjs`.

---

## Prioridade Média (Performance, Visual & Resiliência)

- [x] **M1.** Padronizar `THREE.SRGBColorSpace` em `createPlaqueTexture` (`src/scene3d.js`) e `LiveCardVfxManager` (`src/cardLiveVfx.js`) para consistência de cor com o Rive sob `ACESFilmicToneMapping`.
- [x] **M2.** Corrigir `countTagSynergy3` em `src/scene3d.js` para contar IDs distintos (`Set`), alinhado com `computeBoardSynergies` (`src/data.js`).
- [x] **M3.** Garantir que `playCardHitAnimation` (`src/cardAnimations.js`) restaure `baseZ`, `rotation` e `scale` caso interrompa um ataque em andamento.
- [x] **M4.** Sincronizar `timeScale` das timelines GSAP de ataque com `combatSpeed` (`1x` / `2x`).
- [x] **M5.** Otimizar `LiveCardVfxManager` (`src/cardLiveVfx.js`) redesenhando apenas o retângulo da arte (`356×224`) + impor teto de partículas em ataques consecutivos.
- [x] **M6.** Otimizar miniaturas do God Mode (`src/godModeUI.js`) usando `image/webp` e poda do cache ao trocar Tier/Sigilo.
- [x] **M7.** Reduzir alocações de `MeshBasicMaterial` em `spawnCardSparkBurst` e `projectiles` (`src/scene3d.js`).
- [x] **M8.** Adicionar listeners de `visibilitychange` (suspender áudio e pausar Rive/VFX em aba oculta) e `webglcontextlost`/`webglcontextrestored`.
- [ ] **M9.** Compressão Draco/Meshopt nos `.glb` de `public/models/props/` (~6,3 MB atuais) *(reservado para a Fase 15 junto ao `DRACOLoader` e tela de carregamento)*.

---

## Prioridade Baixa (Higiene & Acabamento)

- [x] **B1.** Remover código morto / imports não usados (`loadRelicModel` em `src/assetLoader.js`, `RELICS` em `src/godModeUI.js`; mantida imunidade de `'ancora'` em `src/combat.js` pois possui teste dedicado em `tests/combat.test.js`).
- [x] **B2.** Compartilhar geometria e material nas 8 bordas dos slots em `src/scene3d.js`.
- [x] **B3.** Proteger `window.game = new ExpressoGame()` atrás de `import.meta.env.DEV` e tornar o contador `Catálogo de Cartas (30)` dinâmico.
- [x] **B4.** Adicionar `:focus-visible` nos botões Art Déco e suporte a `prefers-reduced-motion` em `src/style.css`.
- [x] **B5.** Chamar `liveCardVfx.detach(uid)` no `onLoad` do Rive quando um `.riv` assumir a carta (evita manter textura procedural ociosa na VRAM).
- [x] **B6.** Adicionar guarda contra `rect.width === 0` em `src/inspectorUI.js` e `Math.max(14, left)` em `positionTooltip`.
