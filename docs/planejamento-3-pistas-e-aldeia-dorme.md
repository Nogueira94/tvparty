# Planejamento: 3 Pistas e Aldeia Dorme

Dois jogos novos dentro da arquitetura atual: o servidor é a única fonte da verdade, a TV mostra o que todos podem ver e cada celular recebe só o seu segredo.

## 1. 3 Pistas

Jogado em voz alta, em duplas, com uma **cadeira de costas para a TV**. As pistas são livres, uma palavra por vez: quem manda é o relógio.

| Opção na TV | Valores (padrão em negrito) |
| --- | --- |
| Modo | **Em grupo** ou Individual |
| Palavras por rodada | 5, **10** ou 15 |
| Tempo por rodada | 45, **60** ou 90 segundos |
| Pules por rodada | 1, **3** ou 5 |
| Cada um joga | 1, **2** ou 3 vezes |

**Jogadores:** 4 a 20, sempre em número par, porque tudo é em dupla. Com número ímpar a TV avisa e não começa.

**Os dois modos**

| | Em grupo | Individual |
| --- | --- | --- |
| Dupla | Duas pessoas do mesmo time | Sorteada entre todos |
| Quem pontua | O time | As duas pessoas da dupla, os mesmos pontos |
| Vence | O time com mais pontos | Quem tiver mais pontos no ranking |
| Rodadas | Os times se alternam e jogam o mesmo número de vezes | Todos jogam o mesmo número de vezes. Na 2ª vez os papéis se invertem e a dupla muda |

**Uma rodada**

1. A TV chama a dupla: o **mestre** dá as pistas e a outra pessoa senta na **cadeira**. O mestre toca em Começar.
2. A palavra aparece na TV e no celular do mestre. Ele fala quantas pistas quiser, uma palavra por vez.
3. O mestre marca **CORRETO** ou **PULAR**. Pular troca a palavra e gasta um dos pules da rodada; a meta de palavras não muda. **Desfazer** volta um toque errado e devolve o pule.
4. A rodada acaba quando a meta é batida ou o tempo termina.

**Pontos**

- Cada palavra começa valendo 300 e cai até 100 em 15 segundos. Quem acerta rápido ganha mais.
- Bateu a meta antes do tempo: mais 20 pontos por segundo que sobrou.

**Fases:** `times → preparar → valendo → fim_vez`

**Se alguém some**

- Mestre chamado e sem sinal por 20 s: a dupla troca de papel. Se o celular da outra pessoa também estiver fora, no modo em grupo um colega assume; no individual a rodada é pulada.
- Mestre sem sinal por 6 s no meio da rodada: outra pessoa recebe os botões até ele voltar. Os pontos continuam sendo da dupla.
- Trocar quem senta: em grupo, por um colega de time. No individual, por alguém que ainda vai jogar, para todos continuarem com o mesmo número de rodadas.
- O celular de quem está na cadeira pode dormir à vontade.

**O que muda no código:** só o 3 Pistas, as opções dele na sala, e um campo `evenPlayers` em `GameInfo` que o servidor confere antes de começar. A Aldeia Dorme e os outros jogos ficam como estão.

## 2. Aldeia Dorme

A TV é o narrador: escreve a história na tela, letra a letra, sem voz. O som ambiente acompanha a hora: vento, coruja, batida grave e nota tensa de noite; grilos no fim da tarde; passarinhos, brisa e música leve de dia.

| Papel | Time | O que faz |
| --- | --- | --- |
| Aldeão | Aldeia | Desconfia, discute e vota |
| Lobo | Lobos | À noite, escolhe com os outros lobos quem morre |
| Caçador | Aldeia | Quando morre, pode levar alguém junto |
| Cartomante | Aldeia | Pergunta aos mortos se alguém é lobo |
| Bobo da corte | Sozinho | Quer morrer. Se morrer, o jogo acaba e ele vence |

5 a 16 jogadores. Lobos: 1 (5 a 7 jogadores), 2 (8 a 11), 3 (12 a 16). Os outros três papéis especiais aparecem uma vez cada.

