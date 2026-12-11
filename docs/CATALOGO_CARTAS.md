# Catálogo Completo de Cartas — Expresso do Além

Documento de referência gerado diretamente do código atual (`src/data.js` e `src/card2d.js`): **30 cartas**, tabuleiro de **5 slots físicos** (todas ocupam 1 slot) com limite de **Carga ⚖8**.

---

## Sinergias de Categoria (Bônus de Mesa por IDs Distintos)

| Categoria | 2+ peças distintas | 3+ peças distintas |
| :--- | :--- | :--- |
| ⏱ **Tempo** | Itens de Tempo começam o duelo com 1.2s de Pressa. | Itens de Tempo começam o duelo com 2.5s de Pressa. |
| 🔥 **Chama** | Toda aplicação de Chama no inimigo causa +1 acúmulo extra. | Toda aplicação de Chama no inimigo causa +2 acúmulos extras. |
| ☠ **Miasma** | No início do duelo, oponente começa com +3 de Miasma. | No início do duelo, oponente começa com +7 de Miasma. |
| 🛡 **Armadura** | Começa o duelo com +18 de Escudo. | Começa o duelo com +38 de Escudo. |
| 👁 **Oculto** | Cada ativação de item Oculto dá +2 Poder bônus a si mesmo. | Cada ativação de item Oculto dá +4 Poder bônus a si mesmo. |
| ✦ **Relíquia** | +3 Poder inicial em Relíquias e +2 Óbolos extras ao vencer. | +7 Poder inicial em Relíquias e +4 Óbolos extras ao vencer. |

---

## Sigilos Graváveis (Altar de Sigilos)

| Sigilo | ID | Efeito |
| :--- | :--- | :--- |
| ⚙ **Sigilo da Engrenagem** | `pressa` | Ao ativar, concede 1.6s de Pressa ao vizinho da direita. |
| 🜂 **Sigilo da Brasa** | `brasa` | Ao ativar, aplica +4 Chama Espiritual ao oponente. |
| ❄ **Sigilo do Inverno** | `geada` | Na 1ª ativação do duelo, Congela um item inimigo por 2.0s. |
| 🩸 **Sigilo Sanguessuga** | `dreno` | Ao ativar, restaura +9 da sua Essência. |
| 👁 **Sigilo do Eco** | `eco` | Dispara +1 vez adicional (Multicast) ao ativar! |
| 🛡 **Sigilo do Bastião** | `bastiao` | Ao ativar, concede +14 de Escudo. |
| ⚡ **Sigilo da Sobrecarga** | `sobrecarga` | Reduz o cooldown base em 15%, mas causa 4 de dano à sua Essência ao ativar. |
| ◈ **Sigilo do Espelho** | `espelho` | Ao ativar, causa 50% do Escudo ganho por esta peça como Dano ao oponente. |
| 🌀 **Sigilo do Sifão** | `sifao` | Ao ativar, drena 0.6s de carga de um item inimigo e carrega seu vizinho da direita em +0.6s. |

---

## 🔥 Chama (5 cartas)

### Isqueiro de Latão (`isqueiro_latao`)
- **Categoria:** Chama | **Peso (Carga):** ⚖1 | **Cooldown:** 2.8s | **Preço:** 4 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🜂 **Sigilo da Brasa** — *Ao ativar, aplica +4 Chama Espiritual ao oponente.*
- **Função por Tier:**
  - **Bronze:** Aplica 4 de Chama. Carrega o item vizinho da direita em 0.5s.
  - **Prata:** Aplica 7 de Chama. Carrega o item vizinho da direita em 0.8s.
  - **Ouro:** Aplica 12 de Chama. Carrega o item vizinho da direita em 1.2s.
- **Posicionamento tático:** Coloque imediatamente à ESQUERDA da sua peça mais pesada ou importante para carregá-la a cada disparo.
- **Principais sinergias:** Lanterna de Neblina (ativa o dano bônus de ardência) · Baú Acorrentado · Urna de Obsidiana
- **Lore:** *“Gravado com as iniciais de um diplomata que nunca chegou ao destino. Sua chama não aquece — apenas consome lembranças.”*

### Lanterna de Neblina (`lanterna_neblina`)
- **Categoria:** Chama | **Peso (Carga):** ⚖2 | **Cooldown:** 3.8s | **Preço:** 6 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🜂 **Sigilo da Brasa** — *Ao ativar, aplica +4 Chama Espiritual ao oponente.*
- **Função por Tier:**
  - **Bronze:** Aplica 7 de Chama. Se o inimigo já estiver ardendo, causa 15 de Dano extra!
  - **Prata:** Aplica 12 de Chama. Se o inimigo já estiver ardendo, causa 26 de Dano extra!
  - **Ouro:** Aplica 19 de Chama. Se o inimigo já estiver ardendo, causa 42 de Dano extra!
