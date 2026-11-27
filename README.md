# Expresso do Além — O Bazar das Almas

Jogo 3D para navegador inspirado na fusão entre **The Bazaar** (auto-battler de slots variáveis, *cooldown* em tempo real, sinergias de adjacência e fusão de raridades) e **Inscryption** (atmosfera sombria em primeira pessoa à mesa, O Bilheteiro nas sombras, furos físicos no seu Bilhete de Passagem e Altar de Sacrifício de Sigilos), ambientado em um trem fantasma Art Déco dos anos 1920.

## Como Executar

```powershell
cd D:\Felipe\expresso-do-alem
npm install
npm run dev
```

Depois, acesse **http://127.0.0.1:5173/** no navegador.

## Mecânicas Principais

- **Tabuleiro 3D de 8 Slots:** Relíquias ocupam **1, 2 ou 3 espaços** sobre o mogno. Em combate, cada relíquia carrega sua própria barra de *Cooldown* em tempo real e ativa automaticamente.
- **Fusão Automática (*Bronze → Prata → Ouro*):** Adquirir uma relíquia igual e da mesma raridade funde ambas imediatamente para o próximo nível.
- **Adjacência e Efeitos de Status:**
  - **⚡ Pressa:** Acelera o carregamento em `2x`.
  - **❄ Gelo:** Congela e paralisa completamente uma relíquia inimiga em cristal.
  - **🔥 Chama Espiritual:** Causa dano por segundo (absorvido por Escudo e reduz em 1 a cada pulso).
  - **☠ Miasma:** Causa dano por segundo **ignorando Escudo** e não decai.
  - **🛡 Escudo:** Absorve dano direto e Chama.
- **Altar do Picotador & Sigilos:** Sacrifique uma peça para extrair seu Sigilo oculto e gravá-lo permanentemente em outra relíquia.
- **Bilhete da Alma & Sineta 3D:** Você possui 4 marcas no seu Bilhete sobre a mesa. Derrotas ou pactos com O Bilheteiro picotam furos reais no bilhete. Nos duelos, clique diretamente na **Sineta de Latão 3D** (ou no botão da interface) para começar.

## Estrutura de Arquivos

- `index.html` — Estrutura da interface Art Déco e HUD
- `src/style.css` — Estilização visual, cartões de encontro e tooltips
- `src/data.js` — Catálogo das 18 relíquias (1, 2 e 3 slots), 6 Sigilos e os 5 Passageiros/Chefes dos vagões
- `src/combat.js` — Motor de combate em tempo real, adjacência, *multicast* e efeitos periódicos
- `src/scene3d.js` — Cena 3D em Three.js (cabine em movimento, O Bilheteiro, peças esculpidas, Bilhete, Óbolos e Sineta)
- `src/assetLoader.js` — Carregador `GLTFLoader` com cache e *fallback* procedural para modelos `.glb` em `public/models/`
- `src/audio.js` — Sintetizador procedural Web Audio API (trilhos do trem, caixa de música fantasmagórica e efeitos táteis)
- `src/main.js` — Fluxo de jogo pelos 5 vagões, mercador, rituais e integração UI + 3D
- `blender_scripts/` — Scripts Python (`bpy`) para gerar modelos 3D Art Déco no Blender e exportar `.glb`
- `scripts/build-models.mjs` — Runner que executa o Blender em modo *headless* e gera `public/models/**/*.glb`

## Pipeline Blender → Three.js

Para gerar ou atualizar todos os modelos `.glb` a partir dos scripts em `blender_scripts/`:

```powershell
npm run build:models
```

Para gerar apenas um modelo específico:

```powershell
npm run build:models -- props/service_bell.py
```

Os arquivos `.glb` são exportados para `public/models/` e carregados automaticamente por `src/assetLoader.js` (se um modelo ainda não existir, o jogo usa o *fallback* procedural de `src/scene3d.js`). Caso o Blender esteja em um caminho customizado, defina a variável de ambiente `BLENDER_PATH`.

