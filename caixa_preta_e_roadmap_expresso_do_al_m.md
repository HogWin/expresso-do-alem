# Caixa Preta & Roadmap — Expresso do Além

Este documento funciona como a **caixa preta técnica** do projeto *Expresso do Além*. Ele registra o estado base auditado do repositório, o protocolo de segurança para reverter alterações, os prompts estruturados para execução junto ao **Antigravity** e o histórico de cada fase implementada.

## 1. Protocolo de Segurança (Como Desfazer Qualquer Alteração)

Antes de colar qualquer prompt no Antigravity, crie um ponto de restauração no Git. Assim, se alguma fase quebrar o jogo ou seguir por um caminho indesejado, você volta ao estado exato anterior em segundos.

### Antes de iniciar uma Fase

```powershell
git status
git add .
git commit -m "checkpoint: antes da Fase X"
git tag pre-fase-X
```

### Se precisar desfazer tudo o que a Fase alterou (antes de commitar)

```powershell
git restore .
git clean -fd
```

### Se já tiver commitado e quiser voltar exatamente ao ponto anterior

```powershell
git reset --hard pre-fase-X
```

## 2. Linha de Base Auditada (Estado Inicial do Repositório)

* **Stack:** JavaScript (ES Modules), Three.js (`^0.170.0`), Vite (`^6.0.0`), Web Audio API procedural e Blender Python (`bpy`) para exportação de `.glb`.
* **Persistência:** `localStorage` sob a chave `expresso_do_alem_save_v1`.
* **Conteúdo base:** 18 relíquias (`src/data.js`), 6 sigilos (`pressa`, `brasa`, `geada`, `dreno`, `eco`, `bastiao`), 5 chefes fixos (`PASSENGERS`), 5 modelos `.glb` em `public/models/props/` (~5,3 MB no total).
* **Pendência visual pré-Fase 1:** Conferir no navegador (`http://127.0.0.1:5173/`) o shader de sombra e partículas do Bilheteiro (`applyConductorShadowMaterials` em `src/scene3d.js`) e checar se há avisos no console WebGL.

### Problemas, Falhas e Brechas Mapeados na Auditoria

| Prioridade | Arquivo(s) | Diagnóstico |
| :--- | :--- | :--- |
| **Alta (Bug)** | `src/combat.js`, `src/main.js` | `growOnStatus` (Urna de Obsidiana) não emite evento `'buff'`; `handleCombatEvent` não possui `case 'buff'`. |
| **Alta (Bug)** | `src/combat.js` | Congelamento (`freezeTimer`) não pausa `pendingCasts` (ecos agendados), consome `hasteTimer` enquanto paralisado e há assimetria de empate entre Névoa e Chama/Miasma. |
| **Alta (Bug)** | `src/combat.js` | `freezeRandomItems` usa `.sort(() => Math.random() - 0.5)` (enviesado) e não prioriza peças ainda não congeladas. |
| **Alta (Brecha)** | `src/main.js` | `loadSavedRun` não valida `slot` (0..7), sobreposição no tabuleiro, `tier` (0..2), `sigil` em `SIGILS` nem `starterChoices`/`shopOffers`. |
| **Alta (Brecha)** | `src/combat.js`, `src/data.js` | `orgao_tubos` checa `crescendoDmg` (`burn + poison >= 15`) *depois* de aplicar 8+8=16, disparando o bônus sempre no 1º turno. |
| **Alta (Build)** | `index.html` | Bloco `<script type="importmap">` aponta para `./node_modules/...`, redundante no Vite e inválido em `dist/`. |
| **Média (Estado)** | `src/main.js` | `tryUnlockCorridorSafe` pode abrir `promptSigilMergeChoice` ainda em `exploring-mode`; `onCombatFinished` libera `scene3d.inCombat` 850 ms antes de mudar `state.phase`. |
| **Média (Perf)** | `src/audio.js` | `playTrackClack()` aloca um novo `AudioBuffer` a cada 155–210 ms; `this.footstepFlip` sem inicialização no `constructor`. |
| **Média (Rede)** | `src/assetLoader.js` | Requisições 404 duplas por fallback `./public/models/...` inexistente no Vite. |
| **Média (Memória)** | `src/scene3d.js` | `buildOutsideScenery` faz `holder.clear()` sem chamar `this.disposeGroup(holder)` ao substituir `catenaryPoles`. |
| **Média (Pipeline)** | `blender_scripts/utils.py` | `optimize_scene_batches()` só checa `surface_render_method == "BLENDED"` (Blender 4.2+), ignorando `blend_method == "BLEND"`; `.glb` sem compressão Draco (~5,3 MB). |
| **Baixa (Limpeza)** | `src/main.js`, `README.md`, `scripts/build-models.mjs` | Referência a `this.inCombat` (inexistente) em `main.js`; caminhos locais `D:\Felipe`; helpers duplicados nos scripts Blender. |

## 3. Regras de Ouro para Trabalhar com o Antigravity

1. **1 Fase = 1 sessão limpa:** Sempre inicie uma nova conversa no Antigravity ao mudar de fase para manter o contexto enxuto.
2. **Plano antes do código:** Nas Fases 2 a 9, peça o plano técnico primeiro e só aprove a edição depois de validar os arquivos que serão tocados.
3. **Validação obrigatória:** Ao final de cada fase, rode `npm run build` e teste o jogo em `http://127.0.0.1:5173/`.
4. **Atualize a Seção 5:** Anote a data, o hash do commit e os arquivos alterados assim que concluir cada etapa.

## 4. Roteiro de Implementação & Prompts Prontos

### Fase 1 — Correções de Bugs, Build e Performance

**Objetivo:** Limpar bugs principais de combate, vazamento de alocações de áudio, 404s e erro de build de produção.

> **Prompt para o Antigravity:**

