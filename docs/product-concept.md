# Product concept and design

> **Goal:** turn the idea into a platform of multiplayer party games, shown on a TV and controlled by the phones of the participants.
>
> **Status:** first product and UX/UI document, version 0.1. It is kept as a record of the original idea: the working name was *Party Arcade* and the visual identity has changed since. The [README](../README.md) describes the product as it is.

## 1. Product vision

A collection of social games for parties and for gatherings of friends and family.

The experience has two complementary screens:

- **TV (host screen):** the main stage. Shows the room, games, questions, animations, timers and results.
- **Phone (player controller):** each participant's own control. Used to answer, vote, draw, choose options and take actions.

Participants join with a QR code or a short code, without installing an app or creating an account.

### Principles

1. **The TV is the show.** Everybody can follow what is going on from a distance.
2. **The phone is the controller.** The mobile interface is simple and specific to the action needed.
3. **Joining is fast.** The path from seeing the QR code to being ready to play is short.
4. **Rules are obvious.** Explain as little as possible before each round.
5. **Fun comes first.** Visual feedback, sound, humour and pace are a central part of the product.
6. **The platform is extensible.** Games share infrastructure, visual identity and components.

## 2. Audience and context of use

### Main audience

- Groups of friends.
- Families and groups of several generations.
- Birthday, Christmas and New Year parties.
- Informal events and gatherings.

### Contexts

- One TV in a living room, with all participants in the same place.
- A host creates the room and starts the games.
- Participants join with their own phones.
- Some games are individual; others are played in teams, pairs or turns.

### Scale

The platform supports different limits per game. Never assume that every game works with the same number of participants.

## 3. Visual identity

### Art direction

A visual universe inspired by the arcades of the 80s and 90s, reinterpreted with a modern finish.

**Keywords:** pixel art, arcade, party, neon, fun, expressive, colourful, nostalgic, energetic.

### Initial palette

| Colour | Hex | Use |
| --- | --- | --- |
| Deep purple | `#211044` | Main background |
| Arcade blue | `#2357FF` | Actions and highlights |
| Neon pink | `#FF3D9A` | Highlights and social elements |
| Orange | `#FF8A32` | Energy, warnings and prizes |
| Yellow | `#FFE45C` | Scores and calls for attention |
| Cyan | `#36E5E8` | Secondary elements |
| Green | `#6CFF91` | Success and right answers |
| Near black | `#100D20` | Dark background |

The palette is a first hypothesis, to be validated on TVs and phones.

### Visual rules

- Use dark backgrounds to bring out bright elements.
- Keep gradients for main buttons, titles, cards and special moments.
- Use pixel art for characters, icons and illustrations.
- Create a consistent grid and spacing.
- Ensure contrast and legibility from several metres away.
- Avoid too many effects at the same time.
- Use scanlines, CRT glow and noise in moderation.
- Never sacrifice legibility for the retro look.

### Typography

Two font families:

- **Display:** a pixel font for titles, scores and short calls.
- **Interface:** a very legible sans-serif for instructions, descriptions and running text.

Never use a pixel font for long paragraphs or small instructions.

### Visual components to design

- Main and secondary buttons.
- Game card.
- Player avatar.
- Status label.
- Connection indicator.
- Timer.
- Scoreboard and ranking.
- Confirmation dialog.
- Instructions panel.
- Victory screen.
- Error/disconnection screen.
- QR code and room code.

## 4. Mascot

### Concept

A cheerful beer mug in pixel art, who acts as the host and the recurring character of the platform.

### Features

- Mug-shaped body with golden beer.
- Plenty of white foam.
- Expressive eyes and a charismatic smile.
- Small arms and legs.
- Arcade-style gloves and shoes.
- A simple silhouette, recognisable even at small sizes.

### Personality

Outgoing, playful, competitive and always ready to party. Makes short comments, celebrates victories and reacts to what happens.

### Expressions and poses needed

- Neutral / welcoming.
- Happy.
- Very excited.
- Surprised.
- Confused.
- Thoughtful.
- Sad after losing.
- Laughing.
- Celebrating a victory.
- Pointing at a button or instruction.
- Dancing.
- Presenting the next game.

### Deliverables

- Reference drawing (front, side and back).
- Colour palette.
- Base sprite.
- Expression sheet.
- Pose sheet.
- Simple animations: idle, wave, jump and celebrate.
- Small version for avatars and icons.
- Large version for presentation screens.

**Note:** the character should be likeable and fun, but the platform must never require drinking alcohol to take part. The mascot is a visual identity, not a game mechanic.

## 5. Information architecture

### Main navigation on the TV

1. Title screen.
2. Create room.
3. Waiting room.
4. Game library.
5. Game presentation and rules.
6. Match in progress.
7. Round results.
8. Overall ranking.
9. Next game / back to the library.

### Navigation on the phone

1. Join a room.
2. Choose a name.
3. Choose an avatar.
4. Waiting state.
5. Controller specific to the game.
6. Individual result / round state.
7. Wait for the next round.

The phone does not need to mirror the navigation of the TV. It shows only what matters to the participant at that moment.

