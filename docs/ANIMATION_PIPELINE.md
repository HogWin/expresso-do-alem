# Pipeline de Animações das Cartas (Rive + GSAP + VFX Vivo)

> **Status Atual (11/12/2026):** **30/30 cartas** com animações vivas ativas na mesa 3D e no Inspetor 2D (`src/cardLiveVfx.js` + `src/inspectorUI.js`) · **22/30 artes `.webp`** prontas (8 aguardando renovação de cota de imagem) · **100% da UI** unificada com 6 placas 3D renderizadas no Blender (`public/ui/*.webp`).

O terreno para animações das cartas no **Expresso do Além** funciona em três camadas complementares:

1. **GSAP (`src/cardAnimations.js`)** — cuida dos movimentos físicos da carta 3D no tabuleiro (antecipação, investida de ataque, impacto, recuo e entrada no slot). Já está ativo automaticamente em `CabinScene3D.animateRelicActivation`.
2. **VFX Vivo Procedural (`src/cardLiveVfx.js`)** — implementa animações dedicadas para todas as **30 cartas** diretamente no Canvas 2D (`420×560`), rodando tanto na textura 3D da mesa quanto ao vivo no **Inspetor 2D** (clicável para testar o disparo + áudio).
3. **Rive (`src/riveCardManager.js`)** — permite substituir o VFX procedural de qualquer carta por um arquivo `.riv` customizado usando `@rive-app/canvas` (Canvas 2D, sem competir com o contexto WebGL do Three.js).

---

## Como adicionar uma carta animada do Rive

### 1. Configuração recomendada no Rive
* **Proporção do Artboard:** `384 × 512` (proporção 3:4 das cartas do tabuleiro).
* **Nome da State Machine:** `CardStateMachine` *(ou outro nome customizado no `manifest.json`)*.
* **Inputs suportados automaticamente pelo jogo:**

| Input no Rive | Tipo | Quando o jogo dispara |
| --- | --- | --- |
| `attack` | Trigger | Quando a carta ativa/ataca em combate |
| `hit` | Trigger | Quando a carta recebe impacto/dano |
| `hover` | Boolean | Quando o mouse passa sobre a carta fora de combate |
| `frozen` | Boolean | Enquanto a carta está congelada em combate |
| `haste` | Boolean | Enquanto a carta está com Pressa em combate |
| `tier` | Number | Raridade da carta (`0` = Bronze, `1` = Prata, `2` = Ouro) |

> Você não precisa criar todos os inputs — o jogo só aciona os que existirem na sua State Machine.

### 2. Onde salvar o arquivo `.riv`
Exporte o arquivo `.riv` para:

```text
public/animations/cards/<id_da_reliquia>.riv
```

Exemplo para o Isqueiro de Latão:
```text
public/animations/cards/isqueiro_latao.riv
```

### 3. Registrar em `public/animations/cards/manifest.json`
Adicione o ID da relíquia em `cards`:

```json
{
  "version": 1,
  "defaults": {
    "stateMachine": "CardStateMachine",
    "width": 384,
    "height": 512,
    "idleFps": 30,
    "activeFps": 60
  },
  "cards": {
    "isqueiro_latao": {
      "file": "isqueiro_latao.riv"
    }
  }
}
```

Cartas que **não** estiverem no `manifest.json` continuam usando normalmente a arte em xilogravura de `src/card2d.js`, sem erros nem requisições extras.

---

## Cuidados de performance já aplicados
* **Canvas 2D (`@rive-app/canvas`)**: zero conflito de contextos WebGL com o Three.js.
* **Throttling automático de GPU**: atualiza a textura em `30 fps` em *idle* e sobe automaticamente para `60 fps` durante ataques/interações.
* **Pausa automática**: quando o jogador entra no modo de exploração do corredor (`exploring = true`), todas as instâncias Rive pausam automaticamente.

---

## Roadmap de Produção das Cartas (30 cartas · 7 blocos)

### Bloco 1 — Chama 🔥 *(5/5 etapas concluídas ✅)*
- [x] **Etapa 1.1:** Isqueiro de Latão — `isqueiro_latao` *(⚖1 · 384×512 · arte `.webp` + chama/brasas vivas em `cardLiveVfx.js` + faíscas 3D no ataque · aceita override via `isqueiro_latao.riv`)*
- [x] **Etapa 1.2:** Lanterna de Neblina — `lanterna_neblina` *(⚖2 · 384×512 · arte `.webp` + feixes de luz, neblina à deriva e onda de ataque em `cardLiveVfx.js` + faíscas 3D · aceita override via `lanterna_neblina.riv`)*
- [x] **Etapa 1.3:** Candelabro Carmesim — `candelabro_veludo` *(⚖2 · 384×512 · arte `.webp` + 3 chamas independentes, aura carmesim e rajada de ataque em `cardLiveVfx.js` + faíscas 3D · aceita override via `candelabro_veludo.riv`)*
- [x] **Etapa 1.4:** Manômetro da Caldeira — `caldeira_instavel` *(⚖2 · 384×512 · arte `.webp` + fornalha pulsante, jatos de vapor laterais e erupção de sobrepressão em `cardLiveVfx.js` + faíscas 3D · aceita override via `caldeira_instavel.riv`)*
- [x] **Etapa 1.5:** Locomotiva em Miniatura — `locomotiva_miniatura` *(⚖3 · 384×512 · arte `.webp` + farol volumétrico, fumaça de chaminé, linhas de velocidade e faíscas de trilho em `cardLiveVfx.js` + faíscas 3D · aceita override via `locomotiva_miniatura.riv`)*