```markdown
Atue como engenheiro de software sênior revisando o projeto Expresso do Além.
Aplique APENAS as correções cirúrgicas abaixo, sem alterar o visual nem refatorar outras partes:

1. `src/combat.js`:
   - Remova o import não utilizado `SIGILS`.
   - Em `applyStatus`, dentro do loop de `growOnStatus` (Urna de Obsidiana), emita `this.onEvent({ type: 'buff', side: actor.side, item: other, amount: gain })`.
   - Em `stepActorItems`, mova a checagem de `freezeTimer > 0` para ANTES do bloco `if (item.pendingCasts > 0)` para que relíquias congeladas não disparem ecos pendentes.
   - Em `update`, garanta simetria em empates no mesmo tick entre `processPeriodicEffects(this.player)` e `processPeriodicEffects(this.enemy)` (processe ambos antes de chamar `checkEnd()`).

2. `src/main.js`:
   - Em `handleCombatEvent`, adicione `case 'buff'` exibindo texto flutuante (`+${ev.amount} ✦`) na posição da relíquia via `getRelicScreenPos`.
   - Em `handleKeyDown`, substitua `!this.inCombat` (propriedade inexistente) por `!this.scene3d.inCombat`.

3. `index.html`:
   - Remova o bloco `<script type="importmap">` (redundante com Vite e inválido no build de produção).

4. `src/audio.js`:
   - Em `unlock()`, crie um único `AudioBuffer` de ruído reutilizável (`this.trackNoiseBuffer`) e use-o em `playTrackClack()` em vez de alocar um novo buffer a cada tick.
   - Inicialize `this.footstepFlip = false` no `constructor`.

5. `src/assetLoader.js`:
   - Remova o fallback `./public/models/...` de `loadPropModel` e `loadRelicModel` para evitar requisições 404 duplicadas.

Ao final, rode `npm run build` e confirme que não há erros.
```

### Fase 1B — Hardening, Blindagem de Save e Edge Cases

**Objetivo:** Fechar brechas de gameplay, corrupção de save, conflitos de modal e vazamentos menores de memória/pipeline.

> **Prompt para o Antigravity:**

```markdown
Vamos fazer uma rodada de blindagem (hardening) no Expresso do Além para corrigir falhas de borda e brechas sem alterar o visual:

1. `src/combat.js`:
   - Em `stepActorItems`: só decremente `item.hasteTimer` quando `item.freezeTimer <= 0`, para não desperdiçar tempo de Pressa enquanto a relíquia está congelada.
   - Em `freezeRandomItems`: substitua `.sort(() => Math.random() - 0.5)` por embaralhamento Fisher-Yates e priorize itens ainda NÃO congelados (`freezeTimer <= 0`) antes de recorrer aos já congelados.
   - Em `triggerItemEffect`: avalie a condição de `crescendoDmg` (Órgão dos Suspiros) ANTES de aplicar `s.burn` e `s.poison` do próprio disparo (ou ajuste o limiar) para que o Órgão não ative o bônus sozinho no 1º turno contra um alvo sem status.

2. `src/main.js`:
   - Em `loadSavedRun`: valide também se cada `slot` está em `0..7` e não ultrapassa `8 - size`, se não há sobreposição entre peças no `board`, se `tier` está em `0..2`, se `sigil` (quando presente) existe em `SIGILS`, e se os itens em `starterChoices` e `shopOffers` têm `id` válido em `RELICS`. Se algo falhar, retorne `null`.
   - Em `tryUnlockCorridorSafe`: se `acquireRelic` disparar fusão com conflito de sigilos (ou antes de abrir `promptSigilMergeChoice`), saia do modo exploração com `this.setExplorationMode(false, { silent: true })` para não travar a HUD.
   - Em `onCombatFinished`: só defina `this.scene3d.inCombat = false` dentro do callback final (no mesmo momento em que `this.state.phase` muda) para eliminar a janela de 850 ms de dessincronização entre a câmera 3D e o estado de combate.

3. `src/scene3d.js`:
   - Em `buildOutsideScenery`, ao substituir os postes procedurais em `this.catenaryPoles` pelo modelo `Track_CatenaryPole`, chame `this.disposeGroup(holder)` antes de `holder.clear()`.

4. `blender_scripts/utils.py`:
   - Em `optimize_scene_batches()`, detecte transparência checando tanto `getattr(m, "surface_render_method", None) == "BLENDED"` quanto `getattr(m, "blend_method", None) == "BLEND"` para compatibilidade entre versões do Blender.

Ao final, rode `npm run build` e confirme que não há erros.
```

### Fase 2 — Modularização Preparatória de `src/main.js`

**Objetivo:** Reduzir o tamanho de `src/main.js` (~98 KB) antes de introduzir o mapa procedural.

> **Prompt para o Antigravity:**

```markdown
Precisamos preparar `src/main.js` para receber um sistema de mapa procedural estilo Inscryption.
Antes de editar qualquer arquivo, proponha a divisão de `src/main.js` extraindo apenas 3 módulos independentes, mantendo 100% do comportamento atual intacto:

1. `src/storage.js` — funções puras de save/load/clear em `localStorage` (`expresso_do_alem_save_v1`).
2. `src/boardManager.js` — lógica de tabuleiro/maleta (`findDuplicateRelic`, `previewMergeTier`, `findFreeBoardSlot`, `getOverlappingBoardEntries`, `placeOnBoard`).
3. `src/inspectorUI.js` — renderização de tooltips e do modal 2D (`openCardInspector`, `closeCardInspector`, `showTooltipForInstance`).

Regras estritas:
- NÃO altere `src/scene3d.js`, `src/combat.js` ou `src/data.js`.
- NÃO mude nenhuma regra de jogo nem o formato do save atual.
- Mostre o plano de assinaturas das funções primeiro e aguarde meu OK antes de aplicar.
```

### Fase 3 — Mapa Procedural Estilo *Inscryption*

**Objetivo:** Substituir a progressão linear de `enterHour()` por um grafo aleatório navegável por vagão.

> **Prompt para o Antigravity:**

```markdown
Leia `docs/PENDENCIA_MAPA_E_MECANICAS.md` como referência.
Vamos implementar o sistema de **Mapa Aleatório por Vagão** em 2 etapas. Primeiro, apresente o plano técnico detalhado e aguarde aprovação:

Requisitos desta fase:
1. Criar `src/mapGenerator.js`:
   - Gera um grafo em camadas para o vagão atual (5 a 6 linhas, 2 a 4 nós por linha) terminando em 1 nó único de Chefe (`boss`).
   - Tipos de nó iniciais (reaproveitando telas existentes): `shop` (Mercador), `altar` (Altar de Sigilos), `forge` (Polidor), `rest` (Chá da Meia-Noite), `treasure` (Achados & Perdidos), `duel` (Duelo Comum), `event` (placeholder para Fase 4) e `boss` (Chefe do Vagão).
   - Regras: sem dois `shop` seguidos; pelo menos 1 `rest` ou `forge` antes do `boss`; salvar o grafo completo e o nó atual no `localStorage` (incrementar versão do save ou migrar com segurança).

2. Criar `src/mapUI.js` (ou seção dedicada no overlay):
   - Renderizar o mapa como um "Itinerário/Manifesto de Papel Envelhecido" em 2D (Canvas ou SVG estilizado Art Déco) com linhas conectando os nós e furos picotados nos nós já visitados.
   - Destacar apenas os próximos nós alcançáveis a partir da posição atual.

3. Integrar em `src/main.js`:
   - Adicionar a fase `'map'` ao ciclo de estados.
   - Substituir as chamadas diretas a `enterHour()` por `openWagonMap()` e `enterMapNode(node)`.

Ao final, rode `npm run build` e liste como testar um ciclo completo de vagão.
```

