import { startsWithLetter, STOP_MAX_ACCUSED, STOP_MAX_ANSWER, STOP_THEMES } from '@tv-party-games/shared';
import type {
  Award, GameDefinition, MobileControllerType, PlayedItem, Player, StopCard, StopPrivateState, StopPublicState, StopSubPhase, StopThemeId, TVViewType,
} from '@tv-party-games/shared';
import { deal } from '../../content/deck.js';
import { shuffle } from '../text.js';
import { cardsDeck } from './cards.js';
import type { StopCardData } from './cards.js';
import { plainKey, sameAnswer } from './similar.js';

/*
 * A theme and a letter: everybody writes something, all the answers appear together, and the table judges
 * the shameless ones. The game itself never says that an answer is wrong.
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type StopAction =
  | { type: 'answer'; data: { text: string; done: boolean } }
  | { type: 'next'; data: unknown }
  | { type: 'accuse'; data: unknown }            // TROLLOU!
  | { type: 'pick'; data: { card: number } }     // marks or unmarks one answer
  | { type: 'charge'; data: unknown }            // those are the ones
  | { type: 'withdraw'; data: unknown }
  | { type: 'vote'; data: { guilty: boolean } };

interface Trial { byId: string; picked: number[]; at: number; votes: Map<string, boolean>; result: { yes: number; no: number } | null }

/** What each person did in the whole match, for the awards. */
interface Tally { unique: number; repeated: number; blank: number; condemned: number; denounced: number }

interface StopState {
  names: Map<string, string>;
  answerMs: number;
  rounds: StopCardData[];
  round: number; // from 0
  subPhase: StopSubPhase;
  since: number;
  answers: Map<string, { text: string; done: boolean }>;
  cards: StopCard[];
  blankIds: string[];
  ideas: string[];
  next: Set<string>;
  gaveUp: Set<string>;  // accused nobody, and cannot press the button again in this round
  reviewLeft: number;   // the clock of the answers stops during an accusation
  trial: Trial | null;
  tally: Map<string, Tally>;
  offlineSince: Map<string, number>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const SPIN_MS = 3_500;
export const REVIEW_MS = 60_000;
export const ACCUSE_MS = 45_000;
export const VOTE_MS = 20_000;
export const VERDICT_MS = 4_500;
export const ANSWER_OPTIONS_MS = [20_000, 30_000, 45_000, 60_000];
export const DEFAULT_ANSWER_MS = 30_000;
/** An answer still being typed when the time ends has this long to arrive. */
export const GRACE_MS = 600;
/** Back from an accusation that came to nothing, there is always time to look again. */
export const REVIEW_LEAST_MS = 10_000;
/** Without signal for this long, whoever was accusing is not coming back. */
export const AWAY_MS = 8_000;
export const UNIQUE = 10, REPEATED = 5;
const IDEAS = 3;

const card = (s: StopState): StopCardData => s.rounds[s.round]!;
const isHere = (s: StopState, id: string) => !s.offlineSince.has(id);
const present = (s: StopState) => [...s.names.keys()].filter((id) => isHere(s, id));
/** Half plus one. */
export const majority = (people: number) => Math.floor(people / 2) + 1;
const phaseMs = (s: StopState): number => ({ spin: SPIN_MS, writing: s.answerMs, review: REVIEW_MS, accusing: ACCUSE_MS, voting: VOTE_MS, verdict: VERDICT_MS, over: 0 })[s.subPhase];
const enter = (s: StopState, subPhase: StopSubPhase): StopState => ({ ...s, subPhase, since: Date.now() });

/** As it will be seen: one line, no invisible characters. */
export function readAnswer(raw: unknown): string {
  return typeof raw === 'string' ? raw.slice(0, 400).replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, STOP_MAX_ANSWER).trim() : '';
}

/** One card per round: themes take turns, and a letter only comes back when it has to. */
export function chooseRounds(deck: readonly StopCardData[], rounds: number): StopCardData[] {
  const left = [...deck], chosen: StopCardData[] = [];
  const themes = new Map<StopThemeId, number>(shuffle(STOP_THEMES).map((t) => [t.id, 0])), letters = new Map<string, number>();
  while (chosen.length < rounds && left.length) {
    const has = new Set(left.map((c) => c.theme)), last = chosen[chosen.length - 1];
    const least = Math.min(...[...themes].filter(([t]) => has.has(t)).map(([, n]) => n));
    const ready = [...themes].filter(([t, n]) => n === least && has.has(t)).map(([t]) => t);
    // The deck is in the order a TV should play it, so the first one that fits is the best one
    const theme = ready.find((t) => t !== last?.theme) ?? ready[0]!;
    const fits = left.filter((c) => c.theme === theme), used = (c: StopCardData) => (letters.get(c.letter) ?? 0) + (c.letter === last?.letter ? 100 : 0);
    const best = Math.min(...fits.map(used)), pick = fits.find((c) => used(c) === best)!;
    left.splice(left.indexOf(pick), 1);
    chosen.push(pick);
    themes.set(theme, least + 1);
    letters.set(pick.letter, (letters.get(pick.letter) ?? 0) + 1);
  }
  return chosen;
}

