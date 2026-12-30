# PARTY ARCADE --- Documento de concepção e desenho

> **Objetivo:** transformar a ideia em uma plataforma de party games
> multiplayer, apresentada em uma televisão e controlada pelos celulares
> dos participantes.
>
> **Estado:** documento inicial de produto e UX/UI --- versão 0.1\
> **Nome:** PARTY ARCADE (provisório)\
> **Estética:** pixel art colorida, arcade anos 80/90, gradientes neon e
> atmosfera de festa.

------------------------------------------------------------------------

## 1. Visão do produto

O PARTY ARCADE é uma coletânea de jogos sociais para festas, encontros
de amigos e família.

A experiência tem duas telas complementares:

-   **Televisão (Host Screen):** palco principal. Apresenta a sala, os
    jogos, perguntas, animações, cronômetros e resultados.
-   **Celular (Player Controller):** controle individual de cada
    participante. Permite responder, votar, desenhar, escolher opções e
    executar ações.

Os participantes entram por um QR Code ou código curto, sem
instalar um aplicativo e sem criar uma conta.

### Princípios da experiência

1.  **A televisão é o espetáculo.** Todo mundo deve conseguir
    acompanhar o que está acontecendo de longe.
2.  **O celular é o controle.** A interface móvel deve ser simples e
    específica para a ação necessária.
3.  **Entrar tem que ser rápido.** O caminho entre ver o QR Code e estar
    pronto para jogar deve ser curto.
4.  **As regras devem ser óbvias.** Explicar o mínimo necessário antes
    de cada rodada.
5.  **A diversão vem primeiro.** Feedback visual, som, humor e ritmo são
    parte central do produto.
6.  **A plataforma é extensível.** Os jogos compartilham infraestrutura,
    identidade visual e componentes.

------------------------------------------------------------------------

## 2. Público e contextos de uso

### Público principal

-   Grupos de amigos.
-   Famílias e grupos multigeracionais.
-   Festas de aniversário, Natal e Ano-Novo.
-   Eventos e encontros informais.

### Contextos

-   Uma televisão em uma sala, com todos os participantes no mesmo espaço.
-   Um anfitrião cria a sala e controla o início dos jogos.
-   Participantes entram com seus próprios celulares.
-   Alguns jogos são individuais; outros funcionam por equipes, duplas
    ou turnos.

### Escala

A plataforma deve suportar diferentes limites por jogo. Não assumir que
todos os jogos funcionam com o mesmo número de participantes.

------------------------------------------------------------------------

## 3. Identidade visual

### Direção de arte

Criar um universo visual inspirado nos fliperamas dos anos 80 e 90,
reinterpretado com acabamento moderno.

**Palavras-chave:** pixel art, arcade, festa, neon, divertido,
expressivo, colorido, nostálgico, energético.

### Paleta inicial

  Cor             Hex         Uso
  --------------- ----------- ---------------------------------
  Roxo profundo   `#211044`   Fundo principal
  Azul arcade     `#2357FF`   Ações e destaques
  Rosa neon       `#FF3D9A`   Destaques e elementos sociais
  Laranja         `#FF8A32`   Energia, avisos e prêmios
  Amarelo         `#FFE45C`   Pontuação e chamadas de atenção
  Ciano           `#36E5E8`   Elementos secundários
  Verde           `#6CFF91`   Sucesso e respostas certas
  Quase preto     `#100D20`   Fundo escuro

A paleta é uma hipótese inicial. Deve ser validada em telas de televisão
e celulares.

### Regras visuais

-   Usar fundos escuros para realçar elementos luminosos.
-   Reservar gradientes para botões principais, títulos, cards e
    momentos especiais.
-   Usar pixel art nos personagens, ícones e ilustrações.
-   Criar um grid e espaçamentos consistentes.
-   Garantir contraste e legibilidade a vários metros de distância.
-   Evitar excesso de efeitos simultâneos.
-   Usar scanlines, brilho CRT e ruído com moderação.
-   Não sacrificar legibilidade em nome da estética retro.

### Tipografia

Definir duas famílias tipográficas:

-   **Display:** fonte pixelada para títulos, pontuações e chamadas
    curtas.
-   **Interface:** fonte sans-serif muito legível para instruções,
    descrições e texto corrido.

Não usar uma fonte pixelada em parágrafos longos ou instruções pequenas.

### Componentes visuais a desenhar