### Fase 4 — Duelos Procedurais + Eventos Dinâmicos

**Objetivo:** Popular os nós de combate comum/elite e eventos narrativos com variedade entre partidas.

> **Prompt para o Antigravity:**

```markdown
Com o mapa procedural funcionando, vamos implementar os encontros dinâmicos:

1. **Tabuleiros Inimigos Procedurais (`src/enemyGenerator.js`):**
   - Crie uma função `generateEnemyEncounter(wagon, isElite)` que monta um tabuleiro válido (máximo 8 slots, sem sobreposição) usando um orçamento de poder escalado pelo número do vagão.
   - Duelos comuns usam peças Bronze/Prata; Elites (a partir da metade do vagão) incluem sinergias de mesma tag e pelo menos 1 Sigilo gravado, concedendo recompensa maior em Óbolos.

2. **Eventos Narrativos (`src/events.js`):**
   - Crie 6 eventos temáticos do trem fantasma com 2 a 3 escolhas de risco/recompensa (ex.: Passageiro Perdido, Bilhete Falsificado, Vagão às Escuras, Troca com o Bilheteiro, Mala Trancada, Relógio da Estação).
   - Integre os nós do tipo `event` do mapa para sortear eventos sem repetir na mesma run.

3. **Modificadores de Vagão (Opcional/Leve):**
   - Associe 1 modificador passivo simples ao vagão (ex.: "Névoa Densa: combate acelera fadiga aos 18s" ou "Trilhos Congelados: 1º item inimigo e aliado começam congelados 1.5s"), conectado ao bioma de `setWagonBiome` em `src/scene3d.js`.

Mostre o plano de arquivos e estruturas de dados antes de codar.
```

### Fase 5 — Expansão de Cartas, Refatoração de `data.js` e Balanceamento

**Objetivo:** Equilibrar as tags (especialmente `Relíquia`), adicionar cartas de risco/custo e eliminar números duplicados nas descrições.

> **Prompt para o Antigravity:**

```markdown
Vamos expandir e limpar o catálogo em `src/data.js` e `src/card2d.js`:

1. **Eliminar duplicação em `src/data.js`:**
   - Refatore `describe(t)` nas 18 relíquias existentes para ler os valores diretamente de `this.stats` (ou de um helper), evitando dessincronização ao balancear.
   - Adicione `winObols: [1, 1, 2]` em `stats` do `bilhete_dourado` e faça `main.js` ler essa propriedade em vez de checar o `id` hardcoded.

2. **Novas Relíquias (6 cartas novas):**
   - Crie 3 novas cartas da tag `Relíquia` (hoje só existe `campainha_hotel`) e 3 cartas com mecânica de risco/custo (ex.: perde Essência própria ao ativar em troca de dano alto ou Pressa global).
   - Adicione entradas correspondentes em `CARD_LORE_AND_TIPS` e ilustrações em `drawRelicWoodcutArt` em `src/card2d.js`.
   - Em `wrapCardText` (`src/card2d.js`), adicione reticências (`...`) caso o texto ultrapasse `maxLines`.

Valide com `npm run build` e verifique se nenhuma carta nova quebra o layout do inspetor 2D.
```

### Fase 6 — Sinergias de Arquétipos, Bônus de Tag e Cartas Amaldiçoadas

**Objetivo:** Dar recompensa estratégica clara para montar builds temáticas (como em *The Bazaar*) e introduzir decisões de risco estilo *Inscryption*.

> **Prompt para o Antigravity:**

```markdown
Vamos aprofundar a camada tática do tabuleiro em `src/combat.js`, `src/data.js` e na HUD:

1. **Bônus de Arquétipo por Tag (Sinergias de Mesa):**
   - Ao iniciar um combate, conte quantas relíquias distintas de cada tag o jogador tem na mesa e ative bônus passivos em 2/4 peças (ex.: Tempo 2/4 = +10%/+20% velocidade de recarga; Chama 2/4 = +2/+4 Chama inicial no inimigo; Miasma 2/4 = +2/+4 Miasma inicial; Armadura 2/4 = +15/+35 Escudo inicial; Oculto 2/4 = +3/+7 Poder bônus em todas as peças; Relíquia 2/4 = +2/+4 Óbolos extras ao vencer).
   - Exiba ícones compactos das sinergias ativas na HUD de preparação e combate, com tooltip explicando o efeito.

2. **Cartas Amaldiçoadas & Novos Sigilos:**
   - Crie 2 cartas Amaldiçoadas (ex.: "Bilhete Rasgado" e "Corrente Enferrujada") que podem vir de Pactos com o Bilheteiro ou eventos de alto risco: não podem ser vendidas, mas podem ser sacrificadas no Altar de Sigilos para extrair um Sigilo raro.
   - Adicione 2 novos Sigilos em `SIGILS` (`sobrecarga`: reduz o cooldown em 15%, mas causa 4 de dano a si mesmo ao ativar; `espelho`: ao ativar, copia 50% do Escudo ganho como Dano).

Apresente o plano de regras e impacto no `CombatEngine` antes de editar.
```

### Fase 7 — Mecânicas Exclusivas de Chefes & Combate em 2 Fases

**Objetivo:** Transformar os 5 chefes em encontros memoráveis com regras próprias, em vez de apenas tabuleiros com mais HP.

> **Prompt para o Antigravity:**

