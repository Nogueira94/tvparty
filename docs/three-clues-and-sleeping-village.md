# Design: Three Clues and Sleeping Village

On screen these games are called **3 Pistas** and **Aldeia Dorme**.

Two games built on the existing architecture: the server is the single source of truth, the TV shows what everybody may see, and each phone receives only its own secret.

## 1. Three Clues

Played out loud, in pairs, with a **chair whose back is to the TV**. Clues are free, one word at a time: the clock is what matters.

| Option on the TV | Values (default in bold) |
| --- | --- |
| Mode | **Teams** or Individual |
| Words per turn | 5, **10** or 15 |
| Time per turn | 45, **60** or 90 seconds |
| Skips per turn | 1, **3** or 5 |
| Each person plays | 1, **2** or 3 times |

**Players:** 4 to 20, always an even number, because everything happens in pairs. With an odd number the TV says so and does not start.

**The two modes**

| | Teams | Individual |
| --- | --- | --- |
| Pair | Two people from the same team | Drawn from everybody |
| Who scores | The team | Both people in the pair, the same points |
| Winner | The team with the most points | Whoever has the most points in the ranking |
| Turns | Teams alternate and play the same number of times | Everybody plays the same number of times. The second time the parts are swapped and the partner changes |

**One turn**

1. The TV calls the pair: the **giver** gives the clues and the other person sits in the **chair**. The giver taps Start.
2. The word shows on the TV and on the giver's phone. They give as many clues as they like, one word at a time.
3. The giver taps **CORRECT** or **SKIP**. Skipping changes the word and spends one of the skips of the turn; the word goal does not change. **Undo** takes back a wrong tap and returns the skip.
4. The turn ends when the goal is reached or time runs out.

**Points**

- Each word starts at 300 and drops to 100 over 15 seconds. The faster the answer, the more it is worth.
- Goal reached before time runs out: 20 more points for every second left.

**Phases:** `teams → prepare → live → turn_over`

**If somebody disappears**

- Giver called and offline for 20 s: the pair swaps parts. If the other phone is offline too, a team mate takes over in teams; in individual mode the turn is skipped.
- Giver offline for 6 s in the middle of a turn: somebody else gets the buttons until they return. The points still belong to the pair.
- Changing who sits down: in teams, for a team mate. In individual mode, for somebody who has yet to play, so that everybody keeps the same number of turns.
- The phone of whoever is in the chair may sleep.

**Engine change:** an `evenPlayers` field in `GameInfo`, which the server checks before starting.

## 2. Sleeping Village

The TV is the narrator: it types the story on screen, letter by letter, without a voice. The ambience follows the time of day: wind, owl, a low beat and a tense note at night; crickets at dusk; birds, a breeze and light music by day.

| Role | Team | What they do |
| --- | --- | --- |
| Villager | Village | Suspects, argues and votes |
| Wolf | Wolves | At night, chooses with the other wolves who dies |
| Hunter | Village | When they die, may take somebody along |
| Seer | Village | Asks the dead whether somebody is a wolf |
| Fool | Alone | Wants to be voted out. If they are, the game ends and they win |

5 to 16 players. Wolves: 1 (5 to 7 players), 2 (8 to 11), 3 (12 to 16). The fool is always there. The hunter and the seer come in from 6 players on: with 5 there are 3 villagers, 1 wolf and 1 fool.

**One round**

1. **Night (35 s).** Everybody alive picks somebody, on identical screens. Only the wolves' choice kills. The others exist so that nobody is given away by using, or not using, their phone.
2. **Spirits (15 s).** The dead know every role and answer the seer: "is this a wolf?". They may lie. Only the seer sees the count, without knowing who said what.
3. **Dawn.** The TV tells who died and what their role was.
4. **Debate (1, 2 or 3 min).** Ends early if everybody says they are ready.
5. **Vote (40 s).** The most voted person leaves. On a tie or a majority for "nobody", no one leaves.

**The end:** fool voted out → the fool wins. Killed by the wolves or by the hunter, the fool is one more dead and the game goes on. No wolves left → the village wins. As many wolves as everybody else, or more → the wolves win. Undecided on the 12th night → the wolves win. Winners get 1000 points, dead or alive.

**Phases:** `roles → night → spirits → announcement → (hunter → announcement) → debate → voting → announcement → … → end`

**Secrets that never reach the TV or the wrong phone:** the roles of the living, who the wolves are, the choices of the night, the answers of the spirits, and votes before the count.

**If somebody disappears:** the table waits 10 s and moves on. After two whole nights offline the person "left the village", which does not count as dying.

## 3. Art and sound

Same rules as the rest of Caneco's bar: small pixel grid, `#1C0C33` outline, current palette.

- Logos: a speech bubble with three dots (Three Clues) and a wolf in front of the moon (Sleeping Village)
- 5 characters (villager, wolf, hunter, seer, fool), a tombstone, moon, sun and house
- Scenery: the village by night and by day, with a house per player. The light goes out when they die
- The chair of Three Clues
- Songs: game show, night and day. Ambiences: night, dusk and day. Effects: howl, rooster, bell, shot and the narrator's letters

## 4. Where it lives

| Part | Files |
| --- | --- |
| Rules | `apps/server/src/games/{three-clues,sleeping-village}/definition.ts`, `words.ts` |
| Screens | `apps/web/src/games/{three-clues,sleeping-village}/{context,TV,Mobile,Final,index}.tsx` |
| Types | `apps/web/src/types/{three-clues,sleeping-village}.ts` |
| Art, theme and sound | `shared/pixel/{art,village}.tsx`, `theme/games.ts`, `audio/{songs,sound}.ts` |
| Reactions of the TV | `tv/useDirector.ts` |
