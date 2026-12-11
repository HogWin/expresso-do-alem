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
* **Conteúdo base (auditoria inicial):** 18 relíquias (`src/data.js`), 6 sigilos (`pressa`, `brasa`, `geada`, `dreno`, `eco`, `bastiao`), 5 chefes fixos (`PASSENGERS`), 5 modelos `.glb` em `public/models/props/` (~5,3 MB no total). *(Evoluído para 30 relíquias, 9 sigilos, mapa procedural e Bilheteiro reconstruído até `8c4c2f5`.)*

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
| **Pré-Fase 1** | Visual / Validação | ✅ Concluída | 04/12/2026 | `8c4c2f5` | Conferência visual e redesign final do Bilheteiro | Substituída e concluída pelo redesign 1:1 da Seção 7.3 |
| **Fase 1** | Bugs & Perf | ✅ Concluída | 03/12/2026 | `aecfbc1` | `combat.js`, `main.js`, `index.html`, `audio.js`, `assetLoader.js`, `scene3d.js` | `npm run build` OK (1.34s); corrigidos `buff`, `freezeTimer`, empate periódico, `importmap`, buffer de áudio, 404s e `disposeGroup` |
| **Fase 1B** | Hardening & Brechas | ✅ Concluída | 03/12/2026 | `aecfbc1` | `combat.js`, `main.js`, `blender_scripts/utils.py` | `npm run build` OK (1.16s); Órgão (`alreadySaturated`), Fisher-Yates no gelo, validação rigorosa do save, modal do cofre e anti-save-scumming |
| **Fase 2** | Arquitetura | ✅ Concluída | 03/12/2026 | `aecfbc1` | `main.js`, `storage.js`, `boardManager.js`, `inspectorUI.js` | `npm run build` OK (1.24s); `main.js` reduzido em 358 linhas (~15,5 KB) sem dependências circulares |
| **Fase 3** | Gameplay (Mapa) | ✅ Concluída | 03/12/2026 | `aecfbc1` | `mapGenerator.js`, `mapUI.js`, `storage.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.05s); 500 mapas testados (0 órfãos, 0 becos, 0 lojas duplas); save migrado `v1 → v2` |
| **Fase 4** | Gameplay (Eventos) | ✅ Concluída | 03/12/2026 | `aecfbc1` | `enemyGenerator.js`, `events.js`, `wagonModifiers.js`, `combat.js`, `mapGenerator.js`, `mapUI.js`, `storage.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.08s); 1.000 tabuleiros inimigos, 6 eventos sem repetição, 200 mapas com Elites e 4 modificadores verificados |
| **Fase 5** | Gameplay (Cartas) | ✅ Concluída | 03/12/2026 | `aecfbc1` | `data.js`, `combat.js`, `card2d.js`, `main.js` | `npm run build` OK (1.12s); 24 relíquias (`describe` dinâmico), `winObols: [1,1,2]`, 6 xilogravuras + lore, badges de risco e reticências em `wrapCardText` |
| **Fase 6** | Gameplay (Sinergias) | ✅ Concluída | 03/12/2026 | `aecfbc1` | `data.js`, `combat.js`, `card2d.js`, `events.js`, `enemyGenerator.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.15s); 6 sinergias de tag (`2`/`3+`), 3 cartas amaldiçoadas, 3 novos sigilos (`sobrecarga`, `espelho`, `sifao`) e barra `#synergy-bar` |
| **Fase 7** | Gameplay (Chefes) | ✅ Concluída | 03/12/2026 | `aecfbc1` | `data.js`, `combat.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.06s); 5 chefes com `bossMechanic`, `altBoard` (`buildBossEncounter`), gatilhos periódicos/reativos, Fase 2 única aos 50% HP e banner `#enemy-boss-mechanic` |
| **Fase 8** | Gameplay (Meta/Corredor) | ✅ Concluída | 03/12/2026 | `aecfbc1` | `metaStorage.js`, `storage.js`, `combat.js`, `main.js`, `index.html`, `style.css` | `npm run build` OK (1.57s); interações táticas do corredor (`door12`, `gramophone`, `clock`, `cabin_mirror`, `manifest`), `expresso_do_alem_meta_v1` isolado, 3 Kits Iniciais e Diário de Viagens |
| **Fase 9** | UX & Testes | ✅ Concluída | 03/12/2026 | `aecfbc1` | `combat.js`, `scene3d.js`, `main.js`, `index.html`, `style.css`, `package.json`, `tests/combat.test.js`, `tests/generators.test.js`, `tests/boardManager.test.js` | `npm test` OK (3 suites / 11 testes em 308ms) + `npm run build` OK (1.10s); Pausa Tática, Relatório Pós-Duelo com MVP e prévia dourada de adjacência 3D |
| **Redesign + 30 Cartas** | Bilheteiro & Catálogo | ✅ Concluída | 04/12/2026 | `8c4c2f5` | `conductor.py`, `conductor.glb`, `scene3d.js`, `data.js`, `card2d.js`, `main.js` | Bilheteiro 1:1 + 30 relíquias, Ressonância de Sigilo, `CARD_STORY_META`, `KEYWORD_GLOSSARY` e molduras por tag |
| **Base Animações** | GSAP + Rive (Cartas) | ✅ Concluída | 11/12/2026 | Working tree | `cardAnimations.js`, `riveCardManager.js`, `scene3d.js`, `public/animations/cards/manifest.json`, `docs/ANIMATION_PIPELINE.md`, `tests/cardAnimations.test.js` | Pipeline GSAP (ataque/impacto/entrada) + `@rive-app/canvas` (Canvas 2D lazy, 30/60fps, pausa na exploração) + checklist de 30 cartas; `npm test` e `npm run build` OK |
| **Fase 10** | Gráficos das Cartas | ✅ Concluída | 11/12/2026 | Working tree | `public/cards/manifest.json`, `public/cards/*.webp`, `card2d.js`, `scene3d.js`, `godModeUI.js`, `tests/card2d.test.js` | Loader assíncrono `.webp` (`512x512`), `oldTexture.dispose()` contra vazamento de VRAM, molduras Bronze/Prata/Ouro/Amaldiçoada + picotes ferroviários, `renderCardBackCanvas`, brilho 3D de Ressonância/Sinergia 3+ e God Mode (`G`) |
| **Auditoria Geral** | Polimento & Context7 | ✅ Concluída | 11/12/2026 | Working tree | `docs/AUDITORIA_E_POLIMENTOS.md`, `cardLiveVfx.js`, `riveCardManager.js`, `cardAnimations.js`, `scene3d.js`, `audio.js`, `main.js` | Executadas todas as prioridades Alta (`A1–A7`), Média (`M1–M8`), Baixa (`B1–B6`) e 4 correções de API via Context7 (`generateMipmaps = false`, `SRGBColorSpace`, `onInterrupt`, `shouldDisableRiveListeners`) |
| **Tabuleiro 5 Slots** | Proporção & Carga ⚖8 | ✅ Concluída | 11/12/2026 | Working tree | `data.js`, `boardManager.js`, `scene3d.js`, `enemyGenerator.js`, `main.js`, `docs/CATALOGO_CARTAS.md` | Conversão para 5 slots físicos maiores (todas as cartas 1-slot vertical com `weight: 1|2|3` e `MAX_BOARD_WEIGHT = 8`), câmera recalibrada, limpeza de textos antigos de 8 slots e refinamento narrativo dos nomes/lores |
| **VFX Vivos 30/30** | Animação 3D & 2D | ✅ Concluída | 11/12/2026 | Working tree | `cardLiveVfx.js`, `inspectorUI.js`, `card2d.js`, `public/cards/*.webp` (22/30), `docs/ANIMATION_PIPELINE.md`, `tests/cardAnimations.test.js` | **30/30 cartas** com animadores procedurais vivos na mesa 3D e no Inspetor 2D (clicável para testar ataque + áudio); **22/30 `.webp`** prontas (8 aguardando renovação de cota de imagem) + miniaturas `.webp` nos menus (`renderRelicThumbCanvas`) |
| **Áudio & Elites** | Feedback & Balanceamento | ✅ Concluída | 11/12/2026 | Working tree | `audio.js`, `enemyGenerator.js`, `main.js`, `tests/generators.test.js` | Assinaturas Web Audio por categoria/relíquia icônica + `playShield`/`playHeal`/`playHaste`/`playStatus`/`playSynergy`, banner de Ressonância no início do duelo e 6/6 arquétipos de Elite (*Oculto* e *Relíquia* adicionados) |
| **UI 3D Blender** | Interface Art Déco 1924 | ✅ Concluída | 11/12/2026 | Working tree | `scripts/render_ui_frames.py`, `scripts/render_ui_pills.py`, `public/ui/*.webp` (6 assets), `src/style.css`, `index.html` | Placas 3D em latão chanfrado, mogno e veludo renderizadas em Cycles (`encounter_frame`, `choice_plaque`, `dialogue_plaque`, `stash_tray`, `pill_tag`, `pill_btn`) aplicadas em 100% da interface (HUD, encontros, maleta, mapa, inspetor 2D, modal inicial, tooltip, combate e God Mode) |
| **Fase 11** | Mecânicas Posicionais | ✅ Concluída | 11/12/2026 | Working tree | `data.js`, `combat.js`, `card2d.js`, `scene3d.js`, `main.js`, `tests/combat.test.js` | `edgeBonus` (`lamina_latao`), `centerBonus` (`diario_maquinista`), `burnDetonate` (`caldeira_instavel`), `shieldConvert` (`bau_acorrentado`), `notchScaling` (`pacto_maquinista` + `missingNotches`), badges `[Borda]/[Centro]/[Adjacência]/[Detonação]/[Conversão]/[Furos]`, prévia 3D Borda/Centro e 3 novos testes determinísticos |
| **Fase 12** | Raridade & Balanceamento | ✅ Concluída | 11/12/2026 | Working tree | `data.js`, `combat.js`, `enemyGenerator.js`, `storage.js`, `main.js`, `card2d.js`, `inspectorUI.js`, `tests/combat.test.js`, `tests/generators.test.js` | `RARITIES`/`getRelicRarity` separado de `tier`, loja ponderada por Vagão (`rollWeightedShopRelics`) com proteção contra azar, `seenUniqueRelics` persistido no save, piso global `MIN_COOLDOWN = 0.9s` e curva de raridade nos inimigos |
| **Fase 13** | História & Compêndio | ✅ Concluída | 11/12/2026 | Working tree | `data.js`, `events.js`, `metaStorage.js`, `compendiumUI.js`, `main.js`, `style.css`, `tests/generators.test.js` | `passengerLink`/`storyFragment` + `getBossReactiveQuote`, `cardsWonWith` em `metaStorage.js`, novo módulo desacoplado `src/compendiumUI.js` (galeria clicável no Diário abrindo o Inspetor 2D vivo) e 2 novos eventos (`confessionario_cinzas`, `colecionador_1924`) |
| **Fase 14** | Feedback 3D & Simulação | ⬜ Pendente | — | — | `scene3d.js`, `audio.js`, `main.js`, `tests/balance.test.js` | VFX 3D + áudio para fusão/Sigilo/Ressonância/Execução e simulação determinística (Mulberry32) dos Vagões 1..5 |
| **Fase 15** | Produção & Resiliência | ⬜ Pendente | — | — | `index.html`, `style.css`, `main.js`, `scene3d.js`, `audio.js`, `storage.js`, `metaStorage.js`, `settingsUI.js`, `scripts/build-models.mjs`, `README.md` | Loading screen + Draco nos `.glb`, Configurações (`settingsUI.js`), `visibilitychange`/`webglcontextlost`, responsividade 1366×768, tutorial da 1ª viagem, backup JSON e limpeza de caminhos absolutos |