/** Everybody who wrote the same thing in one card, the most repeated first. */
export function groupAnswers(answers: readonly { id: string; text: string }[], { theme, words }: StopCardData): StopCard[] {
  const known = new Set(words.map(plainKey)), groups: { id: string; text: string }[][] = [];
  for (const answer of answers) {
    const same = groups.filter((g) => g.some((x) => sameAnswer(x.text, answer.text, theme, known)));
    if (!same.length) { groups.push([answer]); continue; }
    // It may be close to two groups that were not close to each other
    same[0]!.push(answer, ...same.slice(1).flat());
    for (const extra of same.slice(1)) groups.splice(groups.indexOf(extra), 1);
  }
  const shown = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  return groups.map((g) => {
    const count = new Map<string, number>();
    for (const { text } of g) count.set(shown(text), (count.get(shown(text)) ?? 0) + 1);
    // Written as most people did, and among equals the way the game knows it
    const [text, ...also] = [...count].sort((a, b) => b[1] - a[1] || Number(known.has(plainKey(b[0]))) - Number(known.has(plainKey(a[0])))).map(([t]) => t);
    // Only spellings that are really another: not a capital, an accent or an article
    const others = new Map(also.map((t) => [plainKey(t), t]));
    others.delete(plainKey(text!));
    return { text: text!, also: [...others.values()], ids: g.map((x) => x.id) };
  }).sort((a, b) => b.ids.length - a.ids.length || a.text.localeCompare(b.text, 'pt-BR'))
    .map((g, id) => ({ id, ...g, points: g.ids.length > 1 ? REPEATED : UNIQUE, guilty: null }));
}

const count = (s: StopState, ids: readonly string[], what: keyof Tally, by = 1): Map<string, Tally> => {
  const tally = new Map(s.tally);
  for (const id of ids) tally.set(id, { ...tally.get(id)!, [what]: tally.get(id)![what] + by });
  return tally;
};

function startRound(s: StopState): StopState {
  return {
    ...enter(s, 'spin'), answers: new Map(), cards: [], blankIds: [], ideas: [], next: new Set(), gaveUp: new Set(), reviewLeft: REVIEW_MS, trial: null,
  };
}

/** STOP! Everything that was written goes to the TV. */
function reveal(s: StopState): StopState {
  const { letter, theme, words } = card(s);
  const written = [...s.names.keys()].map((id) => ({ id, text: s.answers.get(id)?.text ?? '' }));
  const good = written.filter((a) => startsWithLetter(a.text, letter, theme)), blankIds = written.filter((a) => !good.includes(a)).map((a) => a.id);
  const known = new Set(words.map(plainKey)), fresh = words.filter((w) => !good.some((a) => sameAnswer(a.text, w, theme, known)));
  const done: StopState = { ...enter(s, 'review'), cards: groupAnswers(good, card(s)), blankIds, ideas: blankIds.length ? shuffle(fresh).slice(0, IDEAS) : [] };
  done.tally = count(done, blankIds, 'blank');
  // With nothing to look at, there is nothing to wait for either
  return done.cards.length ? done : { ...done, since: done.since - REVIEW_MS + VERDICT_MS };
}

const finish = (s: StopState): StopState => {
  let next = enter(s, 'over');
  for (const c of s.cards) if (!c.guilty) next = { ...next, tally: count(next, c.ids, c.ids.length > 1 ? 'repeated' : 'unique') };
  return next;
};

/** The accusation came to nothing: back to the answers, with the clock where it was. */
function backToReview(s: StopState): StopState {
  const { byId } = s.trial!;
  return settle({
    ...s, subPhase: 'review', since: Date.now() - REVIEW_MS + Math.max(REVIEW_LEAST_MS, s.reviewLeft), trial: null,
    gaveUp: new Set(s.gaveUp).add(byId), next: new Set([...s.next].filter((id) => id !== byId)),
  });
}

const judge = (s: StopState, at: number): StopState => ({ ...enter(s, 'voting'), trial: { ...s.trial!, at, votes: new Map(), result: null } });