```markdown
Hoje os 5 passageiros em `PASSENGERS` (`src/data.js`) diferem apenas pelo HP e pelas cartas na mesa. Vamos dar identidade mecânica única a cada chefe em `src/combat.js` e `src/main.js`:

1. **Passivas de Chefe (`bossAbility` em `PASSENGERS`):**
   - Vagão 1 (Dama do Véu): começa o duelo aplicando 3 de Miasma no jogador.
   - Vagão 2 (Relojoeiro Cego): a cada 8s de combate, congela 1 relíquia aleatória do jogador por 1.8s.
   - Vagão 3 (Barão das Cinzas): sempre que o jogador recebe Chama, o Barão ganha +6 de Escudo.
   - Vagão 4 (Prima-Dona Espectral): a cada 10s, concede 2.0s de Pressa a todo o tabuleiro dela.
   - Vagão 5 (O Bilheteiro — Mestre da Linha): **Combate em 2 Fases** — ao atingir 50% de HP pela primeira vez, limpa seus status negativos, ganha 60 de Escudo, toca uma fala dramática e acelera todas as suas relíquias em +20% até o fim do duelo.

2. **Feedback Visual na HUD:**
   - Mostre o ícone e a descrição da habilidade do chefe abaixo do nome dele no `combat-hud` (tanto em `duel_prep` quanto em `combat`) para que o jogador possa reposicionar suas peças antes de tocar a sineta.

Mostre o plano de alterações em `data.js`, `combat.js` e `main.js` antes de codar.
```

### Fase 8 — Meta-Progressão & Integração Real do Corredor 3D com a Gameplay

**Objetivo:** Fazer o corredor 3D (já polido visualmente) ter impacto direto na estratégia da run e dar motivação para jogar várias partidas.

> **Prompt para o Antigravity:**

```markdown
Vamos conectar a exploração em primeira pessoa do corredor e criar meta-progressão entre partidas (salva em `localStorage` separada da run atual, ex.: `expresso_do_alem_meta_v1`):

1. **Passagens Iniciais Desbloqueáveis (Classes/Decks):**
   - Crie 3 "Passagens" selecionáveis ao iniciar uma Nova Viagem:
     * *Passageiro Comum* (desbloqueado): kit balanceado atual.
     * *Foguista da Caldeira* (desbloqueia ao vencer o Vagão 2): começa com sinergia de Chama +15 HP.
     * *Relojoeiro Clandestino* (desbloqueia ao vencer o Vagão 4 ou abrir o cofre): começa com sinergia de Tempo e +4 Óbolos.

2. **Segredos Dinâmicos no Corredor por Vagão:**
   - Em vez de o cofre `9-2-4` ser o único segredo fixo de toda a run, faça o Manifesto do corredor gerar 1 pista por vagão (ex.: combinar informações da Cabine XII e do Relógio) que concede um bônus real para o próximo duelo (ex.: revelar o tabuleiro do chefe com desconto na loja, ou um amuleto temporário de +20 Escudo inicial).

Apresente o plano antes de implementar, garantindo que não altere a geometria 3D existente.
```

### Fase 9 — UX de Combate, Telemetria Pós-Duelo e Testes Automatizados

**Objetivo:** Dar clareza total ao jogador durante e após os duelos (essencial em auto-battlers) e blindar o motor de combate contra regressões.

> **Prompt para o Antigravity:**

```markdown
Vamos fechar o ciclo de polimento de gameplay com 3 melhorias de qualidade de vida e estabilidade:

1. **Pausa Tática em Combate:**
   - Permita apertar `Espaço` (ou botão na HUD) durante o combate para pausar/retomar a simulação, deixando o jogador inspecionar cartas e entender interações em tempo real.

2. **Relatório Pós-Duelo (Telemetria):**
   - Rastreie no `CombatEngine` o total de Dano, Escudo, Chama, Miasma e Cura gerado por cada relíquia do jogador durante o duelo.
   - Ao vencer (ou perder), exiba um resumo compacto com o "Destaque da Mesa" (MVP) e barras de contribuição por peça antes de avançar.

3. **Testes Unitários do Motor (`Vitest`):**
   - Configure `vitest` em `package.json` (`npm test`) e crie `tests/combat.test.js` cobrindo: cooldown + pressa, congelamento travando multicast, decaimento de Chama vs Miasma ignorando Escudo, fusão em cascata e ativação de Sigilos.

Mostre o plano técnico antes de editar.
```

## 5. Registro de Execução (Diário da Caixa Preta)

Preencha esta tabela após concluir cada fase para manter rastreabilidade completa e facilitar qualquer rollback futuro.