## 6. Relatório Técnico Consolidado (Estado Pós-Fases 1 a 9)

### 6.1. Estado Atual do Repositório *(Atualizado em 11/12/2026)*
* **Build & Testes:** `npm run build` (**Vite 6.4.6**, 34 módulos, ~2.2s, zero erros) e `npm test` (**Vitest 5.1.2**, **5 suítes / 23 testes passando** em ~300ms).
* **Catálogo de Conteúdo:** **30 relíquias** (27 normais + **3 amaldiçoadas**), tabuleiro de **5 slots físicos** com limite de **Carga ⚖8**, **9 sigilos**, **6 sinergias de arquétipo (`TAG_SYNERGIES`)**, **6/6 arquétipos de Elite**, **6 eventos narrativos**, **4 modificadores de vagão**, **5 chefes com mecânica exclusiva + Fase 2 + formação alternativa (`altBoard`)** e **3 kits iniciais desbloqueáveis**.
* **Visual, Animações & Áudio:** **30/30 animadores vivos** em `src/cardLiveVfx.js` (ativos na mesa 3D e no Inspetor 2D clicável) + GSAP 3D + runtime Rive (`.riv`), **22/30 ilustrações `.webp`** em `public/cards/` (8 aguardando cota de imagem), **6 placas 3D de UI** renderizadas no Blender 4.3.2 em `public/ui/` cobrindo 100% da interface, e motor Web Audio procedural com assinaturas por categoria/relíquia.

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

