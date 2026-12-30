# Design: Powder Keg

On screen this game is called **Barril de Pólvora**.

Somebody left a barrel about to blow up on the counter. One person sees **the barrel** on their phone and can touch it, but has no idea what to do. Their partner has **the manual**, but cannot see the barrel. They only get out of it by talking. Teams race each other, each with a barrel of its own.

Same bar, same look, every text shown to players in Brazilian Portuguese.

## Options on the TV

| Option | Values (default in bold) |
| --- | --- |
| Mode | **Pairs** (4 or 6 people) or Trios (6 or 9 people) |
| Fuse | 2, **3** or 4 min |
| Each person at the barrel | 1, **2** or 3 times |

Any other number of people cannot start: the TV says how many are missing, and the server refuses too. When nobody has chosen a mode, more than 6 people means trios.

In trios one person has the barrel and each of the other two has **half of every page** of the manual. Splitting every page, instead of giving each of them whole pages, keeps all three busy the whole time.

## A round

1. The TV shows who is at the barrel and who has the manual. Roles rotate every round, so everybody does everything.
2. The fuse is lit. The TV shows, for each team, the time left, the mistakes and how many modules are disarmed. It never shows what is on a barrel or in a manual.
3. The round ends when a team disarms everything, or when a single team is still in one piece.

The first round has 3 modules, the second 4, and from the third on 5. Each module above 3 adds 30 s to the fuse.

**Mistakes:** the first two make the fuse burn faster (1.3 and 1.7 times). The third one blows the barrel up.

**Points, for each person of the team:** 10 per module disarmed and 50 for winning the round. If everybody blows up, nobody gets the 50.

**Awards:** Mãos de Fada (most modules disarmed), Manual Ambulante (most modules disarmed while reading) and Pavio Curto (most mistakes).

## Modules

The manual is written again every round, so nobody can learn it by heart. In a round every team has the same manual and the same kinds of module, with different contents: equally hard, and listening to the other table does not help.

| `kind` | Shown as | At the barrel | In the manual |
| --- | --- | --- | --- |
| `hoses` | Mangueiras | 4 or 5 coloured hoses, cut one | 6 rules in order; the first that fits says which one |
| `taps` | Torneiras | 4 taps with names that sound alike, and a pressure gauge | A list of 8 names, read downwards or upwards depending on the pressure |
| `valve` | Válvula | Hold it, a lamp lights up and a dial turns from 1 to 6: let go at the right number | A table of lamp × gas or ice |
| `labels` | Rótulos | 4 strange labels, tap them in order | 4 columns of labels; only one has all four, and its order is the answer |
| `lights` | Luzes | Lights flash; answer with the right colours, one more each time | Which colour to press for each colour that flashes |

Colours always come with their name, and labels have a spoken description for screen readers.

Letting go of the valve before the lamp comes on is not a mistake, and neither is a finger that slips off the screen. The number that counts is the one the phone was showing, as long as it is close to the server's clock, so slow Wi-Fi never blows up a barrel. For 0.7 s after a mistake nothing else counts, which forgives double taps.

## If somebody disappears

- The fuse of that team stops for up to 8 s, waiting for them (24 s in all per round, so nobody can use it to win time).
- After that their part goes to whoever is still there: in a trio the barrel changes hands or one person gets the whole manual; in a pair, whoever is left gets the barrel and the manual.
- When they come back, they get their part back. What was already disarmed stays disarmed.

A phone that loses Wi-Fi does not say goodbye: the server notices it in up to 12 s, and only then does the fuse stop.

## Where things are

- `packages/shared/src/powder-keg.ts`: names, and the shape of what goes to the TV and to the phones.
- `apps/server/src/games/powder-keg/modules.ts`: writes the manual and builds barrels that it solves.
- `apps/server/src/games/powder-keg/definition.ts`: rounds, fuse, mistakes, points and absences.
- `apps/web/src/games/powder-keg/`: TV and phones.

## Tests

- **Unit:** thousands of barrels solved by a player that only reads the text of the manual; both halves together are the whole manual; fuse, mistakes, ends, points, rotation, absences and random matches.
- **Protocol:** nobody receives what they should not see; 4, 6 and 9 people; refusals; reconnecting halfway.
- **Browser:** a whole match in pairs, a round in trios, losing the signal, and the fullest screens on every size.
