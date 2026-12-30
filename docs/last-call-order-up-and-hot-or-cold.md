# Design: Last Call, Order Up and Hot or Cold

On screen these games are called **Saideira**, **Sai um Chope!** and **Tá Quente, Tá Frio**.

Three games for Caneco's bar: one of speed, one cooperative and one of opinions. Same look, same room, every text shown to players in Brazilian Portuguese.

## 1. Last Call (speed)

A row of tasks that take a few seconds each, faster and faster, until one person is left standing at the counter.

| Option on the TV | Values (default in bold) |
| --- | --- |
| Mode | **Individual** (2 to 20) or Teams (4 to 20) |
| Beers | 2, **3** or 5 per person |
| Rounds | 1, **3** or 5 |

**One round:** the TV shouts the order, everybody does it on their phone, the TV shows who lost a beer. A miss loses one. If few people missed, the last ones lose one too (up to 1 in every 4 people per task). If everybody misses, all is forgiven. The round ends when one person is left.

| Task (`kind`) | Shown as | What to do |
| --- | --- | --- |
| `fill` | Enche! | Hold a finger down and let go at the line. Aim matters |
| `fly` | Pega a mosca! | Tap the fly as it runs away |
| `bottle` | Abre! | Swipe up hard, once per bottle |
| `bill` | Fecha a conta! | Add up and tap the total |
| `odd_one` | Acha o intruso! | Tap the glass that is different |
| `boss_says` | O Caneco mandou… | Press only if the order is Caneco's; if it is the waiter's, do not touch |
| `hands_off` | Não encosta! | Touch nothing, however much the phone begs |
| `sequence` | Na ordem! | Tap the beer coasters in order |
| `toast` | Tim-tim! | Tap when the glasses meet. Aim matters |
| `wipe` | Limpa isso! | Rub until the dirt is gone |

**The pest (individual only):** whoever runs out of beers may throw **one** napkin per round at somebody's screen. If that person loses the beer, the pest comes back with 1. In the final, with two people standing, it no longer works.

**Points:** 50 per task without losing a beer, 30 more for the best, 300 for the last one standing. In teams, beers are added up and nobody is out: the team that runs dry first loses, and each round won is worth 100.

**Awards:** Dedo de Ouro (most often the best), Mão Furada (most beers lost), Chato Profissional (most napkins on target).

**Fairness:** time is measured on the phone and checked by the server, which accepts at most 1 s of difference from its own clock. Slow Wi-Fi never costs anybody a beer.

## 2. Order Up (cooperative)

Each phone shows an order and some bar buttons. The order is almost always on somebody else's button: you have to shout.

| Option on the TV | Values |
| --- | --- |
| Mode | **All together** (2 to 20) or Two bars (4 to 20) |
| Pace | Calm, **Normal** or On fire |

**Shifts** of 40 s, each with less patience than the one before. A customer who gets tired of waiting leaves; pressing what nobody ordered sends away the customer of whoever pressed. The bar can take 6 losses plus 1 for every 2 people, and recovers 2 each shift.

- **All together:** ends when patience runs out (or on shift 12). It counts for the record of the night.
- **Two bars:** 5 shifts at the same time. Out of patience, a bar closes for 8 s. The most points win.

**Twists**, one per shift from the second on and two from the sixth: `blackout` (buttons with only the picture), `swap` (buttons move to another phone halfway), `tour` (everybody toasts together, within 1.5 s) and `undecided` (the order changes midway).

**Full table:** at most 6 orders at once, plus 1 for every 3 people above 6. With more than 14 people in one bar there are 3 buttons per phone instead of 4.

**Points:** 10 × shift per customer. **Awards:** Garçom do Mês, Dedo Nervoso, Surdo do Balcão.

## 3. Hot or Cold (opinions)

| Option on the TV | Values |
| --- | --- |
| Mode | **Individual** (3 to 20) or Teams (4 to 20) |
| Time to guess | 20, **30** or 45 s |
| Each person gives the clue | **1**, 2 or 3 times |

1. The TV shows a thermometer with two opposites. Only one person sees where the secret target is, and writes a clue, without numbers, within 45 s. They may swap the thermometer once.
2. The others drag the marker on their phones. The TV only shows who has locked.
3. The TV reveals the guesses and, last of all, the target.

**Points:** 300 within 2 degrees, falling to zero at 35. The clue giver earns the average of the table. In teams, each side earns the average of its own.

**Awards:** Alma Gêmea (only for people who were, on average, within 15 degrees of each other), Do Contra and Na Mosca.

## If somebody disappears

- **Last Call:** whoever is offline misses the task; nobody waits for them.
- **Order Up:** orders do not land on the buttons of people who are offline, and those already there are replaced without a penalty.
- **Hot or Cold:** offline for 8 s when it is time to give the clue, the turn passes to somebody else.
- A reloaded phone or TV returns to the same point.

## Engine changes, all optional

| What | What for |
| --- | --- |
| `pollMs` | Check the clock every 100 ms in fast games |
| `getAwards` | Awards at the end, on the TV and on the winner's phone |
| `getRecord` | Record of the night, kept in the room |

## Tests

1. **Rules:** every task, ties, uneven teams, people dropping out, cheating with the clock and hundreds of random matches
2. **Pace:** simulated tables of several sizes, so that a match lasts as long as promised
3. **Protocol:** secrets do not leak, reconnection, whole matches
4. **Browser:** whole matches with real gestures in the tasks
5. **Full screens:** 20 people on the TV, 320 px phones, in portrait and landscape