## 7. Redesign do Bilheteiro (Retomado e Concluído em 04/12)

### 7.1. Contexto
O jogador enviou um print do jogo e uma arte conceitual de referência. No jogo, o Bilheteiro aparecia **preto chapado**, pequeno e distante (atrás do banco vermelho, `z = -2.78`), com um **ponto branco no quepe parecendo um terceiro olho**, **mãos flutuando no ar** e um **anel branco de arame** atrás do quepe. A referência mostra um condutor curvado sobre a mesa, com sobretudo cinza-carvão envelhecido, rosto cadavérico com boca/olheiras pretas e dois olhos brancos minúsculos, alicate enferrujado na mão direita, garra esquerda apoiada na mesa e um eclipse negro com engrenagens no alto à direita.

### 7.2. O que já foi feito
- `blender_scripts/utils.py`: `"Eye_Pinpoint"` adicionado a `PRESERVED_PREFIXES` (os olhos não são mais fundidos nos lotes de malha).
- **1ª passada** do `conductor.py` exportada e renderizada (Blender 4.3.2, Cycles CPU). Problemas vistos nos renders:
  - Albedo do sobretudo claro demais (bege/marrom em vez de carvão).
  - Placa do quepe parecia um "cachorro-quente" (tubo cilíndrico).
  - Anéis do eclipse como canos cinzas de plástico; eclipse escondido atrás do quepe.
  - Ombros/mangas com emenda visível; alicate ilegível; olhos grandes demais.