-   Botão principal e botão secundário.
-   Card de jogo.
-   Avatar de jogador.
-   Etiqueta de estado.
-   Indicador de conexão.
-   Cronômetro.
-   Placar e ranking.
-   Modal de confirmação.
-   Painel de instruções.
-   Tela de vitória.
-   Tela de erro/desconexão.
-   QR Code e código da sala.

------------------------------------------------------------------------

## 4. Mascote

### Conceito

Uma caneca de cerveja alegre, em pixel art, que funciona como anfitrião e
personagem recorrente da plataforma.

### Características

-   Corpo de caneca com cerveja dourada.
-   Espuma branca abundante.
-   Olhos expressivos e sorriso carismático.
-   Braços e pernas pequenos.
-   Luvas e sapatos de inspiração arcade.
-   Silhueta simples, reconhecível mesmo em tamanho reduzido.

### Personalidade

Extrovertido, brincalhão, competitivo e festeiro. Faz comentários
curtos, celebra vitórias e reage aos acontecimentos.

### Expressões e poses necessárias

-   Neutro / boas-vindas.
-   Feliz.
-   Muito empolgado.
-   Surpreso.
-   Confuso.
-   Pensativo.
-   Triste por perder.
-   Rindo.
-   Comemorando uma vitória.
-   Apontando para um botão ou instrução.
-   Dançando.
-   Apresentando o próximo jogo.

### Entregáveis do mascote

-   Desenho de referência (frente, lado e costas).
-   Paleta de cores.
-   Sprite base.
-   Folha de expressões.
-   Folha de poses.
-   Animações simples: idle, acenar, pular e comemorar.
-   Versão pequena para avatar/ícone.
-   Versão grande para telas de apresentação.

**Nota:** o personagem deve ser simpático e divertido, mas a plataforma
não deve exigir consumo de álcool para participar. O mascote é uma
identidade visual, não uma mecânica de jogo.

------------------------------------------------------------------------

## 5. Arquitetura de informação

### Navegação principal da televisão

1.  Tela inicial.
2.  Criar sala.
3.  Sala de espera.
4.  Biblioteca de jogos.
5.  Apresentação do jogo e regras.
6.  Partida em andamento.
7.  Resultados da rodada.
8.  Ranking geral.
9.  Próximo jogo / voltar à biblioteca.

### Navegação do celular

1.  Entrar em uma sala.
2.  Escolher nome.
3.  Escolher avatar.
4.  Estado de espera.
5.  Controlador específico do jogo.
6.  Resultado individual / estado da rodada.
7.  Esperar pela próxima rodada.

O celular não precisa reproduzir a navegação da televisão. Deve
mostrar apenas o que é relevante para o participante naquele momento.

------------------------------------------------------------------------

## 6. Fluxos principais

### Fluxo A --- Criar e entrar em uma sala

1.  Anfitrião abre a plataforma na televisão.
2.  Seleciona **Criar sala**.
3.  O sistema cria uma sala e apresenta QR Code e código curto.
4.  Participantes leem o QR Code ou digitam o código no navegador.
5.  Cada participante escolhe nome e avatar.
6.  A televisão atualiza a lista de participantes em tempo real.
7.  O anfitrião seleciona **Começar** quando o grupo estiver pronto.

**Estados a desenhar:**

-   Sala vazia.
-   Primeiro jogador entrou.
-   Vários jogadores entraram.
-   Jogador perdeu a conexão.
-   Jogador se reconectou.
-   Sala cheia, se existir limite.
-   Código inválido ou sala inexistente.

### Fluxo B --- Escolher e iniciar um jogo

1.  Anfitrião abre a biblioteca.
2.  Escolhe um jogo.
3.  A televisão mostra descrição, número de jogadores e duração
    estimada.
4.  O anfitrião confirma.
5.  A televisão apresenta as regras.
6.  Os celulares recebem os controles adequados.
7.  A partida começa com uma contagem regressiva.

### Fluxo C --- Terminar uma rodada

1.  O jogo termina por tempo, respostas ou condição específica.
2.  A televisão revela o resultado.
3.  O sistema atualiza a pontuação.
4.  A televisão apresenta o ranking da rodada.
5.  O anfitrião escolhe repetir, selecionar outro jogo ou continuar o
    campeonato.

------------------------------------------------------------------------

## 7. Telas a desenhar