| Fase | Foco | Status | Data | Tag / Commit Git | Arquivos Alterados / Criados | Observações / Testes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Pré-Fase 1** | Visual / Validação | ⬜ Pendente | — | `baseline-auditoria` | Conferência visual do Bilheteiro no navegador | Verificar console WebGL (F12) |
| **Fase 1** | Bugs & Perf | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `combat.js`, `main.js`, `index.html`, `audio.js`, `assetLoader.js`, `scene3d.js` | `npm run build` OK (1.34s); corrigidos `buff`, `freezeTimer`, empate periódico, `importmap`, buffer de áudio, 404s e `disposeGroup` |
| **Fase 1B** | Hardening & Brechas | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `combat.js`, `main.js`, `blender_scripts/utils.py` | `npm run build` OK (1.16s); Órgão (`alreadySaturated`), Fisher-Yates no gelo, validação rigorosa do save, modal do cofre e anti-save-scumming |
| **Fase 2** | Arquitetura | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `main.js`, `storage.js`, `boardManager.js`, `inspectorUI.js` | `npm run build` OK (1.24s); `main.js` reduzido em 358 linhas (~15,5 KB) sem dependências circulares |
| **Fase 3** | Gameplay (Mapa) | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `mapGenerator.js`, `mapUI.js`, `storage.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.05s); 500 mapas testados (0 órfãos, 0 becos, 0 lojas duplas); save migrado `v1 → v2` |
| **Fase 4** | Gameplay (Eventos) | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `enemyGenerator.js`, `events.js`, `wagonModifiers.js`, `combat.js`, `mapGenerator.js`, `mapUI.js`, `storage.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.08s); 1.000 tabuleiros inimigos, 6 eventos sem repetição, 200 mapas com Elites e 4 modificadores verificados |
| **Fase 5** | Gameplay (Cartas) | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `data.js`, `combat.js`, `card2d.js`, `main.js` | `npm run build` OK (1.12s); 24 relíquias (`describe` dinâmico), `winObols: [1,1,2]`, 6 xilogravuras + lore, badges de risco e reticências em `wrapCardText` |
| **Fase 6** | Gameplay (Sinergias) | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `data.js`, `combat.js`, `card2d.js`, `events.js`, `enemyGenerator.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.15s); 6 sinergias de tag (`2`/`3+`), 3 cartas amaldiçoadas, 3 novos sigilos (`sobrecarga`, `espelho`, `sifao`) e barra `#synergy-bar` |
| **Fase 7** | Gameplay (Chefes) | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `data.js`, `combat.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.06s); 5 chefes com `bossMechanic`, `altBoard` (`buildBossEncounter`), gatilhos periódicos/reativos, Fase 2 única aos 50% HP e banner `#enemy-boss-mechanic` |
| **Fase 8** | Gameplay (Meta/Corredor) | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `metaStorage.js`, `storage.js`, `combat.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.57s); interações táticas do corredor (`door12`, `gramophone`, `clock`, `cabin_mirror`, `manifest`), `expresso_do_alem_meta_v1` isolado, 3 Kits Iniciais e Diário de Viagens |
| **Fase 9** | UX & Testes | ✅ Concluída | 03/12/2026 | Working tree (pendente commit) | `combat.js`, `scene3d.js`, `main.js`, `index.html`, `style.css`, `package.json`, `tests/combat.test.js`, `tests/generators.test.js`, `tests/boardManager.test.js` | `npm test` OK (3 suites / 11 testes em 308ms) + `npm run build` OK (1.10s); Pausa Tática, Relatório Pós-Duelo com MVP e prévia dourada de adjacência 3D |


## 6. Relatório Técnico Consolidado (Estado Pós-Fases 1 a 9)

### 6.1. Estado Atual do Repositório
* **Build & Testes:** `npm run build` (**Vite 6.4.6**, 22 módulos, ~1.10s, zero erros) e `npm test` (**Vitest 5.1.2**, 3 suítes / 11 testes passando em ~308ms).
* **Catálogo de Conteúdo:** **27 relíquias** (24 normais — 8×1-slot, 8×2-slot, 8×3-slot — + **3 cartas amaldiçoadas**), **9 sigilos**, **6 sinergias de arquétipo (`TAG_SYNERGIES`)**, **6 eventos narrativos**, **4 modificadores de vagão**, **5 chefes com mecânica exclusiva + Fase 2 + formação alternativa (`altBoard`)** e **3 kits iniciais desbloqueáveis**.
* **Arquivos intocados:** modelos `.glb` em `public/models/` e geometria/shaders 3D principais em `src/scene3d.js`.

### 6.2. Novos Módulos Criados (Sem Dependências Circulares)

| Arquivo | Linhas | Responsabilidade |
| :--- | :---: | :--- |
| `src/storage.js` | 229 | Persistência pura da run (`expresso_do_alem_save_v1`, `version: 2` com migração de `v1`) e validação rigorosa de tabuleiro, mapa, inimigo e evento. |
| `src/metaStorage.js` | 142 | Meta-progressão isolada (`expresso_do_alem_meta_v1`), `STARTER_KITS` e Diário de Viagens (nunca apagada por `clearSavedRun()`). |
| `src/boardManager.js` | 165 | Lógica pura de tabuleiro/maleta (`findInstanceByUid`, `removeInstanceEverywhere`, `findDuplicateRelic`, `previewMergeTier`, `getOverlappingBoardEntries`, `findFreeBoardSlot`, `placeOnBoard` com rollback atômico `{ ok, reason }`). |
| `src/inspectorUI.js` | 214 | Factory `createInspectorUI` para tooltips dinâmicos, Inspetor de Carta 2D, tilt 2.5D e preview clicável de raridades. |
| `src/mapGenerator.js` | 308 | Gerador determinístico (Mulberry32) de grafo DAG em 6 camadas (`generateWagonMap`, `getReachableNodeIds`, `MAP_NODE_META`). |
| `src/mapUI.js` | 245 | Renderizador SVG Art Déco em estilo pergaminho/itinerário (`createMapUI`), furos picotados em nós visitados, pulso nos alcançáveis e botão minimizar. |
| `src/enemyGenerator.js` | 178 | `generateEnemyEncounter(wagon, isElite, rng)` com orçamento escalado (≤ 8 slots, sem sobreposição) e 4 arquétipos de Elite com sigilos. |
| `src/events.js` | 174 | Catálogo `NARRATIVE_EVENTS` (6 eventos temáticos de risco/recompensa), `pickRandomEvent(seenIds)` e `getEventById(id)`. |
| `src/wagonModifiers.js` | 50 | 4 modificadores de vagão mapeados 1-para-1 aos 4 `OUTSIDE_BIOMES` de `src/scene3d.js`. |
| `tests/combat.test.js`, `tests/generators.test.js`, `tests/boardManager.test.js` | 264 | Suíte Vitest (11 testes determinísticos em Node sem DOM/WebGL). |

### 6.3. Resumo das Mudanças por Fase
* **Fase 1 (Bugs & Perf):** removido `SIGILS` não usado em `combat.js`; emitido evento `'buff'` em `growOnStatus` + `case 'buff'` em `main.js`; `freezeTimer` movido para início de `stepActorItems`; simetria de empates periódicos antes de `checkEnd()`; `!this.scene3d.inCombat` em `handleKeyDown`; removido `<script type="importmap">` de `index.html`; `trackNoiseBuffer` reutilizável e `footstepFlip` em `audio.js`; removidos fallbacks 404 em `assetLoader.js`; `disposeGroup(holder)` em `catenaryPoles` (`scene3d.js`).
* **Fase 1B (Hardening):** `alreadySaturated` avaliado antes do próprio `burn`/`poison` no Órgão dos Suspiros; Fisher-Yates com prioridade a não-congelados em `freezeRandomItems`; validação rigorosa de save em `loadSavedRun`; saída silenciosa de `exploring-mode` em `promptSigilMergeChoice`; `inCombat = true` mantido nos 850ms pós-combate + débito/persistência imediata do bilhete na derrota; compatibilidade `surface_render_method` / `blend_method` em `blender_scripts/utils.py`.
* **Fase 2 (Arquitetura):** extração de `src/storage.js`, `src/boardManager.js` e `src/inspectorUI.js` mantendo 100% do comportamento.
* **Fase 3 (Mapa Procedural):** substituição de `enterHour` por grafo DAG em 6 camadas (`mapGenerator.js` + `mapUI.js`), fase `'map'`, painel `#map-panel` minimizável e compatível com `exploring-mode`, e migração de save `v1 → v2`.
* **Fase 4 (Duelos, Eventos & Modificadores):** `enemyGenerator.js` (comuns + Elites com sigilos e relíquia extra), `events.js` (6 eventos sem repetição), `wagonModifiers.js` (4 modificadores ligados aos biomas e integrados ao `CombatEngine`) e persistência anti-reroll (`seenEvents`, `wagonModifier`, `currentEnemy`, `activeEventId`).
* **Fase 5 (Expansão de Cartas):** `describe(t)` dinâmico em todas as relíquias; `winObols: [1, 1, 2]` em `bilhete_dourado` lido genericamente em `main.js`; 6 novas relíquias (*Bússola Quebrada*, *Caixinha de Música*, *Vitrola Imperial*, *Lâmina de Latão*, *Caldeira Instável*, *Pacto do Maquinista*); suporte a `selfDamage`, `selfBurn`, `multicastIfTagAdj`, `hasteAdjByTag`, `buffAdjByTag`, `dmgPerTagOnBoard`; 6 xilogravuras + lore + badges de risco + reticências em `wrapCardText`.
* **Fase 6 (Sinergias, Maldições & Sigilos):** `TAG_SYNERGIES` + `computeBoardSynergies` (`2` e `3+`) para todas as 6 tags (ambos os lados + barra `#synergy-bar`); 3 cartas amaldiçoadas (`bilhete_rasgado`, `corrente_enferrujada`, `ampulheta_vazia` — não vendíveis, sacrificáveis no Altar); 3 novos sigilos (`sobrecarga`, `espelho`, `sifao`).
* **Fase 7 (Chefes Exclusivos & Fase 2):** `bossMechanic` + `altBoard` + `buildBossEncounter(wagon)` nos 5 `PASSENGERS` (*Véu Corrosivo*, *Pêndulo Descompassado*, *Fornalha de 1924*, *Ária do Crescendo*, *O Picotador Final*), Fase 2 única aos ≤50% HP e banner `#enemy-boss-mechanic` na HUD.
* **Fase 8 (Corredor Tático & Meta-Progressão):** interações opcionais e limitadas em `door12`, `gramophone`, `clock`, `cabin_mirror` e `manifest` (`corridorFlags` + `nextDuelBuff` salvos na run); `src/metaStorage.js` (`expresso_do_alem_meta_v1`) com 3 Kits Iniciais (*Padrão*, *Alquimista*, *Foguista*) e modal **📖 Diário de Viagens**.
* **Fase 9 (UX de Combate & Testes):** Pausa Tática (`⏸ Pausa`, `Space`/`P`) mantendo 3D/Inspetor 2D clicável; telemetria `CombatEngine.stats` + `getCombatSummary()` + modal de Relatório Pós-Duelo com **★ MVP**; prévia dourada de adjacência em `scene3d.js`; Vitest configurado (`npm test`) com 3 suítes (11 testes passando).