- **2ª passada intermediária do `conductor.py`** *(superada pela reconstrução final 1:1 concluída na Seção 7.3 em 04/12)*:
  - Sobretudo carvão (`0.025`), gola alta 3D, platinas curvas, mangas que começam dentro do ombro (sem emenda).
  - Placa do quepe retangular e plana; quepe mais compacto.
  - Olhos minúsculos (raio ~0.010) com `emission_strength = 6.5`.
  - Eclipse mais alto/à direita (`CosmicHalo_Outer/Inner` em `(0.28, 0.54, -0.58/-0.52)`), disco de acreção esfumaçado por vertex-alpha (`Eclipse_SmokyDisk`) no lugar dos toros.
  - Alicate diagonal reconstruído em coordenadas locais limpas.
  - **Novas posições de repouso:** `Head_Root (-0.03, 1.94, 0.44)`, `RightHand_Root (-0.64, 0.62, 0.68)`, `LeftHand_Root (0.76, 0.35, 0.62)`, `CosmicSoulOrb (-0.04, 0.06, 0.15)` (local à mão esquerda).
  - Foi removida a fumaça fantasma do antebraço (`RHand/LHand_GhostWisp`), e `create_spectral_coat_vortex` mudou de assinatura (sem `void_mat`).

### 7.3. Etapas Concluídas na Retomada e Refinamento Final (04/12)
1. **Reconstrução anatômica 1:1 do Bilheteiro (`blender_scripts/props/conductor.py` → `conductor.glb`):**
   - Modelo reconstruído em escala métrica da cabine com sobretudo longo até `y = -0.82`, ombros contínuos sem emenda, lapelas, 6 botões de latão, bolso e corrente de relógio.
   - Rosto em cinza-carvão escuro (`Conductor_DarkCharcoalFace`: `(0.015, 0.014, 0.018)`, `roughness = 0.95`), olhos branco-marfim emissivos (`Eye_IrisCore_L/R`) visíveis sob a aba do quepe, alicate metálico encaixado na palma fechada direita e garra esquerda apoiada sobre o mogno.
   - Eclipse centralizado exatamente em `X = 0.0` (`CosmicHalo_Outer/Inner` em `(0.0, 0.21, -0.32)`, escala `0.85x`) e conjunto cabeça/quepe escalado em `1.23x` sob `Head_SculptScaleGrp`.
2. **Alinhamento de câmera e altura na cabine (`src/scene3d.js`):**
   - `this.conductor` posicionado em `(-0.42, 0.028, -2.84)` com escala `1.64x` (olhos na mesma altura do jogador em primeira pessoa `fpPos.y = 2.22`), luz dedicada no box (`conductorBoothLight`) e névoa restrita atrás dos ombros.
3. **Primeiro pacote de atualização das cartas (04/12):**
   - Catálogo ampliado para **30 relíquias** (+*Cinzeiro de Prata*, *Diário de Bordo*, *Sinete do Condutor*), mecânicas `cleanseSelf`, `executeBonusPct` e **Ressonância de Sigilo** (`+2 Poder inicial`), `CARD_STORY_META`, `KEYWORD_GLOSSARY`, molduras/tintas por tag em `card2d.js` e sussurros narrativos em `main.js`.
   - `npm test`: **3 suítes / 12 testes passando**; `npm run build`: **22 módulos, zero erros**.

---

## 8. Roadmap — Grande Atualização do Sistema & Gráficos das Cartas (Fases 10 a 15)

Este roadmap organiza a evolução completa das cartas do *Expresso do Além* em ordem lógica de arquitetura — **gráficos e pipeline de texturas → mecânicas posicionais e palavras-chave → raridade, economia e piso de cooldown → história e compêndio modular → feedback tátil 3D/áudio e simulação determinística**.

> **Regra de execução (fluxo em 2 etapas):** Antes de cada fase, crie um checkpoint no Git (`git commit` + `git tag pre-fase-X`), peça o **plano técnico primeiro** e só aprove a edição após validar os arquivos que serão tocados. Ao final, rode `npm test` + `npm run build` e atualize a Seção 5.

| Fase | Foco | Arquivos Principais | Entregáveis |
| :--- | :--- | :--- | :--- |
| **Fase 10** | **Gráficos, Ilustrações e Identidade Visual das Cartas** | `public/cards/*.webp`, `src/card2d.js`, `src/scene3d.js` | Loader assíncrono `.webp` (`512x512`), `oldTexture.dispose()` contra vazamento de VRAM, molduras por estado, `renderCardBackCanvas` e brilho 3D |
| **Fase 11** | **Mecânicas Posicionais, Palavras-Chave e Clareza Tática** | `src/data.js`, `src/combat.js`, `src/card2d.js`, `src/scene3d.js`, `tests/combat.test.js` | `edgeBonus`, `centerBonus`, `burnDetonate`/`shieldConvert`, `notchScaling` (`missingNotches`), badges curtos e prévia dourada Borda/Centro 3D |
| **Fase 12** | **Raridades, Economia, Curva de Loja e Piso de Cooldown** | `src/data.js`, `src/combat.js`, `src/enemyGenerator.js`, `src/storage.js`, `src/main.js`, `src/card2d.js`, `src/inspectorUI.js` | `rarity` separado de `tier`, ponderação por Vagão 1..5, `seenUniqueRelics` no save, proteção contra azar e piso de cooldown `>= 0.9s` |
| **Fase 13** | **História, Memórias de 1924 e Compêndio Ilustrado** | `src/data.js`, `src/events.js`, `src/metaStorage.js`, `src/compendiumUI.js`, `src/main.js`, `src/inspectorUI.js` | `passengerLink`/`storyFragment`, falas reativas em duelo, `cardsWonWith`, novo módulo `compendiumUI.js` e +2 eventos de cartas |
| **Fase 14** | **Feedback Tátil 3D/Áudio e Simulação Determinística** | `src/scene3d.js`, `src/audio.js`, `src/main.js`, `tests/balance.test.js` | VFX 3D + áudio para fusão/Sigilo/Ressonância/Execução e suíte `balance.test.js` (Mulberry32) calibrando os Vagões 1..5 |
| **Fase 15** | **Polimento de Produção, Resiliência e Onboarding** | `index.html`, `src/assetLoader.js`, `src/settingsUI.js`, `src/main.js`, `src/scene3d.js`, `src/audio.js`, `src/storage.js`, `src/metaStorage.js`, `src/style.css`, `scripts/build-models.mjs`, `README.md` | Loading screen + Draco nos `.glb`, Configurações (`settingsUI.js`), `visibilitychange`/`webglcontextlost`, responsividade 1366×768, tutorial da 1ª viagem, backup JSON e limpeza de caminhos absolutos |

