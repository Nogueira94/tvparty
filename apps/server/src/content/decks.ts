import { scalesDeck } from '../games/hot-or-cold/scales.js';
import { napkinDeck } from '../games/napkin-draw/words.js';
import { profileDeck } from '../games/profile/subjects.js';
import { quizDeck } from '../games/quiz-battle/questions.js';
import { cardsDeck } from '../games/stop/cards.js';
import { cluesDeck } from '../games/three-clues/words.js';
import type { Deck } from './deck.js';

/** Every game that plays with content. The others make theirs up on the spot. */
export const decks = [quizDeck, profileDeck, cluesDeck, napkinDeck, scalesDeck, cardsDeck] as Deck<unknown>[];