### Bloco 2 — Tempo ⏱ *(4/4 etapas concluídas ✅)*
- [x] **Etapa 2.1:** Relógio Parado — `relogio_bolso` *(⚖1 · 384×512 · arte `.webp` + anéis temporais contra-rotativos, ponteiro trêmulo às 23:59 e onda temporal em `cardLiveVfx.js` + faíscas 3D · aceita override via `relogio_bolso.riv`)*
- [x] **Etapa 2.2:** Apito de Prata — `apito_condutor` *(⚖1 · 384×512 · arte `.webp` + ondas acústicas geladas, cristais de geada e choque sônico em `cardLiveVfx.js` + faíscas 3D · aceita override via `apito_condutor.riv`)*
- [x] **Etapa 2.3:** Espelho de Camarim — `espelho_trincado` *(⚖2 · 384×512 · arte `.webp` + reflexo especular diagonal, trincas geladas pulsantes e estilhaços prismáticos em `cardLiveVfx.js` + faíscas 3D · aceita override via `espelho_trincado.riv`)*
- [x] **Etapa 2.4:** Relógio de Carrilhão — `relogio_carrilhao` *(⚖3 · 384×512 · arte `.webp` + pêndulo oscilante luminoso, engrenagens contra-rotativas e badalada dupla de meia-noite em `cardLiveVfx.js` + faíscas 3D · aceita override via `relogio_carrilhao.riv`)*

### Bloco 3 — Miasma ☠ *(4/4 VFX concluídos ✅ · gravuras `.webp` aguardando cota de imagem)*
- [x] **Etapa 3.1:** Frasco de Lágrimas — `frasco_lagrimas` *(⚖1 · 384×512 · vapores esmeralda, gotas luminosas e onda de miasma em `cardLiveVfx.js` + faíscas 3D · arte `.webp` pendente de cota de imagem · aceita override via `frasco_lagrimas.riv`)*
- [x] **Etapa 3.2:** Cinzeiro de Prata — `cinzeiro_prata` *(⚖1 · 384×512 · fumaça prateada/esmeralda, brasa de charuto e vórtice purificador em `cardLiveVfx.js` + faíscas 3D · arte `.webp` pendente de cota de imagem · aceita override via `cinzeiro_prata.riv`)*
- [x] **Etapa 3.3:** Gramofone Espectral — `gramofone` *(⚖2 · 384×512 · ondas acústicas esmeralda, notas musicais flutuantes, disco girando e crescendo em `cardLiveVfx.js` + faíscas 3D · arte `.webp` pendente de cota de imagem · aceita override via `gramofone.riv`)*
- [x] **Etapa 3.4:** Apito de Tubos da Locomotiva — `orgao_tubos` *(⚖3 · 384×512 · 5 tubos exalando miasma esmeralda, base de fuligem incandescente e onda dupla Chama+Miasma em `cardLiveVfx.js` + faíscas 3D · arte `.webp` pendente de cota de imagem · aceita override via `orgao_tubos.riv`)*

### Bloco 4 — Armadura 🛡 *(3/3 etapas concluídas ✅)*
- [x] **Etapa 4.1:** Selo de Passagem — `bilhete_dourado` *(⚖1 · 384×512 · arte `.webp` + brilho metálico dourado, escudo Art Déco pulsante e clarão de bastião em `cardLiveVfx.js` + faíscas 3D · aceita override via `bilhete_dourado.riv`)*
- [x] **Etapa 4.2:** Mala Diplomática — `mala_diplomatica` *(⚖2 · 384×512 · arte `.webp` + fechos luminosos aço-azul, cantoneiras blindadas e onda cinética de Shield Slam em `cardLiveVfx.js` + faíscas 3D · aceita override via `mala_diplomatica.riv`)*
- [x] **Etapa 4.3:** Baú Acorrentado — `bau_acorrentado` *(⚖3 · 384×512 · arte `.webp` + fenda luminosa trepidante, arcos de tensão nas correntes e ruptura de impacto em `cardLiveVfx.js` + faíscas 3D · aceita override via `bau_acorrentado.riv`)*