---

### Fase 10 — Gráficos, Ilustrações e Identidade Visual das Cartas

**Objetivo:** Elevar as cartas para peças visuais memoráveis no estilo *Inscryption* / anos 1920, com pipeline assíncrono leve (`.webp`) e gerenciamento seguro de memória WebGL.

* **Arquivos:** `public/cards/*.webp`, `src/card2d.js`, `src/scene3d.js`.
* **Especificação Técnica:**
  * **Loader assíncrono (`src/card2d.js`):** carregar artes dedicadas em formato **`.webp` (`512×512`)** com cache em memória e callback de notificação ao concluir, usando `drawRelicWoodcutArt` como fallback imediato enquanto a imagem carrega (ou caso o arquivo ainda não exista).
  * **Molduras, Texturas & Verso (`src/card2d.js`):** texturas procedurais de pergaminho envelhecido distintas por estado (`Bronze`, `Prata`, `Ouro` e `Amaldiçoada` com bordas rasgadas/queimadas), marcas de picote ferroviário e função **`renderCardBackCanvas`** (*"Expresso do Além — 1924"*) para cartas ocultas/eventos.
  * **Placas 3D sem vazamento de VRAM (`src/scene3d.js`):** ao re-renderizar placas 3D após o carregamento assíncrono de uma arte, garantir **`oldTexture.dispose()`** antes de substituir a textura no material; adicionar brilho sutil na borda da carta 3D para cartas com **Ressonância de Sigilo** ou **Sinergia 3+**.

> **Prompt para o Antigravity (Fase 10):**
```markdown
Vamos executar a Fase 10 do Expresso do Além: Gráficos, Ilustrações e Identidade Visual das Cartas.

Fluxo obrigatório em 2 etapas:
1. Primeiro, apresente apenas o plano técnico detalhando as alterações em `src/card2d.js`, `src/scene3d.js` e `public/cards/`. Aguarde minha aprovação antes de editar.
2. Após aprovação, implemente:
   - Em `src/card2d.js`: loader assíncrono de artes `public/cards/<id>.webp` (512x512) com cache em memória, callback de atualização e fallback imediato para `drawRelicWoodcutArt`; molduras e texturas distintas para Bronze, Prata, Ouro e Amaldiçoada (bordas rasgadas/queimadas), marcas de picote ferroviário e `renderCardBackCanvas` ("Expresso do Além — 1924").
   - Em `src/scene3d.js`: re-renderização de placas 3D quando a arte carregar chamando obrigatoriamente `oldTexture.dispose()` antes da troca (sem vazamento de VRAM), além de brilho sutil na borda para Ressonância de Sigilo ou Sinergia 3+.
   - Gere as primeiras artes `.webp` (512x512) em `public/cards/`.
3. Ao final, rode `npm test` e `npm run build` e confirme que não há erros.
```

---

### Fase 11 — Mecânicas Posicionais, Palavras-Chave e Clareza Tática

**Objetivo:** Consolidar toda a profundidade mecânica das cartas (posicionamento, conversão elemental e interação com o Bilhete) **antes** de calibrar raridades e economia.

* **Arquivos:** `src/data.js`, `src/combat.js`, `src/card2d.js`, `src/scene3d.js`, `tests/combat.test.js`.
* **Especificação Técnica:**
  * **Novos gatilhos no `CombatEngine` (`src/combat.js`):**
    * `edgeBonus`: bônus quando a carta está nos slots extremos (`0` ou `8 - size`).
    * `centerBonus`: bônus quando cercada por vizinhos em ambos os lados (`left && right`).
    * `burnDetonate` / `shieldConvert`: conversão de excesso de Chama ou Escudo em impacto/cura.
    * `notchScaling`: poder extra conforme marcas perdidas no Bilhete de Passagem, recebendo **`missingNotches`** no construtor do `CombatEngine`.
  * **Clareza na carta 2D (`src/card2d.js`, `src/data.js`):** padronizar badges curtos (`[Borda]`, `[Centro]`, `[Adjacência]`, `[Execução]`, `[Custo]`).
  * **Prévia 3D (`src/scene3d.js`):** estender a prévia dourada de adjacência ao arrastar cartas para destacar também slots de **Borda** e **Centro** quando a carta possuir gatilho posicional.
  * **Testes (`tests/combat.test.js`):** cobrir todos os novos gatilhos posicionais, conversão e `notchScaling`.

