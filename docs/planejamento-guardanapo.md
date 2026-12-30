# Planejamento: Guardanapo

Uma pessoa desenha no celular e o desenho aparece ao vivo na TV, em um guardanapo de bar. O resto da mesa adivinha digitando no próprio celular.

## Regras

| Opção na TV | Valores (padrão em negrito) |
| --- | --- |
| Modo | **Individual** ou Em grupo |
| Tempo | 60, **90** ou 120 segundos |
| Categoria | **Misturadas** ou uma só: Animais, Comes e bebes, Objetos, Lugares, Profissões, Ações, Filmes e desenhos, Esportes e jogos, Coisas do Brasil |
| Cada um desenha | **1**, 2 ou 3 vezes |

**Jogadores:** 3 a 20 no individual, 4 a 20 em grupo. Número ímpar pode.

**Uma rodada**

1. Quem desenha recebe 3 palavras só no celular e escolhe uma em 15 segundos. Sem escolha, fica a primeira.
2. Desenha com o dedo: 10 cores, 3 pontas, borracha, desfazer e limpar (limpar também se desfaz).
3. A TV mostra o desenho, a categoria e um tracinho por letra. Na metade do tempo aparece a primeira letra; em três quartos, mais uma.
4. Todos digitam quantos palpites quiserem. Acento, maiúscula, hífen, artigo e plural não importam. Os errados aparecem na TV. Quem chega muito perto recebe "Quase!" só no próprio celular.
5. A rodada acaba quando todos acertam ou o tempo termina.

**Pontos**

- **Quem adivinha:** 300 para o 1º, 250 para o 2º, depois 220, 200, 180, 160, 140, 120, e 100 do 9º em diante.
- **Quem desenha:** até 300, pelo tempo e por quantos acertaram. Cada pessoa vale uma parte igual desses 300; ao acertar, ela rende de 100% (na hora) a 40% (no último segundo) da sua parte.
- **Em grupo:** todos adivinham todos os desenhos e os pontos vão para o time. Contam os melhores palpites de cada time, na mesma quantidade para os dois, para um time com mais gente não levar vantagem. Os pontos do desenho vão para o time de quem desenhou.

**Fim:** pódio (ou time vencedor) e a galeria com todos os guardanapos da partida.

**Fases:** `times (só em grupo) → escolha → desenho → fim`

## Se alguém some

- Quem ia desenhar está sem sinal há 8 s na escolha: troca de vez com alguém que ainda vai desenhar (do mesmo time, em grupo). Se não houver ninguém, a rodada é pulada.
- Sem sinal há 20 s com o guardanapo em branco: a rodada é pulada. Se já há desenho, os palpites continuam.
- A rodada não espera por quem está sem sinal para acabar.
- TV ou celular recarregado no meio: o desenho volta inteiro.

## Desenho ao vivo

O traço não cabe no estado público, que vai inteiro para todos a cada mudança. Ele tem um canal próprio, `game:draw`:

- O celular guarda a lista completa de operações da rodada (`line`, `more`, `undo`, `clear`) e manda só as novas, a cada 50 ms, dizendo a partir de qual número.
- O servidor confere, junta à sua lista e responde quantas já tem. Se um pacote se perde ou chega repetido, os números mostram e o celular continua do ponto certo.
- Só a TV recebe os traços novos. Quem reconecta (TV ou quem desenha) recebe a lista inteira.
- O quadro tem 240 × 240 pontos, desenhados sem suavização: o traço fica em pixel, como o resto do jogo.

A palavra só vai para o celular de quem desenha. TV e outros celulares recebem os tracinhos.

## Onde fica

| Parte | Arquivos |
| --- | --- |
| Regras | `apps/server/src/games/guardanapo/{definition,schedule,words,guess}.ts` |
| Operações do desenho, usadas pelos dois lados | `packages/shared/src/drawing.ts` |
| Canal ao vivo | `game-runner.ts`, `handlers.ts` e três métodos opcionais em `GameDefinition` |
| Telas | `apps/web/src/games/guardanapo/` |
| Guardanapo e pintor em pixel | `apps/web/src/shared/drawing/` |

A Aldeia Dorme e as regras dos outros jogos ficam como estão. O menu passa a ter sete cartões: quatro em cima e três embaixo.

## Testes

1. **Regras:** ordem e valor dos pontos, times desiguais, palpites, dicas, quedas, operações inválidas e partidas aleatórias inteiras
2. **Protocolo:** traço chega à TV e a mais ninguém, palavra não vaza, reconexão e repetição de pacotes
3. **Navegador:** partida inteira nos dois modos, comparando os pixels da TV com os do celular
4. **Telas cheias:** 20 jogadores na TV e celulares de 320 px, em pé e deitados