- **Posicionamento tático:** Combine com qualquer aplicador rápido de Chama (ou Sigilo da Brasa) para garantir que o inimigo já esteja ardendo.
- **Principais sinergias:** Isqueiro de Latão · Candelabro Carmesim · Apito de Tubos da Locomotiva
- **Lore:** *“Seu vidro âmbar revela silhuetas do lado de fora da janela onde só deveria haver abismo.”*

### Candelabro Carmesim (`candelabro_veludo`)
- **Categoria:** Chama | **Peso (Carga):** ⚖2 | **Cooldown:** 4.4s | **Preço:** 7 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 👁 **Sigilo do Eco** — *Dispara +1 vez adicional (Multicast) ao ativar!*
- **Função por Tier:**
  - **Bronze:** Dispara 2x aplicando 4 de Chama e aumenta o poder dos vizinhos em +2 neste duelo.
  - **Prata:** Dispara 2x aplicando 7 de Chama e aumenta o poder dos vizinhos em +4 neste duelo.
  - **Ouro:** Dispara 2x aplicando 11 de Chama e aumenta o poder dos vizinhos em +7 neste duelo.
- **Posicionamento tático:** Coloque ENTRE duas peças de ataque rápido ou Multicast para multiplicar o bônus de poder concedido.
- **Principais sinergias:** Sineta de Embarque · Chave da Cabine 13 · Lanterna de Neblina · Relógio de Carrilhão
- **Lore:** *“Três velas de cera vermelha que nunca derretem. Suas chamas sussurram força às relíquias vizinhas.”*

### Manômetro da Caldeira (`caldeira_instavel`)
- **Categoria:** Chama | **Peso (Carga):** ⚖2 | **Cooldown:** 3.4s | **Preço:** 6 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🜂 **Sigilo da Brasa** — *Ao ativar, aplica +4 Chama Espiritual ao oponente.*
- **Função por Tier:**
  - **Bronze:** Aplica 10 Chama e 1.6s Pressa nos vizinhos. Custo: +3 Chama em si mesmo.
  - **Prata:** Aplica 17 Chama e 2.2s Pressa nos vizinhos. Custo: +4 Chama em si mesmo.
  - **Ouro:** Aplica 27 Chama e 3s Pressa nos vizinhos. Custo: +6 Chama em si mesmo.
- **Posicionamento tático:** Posicione entre peças rápidas de Chama ou Escudo (que absorve a auto-Chama) para explodir o oponente rapidamente.
- **Principais sinergias:** Lanterna de Neblina · Mala Diplomática (absorve a auto-Chama) · Apito de Tubos da Locomotiva
- **Lore:** *“Um manômetro de latão rachado com a agulha travada no limite. Cospe brasas para os dois lados da mesa enquanto empurra as peças vizinhas à sobrecarga.”*

### Locomotiva em Miniatura (`locomotiva_miniatura`)
- **Categoria:** Chama | **Peso (Carga):** ⚖3 | **Cooldown:** 4.6s | **Preço:** 9 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🜂 **Sigilo da Brasa** — *Ao ativar, aplica +4 Chama Espiritual ao oponente.*
- **Função por Tier:**
  - **Bronze:** Causa 28 de Dano e aplica 5 de Chama. Fica 18% mais rápida a cada disparo!
  - **Prata:** Causa 46 de Dano e aplica 8 de Chama. Fica 18% mais rápida a cada disparo!
  - **Ouro:** Causa 74 de Dano e aplica 13 de Chama. Fica 18% mais rápida a cada disparo!
- **Posicionamento tático:** Proteja-a com Escudos e Gelo nos primeiros segundos; após 3 disparos ela domina o duelo sozinha.
- **Principais sinergias:** Relógio Parado · Espelho de Camarim · Sigilo do Eco
- **Lore:** *“Alimentada por brasas reais, ganha velocidade a cada volta nos trilhos até tornar-se imparável.”*


## ⏱ Tempo (4 cartas)

### Relógio Parado (`relogio_bolso`)
- **Categoria:** Tempo | **Peso (Carga):** ⚖1 | **Cooldown:** 3.0s | **Preço:** 4 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** ⚙ **Sigilo da Engrenagem** — *Ao ativar, concede 1.6s de Pressa ao vizinho da direita.*
- **Função por Tier:**
  - **Bronze:** Ganha 8 de Escudo e concede 1.5s de Pressa aos itens adjacentes.
  - **Prata:** Ganha 15 de Escudo e concede 2.2s de Pressa aos itens adjacentes.
  - **Ouro:** Ganha 26 de Escudo e concede 3s de Pressa aos itens adjacentes.