> **Prompt para o Antigravity (Fase 11):**
```markdown
Vamos executar a Fase 11 do Expresso do Além: Mecânicas Posicionais, Palavras-Chave e Clareza Tática.

Fluxo obrigatório em 2 etapas:
1. Primeiro, apresente o plano técnico listando exatamente o que será alterado em `src/data.js`, `src/combat.js`, `src/card2d.js`, `src/scene3d.js` e `tests/combat.test.js`. Aguarde aprovação.
2. Após aprovação, implemente:
   - Em `src/combat.js`: `edgeBonus` (slots `0` ou `8 - size`), `centerBonus` (`left && right`), `burnDetonate` / `shieldConvert` e `notchScaling` (aceitando `missingNotches` no construtor de `CombatEngine`).
   - Em `src/data.js` e `src/card2d.js`: padronização dos badges curtos (`[Borda]`, `[Centro]`, `[Adjacência]`, `[Execução]`, `[Custo]`) e descrições objetivas.
   - Em `src/scene3d.js`: estender a prévia dourada ao arrastar para destacar slots válidos de Borda/Centro em cartas posicionais.
   - Em `tests/combat.test.js`: adicionar testes determinísticos cobrindo os novos gatilhos.
3. Ao final, rode `npm test` e `npm run build`.
```

---

### Fase 12 — Raridades, Economia, Curva de Loja e Piso de Cooldown

**Objetivo:** Com todas as mecânicas fechadas na Fase 11, estruturar a **raridade de obtenção**, proteger contra duplicatas/loops infinitos e equilibrar a curva do Vagão 1 ao 5.

* **Arquivos:** `src/data.js`, `src/combat.js`, `src/enemyGenerator.js`, `src/storage.js`, `src/main.js`, `src/card2d.js`, `src/inspectorUI.js`.
* **Especificação Técnica:**
  * **Separação `rarity` × `tier` (`src/data.js`, `src/card2d.js`, `src/inspectorUI.js`):** adicionar `rarity` (`'common' | 'uncommon' | 'rare' | 'unique' | 'cursed'`) distinto do `tier` de fusão (`Bronze/Prata/Ouro`), exibindo rótulo e cor no Inspetor 2D e na loja.
  * **Ofertas ponderadas e proteção contra azar (`src/main.js`):** ponderar loja e recompensas por `rarity` conforme o Vagão (`1..5`), sem itens repetidos na mesma vitrine e garantindo opção ofensiva ou de sustentação compatível.
  * **Persistência de Únicas (`src/storage.js`):** persistir **`seenUniqueRelics: string[]`** no save da run para que relíquias `'unique'` (máximo 1 por run) nunca se repitam mesmo após `F5`.
  * **Piso global de Cooldown (`src/combat.js`):** impor **`>= 0.9s`** de cooldown efetivo mínimo no `CombatEngine` para impedir loops infinitos de Pressa/Recarga.
  * **Curva Inimiga (`src/enemyGenerator.js`):** ajustar orçamento e seleção de peças inimigas para acompanhar a nova curva de raridade.

> **Prompt para o Antigravity (Fase 12):**
```markdown
Vamos executar a Fase 12 do Expresso do Além: Raridades, Economia, Curva de Loja e Piso de Cooldown.

Fluxo obrigatório em 2 etapas:
1. Primeiro, apresente o plano técnico detalhando mudanças em `src/data.js`, `src/combat.js`, `src/enemyGenerator.js`, `src/storage.js`, `src/main.js`, `src/card2d.js` e `src/inspectorUI.js`. Aguarde aprovação.
2. Após aprovação, implemente:
   - `rarity` (`'common' | 'uncommon' | 'rare' | 'unique' | 'cursed'`) separado do `tier` (`Bronze/Prata/Ouro`), exibido com cor/rótulo em `card2d.js`, `inspectorUI.js` e loja (`main.js`).
   - Ponderação de ofertas por Vagão (1..5) sem duplicatas na vitrine e proteção contra azar (garantir opção ofensiva ou de sustentação).
   - Persistência de `seenUniqueRelics: string[]` em `src/storage.js` (mantendo compatibilidade com saves existentes) para bloquear repetição de `'unique'` na mesma run mesmo após F5.
   - Piso global de cooldown efetivo (`>= 0.9s`) no `CombatEngine` (`src/combat.js`) e ajuste de curva em `src/enemyGenerator.js`.
3. Ao final, rode `npm test` e `npm run build`.
```

---

### Fase 13 — História, Memórias de 1924 e Compêndio Ilustrado

**Objetivo:** Transformar as cartas no fio condutor narrativo do trem e extrair uma UI modular para o Compêndio sem voltar a inflar `src/main.js`.

