# TV Party Games

Party games for one TV and everybody's phones. No app and no account. The TV is a bar, Caneco (the beer mug) runs it, and the players sit at the counter.

The code and the docs are in English. Everything the players see is in Brazilian Portuguese.

## Getting started

You need Node.js 24 or newer.

```bash
npm install -g pnpm   # if you need it
pnpm install
pnpm dev              # server on :3001, web on :5173
```

1. **TV:** open `http://localhost:5173`, press **Jogar** (play) and choose a game.
2. **Phones** (on the same Wi-Fi): scan the QR code, or open the address shown on the TV and type the four letters.
3. **TV:** press **Começar** (start). A mouse, a keyboard or a remote control will do (arrows, OK and Back).

While `pnpm dev` is running, any device on the same network can open the game and read the source code. Do not run it on public Wi-Fi.

Restart `pnpm dev` after changing `tailwind.config.ts`: a Vite that is already open may keep the old one.

## Games

| Name on screen | Name in the code | Players | Idea |
| --- | --- | --- | --- |
| Quiz Battle | `quiz-battle` | 2–20 | Questions against the clock; the faster you are, the more you earn |
| Perfil | `profile` | 2–16 | Clues from vague to obvious; get it before the others |
| Mega Senha | `code-breaker` | 1–20 | The whole table tries to open a safe |
| 3 Pistas | `three-clues` | 4–20, even | In pairs: one gives clues, the other guesses with their back to the TV, against the clock. Teams or individual |
| Guardanapo | `napkin-draw` | 3–20 (4 in teams) | One draws on their phone, the drawing appears live on the TV and the table guesses by typing. Individual or teams |
| Saideira | `last-call` | 2–20 (4 in teams) | Tasks of a few seconds on the phone. A miss or coming last costs a beer; whoever runs dry becomes a pest and gets in the way. Individual or teams |
| Sai um Chope! | `order-up` | 2–20 (4 with two bars) | The order is on your phone and the button is on somebody else's: shout! All together for the record of the night, or two bars |
| Tá Quente, Tá Frio | `hot-or-cold` | 3–20 (4 in teams) | One person sees the secret target and gives a clue; the table marks it on a thermometer. Individual or teams |
| Barril de Pólvora | `powder-keg` | 4, 6 or 9 | In pairs or trios: one phone shows a barrel about to blow up, the others have the manual. Talk, and disarm it before the other teams |
| Detetive | `detective` | 3–10 | A detective, a culprit and yes-or-no questions |
| Aldeia Dorme | `sleeping-village` | 5–16 | The TV narrates, the wolves attack at night and the village votes by day |

The rules of the newer games are in [`docs`](docs).

## Structure

```
apps/server     Express + Socket.io, the single source of truth
apps/web        React + Vite, TV (/ and /tv) and phone (/join/:code)
packages/shared Types used by both
test-games.mjs  Protocol tests: rooms and every game
e2e             Matches in the browser, sound and a layout inspector
scripts         The pipeline (pnpm check) and the container check
docs            Design of the games and the product concept
mascot          Caneco: sprites, the generator and an Android version
```

- `apps/web/src/audio`: songs, ambiences and effects, generated with WebAudio (no audio files)
- `apps/web/src/shared/pixel`: game logos, icons, snacks, bottle caps, customers and the menu (`packages/shared/src/menu.ts` says what the bar serves)
- `apps/web/src/shared/drawing`: the napkin and the pixel painter. The drawing operations live in `packages/shared/src/drawing.ts`
- `apps/web/src/theme/games.ts`: colour, tagline, steps and song of each game
- `apps/web/tailwind.config.ts` and `src/index.css`: palette, fonts and pixel boxes (`.px`)

TV screens are drawn in `rem` on a stage of 120 × 67.5 rem, which fits any TV. Whenever there is room, use text of 1.5rem or more.

## Conventions

- **English:** file names, identifiers, comments, tests, commits and docs.
- **Brazilian Portuguese:** everything a player can read or hear through a screen reader, including `aria-label`s and the error messages the server sends to the screen.

## Checks

```bash
pnpm check            # everything, on its own ports: never touches pnpm dev
```

It needs Edge, Chrome or Playwright's Chromium installed (`BROWSER_CHANNEL` picks one). You can also run it in parts:

```bash
pnpm typecheck
pnpm test:unit        # rules of the seven newest games, with hundreds of random matches
pnpm test             # protocol; needs a running server (SERVER_URL changes the address)
BASE_URL=http://localhost:5173 pnpm test:e2e   # browser; needs pnpm dev running
```

Screenshots are saved in `e2e/screenshots`. `CPU_SLOWDOWN=4 pnpm test:e2e` plays as if on a machine four times slower, which helps to find tests that only pass on fast computers.

## Docker

A container is a closed box with the game and everything it needs. It is the easiest way to leave the game running on a Raspberry Pi or on a server. You need Docker with Compose, `make` and `git`. To change the code, `pnpm dev` is still the best way.

### At home: this computer or a Raspberry Pi

```bash
make up        # builds, starts and prints the addresses for the TV and the phones
make status    # is it running?
make logs      # what it says (Ctrl+C to leave)
make down      # stops it
```

- It starts by itself after a restart of the machine, unless you stopped it.
- To use another port: `make up PORT=9000`.
- **QR code:** when the TV opens `localhost`, the QR code uses the address of the machine, found by `make up`. If it is wrong (with a VPN, for example), say it yourself: `make up LAN_IP=192.168.0.10`. When the TV opens the game by its address, there is nothing to set.
- **Raspberry Pi:** it needs a 64-bit system. Raspberry Pi OS may warn that it cannot limit the memory; the game works anyway.

### On a server

```bash
make up-public                     # behind the proxy the server already has
make up-public DOMAIN=example.com  # with a proxy (Caddy) and HTTPS included
```

- Without `DOMAIN`, the game only answers on `127.0.0.1:8080`. Point your proxy there and allow WebSocket on `/socket.io`.
- With `DOMAIN`, the address must already point to the server, and ports 80 and 443 must be free. Caddy gets the certificate by itself.
- **Update:** `git pull`, then the same command again. Rooms live in memory, so an update ends the matches that are being played.

### How it is protected

The game runs without administrator rights, on a read-only disk, with limits of memory and processes. The files are `Dockerfile`, `compose.yaml` (what is the same everywhere), `compose.override.yaml` (at home), `compose.public.yaml` (on a server) and `Caddyfile`.

`make check-image` needs Node.js 24 and `pnpm install`. It builds the image for both kinds of processor, plays every game against it, tries it behind HTTPS and removes what it created. It takes about a minute.

## Production without Docker

```bash
pnpm install
pnpm build
PORT=8080 pnpm start  # site and server on the same port (3001 by default)
```

Use a single process: rooms live in memory, so restarting the server ends the matches. Behind a proxy, allow WebSocket on `/socket.io`. `GET /health` answers when the server is up.

## Adding a game

1. `apps/server/src/games/GAME/definition.ts`: implement `GameDefinition` and register it in `games/registry.ts`. Optional: `tick` and `pollMs` (clock), `getAwards` (awards at the end) and `getRecord` (record of the night)
2. `apps/web/src/types/GAME.ts`: mirror the public and private state
3. `apps/web/src/games/GAME/{context,TV,Mobile,index}.tsx`, registered in `games/registry.ts`
4. `apps/web/src/theme/games.ts`, a logo in `shared/pixel/art.tsx` and the card in `MENU`, in `HomeScreen.tsx`
5. Add a scenario to `test-games.mjs`, one to `e2e/`, and the fullest screens to `e2e/screens.mjs`
