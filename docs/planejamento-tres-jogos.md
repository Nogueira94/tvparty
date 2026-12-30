# Planejamento: Saideira, Sai um Chope! e Tá Quente, Tá Frio

Três jogos novos no bar do Caneco: um de velocidade, um cooperativo e um de opinião. Mesmo visual, mesma sala, tudo em português do Brasil. A Aldeia Dorme e as regras dos outros jogos ficam como estão.

## 1. Saideira (velocidade)

Uma fila de desafios de poucos segundos, cada vez mais rápidos, até sobrar uma pessoa de pé no balcão.

| Opção na TV | Valores (padrão em negrito) |
| --- | --- |
| Modo | **Individual** (2 a 20) ou Em grupo (4 a 20) |
| Chopes | 2, **3** ou 5 por pessoa |
| Rodadas | 1, **3** ou 5 |

**Uma rodada:** a TV grita a ordem, todos fazem no celular, a TV mostra quem perdeu um chope. Quem erra perde. Se pouca gente errou, os últimos também perdem (até 1 em cada 4 pessoas perde por desafio). Se todos erram, a casa perdoa. A rodada acaba quando sobra uma pessoa.

| Desafio | O que fazer |
| --- | --- |
| Enche! | Segurar o dedo e soltar na linha. Vale a pontaria |
| Pega a mosca! | Tocar na mosca que foge |
| Abre! | Deslizar para cima com força, uma vez por garrafa |
| Fecha a conta! | Somar e tocar no total |
| Acha o intruso! | Tocar no copo diferente |
| O Caneco mandou… | Apertar só se a ordem for dele; se for do garçom, não tocar |
| Não encosta! | Não tocar em nada, por mais que o celular implore |
| Na ordem! | Tocar nas bolachas de chope em ordem |
| Tim-tim! | Tocar quando os copos se encontram. Vale a pontaria |
| Limpa isso! | Esfregar até a sujeira sumir |

**Chato do Bar (só no individual):** quem fica sem chope pode jogar **um** guardanapo por rodada na tela de alguém. Se essa pessoa perder o chope, o Chato volta com 1. Na final, com duas pessoas de pé, não vale mais.

**Pontos:** 50 por desafio sem perder chope, 30 a mais para o melhor, 300 para quem sobra. Em grupo, os chopes são somados e ninguém sai: o time que seca primeiro perde, e cada rodada ganha vale 100.

**Troféus:** Dedo de Ouro (mais vezes o melhor), Mão Furada (mais chopes perdidos), Chato Profissional (mais guardanapos certeiros).

**Justiça:** o tempo é medido no próprio celular e conferido pelo servidor, que só aceita até 1 s de diferença para o relógio dele. Wi-Fi lento não tira chope de ninguém.

## 2. Sai um Chope! (cooperativo)

Cada celular mostra um pedido e botões do bar. O pedido quase sempre está no botão de outra pessoa: é preciso gritar.

| Opção na TV | Valores |
| --- | --- |
| Modo | **Todos juntos** (2 a 20) ou Dois bares (4 a 20) |
| Movimento | Calmo, **Normal** ou Fogo |

**Turnos** de 40 s, cada um com menos paciência que o anterior. Cliente que cansa de esperar vai embora; apertar o que ninguém pediu manda embora o cliente de quem apertou. O bar aguenta 6 perdas mais 1 a cada 2 pessoas, e recupera 2 a cada turno.

- **Todos juntos:** acaba quando a paciência acaba (ou no turno 12). Vale o recorde da noite.
- **Dois bares:** 5 turnos ao mesmo tempo. Sem paciência, o bar fecha por 8 s. Ganha quem fizer mais pontos.

**Imprevistos**, um por turno a partir do segundo e dois a partir do sexto: **Acabou a luz** (botões só com o desenho), **Troca de turno** (os botões mudam de celular na metade), **Chegou excursão** (todos brindam juntos, com até 1,5 s de diferença) e **Cliente indeciso** (o pedido muda no meio).

**Mesa cheia:** os pedidos ao mesmo tempo são no máximo 6, mais 1 a cada 3 pessoas acima de 6. Com mais de 14 pessoas em um bar, são 3 botões por celular em vez de 4.

**Pontos:** 10 × turno por cliente. **Troféus:** Garçom do Mês, Dedo Nervoso, Surdo do Balcão.

## 3. Tá Quente, Tá Frio (opinião)

| Opção na TV | Valores |
| --- | --- |
| Modo | **Individual** (3 a 20) ou Em grupo (4 a 20) |
| Tempo do palpite | 20, **30** ou 45 s |
| Cada um dá a dica | **1**, 2 ou 3 vezes |

1. A TV mostra um termômetro com dois opostos. Só uma pessoa vê onde está o ponto secreto e escreve uma dica, sem números, em 45 s. Pode trocar o termômetro uma vez.
2. Os outros arrastam o marcador no celular. A TV só mostra quem já cravou.
3. A TV revela os palpites e, por último, o ponto.

**Pontos:** 300 até 2 graus de distância, caindo até zero a 35. Quem dá a dica ganha a média da mesa. Em grupo, cada time ganha a média dos seus.

**Troféus:** Alma Gêmea (só para quem ficou, em média, a até 15 graus um do outro), Do Contra e Na Mosca.

## Se alguém some

- **Saideira:** quem está sem sinal erra o desafio; ninguém espera por essa pessoa.
- **Sai um Chope!:** os pedidos não caem nos botões de quem está sem sinal, e os que já estavam lá trocam sem multa.
- **Tá Quente, Tá Frio:** sem sinal há 8 s na vez de dar a dica, a vez passa para outra pessoa.
- Celular ou TV recarregados voltam para o mesmo ponto.

## Mudanças no motor, todas opcionais

| O quê | Para quê |
| --- | --- |
| `pollMs` | Conferir o relógio a cada 100 ms nos jogos rápidos |
| `getAwards` | Troféus no fim, na TV e no celular de quem ganhou |
| `getRecord` | Recorde da noite, guardado na sala |

## Testes

1. **Regras:** cada desafio, empates, times desiguais, quedas, trapaça no relógio e centenas de partidas aleatórias
2. **Ritmo:** mesas simuladas de vários tamanhos, para a partida durar o combinado
3. **Protocolo:** segredos não vazam, reconexão, partidas inteiras
4. **Navegador:** partidas inteiras com gestos de verdade nos desafios
5. **Telas cheias:** 20 pessoas na TV, celulares de 320 px, em pé e deitados