### 6.4. Persistência Atual (`localStorage`)
* **`expresso_do_alem_save_v1` (`version: 2`, compatível com `v1`):** `phase`, `wagon`, `hour`, `obols`, `ticketNotches`, `maxTicketNotches`, `maxHp`, `combatSpeed`, `board`, `stash`, `altarSacrificeUid`, `starterChoices`, `shopOffers`, `corridorSafeUnlocked`, `wagonMap`, `currentNodeId`, `mapSeed`, `activeDuelMode`, `seenEvents`, `wagonModifier`, `currentEnemy`, `activeEventId`, `corridorFlags`, `nextDuelBuff`.
* **`expresso_do_alem_meta_v1` (`version: 1`, permanente):** `totalRuns`, `victories`, `bestWagonReached`, `totalDuelsWon`, `discoveredRelics`, `defeatedBosses`, `unlockedKits`, `selectedKitId`.


## 6. Relatório Técnico Consolidado (Estado Pós-Fases 1 a 9)

### 6.1. Estado Atual do Repositório
* **Build & Testes:** `npm run build` (**Vite 6.4.6**, 22 módulos, ~1.10s, zero erros) e `npm test` (**Vitest 5.1.2**, 3 suítes / 11 testes passando em ~308ms).
* **Catálogo de Conteúdo:** **27 relíquias** (24 normais — 8×1-slot, 8×2-slot, 8×3-slot — + **3 cartas amaldiçoadas**), **9 sigilos**, **6 sinergias de arquétipo (`TAG_SYNERGIES`)**, **6 eventos narrativos**, **4 modificadores de vagão**, **5 chefes com mecânica exclusiva + Fase 2 + formação alternativa (`altBoard`)** e **3 kits iniciais desbloqueáveis**.
* **Arquivos intocados:** modelos `.glb` em `public/models/` e geometria/shaders 3D principais em `src/scene3d.js`.

### 6.2. Novos Módulos Criados (Sem Dependências Circulares)

| Arquivo | Linhas | Responsabilidade |
| :--- | :---: | :--- |
| `src/storage.js` | 229 | Persistência pura da run (`expresso_do_alem_save_v1`, `version: 2` com migração de `v1`) e validação rigorosa de tabuleiro, mapa, inimigo e evento. |
| `src/metaStorage.js` | 142 | Meta-progressão isolada (`expresso_do_alem_meta_v1`), `STARTER_KITS` e Diário de Viagens (nunca apagada por `clearSavedRun()`). |
| `src/boardManager.js` | 165 | Lógica pura de tabuleiro/maleta (`findInstanceByUid`, `removeInstanceEverywhere`, `findDuplicateRelic`, `previewMergeTier`, `getOverlappingBoardEntries`, `findFreeBoardSlot`, `placeOnBoard` com rollback atômico `{ ok, reason }`). |
| `src/inspectorUI.js` | 214 | Factory `createInspectorUI` para tooltips dinâmicos, Inspetor de Carta 2D, tilt 2.5D e preview clicável de raridades. |
| `src/mapGenerator.js` | 308 | Gerador determinístico (Mulberry32) de grafo DAG em 6 camadas (`generateWagonMap`, `getReachableNodeIds`, `MAP_NODE_META`). |
| `src/mapUI.js` | 245 | Renderizador SVG Art Déco em estilo pergaminho/itinerário (`createMapUI`), furos picotados em nós visitados, pulso nos alcançáveis e botão minimizar. |
| `src/enemyGenerator.js` | 178 | `generateEnemyEncounter(wagon, isElite, rng)` com orçamento escalado (≤ 8 slots, sem sobreposição) e 4 arquétipos de Elite com sigilos. |
| `src/events.js` | 174 | Catálogo `NARRATIVE_EVENTS` (6 eventos temáticos de risco/recompensa), `pickRandomEvent(seenIds)` e `getEventById(id)`. |
| `src/wagonModifiers.js` | 50 | 4 modificadores de vagão mapeados 1-para-1 aos 4 `OUTSIDE_BIOMES` de `src/scene3d.js`. |
| `tests/combat.test.js`, `tests/generators.test.js`, `tests/boardManager.test.js` | 264 | Suíte Vitest (11 testes determinísticos em Node sem DOM/WebGL). |