Esta é a lista inicial de wireframes e mockups. Desenhar primeiro em
baixa fidelidade e só depois aplicar a identidade visual.

### 7.1 Televisão --- telas principais

  -----------------------------------------------------------------------
  ID                      Tela                    Elementos essenciais
  ----------------------- ----------------------- -----------------------
  TV-01                   Tela inicial            Logo, mascote, botão
                                                  Jogar, acesso à
                                                  biblioteca

  TV-02                   Criar sala              QR Code, código,
                                                  instruções de entrada

  TV-03                   Sala de espera          Jogadores, avatares,
                                                  anfitrião, botão
                                                  Começar

  TV-04                   Biblioteca              Grid de jogos  ,
                                                  categorias, filtros

  TV-05                   Detalhe do jogo         Descrição, jogadores,
                                                  duração, regras

  TV-06                   Contagem regressiva    Nome do jogo, instrução
                                                  curta, contagem

  TV-07                   Jogo em andamento       Área principal do jogo,
                                                  tempo, estado da rodada

  TV-08                   Resultado da rodada     Vencedores, respostas e
                                                  pontuação

  TV-09                   Ranking geral           Classificação, pontos
                                                  acumulados

  TV-10                   Fim do campeonato       Pódio, campeão,
                                                  estatísticas e
                                                  celebração

  TV-11                   Pausa                   Estado da partida e
                                                  opções do anfitrião

  TV-12                   Erro / reconexão        Mensagem clara e estado
                                                  da conexão
  -----------------------------------------------------------------------

### 7.2 Celular --- telas comuns

  ID       Tela                     Elementos essenciais
  -------- ------------------------ --------------------------------------------
  MOB-01   Entrar na sala           Campo para código e opção de leitura de QR
  MOB-02   Identidade               Nome e seleção de avatar
  MOB-03   Em espera                Nome da sala, estado e jogadores
  MOB-04   Controlador de escolha   Botões grandes para alternativas
  MOB-05   Controlador de texto     Campo de resposta e enviar
  MOB-06   Controlador de desenho   Área de desenho, cores e limpar
  MOB-07   Controlador de voto      Opções de voto e confirmação
  MOB-08   Resultado                Resposta, pontos e estado pessoal
  MOB-09   Reconexão                Mensagem e tentativa de voltar à sala

### 7.3 Estados transversais

Desenhar também:

-   Carregando.
-   Aguardando outros jogadores.
-   Resposta enviada.
-   Resposta bloqueada.
-   Tempo esgotado.
-   Jogador eliminado (quando aplicável).
-   Conexão instável.
-   Partida interrompida.
-   Anfitrião pausou o jogo.

------------------------------------------------------------------------

## 8. Biblioteca inicial de jogos

A biblioteca deve ser modular. Cada jogo tem regras e controles
próprios, mas utiliza a mesma estrutura de sala, jogadores e pontuação.

### Jogos prioritários para a primeira versão

  -----------------------------------------------------------------------
  Jogo              Tipo              Mecânica          Controles
  ----------------- ----------------- ----------------- -----------------
  Quiz Battle       Conhecimento      Responder a       Escolha múltipla
                                      perguntas         

  Perfil            Adivinhação       Descobrir com     Resposta
                                      dicas             
                                      progressivas      

  Mega Senha        Equipes           Dar dicas para    Texto / turnos
                                      adivinhar         
                                      palavras          

  Impostor          Dedução           Descobrir quem    Texto / votação
                                      não conhece a     
                                      palavra           

  Quem é mais       Social            Votar em uma pessoa Votação
  provável?                                             

  Desenho Maluco    Criatividade      Desenhar e        Canvas
                                      adivinhar         

  Detetive          Investigação      Resolver um caso  Escolhas /
                                      com dicas         discussão

  Reflexo Ninja     Competição        Reagir ao sinal   Botão de ação
  -----------------------------------------------------------------------

### Ideias para futuras versões

-   Quem Sou Eu?
-   Mímica.
-   Verdadeiro ou Falso.
-   Forca Turbo.
-   Associação Maluca.
-   Telefone Sem Fio.
-   Corrida Maluca.
-   Memória Insana.
-   Batata Quente.
-   Duas Verdades e Uma Mentira.
-   Categorias / Stop.
-   Adivinhe a Música (com conteúdo licenciado ou enviado pelo
    usuário).
-   Leilão de Respostas.
-   Palavra Proibida.
-   Estimativa Impossível.

