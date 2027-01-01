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
| Stop | `stop` | 2–20 | A theme and a letter: write fast. Think that somebody made it up? Press TROLLOU and the table votes |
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
android-tv      The app for the TV: opens the site full screen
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
pnpm test:unit        # rules of the games, with hundreds of random matches, the content, and attacks on the server
pnpm test             # protocol; needs a running server (SERVER_URL changes the address)
BASE_URL=http://localhost:5173 pnpm test:e2e   # browser; needs pnpm dev running
```

During `pnpm check` the content comes from a store that fails on purpose (`scripts/flaky-store.mjs`). It is slow, refuses matches and changes the questions in the middle of a round, and every test has to pass anyway.

An error no longer stops the server, so `pnpm check` also reads what the server wrote and fails if there was one.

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

- Without `DOMAIN`, the game only answers on `127.0.0.1:8080`. Point your proxy there, allow WebSocket on `/socket.io` and send the address of the visitor (see [Security](#security)).
- With `DOMAIN`, the address must already point to the server, and ports 80 and 443 must be free. Caddy gets the certificate by itself.
- **Update:** `git pull`, then the same command again. Rooms live in memory, so an update ends the matches that are being played.

### How the container is protected

The game runs without administrator rights, on a read-only disk, with limits of memory and processes. The files are `Dockerfile`, `compose.yaml` (what is the same everywhere), `compose.override.yaml` (at home), `compose.public.yaml` (on a server) and `Caddyfile`.

`make check-image` needs Node.js 24 and `pnpm install`. It builds the image for both kinds of processor, plays every game against it, tries it behind HTTPS and removes what it created. It takes about a minute.

## Production without Docker

```bash
pnpm install
pnpm build
PORT=8080 pnpm start  # site and server on the same port (3001 by default)
```

Use a single process: rooms live in memory, so restarting the server ends the matches. Behind a proxy, allow WebSocket on `/socket.io` and set `TRUST_PROXY=1` (see [Security](#security)). `GET /health` answers when the server is up.

## The app for the TV

An app for Fire TV, Google TV and Android TV that opens the site of the game full screen, with an icon on the home screen and support for the remote control. The game is not inside it, so changing the site never needs a new app. Download it from the [releases](https://github.com/Nogueira94/tvparty/releases). How to install, build and test it: [`docs/android-tv.md`](docs/android-tv.md).

## Security

There are no accounts and no passwords, and the only thing people type about themselves is a name. What has to be protected is the match, and the server.

- **Each seat has a secret.** The TV and every phone get a random key when they sit down, and need it to come back after losing the signal. The server only keeps a fingerprint of the key (a hash). Knowing the code of the room, or the number of a player, is not enough to take their place.
- **One phone is one person.** The phone keeps that key in the browser, one per room. Scanning the QR code again, in any tab, goes back to the same seat: name, character, points and trophies. Only one tab plays at a time. Another browser, or a private window, is somebody else. To try a game alone with several players, open private windows.
- **An error stays where it happened.** A broken message is thrown away. If a game breaks, that match ends, the TV says so and goes back to the menu. The other rooms do not notice.
- **There are limits**, far above what a party does:

| What | Limit | To change it |
| --- | --- | --- |
| Rooms open on the server | 200 | `MAX_ROOMS` |
| Rooms from one address | 50 | `MAX_ROOMS_PER_ADDRESS` |
| Connections, in all and from one address | 4,500 and 500 | |
| Wrong room codes from one address | 30 at once, then 10 per minute | |
| Messages from one device | 40 per second, with some slack | |
| Size of a message | 100 KB | |

"Address" is the IP address, the number of an internet connection. Everybody in the same house, or in the same bar, has the same one.

**Behind a proxy** (the program that receives the visitors and passes them on), every connection seems to come from the proxy. Set `TRUST_PROXY=1`, and the game reads the real address from the end of the `X-Forwarded-For` header. `make up-public` does this for you, and Caddy sends the header by itself. In nginx, add this line next to `proxy_pass`:

```nginx
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
```

Never set `TRUST_PROXY` without a proxy: anybody could then pretend to be somebody else.

A room where nobody is closes by itself after 4 hours, or after 30 minutes if nobody ever joined.

## Questions and words from outside

The game comes with a **starter set**: 20 questions, 30 profiles and the words of the other games. It is enough to play, and nothing has to be set up.

To have more, or to change them without a new version of the game, write a **content store**: one JavaScript file that says where the content comes from (a database, a spreadsheet, a file). It lives outside this repository.

```bash
CONTENT_STORE=/path/to/store.mjs pnpm start
```

The file exports a version number and three functions:

```js
export const contract = 1;
export async function load() {}         // what can be played: { 'quiz-battle': [...], profile: [...] }
export async function seen(tv) {}       // what this TV has already played, the oldest first: { 'quiz-battle': ['q1'] }
export async function record(match) {}  // one match that ended, to keep statistics
```

- **A match never waits for it.** If the store fails, the game uses the last good copy (a file, in `CONTENT_CACHE`), and then the starter set. Matches that could not be saved are tried again later.
- **It does not have to be complete.** A game that is missing, or has too few items for a match, keeps its starter set.
- **Badly written items are left out.** The format and the size limits are in the `read` function of each deck, for example in `games/quiz-battle/questions.ts`. The screen tests use texts of exactly those sizes, so what is accepted fits on the TV and on the phone.
- **It looks for new content every 10 minutes**, without a restart.
- **Questions do not repeat.** The TV keeps a random number in the browser, and the game deals first what that number has never played. The number says nothing about anybody. Without a store, this works until the room is closed.

With Docker, put the store in a Compose file of your own and add it to the command: `make up WITH=../my-content/compose.yaml`. The copy needs a volume in `/cache`.

The complete types are in `apps/server/src/content/store.ts`.

## Adding a game

1. `apps/server/src/games/GAME/definition.ts`: implement `GameDefinition` and register it in `games/registry.ts`. Optional: `tick` and `pollMs` (clock), `getAwards` (awards at the end), `getRecord` (record of the night) and `getPlayed` (for games with questions or words, together with a deck in `content/decks.ts`)
2. `apps/web/src/types/GAME.ts`: mirror the public and private state
3. `apps/web/src/games/GAME/{context,TV,Mobile,index}.tsx`, registered in `games/registry.ts`
4. `apps/web/src/theme/games.ts`, a logo in `shared/pixel/art.tsx` and the card in `MENU`, in `HomeScreen.tsx`
5. Add a scenario to `test-games.mjs`, one to `e2e/`, and the fullest screens to `e2e/screens.mjs`