### Bloco 5 — Oculto 👁 *(6/6 etapas concluídas ✅)*
- [x] **Etapa 5.1:** Chave da Cabine 13 — `chave_quarto13` *(⚖1 · 384×512 · arte `.webp` + aura ametista, anel de fechadura rotativo e onda oculta em `cardLiveVfx.js` + faíscas 3D · aceita override via `chave_quarto13.riv`)*
- [x] **Etapa 5.2:** Lâmina de Latão — `lamina_latao` *(⚖1 · 384×512 · arte `.webp` + brilho de lâmina diagonal, gotas carmesim e corte rasgante no ataque em `cardLiveVfx.js` + faíscas 3D · aceita override via `lamina_latao.riv`)*
- [x] **Etapa 5.3:** Alicate de Almas — `picotador_almas` *(⚖2 · 384×512 · arte `.webp` + dreno de essência em espiral carmesim-violeta e estalo de picote no ataque em `cardLiveVfx.js` + faíscas 3D · aceita override via `picotador_almas.riv`)*
- [x] **Etapa 5.4:** Sinete do Condutor — `sinete_condutor` *(⚖2 · 384×512 · arte `.webp` + selo de lacre violeta-carmesim rotativo e carimbo de execução em X no ataque em `cardLiveVfx.js` + faíscas 3D · aceita override via `sinete_condutor.riv`)*
- [x] **Etapa 5.5:** Urna de Obsidiana — `urna_obsidiana` *(⚖3 · 384×512 · arte `.webp` Art Déco 1924 + vapores violeta/esmeralda e onda dupla amaldiçoada em `cardLiveVfx.js` + faíscas 3D · aceita override via `urna_obsidiana.riv`)*
- [x] **Etapa 5.6:** Pacto do Maquinista — `pacto_maquinista` *(⚖3 · 384×512 · arte `.webp` + aura pulsante carmesim-ouro, estrela oculta Art Déco de 6 pontas rotativa, brasas de fuligem e onda de sobrecarga de pacto em `cardLiveVfx.js` + faíscas 3D · aceita override via `pacto_maquinista.riv`)*

### Bloco 6 — Relíquia ✦ *(5/5 VFX concluídos ✅ · 4/5 `.webp`, `vitrola_imperial.webp` aguardando cota de imagem)*
- [x] **Etapa 6.1:** Sineta de Embarque — `campainha_hotel` *(⚖1 · 384×512 · arte `.webp` + aura champanhe-ouro, arcos acústicos expansivos, brilho no êmbolo e onda dupla de badalada em `cardLiveVfx.js` + faíscas 3D · aceita override via `campainha_hotel.riv`)*
- [x] **Etapa 6.2:** Bússola de Agrimensor — `bussola_quebrada` *(⚖1 · 384×512 · arte `.webp` + anel de graus rotativo, agulha magnética trêmula que gira no ataque e cruz cardinal luminosa em `cardLiveVfx.js` + faíscas 3D · aceita override via `bussola_quebrada.riv`)*
- [x] **Etapa 6.3:** Caixinha de Música — `caixinha_musica` *(⚖2 · 384×512 · arte `.webp` + aura champanhe-marfim, halo giratório de cilindro, notas musicais em valsa e crescendo harmônico no disparo em `cardLiveVfx.js` + faíscas 3D · aceita override via `caixinha_musica.riv`)*
- [x] **Etapa 6.4:** Diário de Bordo — `diario_maquinista` *(⚖2 · 384×512 · arte `.webp` + aura de pergaminho dourado, constelação de estações pulsando em sequência, partículas de tinta dourada e virada luminosa de página em `cardLiveVfx.js` + faíscas 3D · aceita override via `diario_maquinista.riv`)*
- [x] **Etapa 6.5:** Rádio Imperial de 1922 — `vitrola_imperial` *(⚖3 · 384×512 · 3 válvulas âmbar pulsantes, onda senoidal de radiofrequência ao vivo, faíscas estáticas douradas e onda dupla de transmissão em `cardLiveVfx.js` + faíscas 3D · arte `.webp` pendente de cota de imagem · aceita override via `vitrola_imperial.riv`)*

### Bloco 7 — Amaldiçoadas 🕯 *(3/3 VFX concluídos ✅ · gravuras `.webp` aguardando cota de imagem)*
- [x] **Etapa 7.1:** Bilhete Rasgado — `bilhete_rasgado` *(⚖1 · 384×512 · aura magenta amaldiçoada, fissura diagonal trêmula de rasgo, cinzas espectrais e contragolpe de rasgo em `cardLiveVfx.js` + faíscas 3D · arte `.webp` pendente de cota de imagem · aceita override via `bilhete_rasgado.riv`)*
- [x] **Etapa 7.2:** Corrente Enferrujada — `corrente_enferrujada` *(⚖1 · 384×512 · aura dupla brasa-ferrugem e magenta, correntes cruzadas incandescentes sob tensão, faíscas de escória e contragolpe de forja em `cardLiveVfx.js` + faíscas 3D · arte `.webp` pendente de cota de imagem · aceita override via `corrente_enferrujada.riv`)*
- [x] **Etapa 7.3:** Ampulheta Vazia — `ampulheta_vazia` *(⚖1 · 384×512 · aura dupla gelo-magenta, halo temporal contra-rotativo, grãos de areia espectral em queda reversa e onda de maldição glacial em `cardLiveVfx.js` + faíscas 3D · arte `.webp` pendente de cota de imagem · aceita override via `ampulheta_vazia.riv`)*

