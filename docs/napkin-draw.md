# Design: Napkin Draw

On screen this game is called **Guardanapo**.

One person draws on their phone and the drawing appears live on the TV, on a bar napkin. The rest of the table guesses by typing on their own phones.

## Rules

| Option on the TV | Values (default in bold) |
| --- | --- |
| Mode | **Individual** or Teams |
| Time | 60, **90** or 120 seconds |
| Category | **Mixed** or a single one: Animals, Food and drinks, Objects, Places, Professions, Actions, Movies and cartoons, Sports and games, Things from Brazil |
| Each person draws | **1**, 2 or 3 times |

**Players:** 3 to 20 individually, 4 to 20 in teams. Odd numbers are fine.

**One turn**

1. The drawer gets 3 words, only on their phone, and picks one within 15 seconds. Without a choice, the first one is used.
2. They draw with a finger: 10 colours, 3 tips, eraser, undo and clear (clear can be undone too).
3. The TV shows the drawing, the category and a dash per letter. The first letter appears at half time; one more at three quarters.
4. Everybody types as many guesses as they like. Accents, capitals, hyphens, articles and plurals do not matter. Wrong guesses show on the TV. Whoever gets very close sees "Almost!" only on their own phone.
5. The turn ends when everybody has got it or time runs out.

**Points**

- **Guessers:** 300 for the 1st, 250 for the 2nd, then 220, 200, 180, 160, 140, 120, and 100 from the 9th on.
- **Drawer:** up to 300, by time and by how many got it. Each person is worth an equal share of those 300; a correct guess yields from 100% (right away) to 40% (at the last second) of that share.
- **Teams:** everybody guesses every drawing and the points go to the team. Only the best guesses of each team count, the same number for both, so that the bigger team has no advantage. The points of the drawing go to the drawer's team.

**The end:** podium (or winning team) and a gallery with every napkin of the match.

**Phases:** `teams (teams mode only) → choosing → drawing → end`

## If somebody disappears

- Drawer offline for 8 s while choosing: they swap turns with somebody who has yet to draw (from the same team, in teams). If there is nobody, the turn is skipped.
- Offline for 20 s with a blank napkin: the turn is skipped. If there is a drawing, guessing goes on.
- The turn does not wait for people who are offline.
- TV or phone reloaded midway: the whole drawing comes back.

## Live drawing

Strokes do not fit in the public state, which is sent whole to everybody on every change. They have a channel of their own, `game:draw`:

- The phone keeps the full list of operations of the turn (`line`, `more`, `undo`, `clear`) and sends only the new ones, every 50 ms, saying at which number they start.
- The server validates them, appends them to its own list and replies with how many it has. If a packet is lost or repeated, the numbers show it and the phone resumes from the right place.
- Only the TV receives new strokes. Whoever reconnects (TV or drawer) gets the full list.
- The canvas is 240 × 240 pixels, drawn without smoothing, so that strokes look pixelated like the rest of the game.

The word is only sent to the drawer's phone. The TV and the other phones get the dashes.

## Where it lives

| Part | Files |
| --- | --- |
| Rules | `apps/server/src/games/napkin-draw/{definition,schedule,words,guess}.ts` |
| Drawing operations, used by both sides | `packages/shared/src/drawing.ts` |
| Live channel | `game-runner.ts`, `handlers.ts` and three optional methods in `GameDefinition` |
| Screens | `apps/web/src/games/napkin-draw/` |
| Napkin and pixel painter | `apps/web/src/shared/drawing/` |

## Tests

1. **Rules:** order and value of points, uneven teams, guesses, hints, people dropping out, invalid operations and whole random matches
2. **Protocol:** strokes reach the TV and nobody else, the word does not leak, reconnection and repeated packets
3. **Browser:** a whole match in both modes, comparing the pixels of the TV with those of the phone
4. **Full screens:** 20 players on the TV and 320 px phones, in portrait and landscape
