# Especificação para o Antigravity — Refinamento Estético e Narrativo das Cartas (1924)

## 1. Objetivo
Alinhar **8 cartas** do catálogo atual (`src/data.js`, `src/card2d.js`, `docs/CATALOGO_CARTAS.md` e `docs/ANIMATION_PIPELINE.md`) à estética central do **Expresso do Além**: **trem de luxo Art Déco de 1924 tomado por horror cósmico**.

O objetivo é eliminar redundâncias visuais (dois toca-discos), vocabulário de hotel/náutica/RPG medieval e problemas de escala física sobre a mesa, **sem alterar mecânicas de combate nem quebrar compatibilidade**.

---

## 2. Regras Estritas de Compatibilidade
- **NÃO altere nenhum `id` interno** (`vitrola_imperial`, `bussola_quebrada`, `orgao_tubos`, `chave_quarto13`, `campainha_hotel`, `caldeira_instavel`, `frasco_lagrimas`, `urna_obsidiana`, `espelho_trincado`).
- **NÃO altere `stats`, `cooldown`, `size`, `tag`, `defaultSigil` ou regras de `src/combat.js`**.
- **NÃO quebre** `public/cards/manifest.json`, `public/animations/cards/manifest.json` ou saves existentes em `localStorage`.
- Atualize apenas:
  1. `name` (nome exibido), `lore` e textos de posicionamento/sinergia (quando mencionarem o nome antigo) em `src/data.js` e `src/card2d.js` (`CARD_LORE_AND_TIPS` / `CARD_STORY_META`).
  2. Referências de nome de exibição em `docs/CATALOGO_CARTAS.md` e `docs/ANIMATION_PIPELINE.md`.
  3. (Opcional, se estiver gerando artes `.webp`/Rive) Siga a nova **Direção Visual** abaixo para cada peça.

---

## 3. Tabela de Alterações por Carta

### 3.1. `vitrola_imperial` — Eliminar redundância com `gramofone`
- **Problema atual:** Existem dois toca-discos de corneta no catálogo (`gramofone` e `vitrola_imperial`). Como o `gramofone` já é um prop 3D interativo no corredor, ele deve ser o único toca-discos.
- **Novo Nome de Exibição:** **Rádio Imperial de 1922**
- **Direção Visual (`.webp` / Rive):** Rádio valvulado Art Déco em caixa de nogueira escura com grade geométrica de latão, dial circular iluminado em marfim-frio e válvulas de vidro pulsando suavemente.
- **Nova Lore:** *"O orgulho do vagão-salão de 1922. Cada relíquia antiga sobre a mesa amplifica o sinal captado por suas válvulas até o vagão inteiro entrar em ressonância."*
- **Justificativa Estética/Mecânica:** Conecta diretamente o dano escalado por `Relíquia` e a Pressa global à ideia de sintonia/frequência de rádio.

---

### 3.2. `bussola_quebrada` — Transformar estética náutica em horror cósmico ferroviário
- **Problema atual:** Trens correm em trilhos fixos; uma bússola comum remete a navegação marítima.
- **Novo Nome de Exibição:** **Bússola de Agrimensor** *(ou manter **Bússola Quebrada**)*
- **Direção Visual (`.webp` / Rive):** Bússola técnica de latão oxidado (modelo de engenheiro ferroviário dos anos 1920) com vidro trincado e agulha tremendo em círculos irregulares, sem apontar para o norte.
- **Nova Lore:** *"Pertencia ao engenheiro que traçou o túnel de 1924. Trens não precisam de bússola — até a noite em que os trilhos saíram do mapa da Terra. Agora a agulha só gira em direção a outras lembranças."*

---

### 3.3. `orgao_tubos` — Trazer da catedral gótica para a locomotiva
- **Problema atual:** Um órgão de tubos remete a igreja/castelo e foge da escala de um vagão.
- **Novo Nome de Exibição:** **Apito de Tubos da Locomotiva** *(ou manter **Órgão dos Suspiros** com nova definição ferroviária)*
- **Direção Visual (`.webp` / Rive):** Conjunto compacto de 3 a 5 tubos de latão enegrecido (apito multi-tom de locomotiva a vapor) com fuligem incandescente na base e vapor esverdeado/tóxico escapando pelas fendas.
- **Nova Lore:** *"Arrancado da chaminé da locomotiva após o túnel. Seus tubos de latão não sopram mais vapor — exalam o último fôlego de fuligem e veneno dos passageiros."*
- **Justificativa Estética/Mecânica:** Explica de forma diegética por que a carta aplica **Chama + Miasma** simultaneamente.

