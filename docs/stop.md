# Design: Stop

On screen this game is called **Stop**.

The classic Brazilian word game: a letter and a theme are drawn, and everybody runs to write something that fits. Here the phones do the writing, the TV shows all the answers at the same time, and the table judges the shameless ones with a big button that says **TROLLOU**.

Same bar, same look, every text shown to players in Brazilian Portuguese.

## Options on the TV

| Option | Values (default in bold) |
| --- | --- |
| Time to answer | 20, **30**, 45 or 60 s |
| Rounds | 6, **12**, 18 or 24 |

From 2 to 20 people. There are 12 themes, so 12 rounds go through all of them once.

| `theme` | Shown as |
| --- | --- |
| `names` | Nome próprio |
| `animals` | Animal |
| `places` | CEP (cidade, estado ou país) |
| `foods` | Alimento (fruta, legume, verdura…) |
| `objects` | Objeto |
| `colors` | Cor |
| `jobs` | Profissão |
| `transport` | Meio de transporte |
| `sports` | Esporte ou time |
| `screen` | Filme, série ou desenho |
| `music` | Banda, cantor ou música |
| `cars` | Carro |

## A round

1. **Draw** (3.5 s). The TV shows the theme and spins the letter. The letter is not sent to anybody before it stops, so a curious phone cannot read it early.
2. **Writing.** Everybody types at the same time. The TV only shows who has finished. It ends when everybody has finished, or when the time is over. What was typed and not sent also counts.
3. **Answers** (up to 60 s). STOP! All the answers appear together, already grouped and with their points. Each phone has two buttons: **TROLLOU** and **PRÓXIMO**. When everybody has pressed PRÓXIMO, the round ends.
4. **Accusation** (up to 45 s), only if somebody presses TROLLOU. The whole table sees it at once and talks about it, and whoever pressed marks one or more answers on their phone. The TV shows the choice live. They can also give up: the round goes back to the answers, and that person cannot press it again until the next one.
5. **Judgement**, one accused answer at a time. Every phone asks if it was trolling, including the phone of whoever wrote it. It takes **half of the people present plus one** to condemn. Those who do not vote do not agree.

There is one accusation per round, with up to 6 answers in it.

## Points

| Answer | Points |
| --- | --- |
| Nobody else wrote it | 10 |
| Somebody else wrote the same, or something very close | 5 |
| Blank, or condemned by the table | 0 |

**Awards:** Fora da Caixa (most answers that nobody else had), Troll da Noite (most answers condemned), Dedo-Duro (most accusations that the table agreed with), Vai com as Outras (most repeated answers) and Deu Branco (most blanks). At most three appear, in this order.

## What an answer has to be

It starts with the letter. Capitals and accents make no difference, and an article in front is ignored, so "o abacate" starts with A. In films and music the article is part of the name: "O Rei Leão" is good for O and for R. The phone says so before sending, and the server checks again.

The game does **not** check if the answer makes sense. That is what the table and the button are for.

## When are two answers the same?

Everything is in `apps/server/src/games/stop/similar.ts`, in two steps.

1. **They sound the same.** Each answer becomes a simple spelling of how it sounds in Portuguese: `josé`, `joze` and `Jozé` are one, and so are `xuxu` and `chuchu`, `Luís` and `Luiz`, `guarda-chuva` and `guardachuva`, `limão` and `limões`. In jobs, animals and colours the gender is ignored too: `médico` and `médica`.
2. **One slip of the finger apart.** One letter missing, too many, changed or swapped, in words of 5 letters or more, or two in long ones: `abacte` and `abacate`. This only counts when at least one of the two is not a word the game knows, so `Marina` and `Mariana` are still two names. A different last vowel is never a slip: `Mário` and `Maria`.

Answers that are the same share one card on the TV, with everybody who wrote it. An accusation is made against the card, so it is the same for all of them.

## Letters and words

A card is a theme, a letter and the words the game knows for it. They live in `apps/server/src/games/stop/cards.ts`. Only letters that are fair for a theme are there: nobody will have to find a colour with K.

The words are never used to refuse an answer. They serve to tell a slip from another word, and to show three suggestions when somebody left it blank.

As in the other games with content, more can come from outside, and a TV does not repeat a card while it still has new ones. In a match the themes take turns, and a letter only comes back when it has to.

## If somebody disappears

- Nobody waits for a phone without signal: not to write, not to go on, not to vote. "Half plus one" counts only who is present.
- What they had already typed still counts.
- If whoever pressed TROLLOU is gone for 8 s, the round goes back to the answers.
- A reloaded phone or TV returns to the same point, with what was typed.

## Tests

1. **Rules:** points, groups, first letter, each step of an accusation, majorities from 2 to 20 people, people dropping out at every step, nonsense from the phones, and hundreds of random matches
2. **Same or different:** a long list of pairs that must be the same and of pairs that must not
3. **Content:** every card is well formed, each word starts with its letter, and no two words of a card would be taken for the same
4. **Protocol:** the letter and the answers do not leak before their time, reconnection, whole matches
5. **Browser:** whole matches with an accusation, one condemned and one absolved
6. **Full screens:** 20 people and 20 different answers on the TV, 320 px phones in portrait and landscape, and small phones with the keyboard open