**Uma volta**

1. **Noite (35 s).** Todos os vivos escolhem alguém em telas iguais. Só a escolha dos lobos mata. As outras servem para ninguém ser descoberto por estar, ou não, mexendo no celular.
2. **Espíritos (15 s).** Os mortos conhecem todos os papéis e respondem à cartomante: "é lobo?". Podem mentir. Só ela vê o placar, sem saber quem disse o quê.
3. **Amanhecer.** A TV conta quem morreu e qual era o papel.
4. **Debate (1, 2 ou 3 min).** Termina antes se todos marcarem que estão prontos.
5. **Votação (40 s).** O mais votado sai. Empate ou maioria em "ninguém": ninguém sai.

**Fim:** bobo morto por qualquer causa → bobo vence. Sem lobos → aldeia vence. Lobos em número igual ou maior que o resto → lobos vencem. Na 12ª noite sem decisão, os lobos vencem. Quem vence ganha 1000 pontos, vivo ou morto.

**Fases:** `papeis → noite → espiritos → anuncio → (cacador → anuncio) → debate → votacao → anuncio → … → fim`

**Segredos que nunca vão para a TV nem para o celular errado:** papel dos vivos, quem são os lobos, escolhas da noite, resposta dos espíritos e votos antes da apuração.

**Se alguém some:** a mesa espera 10 s e segue. Duas noites inteiras sem sinal: a pessoa "foi embora da aldeia", sem contar como morte.

## 3. Arte e som

Mesmas regras do bar do Caneco: grade pequena de pixels, contorno `#1C0C33`, paleta atual.

- Logos: balão com três pontos (3 Pistas) e lobo na lua (Aldeia Dorme)
- 5 personagens (aldeão, lobo, caçador, cartomante, bobo), lápide, lua, sol e casa
- Cenário: aldeia à noite e de dia, com uma casa por jogador. A luz apaga quando ele morre
- A cadeira do 3 Pistas
- Músicas: programa de auditório, noite e dia. Ambientes: noite, fim de tarde e dia. Efeitos: uivo, galo, sino, tiro e a letra do narrador

## 4. Onde entra no código

| Parte | Arquivos |
| --- | --- |
| Regras | `apps/server/src/games/{tres-pistas,aldeia-dorme}/definition.ts`, `words.ts` |
| Telas | `apps/web/src/games/{tres-pistas,aldeia-dorme}/{context,TV,Mobile,Final,index}.tsx` |
| Tipos | `apps/web/src/types/{tres-pistas,aldeia-dorme}.ts` |
| Arte, tema e som | `shared/pixel/{art,village}.tsx`, `theme/games.ts`, `audio/{songs,sound}.ts` |
| Reações da TV | `tv/useDirector.ts` |

O motor (`game-runner`, `room`, `handlers`) não muda. O cardápio passa de 4 cartões em linha para 6 em duas linhas.

## 5. Produção

Encontrado ao planejar: `pnpm build` passava, mas o servidor compilado **não subia** e não entregava a página. Corrigido: `pnpm build && pnpm start` coloca tudo em uma porta só (`PORT`, padrão 3001).

## 6. Esteira de testes

`pnpm check` roda tudo em portas próprias, sem encostar no `pnpm dev`:

1. **Tipos** e **build** de produção
2. **Regras** (`pnpm test:unit`): cada regra acima, mais centenas de partidas aleatórias com relógio simulado. Toda partida precisa terminar e nenhum segredo pode vazar
3. **Protocolo** (`pnpm test`): TVs e celulares falsos por sockets reais, nos seis jogos
4. **Navegador** (`pnpm test:e2e`): partidas completas clicadas na TV e nos celulares, contra o build de produção, e checagem de texto cortado em TV 720p e celulares de 320 px, 390 px e deitado

A mesma sequência fica pronta para o GitHub Actions em `.github/workflows/ci.yml`.

**Pronto quando:** `pnpm check` passar inteiro, sem erro no console, e os jogos antigos continuarem passando.