* **Arquivos:** `src/data.js`, `src/events.js`, `src/metaStorage.js`, `src/compendiumUI.js` *(novo módulo)*, `src/main.js`, `src/inspectorUI.js`.
* **Especificação Técnica:**
  * **Vínculo com Passageiros e 1924 (`src/data.js`, `src/main.js`):** adicionar `passengerLink` e `storyFragment` em `CARD_STORY_META`; disparar falas reativas exclusivas dos chefes e do Bilheteiro ao iniciar duelo carregando uma relíquia ligada à história deles.
  * **Meta-progressão (`src/metaStorage.js`):** expandir `expresso_do_alem_meta_v1` com **`cardsWonWith: string[]`** registrando todas as cartas levadas até a vitória no Vagão 5.
  * **Novo módulo `src/compendiumUI.js`:** seguir o mesmo padrão desacoplado de `mapUI.js` e `inspectorUI.js` (sem dependências circulares) para renderizar a galeria clicável do Diário de Viagens (abrindo qualquer carta no Inspetor 2D) sem inchar `src/main.js`.
  * **Eventos narrativos (`src/events.js`):** adicionar 2 novos eventos interagindo diretamente com cartas amaldiçoadas ou raras.

> **Prompt para o Antigravity (Fase 13):**
```markdown
Vamos executar a Fase 13 do Expresso do Além: História, Memórias de 1924 e Compêndio Ilustrado.

Fluxo obrigatório em 2 etapas:
1. Primeiro, apresente o plano técnico detalhando `src/compendiumUI.js` (novo módulo desacoplado) e as alterações em `src/data.js`, `src/events.js`, `src/metaStorage.js`, `src/main.js` e `src/inspectorUI.js`. Aguarde aprovação.
2. Após aprovação, implemente:
   - `passengerLink` e `storyFragment` em `CARD_STORY_META` (`src/data.js`) + falas reativas exclusivas em `src/main.js` ao enfrentar um chefe portando uma relíquia ligada a ele.
   - `cardsWonWith: string[]` em `src/metaStorage.js` (`expresso_do_alem_meta_v1`).
   - Extração do módulo `src/compendiumUI.js` (padrão `mapUI.js`/`inspectorUI.js`, sem dependências circulares) para renderizar o Compêndio Ilustrado clicável integrado ao Inspetor 2D.
   - 2 novos eventos em `src/events.js` interagindo com cartas amaldiçoadas/raras.
3. Ao final, rode `npm test` e `npm run build`.
```

---

### Fase 14 — Feedback Tátil 3D/Áudio e Simulação Determinística de Balanceamento

**Objetivo:** Dar impacto físico/sonoro às interações de cartas e validar matematicamente toda a curva do jogo com simulações determinísticas reproduzíveis.

* **Arquivos:** `src/scene3d.js`, `src/audio.js`, `src/main.js`, `tests/balance.test.js` *(novo)*.
* **Especificação Técnica:**
  * **VFX 3D e Áudio Procedural (`src/scene3d.js`, `src/audio.js`, `src/main.js`):** partículas e pulso luminoso ao **fundir cartas** (`Bronze → Prata → Ouro`), carimbo/faísca ao **gravar Sigilo**, aura na ativação de **Ressonância** e destaque de impacto em golpes de **Execução**, acompanhados de síntese Web Audio dedicada.
  * **Simulação Determinística (`tests/balance.test.js`):** usar **PRNG determinístico com semente fixa (Mulberry32)** para simular duelos completos no `CombatEngine` entre os **6 arquétipos** (*Tempo*, *Chama*, *Miasma*, *Armadura*, *Oculto*, *Relíquia*) e os encontros dos Vagões `1..5`, detectando outliers de DPS, vitórias triviais ou loops infinitos e calibrando os números finais de `src/data.js`.

> **Prompt para o Antigravity (Fase 14):**
```markdown
Vamos executar a Fase 14 do Expresso do Além: Feedback Tátil 3D/Áudio e Simulação Determinística de Balanceamento.

Fluxo obrigatório em 2 etapas:
1. Primeiro, apresente o plano técnico para `src/scene3d.js`, `src/audio.js`, `src/main.js` e `tests/balance.test.js`. Aguarde aprovação.
2. Após aprovação, implemente:
   - VFX 3D em `src/scene3d.js` e sons procedurais em `src/audio.js` para fusão de raridade (`Bronze → Prata → Ouro`), gravação de Sigilo, ativação de Ressonância e golpe de Execução.
   - Novo arquivo `tests/balance.test.js` usando PRNG determinístico Mulberry32 (semente fixa) para simular os 6 arquétipos contra encontros dos Vagões 1..5, validando ausência de loops infinitos, DPS fora da curva ou vitórias triviais, e calibrando eventuais ajustes em `src/data.js`.
3. Ao final, rode `npm test` e `npm run build` e atualize as Seções 5 e 6 do arquivo caixa preta.
```

---

### Fase 15 — Polimento de Produção, Resiliência e Onboarding

**Objetivo:** Fechar todas as lacunas operacionais de carregamento, configurações, estabilidade no navegador, tutorial da primeira viagem, proteção de save e higiene de repositório para distribuição em produção.