---

### 3.4. `chave_quarto13` — Corrigir vocabulário de hotel para ferrovia
- **Problema atual:** O nome diz "Quarto 13", mas a própria lore diz *"Não existe **cabine** número 13 neste trem"*.
- **Novo Nome de Exibição:** **Chave da Cabine 13**
- **Direção Visual (`.webp` / Rive):** Chave pesada de latão escurecido com etiqueta oval de metal gravada com o algarismo romano `XIII` arranhado.
- **Nova Lore:** *"Não existe cabine número 13 na planta deste trem. Ainda assim, a fechadura gira sozinha a cada badalada vizinha."*
- **Nota:** Atualizar menções de *"Chave do Quarto 13"* para *"Chave da Cabine 13"* nos campos `synergies` e `positioning` de outras cartas.

---

### 3.5. `campainha_hotel` — Ancorar na Estação Central em vez de hotel
- **Problema atual:** "Sineta de Recepção" do "Grand Hotel" desvia o foco do cenário ferroviário.
- **Novo Nome de Exibição:** **Sineta de Embarque** *(ou manter **Sineta de Recepção**)*
- **Direção Visual (`.webp` / Rive):** Sineta de mesa em latão polido e gasto com base Art Déco, marcas de dedos em fuligem e leve ondulação sonora ao redor do pino.
- **Nova Lore:** *"Retirada do guichê de embarque da Estação Central. Toca duas vezes no último segundo antes de o relógio fechar a plataforma."*
- **Justificativa Estética/Mecânica:** Explica perfeitamente por que a carta dispara 2× quando posicionada ao lado de uma carta de **Tempo**.

---

### 3.6. `caldeira_instavel` — Corrigir escala física sobre a mesa
- **Problema atual:** Uma caldeira inteira não cabe sobre a mesa de mogno ao lado de objetos de bolso.
- **Novo Nome de Exibição:** **Manômetro da Caldeira** *(ou **Válvula da Caldeira**)*
- **Direção Visual (`.webp` / Rive):** Manômetro industrial de latão com vidro rachado, ponteiro travado no vermelho extremo e jatos de brasas escapando pelas válvulas laterais (para esquerda e direita).
- **Nova Lore:** *"Um manômetro de latão rachado com a agulha travada no limite. Cospe brasas para os dois lados da mesa enquanto empurra as peças vizinhas à sobrecarga."*

---

### 3.7. `frasco_lagrimas` — Dar materialidade de 1924 (tirar ar de "poção de RPG")
- **Problema atual:** Soa como poção genérica de fantasia medieval.
- **Novo Nome de Exibição:** **Frasco de Lágrimas** *(manter nome poético)*
- **Direção Visual (`.webp` / Rive):** Frasco lapidado de sais aromáticos da primeira classe (estilo anos 1920, vidro esverdeado facetado com tampa de prata oxidada e etiqueta de papel manchada).
- **Nova Lore:** *"Frasco de sais aromáticos da primeira classe, hoje cheio de lágrimas condensadas. Uma única gota atravessa o aço mais espesso, mas acalma o pulso de quem o carrega."*

---

### 3.8. `urna_obsidiana` — Dar materialidade de 1924 (tirar ar de "artefato arcano")
- **Problema atual:** Soa como relíquia genérica de RPG.
- **Novo Nome de Exibição:** **Urna de Obsidiana** *(manter nome)*
- **Direção Visual (`.webp` / Rive):** Urna funerária Art Déco em ônix/obsidiana negra com filetes geométricos de bronze oxidado e etiqueta de despacho do bagageiro de 1924.
- **Nova Lore:** *"Despachada sem remetente no bagageiro de 1924. Suas fendas absorvem cinzas e vapores tóxicos da cabine, ficando mais pesada a cada maldição lançada."*

---

### 3.9. Ajuste Narrativo Menor: `espelho_trincado` (*Espelho de Camarim*)
- **Manter nome e visual**, apenas reforçando em `CARD_STORY_META` / `lore` o vínculo direto com a **Prima-Dona Espectral (Vagão 4)**, já que "camarim" pertence naturalmente ao vagão-concerto.

---

## 4. Fluxo de Execução para o Antigravity
1. Leia `src/data.js`, `src/card2d.js`, `docs/CATALOGO_CARTAS.md` e `docs/ANIMATION_PIPELINE.md`.
2. Aplique as alterações de **nomes de exibição**, **lores** e **referências cruzadas** em `synergies`/`positioning`, preservando 100% dos `id`s internos e das regras de combate.
3. Rode `npm test` e `npm run build` para confirmar zero regressões.