- **Posicionamento tático:** Posicione ENTRE duas relíquias ofensivas ou lentas (slots centrais) para acelerar ambas com Pressa.
- **Principais sinergias:** Sineta de Embarque (ativa tiro duplo por vizinhança de Tempo) · Chave da Cabine 13 · Locomotiva em Miniatura
- **Lore:** *“Os ponteiros pararam às 23h59 da noite do descarrilamento, mas o tique-taque ainda apressa o coração de quem o segura.”*

### Apito de Prata (`apito_condutor`)
- **Categoria:** Tempo | **Peso (Carga):** ⚖1 | **Cooldown:** 4.5s | **Preço:** 5 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** ❄ **Sigilo do Inverno** — *Na 1ª ativação do duelo, Congela um item inimigo por 2.0s.*
- **Função por Tier:**
  - **Bronze:** Causa 8 de Dano e Congela um item inimigo aleatório por 1.3s.
  - **Prata:** Causa 14 de Dano e Congela um item inimigo aleatório por 1.9s.
  - **Ouro:** Causa 24 de Dano e Congela um item inimigo aleatório por 2.7s.
- **Posicionamento tático:** Coloque ao lado da Sineta de Embarque para conceder a tag Tempo adjacente enquanto trava peças inimigas.
- **Principais sinergias:** Sineta de Embarque · Espelho de Camarim · Sigilo da Engrenagem
- **Lore:** *“Quando soa no corredor vazio, até as engrenagens do oponente congelam em respeito.”*

### Espelho de Camarim (`espelho_trincado`)
- **Categoria:** Tempo | **Peso (Carga):** ⚖2 | **Cooldown:** 4.9s | **Preço:** 7 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** ❄ **Sigilo do Inverno** — *Na 1ª ativação do duelo, Congela um item inimigo por 2.0s.*
- **Função por Tier:**
  - **Bronze:** Congela 1 item(ns) inimigo(s) por 1.8s e carrega os vizinhos em 0.9s.
  - **Prata:** Congela 1 item(ns) inimigo(s) por 2.5s e carrega os vizinhos em 1.4s.
  - **Ouro:** Congela 2 item(ns) inimigo(s) por 3s e carrega os vizinhos em 2s.
- **Posicionamento tático:** Posicione entre duas peças de alto impacto (peso ⚖3 ou atacantes principais) para carregá-las enquanto congela o inimigo.
- **Principais sinergias:** Baú Acorrentado · Apito de Tubos da Locomotiva · Sineta de Embarque
- **Lore:** *“Do camarim da Prima-Dona Espectral no Vagão 4. Quem encara a fissura vê o próprio rosto décadas mais velho, paralisado no reflexo frio.”*

### Relógio de Carrilhão (`relogio_carrilhao`)
- **Categoria:** Tempo | **Peso (Carga):** ⚖3 | **Cooldown:** 5.9s | **Preço:** 9 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** ⚙ **Sigilo da Engrenagem** — *Ao ativar, concede 1.6s de Pressa ao vizinho da direita.*
- **Função por Tier:**
  - **Bronze:** Badala 2x causando 22 de Dano cada e concede 2.2s de Pressa a TODOS os seus itens!
  - **Prata:** Badala 2x causando 36 de Dano cada e concede 3s de Pressa a TODOS os seus itens!
  - **Ouro:** Badala 2x causando 56 de Dano cada e concede 4s de Pressa a TODOS os seus itens!
- **Posicionamento tático:** Carregue-o com Isqueiro de Latão ou Espelho de Camarim para manter Pressa global permanente na sua mesa.
- **Principais sinergias:** Candelabro Carmesim · Isqueiro de Latão · Espelho de Camarim
- **Lore:** *“O coração mecânico do vagão-salão. Quando badala a meia-noite, todo o seu lado da mesa entra em frenesi.”*


## ☠ Miasma (4 cartas)

### Frasco de Lágrimas (`frasco_lagrimas`)
- **Categoria:** Miasma | **Peso (Carga):** ⚖1 | **Cooldown:** 3.2s | **Preço:** 4 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🩸 **Sigilo Sanguessuga** — *Ao ativar, restaura +9 da sua Essência.*
- **Função por Tier:**
  - **Bronze:** Aplica 4 de Miasma (ignora Escudo) e cura 7 de Essência.
  - **Prata:** Aplica 7 de Miasma (ignora Escudo) e cura 13 de Essência.
  - **Ouro:** Aplica 11 de Miasma (ignora Escudo) e cura 22 de Essência.