## 6. Main flows

### Flow A: create and join a room

1. The host opens the platform on the TV.
2. Selects **Create room**.
3. The system creates a room and shows a QR code and a short code.
4. Participants scan the QR code or type the code in the browser.
5. Each participant chooses a name and an avatar.
6. The TV updates the list of participants in real time.
7. The host selects **Start** when the group is ready.

**States to design:**

- Empty room.
- First player joined.
- Several players joined.
- Player lost the connection.
- Player reconnected.
- Room full, if there is a limit.
- Invalid code or room that does not exist.

### Flow B: choose and start a game

1. The host opens the library.
2. Chooses a game.
3. The TV shows the description, number of players and estimated duration.
4. The host confirms.
5. The TV presents the rules.
6. The phones get the right controls.
7. The match starts with a countdown.

### Flow C: finish a round

1. The game ends by time, answers or a specific condition.
2. The TV reveals the result.
3. The system updates the score.
4. The TV shows the ranking of the round.
5. The host chooses to repeat, pick another game or continue the championship.

## 7. Screens to design

The initial list of wireframes and mockups. Draw them in low fidelity first and only then apply the visual identity.

### 7.1 TV: main screens

| ID | Screen | Essential elements |
| --- | --- | --- |
| TV-01 | Title screen | Logo, mascot, Play button, access to the library |
| TV-02 | Create room | QR code, code, instructions for joining |
| TV-03 | Waiting room | Players, avatars, host, Start button |
| TV-04 | Library | Grid of games, categories, filters |
| TV-05 | Game details | Description, players, duration, rules |
| TV-06 | Countdown | Name of the game, short instruction, countdown |
| TV-07 | Game in progress | Main area of the game, time, round state |
| TV-08 | Round result | Winners, answers and score |
| TV-09 | Overall ranking | Standings, accumulated points |
| TV-10 | End of the championship | Podium, champion, statistics and celebration |
| TV-11 | Pause | State of the match and host options |
| TV-12 | Error / reconnection | Clear message and connection state |

### 7.2 Phone: common screens

| ID | Screen | Essential elements |
| --- | --- | --- |
| MOB-01 | Join the room | Code field and option to scan a QR code |
| MOB-02 | Identity | Name and avatar selection |
| MOB-03 | Waiting | Room name, state and players |
| MOB-04 | Choice controller | Large buttons for the options |
| MOB-05 | Text controller | Answer field and send |
| MOB-06 | Drawing controller | Drawing area, colours and clear |
| MOB-07 | Voting controller | Voting options and confirmation |
| MOB-08 | Result | Answer, points and personal state |
| MOB-09 | Reconnection | Message and attempt to return to the room |

### 7.3 States across all screens

- Loading.
- Waiting for other players.
- Answer sent.
- Answer locked.
- Time is up.
- Player eliminated (where it applies).
- Unstable connection.
- Match interrupted.
- Host paused the game.

## 8. Initial game library

The library is modular. Each game has its own rules and controls, but uses the same structure for rooms, players and scores.

### Priorities for the first version

| Game | Type | Mechanic | Controls |
| --- | --- | --- | --- |
| Quiz Battle | Knowledge | Answer questions | Multiple choice |
| Profile | Guessing | Find out from progressive clues | Answer |
| Mega Password | Teams | Give clues to guess words | Text / turns |
| Impostor | Deduction | Find out who does not know the word | Text / voting |
| Most Likely To | Social | Vote for a person | Voting |
| Crazy Drawing | Creativity | Draw and guess | Canvas |
| Detective | Investigation | Solve a case with clues | Choices / discussion |
| Ninja Reflex | Competition | React to the signal | Action button |

### Ideas for future versions

- Who Am I?
- Charades.
- True or False.
- Turbo Hangman.
- Crazy Association.
- Telephone.
- Crazy Race.
- Insane Memory.
- Hot Potato.
- Two Truths and a Lie.
- Categories.
- Guess the Song (with licensed content or content sent by the user).
- Answer Auction.
- Forbidden Word.
- Impossible Estimate.

### Concept sheet for each game

Copy this template whenever a new game is created:

#### \[NAME OF THE GAME\]

- **Goal:**
- **Summary:**
- **Minimum number of players:**
- **Recommended maximum:**
- **Estimated duration:**
- **Mode:** individual / teams / pairs / cooperative.
- **Information shown on the TV:**
- **Private information on the phone:**
- **Actions available on the phone:**
- **How a round starts:**
- **How a round ends:**
- **How the winner is decided:**
- **Scoring system:**
- **Special cases / ties:**
- **Content needed:** questions, words, clues, drawings, etc.
- **Visual and sound effects:**
- **Error and reconnection states:**

## 9. Scoring and championship

### Scoring

A system configured per game, without forcing a single formula on every mechanic.

Possible criteria:

- Right answer.
- Speed of the answer.
- Number of clues used.
- Participation.
- Team victory.
- Streak bonus.
- Penalty, only when it makes sense for the game.

### Championship

- Accumulate points across games.
- Show the ranking after each round.
- Allow individual and team games.
- Decide whether every game counts for the standings.
- Allow restarting the championship.
- Show a final podium.

