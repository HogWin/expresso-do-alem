# Pipeline de Animações das Cartas (Rive + GSAP)

O terreno para animações das cartas no **Expresso do Além** está pronto em duas camadas complementares:

1. **GSAP (`src/cardAnimations.js`)** — cuida dos movimentos físicos da carta 3D no tabuleiro (antecipação, investida de ataque, impacto, recuo e entrada no slot). Já está ativo automaticamente em `CabinScene3D.animateRelicActivation`.
2. **Rive (`src/riveCardManager.js`)** — cuida da arte viva *dentro* da carta (fogo, fumaça, brilho de sigilos, engrenagens, etc.) usando `@rive-app/canvas` (Canvas 2D, sem competir com o contexto WebGL do Three.js).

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
- [x] **Etapa 1.1:** Isqueiro de Latão — `isqueiro_latao` *(1-slot · 384×512 · arte `.webp` + chama/brasas vivas em `cardLiveVfx.js` + faíscas 3D no ataque · aceita override via `isqueiro_latao.riv`)*
- [x] **Etapa 1.2:** Lanterna de Neblina — `lanterna_neblina` *(2-slot · 768×512 · arte `.webp` + feixes de luz, neblina à deriva e onda de ataque em `cardLiveVfx.js` + faíscas 3D · aceita override via `lanterna_neblina.riv`)*
- [x] **Etapa 1.3:** Candelabro Carmesim — `candelabro_veludo` *(2-slot · 768×512 · arte `.webp` + 3 chamas independentes, aura carmesim e rajada de ataque em `cardLiveVfx.js` + faíscas 3D · aceita override via `candelabro_veludo.riv`)*
- [x] **Etapa 1.4:** Caldeira Instável — `caldeira_instavel` *(2-slot · 768×512 · arte `.webp` + fornalha pulsante, jatos de vapor laterais e erupção de sobrepressão em `cardLiveVfx.js` + faíscas 3D · aceita override via `caldeira_instavel.riv`)*
- [x] **Etapa 1.5:** Locomotiva em Miniatura — `locomotiva_miniatura` *(3-slot · 1152×512 · arte `.webp` + farol volumétrico, fumaça de chaminé, linhas de velocidade e faíscas de trilho em `cardLiveVfx.js` + faíscas 3D · aceita override via `locomotiva_miniatura.riv`)*

### Bloco 2 — Tempo ⏱ *(4 etapas)*
- [ ] **Etapa 2.1:** Relógio Parado — `relogio_bolso.riv` *(1-slot · 384×512)*
- [ ] **Etapa 2.2:** Apito de Prata — `apito_condutor.riv` *(1-slot · 384×512)*
- [ ] **Etapa 2.3:** Espelho de Camarim — `espelho_trincado.riv` *(2-slot · 768×512)*
- [ ] **Etapa 2.4:** Relógio de Carrilhão — `relogio_carrilhao.riv` *(3-slot · 1152×512)*

### Bloco 3 — Miasma ☠ *(4 etapas)*
- [ ] **Etapa 3.1:** Frasco de Lágrimas — `frasco_lagrimas.riv` *(1-slot · 384×512)*
- [ ] **Etapa 3.2:** Cinzeiro de Prata — `cinzeiro_prata.riv` *(1-slot · 384×512)*
- [ ] **Etapa 3.3:** Gramofone Espectral — `gramofone.riv` *(2-slot · 768×512)*
- [ ] **Etapa 3.4:** Órgão dos Suspiros — `orgao_tubos.riv` *(3-slot · 1152×512)*

### Bloco 4 — Armadura 🛡 *(3 etapas)*
- [ ] **Etapa 4.1:** Selo de Passagem — `bilhete_dourado.riv` *(1-slot · 384×512)*
- [ ] **Etapa 4.2:** Mala Diplomática — `mala_diplomatica.riv` *(2-slot · 768×512)*
- [ ] **Etapa 4.3:** Baú Acorrentado — `bau_acorrentado.riv` *(3-slot · 1152×512)*

### Bloco 5 — Oculto 👁 *(6 etapas)*
- [ ] **Etapa 5.1:** Chave do Quarto 13 — `chave_quarto13.riv` *(1-slot · 384×512)*
- [ ] **Etapa 5.2:** Lâmina de Latão — `lamina_latao.riv` *(1-slot · 384×512)*
- [ ] **Etapa 5.3:** Alicate de Almas — `picotador_almas.riv` *(2-slot · 768×512)*
- [ ] **Etapa 5.4:** Sinete do Condutor — `sinete_condutor.riv` *(2-slot · 768×512)*
- [ ] **Etapa 5.5:** Urna de Obsidiana — `urna_obsidiana.riv` *(3-slot · 1152×512)*
- [ ] **Etapa 5.6:** Pacto do Maquinista — `pacto_maquinista.riv` *(3-slot · 1152×512)*

### Bloco 6 — Relíquia ✦ *(5 etapas)*
- [ ] **Etapa 6.1:** Sineta de Recepção — `campainha_hotel.riv` *(1-slot · 384×512)*
- [ ] **Etapa 6.2:** Bússola Quebrada — `bussola_quebrada.riv` *(1-slot · 384×512)*
- [ ] **Etapa 6.3:** Caixinha de Música — `caixinha_musica.riv` *(2-slot · 768×512)*
- [ ] **Etapa 6.4:** Diário de Bordo — `diario_maquinista.riv` *(2-slot · 768×512)*
- [ ] **Etapa 6.5:** Vitrola Imperial — `vitrola_imperial.riv` *(3-slot · 1152×512)*

### Bloco 7 — Amaldiçoadas 🕯 *(3 etapas)*
- [ ] **Etapa 7.1:** Bilhete Rasgado — `bilhete_rasgado.riv` *(1-slot · 384×512)*
- [ ] **Etapa 7.2:** Corrente Enferrujada — `corrente_enferrujada.riv` *(1-slot · 384×512)*
- [ ] **Etapa 7.3:** Ampulheta Vazia — `ampulheta_vazia.riv` *(1-slot · 384×512)*

