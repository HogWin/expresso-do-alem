# Pendência: mapa aleatório, cartas e eventos

## Pedido original do usuário
> "ótimo agora crie um planejamento para implementarmos quanto a mecanica do jogo em geral, preciso que você faça um "Mapa" mostrando os proximos passos do jogador, ele deve ser randomico, assim como no inscriptyon onde você tem um mapa e pode seguir alguns caminhos e algumas escolhas de que fases prosseguir, monte um planejamento para melhorias quanto as cartas e dinamicas de eventuais eventos que possam vir a surgir"

## Onde parou
O pedido foi interrompido **na fase de análise, antes de escrever o planejamento**. Nenhum código foi alterado por este pedido. O próximo passo é escrever o documento de planejamento a partir do que foi levantado abaixo.

## O que já foi levantado (estado atual do jogo)

### Progressão atual (linear, fixa) — [main.js](../src/main.js)
- `startNewRun()` (linha ~814): começa no vagão 1 com 10 Óbolos, 4 marcas no bilhete, 135 de Essência e 3 relíquias iniciais na mesa. Depois chama `presentStarterKitChoice()` (escolha de 1 entre 3 relíquias de 2 slots).
- `enterHour(hourNum)` (linha ~1481): cada vagão tem **3 paradas fixas**:
  1. **Parada 1:** escolha entre Mercador (`openMerchant`), Achados & Perdidos (relíquia aleatória + 3 ◈) ou Chá da Meia-Noite (+30 de Essência máxima e +5 ◈).
  2. **Parada 2 (Rituais):** Altar de Sigilos (`openSigilAltar`), Polidor de Latão (`openUpgradeForge`) ou Pacto do Bilhete (perde 1 marca e ganha relíquia de 3 slots Prata + 7 ◈).
  3. **Parada 3:** duelo (`prepareDuel`) contra o passageiro do vagão.
- São **5 vagões** e cada um tem um chefe fixo (`PASSENGERS` em [data.js](../src/data.js)): Dama do Véu → Relojoeiro Cego → Barão das Cinzas → Prima-Dona Espectral → O Bilheteiro.
- O estado é salvo em `localStorage` (`expresso_do_alem_save_v1`), com as fases `title | starter | choice | shop | altar | forge | duel_prep | combat | gameover`.

### Conteúdo atual — [data.js](../src/data.js)
- **18 relíquias:** 7 de 1 slot, 6 de 2 slots e 5 de 3 slots. Tags: Tempo, Chama, Miasma, Oculto, Armadura, Relíquia. Raridades Bronze → Prata → Ouro (fusão automática de cópias iguais).
- **6 sigilos:** pressa, brasa, geada, dreno, eco, bastiao.
- **5 passageiros**, cada um com tabuleiro fixo e sem variação entre partidas.

### Motor de combate — [combat.js](../src/combat.js)
- *Cooldown* em tempo real, adjacência (vizinhos esquerda/direita), *multicast*, Pressa, Congelamento, Chama (decai 1 por pulso), Miasma (ignora Escudo), Escudo e efeitos de sigilo.
- A Névoa da Meia-Noite começa aos 24s e causa dano crescente aos dois lados para evitar empates.
- Efeitos passivos reativos: `growOnAdj`, `selfChargeOnAny` e `growOnStatus`.

### Limitações observadas (insumos para o planejamento)
- Não existe mapa: o caminho é sempre o mesmo e cada parada mostra sempre as mesmas 3 opções.
- Os chefes e os tabuleiros inimigos são sempre iguais, o que deixa pouca variedade entre partidas.
- Não há combates comuns/elite entre os chefes, nem eventos narrativos com risco e recompensa.
- Algumas tags têm poucas cartas (ex.: "Relíquia" só tem a Sineta) e não há cartas com custo ou desvantagem.

## O que o planejamento ainda precisa cobrir
1. **Mapa aleatório estilo Inscryption**
   - Geração procedural por vagão: grafo em camadas (ex.: 5–7 linhas de nós, 2–4 nós por linha) com caminhos que se cruzam e semente salva no save.
   - Tipos de nó: Duelo comum, Duelo de Elite, Mercador, Altar de Sigilos, Forja, Evento misterioso, Descanso (Vagão-Restaurante), Tesouro e Chefe no fim.
   - Regras de distribuição: nada de dois mercadores seguidos, elite só a partir da metade do vagão, pelo menos 1 descanso antes do chefe etc.
   - Apresentação: mapa 2D desenhado como um "itinerário/manifesto" de papel envelhecido sobre a mesa (ou em canvas na UI), com o trajeto já percorrido picotado.
   - Integração: substituir `enterHour()` por `enterMapNode(node)`, adicionar a fase `map` e salvar/restaurar o mapa.
2. **Melhorias de cartas**
   - Novas relíquias para equilibrar as tags, cartas com custo ou desvantagem (ex.: perder Essência ao ativar), cartas amaldiçoadas vindas de pactos e novos sigilos.
   - Raridade de oferta por profundidade do vagão e tabuleiros inimigos montados de forma procedural a partir de um "orçamento" de poder.
3. **Eventos dinâmicos**
   - Eventos narrativos com escolhas de risco e recompensa (ex.: passageiro perdido, bilhete falsificado, vagão às escuras, troca com o Bilheteiro).
   - Modificadores de vagão aleatórios (ex.: neblina densa, trilhos congelados, vagão em chamas) que mudam regras do combate.
   - Possível ligação com o bioma externo já existente (`setWagonBiome` em [scene3d.js](../src/scene3d.js)).
4. **Ordem de implementação sugerida** (a detalhar): gerador de mapa e UI → tipos de nó reaproveitando telas existentes → duelos comuns/elite procedurais → eventos → novas cartas e balanceamento.

## Outras observações deste ciclo de trabalho
- O Blender portátil 4.3.2 está em `D:\Felipe\blender-4.3.2-windows-x64\` (usado por `npm run build:models`).
- O script de render de conferência do Bilheteiro está fora do repositório: `C:\Users\Aluno\.gemini\antigravity\brain\0ccaf2a0-d2b5-41c2-9bdf-8ef094ae9d19\scratch\render_cosmic_check.py`.
- O visual "sombra / lembrança esquecida" do Bilheteiro foi conferido **só nos renders do Blender**. O shader de dissolução e as partículas de fumaça em `scene3d.js` passaram no build, mas **ainda não foram vistos no navegador** (o agente de navegador não conseguiu se conectar ao Chrome). Vale abrir http://localhost:5173/ e confirmar.