### Possible achievements

- King of the Bluff.
- Genius of the Night.
- Fastest Fingers.
- Master of Clues.
- Artist of Chaos.
- Survivor.
- Unluckiest.
- Greatest Comeback.

## 10. Sound and motion

### Sound

- Arcade background music.
- Player joining.
- Button confirmation.
- Right answer.
- Wrong answer.
- Countdown.
- Time is up.
- Victory.
- Result reveal.
- Stepping onto the podium.

Music and effects can be controlled separately. The experience still works without sound.

### Animation

- Fast transitions between screens.
- Immediate feedback on buttons.
- Animated entrance of players.
- Expressive countdown.
- Particles in moments of victory.
- Mascot with contextual animations.
- Short animations, so that they never slow the game down.

## 11. UX and accessibility rules

- Important text is legible from a distance on the TV.
- Large, comfortable buttons on the phone.
- Never rely on colour alone to communicate a state.
- Never show a player's secret information on the TV.
- Give clear feedback after each action.
- Show whether the answer was sent.
- Avoid long forms.
- Keep instructions short, with examples when needed.
- Allow playing without sound.
- Consider participants with colour blindness and with different levels of familiarity with technology.
- Never require participants to have an account.
- Keep a connection error from costing somebody the whole game.

## 12. Technical structure

The visual design takes into account from the start that there are two synchronised interfaces.

### Shared components

- Visual identity.
- Colour system and typography.
- Buttons and cards.
- Avatars.
- Players and teams.
- Room state.
- Timer.
- Score.
- Ranking.
- Notifications.

### Separation by screen

**TV:** presentation interface, public information and host control.

**Phone:** interface for individual actions and the player's private information.

**Server:** manages the official state of the room and the match. The client never decides scores or results on its own.

### Security principle

The public state of the game and the private state of each player are separate. In the Impostor game, for example, the server sends the word to the participants who should know it, but not to the impostor.

## 13. Design work plan

### Phase 1: visual foundations

- [ ] Define name and logo.
- [ ] Settle the colour palette.
- [ ] Choose fonts.
- [ ] Define grid, spacing and radii.
- [ ] Define the pixel art style.
- [ ] Create the mascot and first expressions.
- [ ] Create the icon library.

### Phase 2: wireframes

- [ ] TV-01 Title screen.
- [ ] TV-02 Create room.
- [ ] TV-03 Waiting room.
- [ ] TV-04 Library.
- [ ] TV-05 Game details.
- [ ] TV-07 Game in progress.
- [ ] TV-08 Result.
- [ ] TV-09 Ranking.
- [ ] MOB-01 Join the room.
- [ ] MOB-02 Name and avatar.
- [ ] MOB-03 Waiting.
- [ ] MOB-04 Choice controller.
- [ ] MOB-05 Text controller.
- [ ] MOB-06 Drawing controller.
- [ ] MOB-07 Voting controller.

### Phase 3: visual prototype

- [ ] Apply the visual identity to the main screens.
- [ ] Create reusable components.
- [ ] Design empty, loading and error states.
- [ ] Create a navigable prototype.
- [ ] Test legibility on a TV.
- [ ] Test one-handed use on the phone.

### Phase 4: game prototype

- [ ] Choose a simple game to validate the whole flow.
- [ ] Design the TV screen.
- [ ] Design the mobile controller.
- [ ] Simulate several players joining.
- [ ] Validate waiting, answer and result states.

### Phase 5: preparing for development

- [ ] Document components.
- [ ] Define states and transitions.
- [ ] Define responsive behaviour.
- [ ] Export sprites and assets.
- [ ] Prepare development specifications.

## 14. Success criteria for the first prototype

The prototype is ready to move forward when:

- A person can work out how to create a room without an explanation.
- A participant can join with the QR code in a few steps.
- The TV clearly shows who has joined.
- The host can start a game.
- Each player gets the right controller on their phone.
- The actions of the players appear on the TV.
- The result and the ranking are easy to understand.
- The experience stays clear even with a large group.
- The arcade identity is consistent across all screens.

## 15. Open decisions

- **Final name:** Party Arcade or another.
- **Initial language:** Portuguese, or Portuguese and English.
- **Visual orientation:** pixel art closer to 8-bit or to 16-bit.
- **Mascot style:** cuter, funnier or cheekier.
- **Championship mode:** always available or optional.
- **Teams:** created manually, automatically or both.
- **Content:** questions and words included, editable by the host or both.
- **Persistence:** save results only during the session or also between sessions.
- **Player limits:** defined individually for each game.

## 16. Recommended next step

Start by designing only these five screens:

1. **Title screen on the TV:** sets the personality and the visual impact.
2. **Waiting room on the TV:** validates the QR code, the code and players joining.
3. **Game library on the TV:** defines how the collection is explored.
4. **Joining and waiting on the phone:** validates the experience of taking part.
5. **One complete game on both screens:** shows how the TV and the phones work together.

Do not design every game now. Validate the visual system and the common experience first; then create the specific controllers for each mechanic.