- **Posicionamento tático:** Não depende de adjacência; ótimo nas BORDAS (slot 0 ou 4) para sustentar sua Essência enquanto aplica Miasma.
- **Principais sinergias:** Apito de Tubos da Locomotiva (ajuda a atingir o limiar de 15 acúmulos) · Urna de Obsidiana
- **Lore:** *“Frasco de sais aromáticos da primeira classe, hoje cheio de lágrimas condensadas. Uma única gota atravessa o aço mais espesso, mas acalma o pulso de quem o carrega.”*

### Gramofone Espectral (`gramofone`)
- **Categoria:** Miasma | **Peso (Carga):** ⚖2 | **Cooldown:** 4.1s | **Preço:** 6 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** ⚙ **Sigilo da Engrenagem** — *Ao ativar, concede 1.6s de Pressa ao vizinho da direita.*
- **Função por Tier:**
  - **Bronze:** Aplica 6 de Miasma, ganha 14 de Escudo e dá 1.8s de Pressa aos vizinhos.
  - **Prata:** Aplica 10 de Miasma, ganha 24 de Escudo e dá 2.4s de Pressa aos vizinhos.
  - **Ouro:** Aplica 16 de Miasma, ganha 38 de Escudo e dá 3.2s de Pressa aos vizinhos.
- **Posicionamento tático:** Peça pivô de peso ⚖2: posicione no meio do tabuleiro para dar Pressa a dois vizinhos enquanto empilha Escudo e Miasma.
- **Principais sinergias:** Apito de Tubos da Locomotiva · Mala Diplomática · Chave da Cabine 13
- **Lore:** *“Toca uma valsa chiada que ninguém na cabine se lembra de ter aprendido, mas todos sabem dançar.”*

### Apito de Tubos da Locomotiva (`orgao_tubos`)
- **Categoria:** Miasma | **Peso (Carga):** ⚖3 | **Cooldown:** 5.3s | **Preço:** 9 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🩸 **Sigilo Sanguessuga** — *Ao ativar, restaura +9 da sua Essência.*
- **Função por Tier:**
  - **Bronze:** Aplica 8 de Chama e 8 de Miasma. Se o alvo já tiver 15+, causa +28 de Dano!
  - **Prata:** Aplica 14 de Chama e 14 de Miasma. Se o alvo já tiver 15+, causa +48 de Dano!
  - **Ouro:** Aplica 22 de Chama e 22 de Miasma. Se o alvo já tiver 15+, causa +78 de Dano!
- **Posicionamento tático:** Acompanhe com Isqueiro de Latão, Frasco de Lágrimas ou Gramofone para cruzar rapidamente os 15 acúmulos.
- **Principais sinergias:** Urna de Obsidiana · Gramofone Espectral · Lanterna de Neblina
- **Lore:** *“Arrancado da chaminé da locomotiva após o túnel. Seus tubos de latão não sopram mais vapor — exalam o último fôlego de fuligem e veneno dos passageiros.”*

### Cinzeiro de Prata (`cinzeiro_prata`)
- **Categoria:** Miasma | **Peso (Carga):** ⚖1 | **Cooldown:** 3.4s | **Preço:** 4 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🩸 **Sigilo Sanguessuga** — *Ao ativar, restaura +9 da sua Essência.*
- **Função por Tier:**
  - **Bronze:** Purifica 2 de Chama/Miasma em si e aplica +4 de Miasma no oponente.
  - **Prata:** Purifica 3 de Chama/Miasma em si e aplica +7 de Miasma no oponente.
  - **Ouro:** Purifica 5 de Chama/Miasma em si e aplica +11 de Miasma no oponente.
- **Posicionamento tático:** Excelente peça de limpeza contra chefes de Chama/Miasma ou em conjunto com o Manômetro da Caldeira.
- **Principais sinergias:** Manômetro da Caldeira (limpa sua própria auto-Chama!) · Apito de Tubos da Locomotiva · Frasco de Lágrimas
- **Lore:** *“Cinzeiro de prata escurecida do fumódromo. Absorve fuligem e vapores antes que sufoquem o viajante.”*


## 🛡 Armadura (3 cartas)

### Selo de Passagem (`bilhete_dourado`)
- **Categoria:** Armadura | **Peso (Carga):** ⚖1 | **Cooldown:** 3.3s | **Preço:** 4 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🛡 **Sigilo do Bastião** — *Ao ativar, concede +14 de Escudo.*
- **Função por Tier:**
  - **Bronze:** Ganha 12 de Escudo e causa 6 de Dano. Concede +1 Óbolo(s) ao vencer.
  - **Prata:** Ganha 20 de Escudo e causa 11 de Dano. Concede +1 Óbolo(s) ao vencer.
  - **Ouro:** Ganha 34 de Escudo e causa 18 de Dano. Concede +2 Óbolo(s) ao vencer.