### Ficha de concepção para cada jogo

Duplicar este modelo sempre que for criado um jogo novo:

#### \[NOME DO JOGO\]

-   **Objetivo:**
-   **Resumo:**
-   **Número mínimo de jogadores:**
-   **Número máximo recomendado:**
-   **Duração estimada:**
-   **Modo:** individual / equipes / duplas / cooperativo.
-   **Informação visível na televisão:**
-   **Informação privada no celular:**
-   **Ações disponíveis no celular:**
-   **Como começa a rodada:**
-   **Como termina a rodada:**
-   **Como se determina o vencedor:**
-   **Sistema de pontuação:**
-   **Casos especiais / empates:**
-   **Conteúdo necessário:** perguntas, palavras, dicas, desenhos, etc.
-   **Efeitos visuais e sonoros:**
-   **Estados de erro e reconexão:**

------------------------------------------------------------------------

## 9. Sistema de pontuação e campeonato

### Pontuação

Criar um sistema configurável por jogo, evitando impor uma fórmula única
a todas as mecânicas.

Possíveis critérios:

-   Resposta correta.
-   Velocidade da resposta.
-   Número de dicas usadas.
-   Participação.
-   Vitória da equipe.
-   Bônus por sequência.
-   Penalização, apenas quando fizer sentido para o jogo.

### Campeonato

-   Acumular pontos entre jogos.
-   Mostrar ranking após cada rodada.
-   Permitir jogos individuais e por equipes.
-   Definir se todos os jogos contam para a classificação.
-   Permitir reiniciar o campeonato.
-   Mostrar pódio final.

### Conquistas possíveis

-   Rei do Blefe.
-   Gênio da Noite.
-   Dedos Mais Rápidos.
-   Mestre das Dicas.
-   Artista do Caos.
-   Sobrevivente.
-   Azarão.
-   Maior Reviravolta.

------------------------------------------------------------------------

## 10. Som e movimento

### Som

-   Música ambiente arcade.
-   Entrada de jogador.
-   Confirmação de botão.
-   Resposta certa.
-   Resposta errada.
-   Contagem regressiva.
-   Fim de tempo.
-   Vitória.
-   Revelação de resultado.
-   Subida ao pódio.

Permitir controlar música e efeitos separadamente. A experiência deve
continuar funcional sem som.

### Animação

-   Transições rápidas entre telas.
-   Feedback imediato nos botões.
-   Entrada animada de jogadores.
-   Contagem regressiva expressiva.
-   Partículas em momentos de vitória.
-   Mascote com animações contextuais.
-   Animações curtas para não atrasar o ritmo do jogo.

------------------------------------------------------------------------

## 11. Regras de UX e acessibilidade

-   Texto importante legível de longe na televisão.
-   Botões grandes e confortáveis no celular.
-   Não depender apenas de cor para comunicar estados.
-   Não mostrar informação secreta de um jogador na televisão.
-   Dar feedback claro depois de cada ação.
-   Mostrar se a resposta foi enviada.
-   Evitar formulários longos.
-   Manter as instruções curtas e acompanhadas por exemplos quando
    necessário.
-   Permitir jogar sem som.
-   Considerar participantes com daltonismo e diferentes níveis de
    familiaridade com tecnologia.
-   Não exigir que todos os participantes tenham uma conta.
-   Evitar que um erro de conexão faça perder toda a participação.

------------------------------------------------------------------------

## 12. Estrutura técnica --- referência para o desenho

A concepção visual deve considerar desde o início que existem duas
interfaces sincronizadas.

### Componentes compartilhados

-   Identidade visual.
-   Sistema de cores e tipografia.
-   Botões e cards.
-   Avatares.
-   Jogadores e equipes.
-   Estado da sala.
-   Temporizador.
-   Pontuação.
-   Ranking.
-   Notificações.

### Separação por tela

**Televisão:** interface de apresentação, informação pública e controle
do anfitrião.

**Celular:** interface de ação individual e informação privada do
jogador.

**Servidor:** gerencia o estado oficial da sala e da partida. O cliente não
deve decidir sozinho pontuações ou resultados.

### Princípio de segurança

O estado público do jogo e o estado privado de cada jogador devem ser
separados. Por exemplo, no jogo Impostor, o servidor envia a palavra aos
participantes que a devem conhecer, mas não ao impostor.

------------------------------------------------------------------------

## 13. Plano de trabalho de design