### 6.3. Resumo das Mudanças por Fase
* **Fase 1 (Bugs & Perf):** removido `SIGILS` não usado em `combat.js`; emitido evento `'buff'` em `growOnStatus` + `case 'buff'` em `main.js`; `freezeTimer` movido para início de `stepActorItems`; simetria de empates periódicos antes de `checkEnd()`; `!this.scene3d.inCombat` em `handleKeyDown`; removido `<script type="importmap">` de `index.html`; `trackNoiseBuffer` reutilizável e `footstepFlip` em `audio.js`; removidos fallbacks 404 em `assetLoader.js`; `disposeGroup(holder)` em `catenaryPoles` (`scene3d.js`).
* **Fase 1B (Hardening):** `alreadySaturated` avaliado antes do próprio `burn`/`poison` no Órgão dos Suspiros; Fisher-Yates com prioridade a não-congelados em `freezeRandomItems`; validação rigorosa de save em `loadSavedRun`; saída silenciosa de `exploring-mode` em `promptSigilMergeChoice`; `inCombat = true` mantido nos 850ms pós-combate + débito/persistência imediata do bilhete na derrota; compatibilidade `surface_render_method` / `blend_method` em `blender_scripts/utils.py`.
* **Fase 2 (Arquitetura):** extração de `src/storage.js`, `src/boardManager.js` e `src/inspectorUI.js` mantendo 100% do comportamento.
* **Fase 3 (Mapa Procedural):** substituição de `enterHour` por grafo DAG em 6 camadas (`mapGenerator.js` + `mapUI.js`), fase `'map'`, painel `#map-panel` minimizável e compatível com `exploring-mode`, e migração de save `v1 → v2`.
* **Fase 4 (Duelos, Eventos & Modificadores):** `enemyGenerator.js` (comuns + Elites com sigilos e relíquia extra), `events.js` (6 eventos sem repetição), `wagonModifiers.js` (4 modificadores ligados aos biomas e integrados ao `CombatEngine`) e persistência anti-reroll (`seenEvents`, `wagonModifier`, `currentEnemy`, `activeEventId`).
* **Fase 5 (Expansão de Cartas):** `describe(t)` dinâmico em todas as relíquias; `winObols: [1, 1, 2]` em `bilhete_dourado` lido genericamente em `main.js`; 6 novas relíquias (*Bússola Quebrada*, *Caixinha de Música*, *Vitrola Imperial*, *Lâmina de Latão*, *Caldeira Instável*, *Pacto do Maquinista*); suporte a `selfDamage`, `selfBurn`, `multicastIfTagAdj`, `hasteAdjByTag`, `buffAdjByTag`, `dmgPerTagOnBoard`; 6 xilogravuras + lore + badges de risco + reticências em `wrapCardText`.
* **Fase 6 (Sinergias, Maldições & Sigilos):** `TAG_SYNERGIES` + `computeBoardSynergies` (`2` e `3+`) para todas as 6 tags (ambos os lados + barra `#synergy-bar`); 3 cartas amaldiçoadas (`bilhete_rasgado`, `corrente_enferrujada`, `ampulheta_vazia` — não vendíveis, sacrificáveis no Altar); 3 novos sigilos (`sobrecarga`, `espelho`, `sifao`).
* **Fase 7 (Chefes Exclusivos & Fase 2):** `bossMechanic` + `altBoard` + `buildBossEncounter(wagon)` nos 5 `PASSENGERS` (*Véu Corrosivo*, *Pêndulo Descompassado*, *Fornalha de 1924*, *Ária do Crescendo*, *O Picotador Final*), Fase 2 única aos ≤50% HP e banner `#enemy-boss-mechanic` na HUD.
* **Fase 8 (Corredor Tático & Meta-Progressão):** interações opcionais e limitadas em `door12`, `gramophone`, `clock`, `cabin_mirror` e `manifest` (`corridorFlags` + `nextDuelBuff` salvos na run); `src/metaStorage.js` (`expresso_do_alem_meta_v1`) com 3 Kits Iniciais (*Padrão*, *Alquimista*, *Foguista*) e modal **📖 Diário de Viagens**.
* **Fase 9 (UX de Combate & Testes):** Pausa Tática (`⏸ Pausa`, `Space`/`P`) mantendo 3D/Inspetor 2D clicável; telemetria `CombatEngine.stats` + `getCombatSummary()` + modal de Relatório Pós-Duelo com **★ MVP**; prévia dourada de adjacência em `scene3d.js`; Vitest configurado (`npm test`) com 3 suítes (11 testes passando).

### 6.4. Persistência Atual (`localStorage`)
* **`expresso_do_alem_save_v1` (`version: 2`, compatível com `v1`):** `phase`, `wagon`, `hour`, `obols`, `ticketNotches`, `maxTicketNotches`, `maxHp`, `combatSpeed`, `board`, `stash`, `altarSacrificeUid`, `starterChoices`, `shopOffers`, `corridorSafeUnlocked`, `wagonMap`, `currentNodeId`, `mapSeed`, `activeDuelMode`, `seenEvents`, `wagonModifier`, `currentEnemy`, `activeEventId`, `corridorFlags`, `nextDuelBuff`.
* **`expresso_do_alem_meta_v1` (`version: 1`, permanente):** `totalRuns`, `victories`, `bestWagonReached`, `totalDuelsWon`, `discoveredRelics`, `defeatedBosses`, `unlockedKits`, `selectedKitId`.


---

## 7. Pendências — Redesign do Bilheteiro (Interrompido em 03/12, 10:26)

