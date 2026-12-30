# TV Party Games

Jogos de festa para uma TV e os celulares de todo mundo. Sem aplicativo e sem conta. A TV é um bar, o Caneco (o copo de chope) comanda, e os jogadores ficam no balcão.

## Como começar

```bash
npm install -g pnpm   # se precisar
pnpm install
pnpm dev              # servidor na :3001, web na :5173
```

1. **TV:** abra `http://localhost:5173`, aperte **Jogar** e escolha um jogo.
2. **Celulares** (no mesmo Wi-Fi): leia o QR Code ou abra o endereço que aparece na TV e digite as quatro letras.
3. **TV:** aperte **Começar**. Funciona com mouse, teclado ou controle remoto (setas, OK e Voltar).

Enquanto `pnpm dev` está rodando, qualquer aparelho da mesma rede consegue abrir o jogo e ler o código do projeto. Não rode em Wi-Fi público.

Reinicie o `pnpm dev` depois de mudar o `tailwind.config.ts`: o Vite que já está aberto pode continuar com o antigo.

## Jogos

| Jogo | Jogadores | Ideia |
| --- | --- | --- |
| Quiz Battle | 2–20 | Perguntas contra o relógio, quem é rápido ganha mais |
| Perfil | 2–16 | Dicas do vago ao óbvio, acerte antes |
| Mega Senha | 1–20 | A mesa toda tenta abrir um cofre |
| 3 Pistas | 4–20, número par | Em duplas: um dá as pistas, o outro adivinha de costas para a TV, contra o relógio. Em grupo ou individual |
| Guardanapo | 3–20 (4 em grupo) | Um desenha no celular, o desenho aparece ao vivo na TV e a mesa adivinha digitando. Individual ou em grupo |
| Saideira | 2–20 (4 em grupo) | Desafios de segundos no celular. Errou ou ficou por último, perde um chope; quem seca vira o Chato e atrapalha. Individual ou em grupo |
| Sai um Chope! | 2–20 (4 com dois bares) | O pedido está no seu celular e o botão no de outra pessoa: grite! Todos juntos pelo recorde da noite, ou dois bares |
| Tá Quente, Tá Frio | 3–20 (4 em grupo) | Uma pessoa vê o ponto secreto e dá uma dica; a mesa marca no termômetro. Individual ou em grupo |
| Detetive | 3–10 | Um detetive, um culpado e perguntas de sim ou não |
| Aldeia Dorme | 5–16 | A TV narra, os lobos atacam de noite e a aldeia vota de dia |

## Estrutura

```
apps/server     Express + Socket.io, a única fonte da verdade
apps/web        React + Vite, TV (/ e /tv) e celular (/join/:code)
packages/shared Tipos usados pelos dois
test-games.mjs  Testes de protocolo: salas e todos os jogos
e2e             Partidas no navegador, som e fiscal de layout
scripts         A esteira (pnpm check)
docs            Planejamento dos jogos
```

- `apps/web/src/audio`: músicas, ambientes e efeitos, gerados com WebAudio (sem arquivos de áudio)
- `apps/web/src/shared/pixel`: logos dos jogos, ícones, petiscos, tampinhas, clientes e o cardápio (`packages/shared/src/menu.ts` diz o que o bar serve)
- `apps/web/src/shared/drawing`: o guardanapo e o pintor em pixel. As operações do desenho ficam em `packages/shared/src/drawing.ts`
- `apps/web/src/theme/games.ts`: cor, frase, passos e música de cada jogo
- `apps/web/tailwind.config.ts` e `src/index.css`: paleta, fontes e caixas em pixel (`.px`)

As telas da TV são desenhadas em `rem` em um palco de 120 × 67,5 rem, que se ajusta a qualquer TV. Sempre que couber, use textos de 1,5rem ou mais.

Todo texto do produto é em português do Brasil.

## Verificações

```bash
pnpm check            # tudo, em portas próprias: não encosta no pnpm dev
```

Precisa do Edge, do Chrome ou do Chromium do Playwright instalado (`BROWSER_CHANNEL` escolhe um). Também dá para rodar em partes:

```bash
pnpm typecheck
pnpm test:unit        # regras dos seis jogos mais novos, com centenas de partidas aleatórias
pnpm test             # protocolo; precisa do servidor rodando (SERVER_URL muda o endereço)
pnpm test:e2e         # navegador; precisa do pnpm dev rodando (BASE_URL e DEV_URL mudam os endereços)
```

As telas capturadas ficam em `e2e/capturas`.

## Produção

```bash
pnpm install
pnpm build
PORT=8080 pnpm start  # site e servidor na mesma porta (padrão 3001)
```

Use um só processo: as salas ficam na memória, então reiniciar o servidor encerra as partidas. Atrás de um proxy, libere WebSocket em `/socket.io`. `GET /health` responde quando está no ar.

## Como adicionar um jogo

1. `apps/server/src/games/JOGO/definition.ts`: implemente `GameDefinition` e registre em `games/registry.ts`. Opcionais: `tick` e `pollMs` (relógio), `getAwards` (troféus no fim) e `getRecord` (recorde da noite)
2. `apps/web/src/types/JOGO.ts`: espelhe o estado público e o privado
3. `apps/web/src/games/JOGO/{context,TV,Mobile,index}.tsx` e registre em `games/registry.ts`
4. `apps/web/src/theme/games.ts`, um logo em `shared/pixel/art.tsx` e o cartão em `MENU`, no `HomeScreen.tsx`
5. Adicione um cenário em `test-games.mjs`, um em `e2e/` e as telas mais cheias em `e2e/telas.mjs`