### Fase 1 --- Fundamentos visuais

-   [ ] Definir nome e logotipo.
-   [ ] Fechar paleta de cores.
-   [ ] Escolher fontes.
-   [ ] Definir grid, espaçamentos e raios.
-   [ ] Definir estilo de pixel art.
-   [ ] Criar mascote e primeiras expressões.
-   [ ] Criar biblioteca de ícones.

### Fase 2 --- Wireframes

-   [ ] TV-01 Tela inicial.
-   [ ] TV-02 Criar sala.
-   [ ] TV-03 Sala de espera.
-   [ ] TV-04 Biblioteca.
-   [ ] TV-05 Detalhe do jogo.
-   [ ] TV-07 Jogo em andamento.
-   [ ] TV-08 Resultado.
-   [ ] TV-09 Ranking.
-   [ ] MOB-01 Entrar na sala.
-   [ ] MOB-02 Nome e avatar.
-   [ ] MOB-03 Em espera.
-   [ ] MOB-04 Controlador de escolha.
-   [ ] MOB-05 Controlador de texto.
-   [ ] MOB-06 Controlador de desenho.
-   [ ] MOB-07 Controlador de voto.

### Fase 3 --- Protótipo visual

-   [ ] Aplicar identidade visual às telas principais.
-   [ ] Criar componentes reutilizáveis.
-   [ ] Desenhar estados vazios, carregamento e erro.
-   [ ] Criar protótipo navegável.
-   [ ] Testar legibilidade em uma televisão.
-   [ ] Testar uso com uma mão no celular.

### Fase 4 --- Protótipo de jogo

-   [ ] Escolher um jogo simples para validar o fluxo completo.
-   [ ] Desenhar a tela da televisão.
-   [ ] Desenhar o controlador móvel.
-   [ ] Simular entrada de vários jogadores.
-   [ ] Validar estados de espera, resposta e resultado.

### Fase 5 --- Preparação para desenvolvimento

-   [ ] Documentar componentes.
-   [ ] Definir estados e transições.
-   [ ] Definir comportamento responsivo.
-   [ ] Exportar sprites e assets.
-   [ ] Preparar especificações para desenvolvimento.

------------------------------------------------------------------------

## 14. Critérios de sucesso do primeiro protótipo

O protótipo estará pronto para avançar quando:

-   Uma pessoa conseguir entender como criar uma sala sem explicação.
-   Um participante conseguir entrar pelo QR Code em poucos
    passos.
-   A televisão mostrar claramente quem entrou.
-   O anfitrião conseguir iniciar um jogo.
-   Cada jogador receber o controlador correto no celular.
-   As ações dos jogadores aparecerem na televisão.
-   O resultado e o ranking forem compreensíveis.
-   A experiência continuar clara mesmo com um grupo grande.
-   A identidade arcade for consistente em todas as telas.

------------------------------------------------------------------------

## 15. Decisões em aberto

Registrar aqui as decisões que ainda precisam ser tomadas:

-   **Nome definitivo:** PARTY ARCADE / outro.
-   **Idioma inicial:** português / português e inglês.
-   **Orientação visual:** pixel art mais 8-bit ou mais 16-bit.
-   **Estilo do mascote:** mais fofo, mais cômico ou mais irreverente.
-   **Modo de campeonato:** sempre disponível ou opcional.
-   **Equipes:** criação manual, automática ou ambas.
-   **Conteúdo:** perguntas e palavras incluídas, editáveis pelo
    anfitrião ou ambas.
-   **Persistência:** salvar resultados apenas durante a sessão ou
    também entre sessões.
-   **Limites de jogadores:** definidos individualmente para cada jogo.

------------------------------------------------------------------------

## 16. Próximo passo recomendado

Começar por desenhar apenas estas cinco telas:

1.  **Tela inicial da televisão** --- define a personalidade e o impacto
    visual.
2.  **Sala de espera da televisão** --- valida QR Code, código e entrada
    de jogadores.
3.  **Biblioteca de jogos da televisão** --- define como a coletânea
    será explorada.
4.  **Entrada e espera no celular** --- valida a experiência de
    participação.
5.  **Um jogo completo em ambas as telas** --- demonstra como televisão
    e celulares trabalham em conjunto.

Não desenhar todos os jogos agora. Primeiro validar o sistema visual e a
experiência comum; depois criar os controladores específicos de cada
mecânica.