- **Posicionamento tático:** Excelente âncora defensiva e econômica; gera +1/+1/+2 Óbolos extras ao vencer conforme sua raridade.
- **Principais sinergias:** Mala Diplomática (alimenta o impacto percentual de escudo) · Candelabro Carmesim
- **Lore:** *“Um passe livre de primeira classe emitido em 1924. O Bilheteiro hesita antes de furar quem o exibe.”*

### Mala Diplomática (`mala_diplomatica`)
- **Categoria:** Armadura | **Peso (Carga):** ⚖2 | **Cooldown:** 3.9s | **Preço:** 6 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🛡 **Sigilo do Bastião** — *Ao ativar, concede +14 de Escudo.*
- **Função por Tier:**
  - **Bronze:** Ganha 22 de Escudo e causa Dano igual a 55% do seu Escudo atual!
  - **Prata:** Ganha 36 de Escudo e causa Dano igual a 80% do seu Escudo atual!
  - **Ouro:** Ganha 58 de Escudo e causa Dano igual a 110% do seu Escudo atual!
- **Posicionamento tático:** Posicione para ativar logo após suas outras fontes de Escudo (Relógio Parado, Selo, Baú ou Gramofone).
- **Principais sinergias:** Baú Acorrentado · Selo de Passagem · Sigilo do Bastião
- **Lore:** *“Lacrada com chumbo e correntes. Quanto mais blindada sua postura, mais devastador é o impacto.”*

### Baú Acorrentado (`bau_acorrentado`)
- **Categoria:** Armadura | **Peso (Carga):** ⚖3 | **Cooldown:** 5.8s | **Preço:** 9 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🛡 **Sigilo do Bastião** — *Ao ativar, concede +14 de Escudo.*
- **Função por Tier:**
  - **Bronze:** Causa 38 de Dano e ganha 32 de Escudo. Carrega 0.45s sempre que outro item seu ativa!
  - **Prata:** Causa 62 de Dano e ganha 52 de Escudo. Carrega 0.6s sempre que outro item seu ativa!
  - **Ouro:** Causa 96 de Dano e ganha 82 de Escudo. Carrega 0.8s sempre que outro item seu ativa!
- **Posicionamento tático:** Funciona melhor em tabuleiros com várias peças rápidas de peso ⚖1, que recarregam o Baú continuamente.
- **Principais sinergias:** Sineta de Embarque · Chave da Cabine 13 · Mala Diplomática
- **Lore:** *“As correntes tremem a cada movimento na mesa. Quando finalmente cede, esmaga tudo à frente.”*


## 👁 Oculto (6 cartas)

### Chave da Cabine 13 (`chave_quarto13`)
- **Categoria:** Oculto | **Peso (Carga):** ⚖1 | **Cooldown:** 2.5s | **Preço:** 4 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 👁 **Sigilo do Eco** — *Dispara +1 vez adicional (Multicast) ao ativar!*
- **Função por Tier:**
  - **Bronze:** Causa 9 de Dano. Ganha +3 de Dano neste duelo sempre que um vizinho ativa.
  - **Prata:** Causa 15 de Dano. Ganha +6 de Dano neste duelo sempre que um vizinho ativa.
  - **Ouro:** Causa 25 de Dano. Ganha +10 de Dano neste duelo sempre que um vizinho ativa.
- **Posicionamento tático:** Deve ficar ENTRE as duas peças de menor Cooldown do seu tabuleiro para ganhar poder explosivo ao longo do duelo.
- **Principais sinergias:** Sineta de Embarque · Isqueiro de Latão · Candelabro Carmesim · Sigilo do Eco
- **Lore:** *“Não existe cabine número 13 na planta deste trem. Ainda assim, a fechadura gira sozinha a cada badalada vizinha.”*

### Lâmina de Latão (`lamina_latao`)
- **Categoria:** Oculto | **Peso (Carga):** ⚖1 | **Cooldown:** 1.9s | **Preço:** 5 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🩸 **Sigilo Sanguessuga** — *Ao ativar, restaura +9 da sua Essência.*
- **Função por Tier:**
  - **Bronze:** Causa 15 de Dano. Custo: perde 5 da própria Essência (ignora Escudo).
  - **Prata:** Causa 25 de Dano. Custo: perde 7 da própria Essência (ignora Escudo).
  - **Ouro:** Causa 40 de Dano. Custo: perde 10 da própria Essência (ignora Escudo).
- **Posicionamento tático:** Altíssimo DPS por apenas peso ⚖1; combine com Cura (Frasco, Caixinha) ou Sigilo Sanguessuga para anular o custo.
- **Principais sinergias:** Frasco de Lágrimas · Alicate de Almas · Sigilo Sanguessuga
- **Lore:** *“Um abridor de cartas afiado demais para papel. Corta o oponente em segundos — mas exige um tributo de sangue.”*