/** Whoever does not vote does not agree. */
function verdict(s: StopState): StopState {
  const trial = s.trial!, here = present(s), guiltyVotes = [...trial.votes].filter(([id, guilty]) => guilty && isHere(s, id)).length;
  const guilty = guiltyVotes >= majority(here.length), at = trial.picked[trial.at]!;
  const next: StopState = {
    ...enter(s, 'verdict'), trial: { ...trial, result: { yes: guiltyVotes, no: here.length - guiltyVotes } },
    cards: s.cards.map((c) => (c.id === at ? { ...c, guilty, points: guilty ? 0 : c.points } : c)),
  };
  if (!guilty) return next;
  next.tally = count(next, s.cards[at]!.ids, 'condemned');
  return { ...next, tally: count(next, [trial.byId], 'denounced') };
}

/** Nobody left to wait for? */
function settle(s: StopState): StopState {
  const here = present(s), all = (done: (id: string) => boolean) => here.length > 0 && here.every(done);
  switch (s.subPhase) {
    case 'writing': return all((id) => s.answers.get(id)?.done === true) ? reveal(s) : s;
    case 'review': return s.cards.length && all((id) => s.next.has(id)) ? finish(s) : s;
    case 'voting': return all((id) => s.trial!.votes.has(id)) ? verdict(s) : s;
    default: return s;
  }
}

// ─── Definition ──────────────────────────────────────────────────────────────

