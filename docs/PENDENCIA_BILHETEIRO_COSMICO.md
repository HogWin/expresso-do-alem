# O Bilheteiro — Sombra & Lembrança Esquecida pelo Tempo

## Direção de Arte Aplicada
> "torne ele mais como uma sombra não necessariamente um fantasma mesmo, como se fosse uma lembrança vaga de algo que ja foi esquecido pelo tempo"

## O que foi entregue e verificado
- **[conductor.py](../blender_scripts/props/conductor.py) & [utils.py](../blender_scripts/utils.py)**:
  - Removidos todos os elementos neon/coloridos (fitas ciano/violeta, esferas brancas e anéis brilhantes).
  - Paleta de **fuligem fosca, cinza-sépia desbotado e bronze oxidado pelo tempo** (`Specular` quase nulo e `Roughness = 0.94..0.99`), absorvendo a luz da cabine como uma sombra viva estilo *Inscryption*.
  - Parte inferior contínua (`Ghost_ShadowShroud`) com transparência gradual por vértice (`COLOR_0` RGBA + `BLEND`) e filamentos orgânicos de fumaça escura que se desfazem suavemente no ar sem tocar banco, mesa ou chão.
  - Atrás do quepe: fragmentos incompletos e oxidados de um **relógio de estação partido** (`ClockRelic_*`), evocando um tempo esquecido.
  - Na palma esquerda voltada para cima: um **relógio de bolso oxidado** (`LHand_ForgottenWatchCase`) com uma tênue brasa de memória.
- **[scene3d.js](../src/scene3d.js)**:
  - Removida a luz azulada artificial e adicionado shader GLSL em tempo real (`applyConductorShadowMaterials`) que ondula sutilmente a silhueta, suaviza as bordas por Fresnel e dissolve a barra do sobretudo em fumaça escura animada.
  - Adicionados 22 véus suaves de fumaça de sombra e 14 grãos tênues de poeira sépia (`buildConductorShadowMist`) subindo e desaparecendo lentamente ao redor dele.