### Alicate de Almas (`picotador_almas`)
- **Categoria:** Oculto | **Peso (Carga):** ⚖2 | **Cooldown:** 3.5s | **Preço:** 6 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🩸 **Sigilo Sanguessuga** — *Ao ativar, restaura +9 da sua Essência.*
- **Função por Tier:**
  - **Bronze:** Causa 19 de Dano e drena 9 de Essência para você.
  - **Prata:** Causa 31 de Dano e drena 16 de Essência para você.
  - **Ouro:** Causa 50 de Dano e drena 26 de Essência para você.
- **Posicionamento tático:** Forte peça de sustentação e dano bruto; ideal ao lado de aceleradores (Relógio Parado ou Espelho de Camarim).
- **Principais sinergias:** Relógio Parado · Candelabro Carmesim · Sigilo do Eco
- **Lore:** *“Uma réplica oxidada da ferramenta do próprio Bilheteiro. Arranca fragmentos vitais a cada golpe.”*

### Urna de Obsidiana (`urna_obsidiana`)
- **Categoria:** Oculto | **Peso (Carga):** ⚖3 | **Cooldown:** 5.1s | **Preço:** 9 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 👁 **Sigilo do Eco** — *Dispara +1 vez adicional (Multicast) ao ativar!*
- **Função por Tier:**
  - **Bronze:** Causa 26 de Dano e aplica 7 de Miasma. Ganha +4 Dano ao aplicar Chama ou Miasma!
  - **Prata:** Causa 42 de Dano e aplica 12 de Miasma. Ganha +7 Dano ao aplicar Chama ou Miasma!
  - **Ouro:** Causa 68 de Dano e aplica 19 de Miasma. Ganha +12 Dano ao aplicar Chama ou Miasma!
- **Posicionamento tático:** Construa a mesa com múltiplos aplicadores rápidos de Chama e Miasma para alimentar a Urna sem parar.
- **Principais sinergias:** Candelabro Carmesim (dispara 2x Chama = 2x crescimento!) · Apito de Tubos da Locomotiva · Isqueiro de Latão
- **Lore:** *“Despachada sem remetente no bagageiro de 1924. Suas fendas absorvem cinzas e vapores tóxicos da cabine, ficando mais pesada a cada maldição lançada.”*

### Pacto do Maquinista (`pacto_maquinista`)
- **Categoria:** Oculto | **Peso (Carga):** ⚖3 | **Cooldown:** 4.8s | **Preço:** 9 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🩸 **Sigilo Sanguessuga** — *Ao ativar, restaura +9 da sua Essência.*
- **Função por Tier:**
  - **Bronze:** Causa 48 de Dano e dá 2.2s Pressa global. Custo: perde 14 de Essência.
  - **Prata:** Causa 78 de Dano e dá 3s Pressa global. Custo: perde 20 de Essência.
  - **Ouro:** Causa 122 de Dano e dá 4s Pressa global. Custo: perde 28 de Essência.
- **Posicionamento tático:** Exige sustentação (Frasco, Alicate, Caixinha ou Sigilo Sanguessuga) ou finalização rápida antes que o custo seja fatal.
- **Principais sinergias:** Alicate de Almas · Frasco de Lágrimas · Sigilo Sanguessuga · Caixinha de Música
- **Lore:** *“Assinado com fuligem e sangue na cabine da locomotiva. Libera força brutal e frenesi global a um preço perigoso.”*

### Sinete do Condutor (`sinete_condutor`)
- **Categoria:** Oculto | **Peso (Carga):** ⚖2 | **Cooldown:** 4.2s | **Preço:** 7 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 👁 **Sigilo do Eco** — *Dispara +1 vez adicional (Multicast) ao ativar!*
- **Função por Tier:**
  - **Bronze:** Causa 14 de Dano. Execução: +50% de dano se o oponente estiver abaixo de 40% de Essência.
  - **Prata:** Causa 24 de Dano. Execução: +75% de dano se o oponente estiver abaixo de 40% de Essência.
  - **Ouro:** Causa 38 de Dano. Execução: +100% de dano se o oponente estiver abaixo de 40% de Essência.
- **Posicionamento tático:** Finalizador de 2 slots: coloque ao lado de aceleradores ou com Sigilo do Eco para encerrar duelos longos.
- **Principais sinergias:** Relógio Parado · Candelabro Carmesim · Sigilo do Eco
- **Lore:** *“O carimbo pesado do Bilheteiro. Quando o oponente vacila abaixo de 40% de Essência, o golpe é impiedoso.”*


## ✦ Relíquia (5 cartas)