* **Arquivos:** `index.html`, `src/assetLoader.js`, `src/settingsUI.js` *(novo módulo)*, `src/main.js`, `src/scene3d.js`, `src/audio.js`, `src/storage.js`, `src/metaStorage.js`, `src/style.css`, `scripts/build-models.mjs`, `README.md`, `blender_scripts/`.
* **Especificação Técnica:**
  * **Tela de Carregamento & Compressão Draco (`index.html`, `src/assetLoader.js`, `src/scene3d.js`, `scripts/build-models.mjs`):**
    * Overlay de carregamento Art Déco com barra de progresso real (`THREE.LoadingManager` / progresso de `.glb` + pré-cache essencial), evitando tela vazia ou cabine montando aos pedaços.
    * Suporte a `DRACOLoader` em `src/assetLoader.js` e exportação/otimização dos `.glb` com compressão Draco para reduzir o peso inicial (~5,3 MB).
  * **Menu de Configurações (`src/settingsUI.js` *novo módulo*, `src/audio.js`, `src/scene3d.js`):**
    * Painel acessível via botão `⚙` ou tecla `Esc`, persistido em `localStorage` (`expresso_do_alem_settings_v1`):
      * Volumes separados (**Geral**, **Efeitos**, **Ambiente/Trilhos**) + botão de **Mudo** rápido.
      * **Qualidade Gráfica** (`Baixa` / `Média` / `Alta` — ajustando `pixelRatio`, sombras e densidade de partículas).
      * Acessibilidade: opção para **reduzir tremor de tela** (`triggerImpactShake`).
  * **Resiliência do Navegador & Responsividade (`src/main.js`, `src/scene3d.js`, `src/style.css`):**
    * Listener `visibilitychange`: pausar automaticamente o combate e silenciar/atenuar o áudio ambiente ao trocar de aba ou minimizar, evitando saltos de `dt`.
    * Listeners `webglcontextlost` e `webglcontextrestored` no canvas 3D com aviso amigável e recuperação segura.
    * Revisão de layout responsivo em resoluções menores (ex.: `1366×768`) para evitar sobreposição entre HUD, barra de sinergias, maleta e slots 3D.
  * **Onboarding / Tutorial Curto (`src/metaStorage.js`, `src/main.js`):**
    * Fluxo opcional de 3 a 4 balões contextuais do Bilheteiro apenas na primeira viagem (arrastar/posicionar peças, fundir duplicatas, ler sinergias/adjacência e pausar com `Espaço`), com botão **Pular** e flag `tutorialCompleted` em `expresso_do_alem_meta_v1`.
  * **Proteção de Save & Backup JSON (`src/storage.js`, `src/metaStorage.js`, `src/settingsUI.js`):**
    * Blindar todas as leituras/escritas de `localStorage` com `try/catch` (modo anônimo / cota cheia).
    * Botões de **Exportar / Importar Save (JSON)** dentro das Configurações para migrar progresso entre dispositivos.
  * **Higiene de Repositório (`README.md`, `scripts/build-models.mjs`, `blender_scripts/`):**
    * Remover caminhos absolutos locais (`D:\Felipe`) e consolidar helpers duplicados nos scripts Blender listados na Seção 2.

> **Prompt para o Antigravity (Fase 15):**
```markdown
Vamos executar a Fase 15 do Expresso do Além: Polimento de Produção, Resiliência e Onboarding.

Fluxo obrigatório em 2 etapas:
1. Primeiro, apresente apenas o plano técnico detalhando o novo módulo `src/settingsUI.js` e as alterações em `index.html`, `src/assetLoader.js`, `src/main.js`, `src/scene3d.js`, `src/audio.js`, `src/storage.js`, `src/metaStorage.js`, `src/style.css`, `scripts/build-models.mjs`, `README.md` e `blender_scripts/`. Aguarde minha aprovação antes de editar.
2. Após aprovação, implemente:
   - Overlay de carregamento Art Déco com progresso real (`THREE.LoadingManager`) e `DRACOLoader` em `src/assetLoader.js` (com compressão Draco nos `.glb`).
   - Novo módulo `src/settingsUI.js` (`⚙` / `Esc`) persistido em `expresso_do_alem_settings_v1` (volumes Geral/Efeitos/Ambiente + Mudo, Qualidade Gráfica Baixa/Média/Alta e opção de reduzir tremor de tela).
   - Resiliência (`visibilitychange` pausando combate/áudio; `webglcontextlost`/`webglcontextrestored` no canvas 3D) e responsividade em `1366x768`.
   - Tutorial curto de 3–4 balões do Bilheteiro na 1ª viagem com botão Pular e `tutorialCompleted` em `expresso_do_alem_meta_v1`.
   - `try/catch` em todo acesso ao `localStorage` e botões Exportar/Importar Save (JSON) nas Configurações.
   - Limpeza de caminhos absolutos (`D:\Felipe`) em `README.md`/`scripts/build-models.mjs` e consolidação de helpers duplicados em `blender_scripts/`.
3. Ao final, rode `npm test` e `npm run build` e atualize as Seções 5 e 6 do arquivo caixa preta.
```