### 7.1. Contexto
O jogador enviou um print do jogo e uma arte conceitual de referência. No jogo, o Bilheteiro aparecia **preto chapado**, pequeno e distante (atrás do banco vermelho, `z = -2.78`), com um **ponto branco no quepe parecendo um terceiro olho**, **mãos flutuando no ar** e um **anel branco de arame** atrás do quepe. A referência mostra um condutor curvado sobre a mesa, com sobretudo cinza-carvão envelhecido, rosto cadavérico com boca/olheiras pretas e dois olhos brancos minúsculos, alicate enferrujado na mão direita, garra esquerda apoiada na mesa e um eclipse negro com engrenagens no alto à direita.

### 7.2. O que já foi feito
- `blender_scripts/utils.py`: `"Eye_Pinpoint"` adicionado a `PRESERVED_PREFIXES` (os olhos não são mais fundidos nos lotes de malha).
- **1ª passada** do `conductor.py` exportada e renderizada (Blender 4.3.2, Cycles CPU). Problemas vistos nos renders:
  - Albedo do sobretudo claro demais (bege/marrom em vez de carvão).
  - Placa do quepe parecia um "cachorro-quente" (tubo cilíndrico).
  - Anéis do eclipse como canos cinzas de plástico; eclipse escondido atrás do quepe.
  - Ombros/mangas com emenda visível; alicate ilegível; olhos grandes demais.
- **2ª passada do `conductor.py` reescrita no disco, mas NUNCA EXECUTADA**, com:
  - Sobretudo carvão (`0.025`), gola alta 3D, platinas curvas, mangas que começam dentro do ombro (sem emenda).
  - Placa do quepe retangular e plana; quepe mais compacto.
  - Olhos minúsculos (raio ~0.010) com `emission_strength = 6.5`.
  - Eclipse mais alto/à direita (`CosmicHalo_Outer/Inner` em `(0.28, 0.54, -0.58/-0.52)`), disco de acreção esfumaçado por vertex-alpha (`Eclipse_SmokyDisk`) no lugar dos toros.
  - Alicate diagonal reconstruído em coordenadas locais limpas.
  - **Novas posições de repouso:** `Head_Root (-0.03, 1.94, 0.44)`, `RightHand_Root (-0.64, 0.62, 0.68)`, `LeftHand_Root (0.76, 0.35, 0.62)`, `CosmicSoulOrb (-0.04, 0.06, 0.15)` (local à mão esquerda).
  - Foi removida a fumaça fantasma do antebraço (`RHand/LHand_GhostWisp`), e `create_spectral_coat_vortex` mudou de assinatura (sem `void_mat`).

### 7.3. Próximos passos (em ordem)
1. **Rodar o Blender na 2ª passada:**
   `& "D:\Felipe\blender-4.3.2-windows-x64\blender.exe" --background --python "<artifacts>\scratch\verify_conductor_render.py"`
   - O script já foi ajustado (mesa em `y = -0.06`, câmera frontal 1280×800). **Ajuste necessário:** a mesa de referência deve ficar em Y local ≈ **0.35** (onde está a `LeftHand_Root`) para validar o contato da garra.
   - Possíveis erros: `rot_from_t3`, splines NURBS em `create_tube_curve(smooth=True)`, `add_bevel` na placa do quepe e `transform_apply` nas platinas.
2. **Inspecionar os PNGs** (`conductor_preview_3q.png`, `conductor_preview_closeup.png`) e comparar com a referência: olhos visíveis abaixo da aba, eclipse inteiro acima do quepe, garra na mesa, alicate legível, sobretudo carvão com dobras visíveis.
3. **`src/scene3d.js` — nada foi alterado ainda.** Fazer:
   - `buildConductor()` (~l.763) e `update()` (~l.2004–2005): base em **`(-0.38, -0.40, -2.62)`** com **`scale.setScalar(1.18)`**, para a garra (Y local 0.35) cair em Y ≈ 0.01 na borda da mesa (`Z = -1.86`). Validar que ela não cobre os slots inimigos (moldura em `Z = -1.53`). Reduzir o balanço vertical (`± 0.044` → `± 0.01`), senão a garra atravessa/flutua sobre a mesa.
   - Atualizar o cálculo do olhar (`dzToPlayer`, l.~2088) com o novo Z base.
   - `conductorHead.position.y`: `2.02` → `1.94`; pitch base `0.06` → `0.0`.
   - `rightHand` repouso: `(-0.64, 0.62, 0.68)`; recalibrar os deltas do `triggerConductorPunch` (hoje partem de `-0.62, 0.44, 0.72`, com escala 1.18 e novo Z base).
   - `leftHand` repouso: `(0.76, 0.35, 0.62)` com oscilação mínima em Y (`± 0.006`) para continuar apoiada.
   - `cosmicSoulOrb.position.y`: `-0.12` → `0.06`.
   - **`applyConductorShadowMaterials()` (l.883–1008) — causa do preto chapado:**
     - Remover `gl_FragColor.rgb *= (0.62 - rimFade*0.22)` → usar `~(0.96 - rimFade*0.14)` + leve rim quente.
     - Remover o `roughness ≥ 0.86` forçado em todo o corpo.
     - Corpo opaco: `transparent = false`, `depthWrite = true`, sem o `alpha *=` no fragment (só `Ghost_ShadowShroud*` fica translúcido).
     - `BoneEye`: `toneMapped = false`.
     - `Eclipse_PaleCorona`: transparente, `depthWrite = false`, respeitando o vertex alpha (não forçar `opacity = 0.55`).
     - `Abyssal_FaceShadow`: `color 0x000000`, `roughness 1`.
     - `Forearm_GhostSmoke`: opacidade ~0.10–0.24.
     - Mudar `customProgramCacheKey` para `_v3`.
4. `npm test` + `npm run build`, atualizar `conductor_redesign_report.md` e pedir ao jogador `Ctrl+Shift+R` em `http://localhost:5173/` (dev server `task-370` ativo).

### 7.4. Observações
- A seção **6 está duplicada** neste arquivo (linhas ~320 e ~359) e precisa ser deduplicada.
- Restrições mantidas: preservar os nomes de nós (`Head_Root`, `CosmicHalo_Outer/Inner`, `RightHand_Root`, `LeftHand_Root`, `CosmicSoulOrb`, `Ghost_ShadowShroud*`); não tocar em `combat.js`, `data.js`, `train_cabin.py` e `train_corridor.py`.