### Sineta de Embarque (`campainha_hotel`)
- **Categoria:** Relíquia | **Peso (Carga):** ⚖1 | **Cooldown:** 2.3s | **Preço:** 4 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** ⚙ **Sigilo da Engrenagem** — *Ao ativar, concede 1.6s de Pressa ao vizinho da direita.*
- **Função por Tier:**
  - **Bronze:** Causa 7 de Dano. Se tiver um item de Tempo adjacente, dispara 2 vezes!
  - **Prata:** Causa 12 de Dano. Se tiver um item de Tempo adjacente, dispara 2 vezes!
  - **Ouro:** Causa 20 de Dano. Se tiver um item de Tempo adjacente, dispara 2 vezes!
- **Posicionamento tático:** Mantenha SEMPRE adjacente a pelo menos um item de Tempo (Relógio Parado, Apito, Espelho ou Carrilhão).
- **Principais sinergias:** Relógio Parado · Candelabro Carmesim (recebe o bônus de poder em dobro pelo tiro duplo!)
- **Lore:** *“Retirada do guichê de embarque da Estação Central. Toca duas vezes no último segundo antes de o relógio fechar a plataforma.”*

### Bússola de Agrimensor (`bussola_quebrada`)
- **Categoria:** Relíquia | **Peso (Carga):** ⚖1 | **Cooldown:** 2.4s | **Preço:** 4 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** ⚙ **Sigilo da Engrenagem** — *Ao ativar, concede 1.6s de Pressa ao vizinho da direita.*
- **Função por Tier:**
  - **Bronze:** Causa 6 de Dano e dá 1.4s de Pressa a vizinhos de Relíquia.
  - **Prata:** Causa 11 de Dano e dá 2s de Pressa a vizinhos de Relíquia.
  - **Ouro:** Causa 18 de Dano e dá 2.8s de Pressa a vizinhos de Relíquia.
- **Posicionamento tático:** Coloque ENTRE duas peças da tag Relíquia (Sineta de Embarque, Caixinha de Música ou Rádio Imperial) para acelerar ambas continuamente.
- **Principais sinergias:** Sineta de Embarque · Caixinha de Música · Rádio Imperial de 1922
- **Lore:** *“Pertencia ao engenheiro que traçou o túnel de 1924. Trens não precisam de bússola — até a noite em que os trilhos saíram do mapa da Terra. Agora a agulha só gira em direção a outras lembranças.”*

### Caixinha de Música (`caixinha_musica`)
- **Categoria:** Relíquia | **Peso (Carga):** ⚖2 | **Cooldown:** 3.7s | **Preço:** 6 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🩸 **Sigilo Sanguessuga** — *Ao ativar, restaura +9 da sua Essência.*
- **Função por Tier:**
  - **Bronze:** Cura 10, ganha 12 Escudo e dá +3 de Poder a vizinhos de Relíquia.
  - **Prata:** Cura 17, ganha 20 Escudo e dá +5 de Poder a vizinhos de Relíquia.
  - **Ouro:** Cura 28, ganha 32 Escudo e dá +9 de Poder a vizinhos de Relíquia.
- **Posicionamento tático:** Posicione no centro de um tabuleiro de Relíquias para amplificar o poder dos vizinhos enquanto sustenta sua Essência.
- **Principais sinergias:** Bússola de Agrimensor · Rádio Imperial de 1922 · Sineta de Embarque
- **Lore:** *“Quando a tampa se abre, uma bailarina de latão gira sob a neblina, restaurando o fôlego e encantando peças irmãs.”*

### Rádio Imperial de 1922 (`vitrola_imperial`)
- **Categoria:** Relíquia | **Peso (Carga):** ⚖3 | **Cooldown:** 5.2s | **Preço:** 9 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 👁 **Sigilo do Eco** — *Dispara +1 vez adicional (Multicast) ao ativar!*
- **Função por Tier:**
  - **Bronze:** Causa 20 (+10 por Relíquia sua) de Dano e dá 1.4s de Pressa global.
  - **Prata:** Causa 34 (+17 por Relíquia sua) de Dano e dá 2s de Pressa global.
  - **Ouro:** Causa 54 (+28 por Relíquia sua) de Dano e dá 2.8s de Pressa global.
- **Posicionamento tático:** Âncora principal do arquétipo Relíquia: quanto mais peças de Relíquia estiverem na mesa, mais devastador o disparo.
- **Principais sinergias:** Bússola de Agrimensor · Caixinha de Música · Sineta de Embarque · Sigilo do Eco
- **Lore:** *“O orgulho do vagão-salão de 1922. Cada relíquia antiga sobre a mesa amplifica o sinal captado por suas válvulas até o vagão inteiro entrar em ressonância.”*