export const stopDefinition: GameDefinition<StopState, StopAction, StopPublicState, StopPrivateState> = {
  info: {
    id: 'stop',
    name: 'Stop',
    description: 'Sai um tema e uma letra: escreva rápido, e denuncie quem trollou.',
    emoji: '🛑',
    minPlayers: 2,
    maxPlayers: 20,
    estimatedMinutes: 10,
    totalRounds: 12,
    tags: ['words', 'speed', 'talking'],
    roundOptions: [6, 12, 18, 24],
  },

  initialize(players: Player[], rounds: number, settings: Record<string, unknown> = {}, seen?: readonly string[]): StopState {
    const answerMs = settings['stopAnswerMs'];
    return startRound({
      names: new Map(players.map((p) => [p.id, p.name])),
      answerMs: typeof answerMs === 'number' && ANSWER_OPTIONS_MS.includes(answerMs) ? answerMs : DEFAULT_ANSWER_MS,
      rounds: chooseRounds(deal(cardsDeck, seen), rounds),
      round: 0,
      subPhase: 'spin',
      since: Date.now(),
      answers: new Map(),
      cards: [],
      blankIds: [],
      ideas: [],
      next: new Set(),
      gaveUp: new Set(),
      reviewLeft: REVIEW_MS,
      trial: null,
      tally: new Map(players.map((p) => [p.id, { unique: 0, repeated: 0, blank: 0, condemned: 0, denounced: 0 }])),
      offlineSince: new Map(),
    });
  },

  handleAction(state: StopState, playerId: string, action: StopAction): StopState {
    if (!state.names.has(playerId)) return state;
    const data = action.data as { text?: unknown; done?: unknown; card?: unknown; guilty?: unknown } | null, { trial } = state;

    switch (state.subPhase) {
      case 'writing': {
        if (action.type !== 'answer') return state;
        const text = readAnswer(data?.text), done = data?.done === true;
        // The phone says so before sending; this is for a phone that does not
        if (done && text && !startsWithLetter(text, card(state).letter, card(state).theme)) return state;
        return settle({ ...state, answers: new Map(state.answers).set(playerId, { text, done }) });
      }
      case 'review': {
        if (action.type === 'next') return settle({ ...state, next: new Set(state.next).add(playerId) });
        if (action.type !== 'accuse' || !state.cards.length || state.gaveUp.has(playerId)) return state;
        return { ...enter(state, 'accusing'), reviewLeft: REVIEW_MS - (Date.now() - state.since), trial: { byId: playerId, picked: [], at: 0, votes: new Map(), result: null } };
      }
      case 'accusing': {
        if (playerId !== trial!.byId) return state;
        if (action.type === 'withdraw') return backToReview(state);
        if (action.type === 'charge') return trial!.picked.length ? judge(state, 0) : state;
        if (action.type !== 'pick' || !state.cards.some((c) => c.id === data?.card)) return state;
        const id = data!.card as number, picked = trial!.picked.includes(id) ? trial!.picked.filter((x) => x !== id) : [...trial!.picked, id];
        return picked.length > STOP_MAX_ACCUSED ? state : { ...state, trial: { ...trial!, picked } };
      }
      case 'voting': {
        if (action.type !== 'vote' || typeof data?.guilty !== 'boolean') return state;
        return settle({ ...state, trial: { ...trial!, votes: new Map(trial!.votes).set(playerId, data.guilty) } });
      }
      default: return state;
    }
  },

  setActivePlayers(state: StopState, activeIds: string[]): StopState {
    const offlineSince = new Map<string, number>();
    for (const id of state.names.keys()) if (!activeIds.includes(id)) offlineSince.set(id, state.offlineSince.get(id) ?? Date.now());
    return settle({ ...state, offlineSince });
  },

  tick(state: StopState): StopState {
    const over = Date.now() - state.since >= phaseMs(state), { trial } = state;
    switch (state.subPhase) {
      case 'spin': return over ? enter(state, 'writing') : state;
      case 'writing': return Date.now() - state.since >= state.answerMs + GRACE_MS ? reveal(state) : state;
      case 'review': return over ? finish(state) : state;
      case 'accusing': {
        if (Date.now() - (state.offlineSince.get(trial!.byId) ?? Infinity) >= AWAY_MS) return backToReview(state);
        return !over ? state : trial!.picked.length ? judge(state, 0) : backToReview(state);
      }
      case 'voting': return over ? verdict(state) : state;
      case 'verdict': return !over ? state : trial!.at + 1 < trial!.picked.length ? judge(state, trial!.at + 1) : finish(state);
      default: return state;
    }
  },

  getPlayed(state: StopState): PlayedItem[] {
    const hits = state.cards.filter((c) => !c.guilty).reduce((n, c) => n + c.ids.length, 0);
    return [{ key: cardsDeck.key(card(state)), answers: hits + state.blankIds.length + state.cards.filter((c) => c.guilty).reduce((n, c) => n + c.ids.length, 0), hits }];
  },

  isPhaseOver(state: StopState): boolean {
    return state.subPhase === 'over';
  },

  nextPhase(state: StopState): StopState {
    return startRound({ ...state, round: state.round + 1 });
  },

  isGameOver(state: StopState): boolean {
    return state.round >= state.rounds.length - 1;
  },

  getPhaseScores(state: StopState): Record<string, number> {
    return Object.fromEntries([...state.names.keys()].map((id) => [id, state.cards.find((c) => c.ids.includes(id))?.points ?? 0]));
  },

  getAwards(state: StopState): Award[] {
    const award = (title: string, what: keyof Tally, least: number, detail: (n: number) => string): Award[] => {
      const most = Math.max(...[...state.tally.values()].map((t) => t[what])), ids = [...state.tally].filter(([, t]) => t[what] === most).map(([id]) => id);
      // Something that everybody did says nothing about anybody
      return most >= least && ids.length < state.names.size ? [{ title, detail: detail(most), ids }] : [];
    };
    const some = (one: string, many: string) => (n: number) => (n === 1 ? one : many.replace('#', String(n)));
    return [
      ...award('Fora da Caixa', 'unique', 2, some('', '# respostas que ninguém repetiu')),
      ...award('Troll da Noite', 'condemned', 1, some('A mesa não perdoou', 'Condenação em # respostas')),
      ...award('Dedo-Duro', 'denounced', 1, some('Uma denúncia certeira', '# denúncias certeiras')),
      ...award('Vai com as Outras', 'repeated', 2, some('', '# respostas repetidas')),
      ...award('Deu Branco', 'blank', 2, some('', '# rodadas sem resposta')),
    ].slice(0, 3);
  },

  getPublicState(state: StopState): StopPublicState {
    const { subPhase, trial } = state, written = subPhase !== 'spin' && subPhase !== 'writing', total = phaseMs(state);
    return {
      subPhase,
      round: state.round + 1,
      totalRounds: state.rounds.length,
      theme: card(state).theme,
      letter: subPhase === 'spin' ? null : card(state).letter,
      doneIds: subPhase === 'writing' ? [...state.answers].filter(([, a]) => a.done).map(([id]) => id) : subPhase === 'review' ? [...state.next] : [],
      present: present(state).length,
      cards: written ? state.cards : null,
      blankIds: state.blankIds,
      ideas: state.ideas,
      trial: trial && { byId: trial.byId, picked: trial.picked, at: trial.at, votedIds: [...trial.votes.keys()], need: majority(present(state).length), result: trial.result },
      timeLeftMs: Math.max(0, total - (Date.now() - state.since)),
      totalTimeMs: total,
    };
  },

  getPrivateState(state: StopState, playerId: string): StopPrivateState {
    const mine = state.answers.get(playerId);
    return {
      answer: mine?.text ?? '',
      done: mine?.done ?? false,
      canAccuse: state.subPhase === 'review' && state.cards.length > 0 && !state.gaveUp.has(playerId),
      vote: state.subPhase === 'voting' ? (state.trial!.votes.get(playerId) ?? null) : null,
    };
  },

  getTVView(state: StopState): TVViewType {
    return state.subPhase === 'voting' ? 'voting' : state.subPhase === 'review' || state.subPhase === 'over' ? 'reveal' : 'custom';
  },

  getMobileController(state: StopState): MobileControllerType {
    return ({ spin: 'waiting', writing: 'text', review: 'button', accusing: 'custom', voting: 'vote', verdict: 'waiting', over: 'waiting' } as const)[state.subPhase];
  },
};