### Diário de Bordo (`diario_maquinista`)
- **Categoria:** Relíquia | **Peso (Carga):** ⚖2 | **Cooldown:** 3.8s | **Preço:** 6 ◈ Óbolos
- **Sigilo Latente (extraível no Altar):** 🛡 **Sigilo do Bastião** — *Ao ativar, concede +14 de Escudo.*
- **Função por Tier:**
  - **Bronze:** Ganha 12 de Escudo e restaura 6 de Essência com memórias da rota.
  - **Prata:** Ganha 22 de Escudo e restaura 11 de Essência com memórias da rota.
  - **Ouro:** Ganha 36 de Escudo e restaura 18 de Essência com memórias da rota.
- **Posicionamento tático:** Âncora versátil de peso ⚖2 para decks de Relíquia; combina Escudo constante com recuperação de Essência.
- **Principais sinergias:** Bússola de Agrimensor · Rádio Imperial de 1922 · Mala Diplomática
- **Lore:** *“Páginas manchadas de óleo que registram estações esquecidas. Mantém a postura e o fôlego do portador.”*


## 🕯 Cartas Amaldiçoadas (3 cartas)

### Bilhete Rasgado (`bilhete_rasgado`)
- **Categoria:** Amaldiçoada · Oculto | **Peso (Carga):** ⚖1 | **Cooldown:** 4.5s | **Preço:** Não vendível (Maldição)
- **Sigilo Latente (extraível no Altar):** ⚡ **Sigilo da Sobrecarga** — *Reduz o cooldown base em 15%, mas causa 4 de dano à sua Essência ao ativar.*
- **Função por Tier:**
  - **Bronze:** Maldição: perde 4 Essência ao ativar. Sacrifique no Altar para extrair Sobrecarga.
  - **Prata:** Maldição: perde 5 Essência ao ativar. Sacrifique no Altar para extrair Sobrecarga.
  - **Ouro:** Maldição: perde 6 Essência ao ativar. Sacrifique no Altar para extrair Sobrecarga.
- **Posicionamento tático:** Mantenha na Maleta fora do combate e sacrifique no Altar para extrair o raro Sigilo da Sobrecarga (-15% cooldown).
- **Principais sinergias:** Altar do Picotador · Qualquer peça de cooldown alto
- **Lore:** *“Rasgado ao meio por um fiscal invisível. Pesa na maleta até ser entregue ao Altar do Picotador.”*

### Corrente Enferrujada (`corrente_enferrujada`)
- **Categoria:** Amaldiçoada · Armadura | **Peso (Carga):** ⚖1 | **Cooldown:** 4.0s | **Preço:** Não vendível (Maldição)
- **Sigilo Latente (extraível no Altar):** ◈ **Sigilo do Espelho** — *Ao ativar, causa 50% do Escudo ganho por esta peça como Dano ao oponente.*
- **Função por Tier:**
  - **Bronze:** Maldição: +6 Escudo, mas +2 Chama em si. Extrai Sigilo Espelho no Altar.
  - **Prata:** Maldição: +9 Escudo, mas +3 Chama em si. Extrai Sigilo Espelho no Altar.
  - **Ouro:** Maldição: +12 Escudo, mas +4 Chama em si. Extrai Sigilo Espelho no Altar.
- **Posicionamento tático:** Evite deixá-la na mesa; sacrifique-a no Altar para gravar o Sigilo do Espelho em uma peça de Escudo.
- **Principais sinergias:** Mala Diplomática · Baú Acorrentado · Altar do Picotador
- **Lore:** *“Fria ao toque, mas queima quem a mantém por muito tempo. Seu metal guarda o reflexo do Sigilo do Espelho.”*

### Ampulheta Vazia (`ampulheta_vazia`)
- **Categoria:** Amaldiçoada · Tempo | **Peso (Carga):** ⚖1 | **Cooldown:** 5.0s | **Preço:** Não vendível (Maldição)
- **Sigilo Latente (extraível no Altar):** 🌀 **Sigilo do Sifão** — *Ao ativar, drena 0.6s de carga de um item inimigo e carrega seu vizinho da direita em +0.6s.*
- **Função por Tier:**
  - **Bronze:** Maldição: congela 1 peça aliada por 1s. Extrai Sigilo Sifão no Altar.
  - **Prata:** Maldição: congela 1 peça aliada por 1.2s. Extrai Sigilo Sifão no Altar.
  - **Ouro:** Maldição: congela 1 peça aliada por 1.4s. Extrai Sigilo Sifão no Altar.
- **Posicionamento tático:** Guarde na Maleta até encontrar um Altar do Picotador e transfira o Sigilo do Sifão para um acelerador rápido.
- **Principais sinergias:** Relógio Parado · Sineta de Embarque · Altar do Picotador
- **Lore:** *“Sem areia para correr, ela rouba segundos das peças vizinhas — mas esconde o segredo do Sigilo do Sifão.”*
