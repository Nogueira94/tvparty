/** Builds the fullest screens possible and looks for cut-off text:  node e2e/screens.mjs tv|phone WxH [part/parts] [name filter]  (needs Vite) */
import * as L from './lib.mjs';

const [, , mode = 'tv', size = '1280x720', share = '1/1', filter = ''] = process.argv;
const [part, parts] = share.split('/').map(Number);
const tv = mode === 'tv';
const [w, h] = size.split('x').map(Number);
const FACES = ['beer', 'pizza', 'rocket', 'star', 'ghost', 'crown', 'fire', 'lightning', 'diamond', 'skull', 'rainbow', 'mushroom'];
const LONG = ['Ana', 'Wanderley Mesqui', 'Zé', 'Maria Fernanda S', 'Tomás'];
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: LONG[i % 5], avatarId: FACES[i % 12], score: (n - i) * 437, connected: i !== 2, isHost: false, wins: i % 3, joinedAt: i }));
const NAMES = { 'quiz-battle': 'Quiz Battle', profile: 'Perfil', 'code-breaker': 'Mega Senha', detective: 'Detetive', 'three-clues': '3 Pistas', 'napkin-draw': 'Guardanapo', 'last-call': 'Saideira', 'order-up': 'Sai um Chope!', 'hot-or-cold': 'Tá Quente, Tá Frio', 'powder-keg': 'Barril de Pólvora', stop: 'Stop', 'sleeping-village': 'Aldeia Dorme' };

// ── Extreme states ──
// The texts are as long as `read` accepts in each deck of the server (games/*/words.ts, questions.ts…): longer content never gets here
const quiz = { question: { id: 'q', text: 'Qual destas grandes personalidades brasileiras foi a primeira a presidir a Academia Brasileira de Letras, e em que anos?', options: ['Joaquim Machado de Assis, 1897', 'José de Sousa Saramago em 1998', 'Dióxido de carbono', 'Otorrinolaringologista de Lins'] }, questionIndex: 9, totalQuestions: 15, timeLeftMs: 4300, totalTimeMs: 20000, answeredIds: ['p0', 'p3'], answeredCount: 2, totalPlayers: 20, revealData: null };
const quizR = { ...quiz, revealData: { correctIndex: 0, answers: people(17).map((x, i) => ({ playerId: x.id, optionIndex: i % 4, correct: i % 4 === 0, points: 900 })) } };
const profile = { category: 'person', currentClueIndex: 19, revealedClues: Array.from({ length: 20 }, (_, i) => (i % 3 ? 'Ganhou um prêmio importante.' : 'É conhecido por ter mudado a forma como o mundo inteiro olhava para o tempo e para os céus.')), subPhase: 'guessing', roundWinnerId: null, roundWinnerName: null, roundWinnerClueIndex: null, roundAnswer: null, clueTimeLeftMs: 21000, subjectIndex: 9, totalSubjects: 10, guessMode: 'limited', guessLimit: 5, clueDurationMs: 30000, attempts: { p0: 3, p1: 12 } };
const rows = (k) => Array.from({ length: k }, (_, i) => ({ attempt: i + 1, guess: i === 3 ? null : [i % 6, (i + 1) % 6, (i * 2) % 6, 5], exact: i % 4, partial: 1, submittedBy: 'p1' }));
const codeBreaker = { guesses: rows(9), currentAttempt: 10, maxAttempts: 10, roundPhase: 'guessing', submittedCount: 0, won: false, timeLeftMs: 9000, totalTimeMs: 60000, secretCode: null };
const Q = 'Na noite em que o bolo desapareceu da cozinha, você estava mesmo no quarto dormindo como disse agora há pouco para todo mundo?';
const det = { subPhase: 'answer', detectiveId: 'p0', detectiveName: 'Ana', currentSuspectId: 'p1', currentSuspectName: LONG[1], currentQuestion: Q, qaLog: Array.from({ length: 8 }, (_, i) => ({ suspectId: `p${i % 4 + 1}`, suspectName: LONG[(i % 4 + 1) % 5], question: i % 2 ? Q : 'Foi você?', answer: ['yes', 'no', null][i % 3] })), accusedId: null, accusedName: null, culpritId: null, detectiveCorrect: null, revealData: null, timeLeftMs: 22000, totalTimeMs: 30000, roundsLeft: 1, totalRounds: 9 };
const detR = { ...det, subPhase: 'reveal', currentSuspectId: null, accusedId: 'p3', accusedName: LONG[3], culpritId: 'p1', detectiveCorrect: false, revealData: people(10).map((x, i) => ({ playerId: x.id, playerName: x.name, role: i === 0 ? 'detective' : i === 1 ? 'culprit' : 'witness' })) };

const clues = (n, extra) => ({ subPhase: 'live', mode: 'group', turn: 7, totalTurns: 30, teams: [0, 1].map((t) => ({ ids: people(n).filter((_, i) => i % 2 === t).map((x) => x.id), score: 12300 - t * 400 })), scores: null, pairs: null, turnTeam: 1, giverId: 'p1', giverName: LONG[1], guesserId: 'p3', guesserName: LONG[3], judgeId: 'p1', word: 'espetáculo pirotécnico', wordNo: 9, wordMs: 6000, goal: 15, right: 12, skipsLeft: 5, totalSkips: 5, turnMs: 90000, log: Array.from({ length: 20 }, (_, i) => ({ word: ['espetáculo pirotécnico', 'mar', 'cachorro-quente', 'guarda-roupa'][i % 4], result: ['right', 'skipped'][i % 2], points: i % 2 ? 0 : 280 })), bonus: 0, turnPoints: 2100, canUndo: true, canSwap: true, skipped: false, timeLeftMs: 23000, totalTimeMs: 90000, ...extra });
const solo = (n, extra) => clues(n, { mode: 'individual', teams: null, turnTeam: null, scores: Object.fromEntries(people(n).map((x) => [x.id, x.score])), pairs: Array.from({ length: (n / 2) * 3 }, (_, i) => [`p${(2 * i + 1) % n}`, `p${(2 * i + 2) % n}`]), ...extra });
const doneTurn = { subPhase: 'turn_over', word: null, right: 15, bonus: 900, turnPoints: 5400 };

const nap = (n, extra) => ({ subPhase: 'drawing', mode: 'individual', turn: 7, totalTurns: 60, teams: null, scores: Object.fromEntries(people(n).map((x) => [x.id, x.score])), drawerId: 'p1', drawerName: LONG[1], turnTeam: null, category: 'Filmes e desenhos', mask: 'c_____ __ _________ ___', word: null, hits: people(n).slice(3, 16).map((x, i) => ({ id: x.id, points: Math.max(100, 300 - i * 40) })), guessers: n - 1, wrong: Array.from({ length: 6 }, (_, i) => ({ n: i, id: `p${i * 2}`, text: i % 2 ? 'gato' : 'aquele filme do navio que afunda lá' })), drawerPoints: 180, teamPoints: null, counted: 0, skipped: false, timeLeftMs: 23000, totalTimeMs: 90000, ...extra });
const napTeams = (n, extra) => nap(n, { mode: 'group', scores: null, teams: [0, 1].map((t) => ({ ids: people(n).filter((_, i) => i % 2 === t).map((x) => x.id), score: 12300 - t * 400 })), turnTeam: 1, teamPoints: [1210, 1390], counted: 5, ...extra });
const napEnd = { subPhase: 'end', mask: null, word: 'calçadão de Copacabana 2' };
const scribble = Array.from({ length: 9 }, (_, i) => ({ t: 'line', c: i, w: [3, 7, 16][i % 3], p: Array.from({ length: 40 }, (_, k) => Math.round(120 + (30 + i * 9) * (k % 2 ? Math.sin(k / 6) : Math.cos(k / 6)))) }));
const works = Array.from({ length: 23 }, (_, i) => ({ playerId: `p${i % 20}`, playerName: LONG[i % 5], word: i % 2 ? 'gato' : 'calçadão de Copacabana 2', hits: i % 4, strokes: scribble }));

const split = (n) => [0, 1].map((t) => ({ ids: people(n).filter((_, i) => i % 2 === t).map((x) => x.id), score: 12300 - t * 400 }));
const awards = [
  { title: 'Chato Profissional', detail: 'Voltou 12 vezes atrapalhando os outros', ids: ['p1'] }, { title: 'Surdo do Balcão', detail: 'Não ouviu 14 pedidos', ids: ['p3', 'p1', 'p4', 'p7'] }, { title: 'Alma Gêmea', detail: 'Em média, a 12 graus do ponto', ids: ['p3', 'p1'] },
];
const hotOrCold = (n, extra) => ({ subPhase: 'guess', mode: 'individual', turn: 8, totalTurns: 60, teams: null, giverId: 'p1', giverName: LONG[1], cold: 'Péssimo para o primeiro encontro', hot: 'Ótimo para o primeiro encontro', clue: 'churrasco na casa da sogra no domingo', doneIds: people(n).slice(3, 11).map((x) => x.id), guessers: n - 1, target: null, guesses: null, giverPoints: 0, teamPoints: null, skipped: false, timeLeftMs: 23000, totalTimeMs: 30000, ...extra });
const heatEnd = (n, spread) => ({ subPhase: 'reveal', target: 97, giverPoints: 180, timeLeftMs: 7000, totalTimeMs: 7500, guesses: people(n).filter((x) => x.id !== 'p1').map((x, i) => ({ id: x.id, value: spread ? Math.min(100, i * 5) : 92 + (i % 9), points: i % 4 ? 260 : i % 3 ? 0 : 300 })).sort((a, b) => a.value - b.value) });
// Stop: every answer as long as it gets, or everybody on the same one
const TITLES = ['Auto da Compadecida, o filme de 2000', 'Avatar', 'As Aventuras de Pi e o tigre do barquinho', 'A Grande Família', 'Aladdin', 'Alice', 'Amor de Mãe', 'Aquaman', 'Aranhaverso', 'Alien', 'Anaconda', 'Asas da Panair do Brasil e a volta', 'Avenida Brasil', 'Arrow', 'Atlantis', 'Anastasia', 'A Era do Gelo 5', 'Armageddon', 'Argo', 'Amadeus'];
const words = (n, per = 1, extra = {}) => { const ids = people(n).map((x) => x.id), list = []; for (let i = 0; i < n; i += i ? 1 : per) list.push({ id: list.length, text: TITLES[list.length], also: list.length ? [] : ['Alto da Compadecida', 'Auto da Compadescida'], ids: ids.slice(i, i ? i + 1 : per), points: i || per === 1 ? 10 : 5, guilty: null, ...extra[list.length] }); return list; };
const stop = (n, extra) => ({ subPhase: 'review', round: 23, totalRounds: 24, theme: 'screen', letter: 'A', doneIds: people(n).slice(3, 9).map((x) => x.id), present: n - 1, cards: words(n), blankIds: [], ideas: [], trial: null, timeLeftMs: 43000, totalTimeMs: 60000, ...extra });
const accused = (extra) => ({ byId: 'p3', picked: [2, 0, 11, 4, 5, 6], at: 1, votedIds: people(20).slice(0, 12).map((x) => x.id), need: 10, result: null, ...extra });
const writer = (extra) => ({ answer: '', done: false, canAccuse: true, vote: null, ...extra });
const blank = { blankIds: people(20).slice(12).map((x) => x.id), ideas: ['Auto da Compadecida', 'Cavaleiros do Zodíaco', 'As Panteras'] };

const TASKS = {
  fill: { line: 74, tol: 7, speed: 38 }, fly: { hits: 4, hopMs: 700, path: [[100, 100], [0, 0], [100, 0], [0, 100]] }, bottle: { count: 4 }, bill: { terms: [48, 37, 29], options: [114, 104, 124, 113] }, odd_one: { cells: 28, odd: 17, twist: 1 },
  boss_says: { who: 'waiter' }, hands_off: {}, sequence: { spots: [15, 0, 3, 12, 5, 10, 6, 9] }, toast: { tol: 9, swingMs: 1100 }, wipe: { spots: [0, 2, 4, 9, 11, 7] },
};
const beers = (n) => Object.fromEntries(people(n).map((x, i) => [x.id, [3, 2, 1, 0][i % 4]]));
const lastCall = (n, extra) => ({ subPhase: 'live', mode: 'individual', round: 3, totalRounds: 5, no: 18, kind: 'bill', fresh: false, challenge: { kind: 'bill', ...TASKS.bill }, maxLives: 3, lives: beers(n), teams: null, pools: null, poolMax: null, doneIds: people(n).slice(4, 9).map((x) => x.id), thrown: [{ from: 'p3', to: 'p1' }], verdict: null, champions: [], wonBy: null, points: Object.fromEntries(people(n).map((x) => [x.id, 480])), timeLeftMs: 6500, totalTimeMs: 7000, ...extra });
const lastCallTeams = (n, extra) => lastCall(n, { mode: 'group', lives: null, thrown: [], teams: split(n), pools: [21, 4], poolMax: [30, 30], ...extra });
const task = (kind, extra) => lastCall(20, { kind, challenge: { kind, ...TASKS[kind] }, timeLeftMs: 60000, totalTimeMs: 60000, ...extra });
const verdict = (extra) => ({ losers: [], out: [], back: [], best: { id: 'p1', ms: 1234 }, forgiven: false, ...extra });
const mine = (extra) => ({ napkinFrom: null, canThrow: false, aim: null, result: null, ...extra });
const orderUpBar = (n, at, extra) => ({ ids: people(n).filter((_, i) => i % 2 === at || at === 2).map((x) => x.id), score: 12340, served: 87, lost: 12, patience: 9, maxPatience: 16, closedMs: 0, toast: null, orders: people(n).filter((_, i) => i % 2 === at || at === 2).slice(0, at === 2 ? 10 : 7).map((x, i) => ({ id: i, holderId: x.id, face: i % 6, leftMs: 20000 * (1 - i / 11), ttl: 20000 })), ...extra });
const gossip = [['served', 'p1', 'Caipiroska de maracujá'], ['wrong', 'p3', 'Espetinho de queijo coalho'], ['lost', 'p1', 'Porção de batata frita']].map(([kind, byId, item], n) => ({ n, bar: 0, kind, byId, item }));
const orderUp = (n, extra) => ({ subPhase: 'live', mode: 'together', shift: 11, totalShifts: 12, twists: [], bars: [orderUpBar(n, 2)], feed: gossip, closed: false, timeLeftMs: 23000, totalTimeMs: 40000, ...extra });
const rivals = (n, extra) => orderUp(n, { mode: 'rivals', shift: 5, totalShifts: 5, bars: [orderUpBar(n, 0, { maxPatience: 11 }), orderUpBar(n, 1, { maxPatience: 11, patience: 2, score: 9990 })], feed: [...gossip, { ...gossip[1], n: 9, bar: 1 }], ...extra });
const hands = (extra) => ({ order: { id: 4, item: 35, leftMs: 9000, ttl: 12000, changed: true }, buttons: [9, 34, 51, 62], frozenMs: 0, ...extra });
const toast = { leftMs: 6000, totalMs: 9000, readyIds: ['p0', 'p4', 'p6'] };

// Powder Keg: `crews` teams, everything as long as it gets
const KINDS = ['hoses', 'taps', 'valve', 'labels', 'lights'];
const kegs = (n, crews, extra = {}, each = () => ({})) => ({
  subPhase: 'live', mode: n / crews === 3 ? 'trios' : 'pairs', round: 9, totalRounds: 9, kinds: KINDS, fuseMs: 300000, winner: null, wonBy: null, timeLeftMs: 9000, totalTimeMs: 10000,
  news: [{ n: 4, team: crews - 1, kind: 'error', module: 'hoses', byId: 'p1' }],
  teams: Array.from({ length: crews }, (_, t) => { const ids = people(n).filter((_, i) => i % crews === t).map((x) => x.id); return { ids, score: 990 - t * 70, gained: 0, barrelId: ids[0], manualIds: ids.slice(1), done: 4 - t, errors: t, leftMs: 299000 - t * 90000, speed: [1, 1.3, 1.7][t], waiting: false, state: 'lit', ...each(t) }; }), ...extra,
});
const kegEnd = (n, crews) => kegs(n, crews, { subPhase: 'end', winner: crews - 1, wonBy: 'disarmed' }, (t) => ({ state: t === crews - 1 ? 'disarmed' : t ? 'lit' : 'boom', gained: t === crews - 1 ? 100 : 20, done: t === crews - 1 ? 5 : 2 }));
const kegViews = [
  { kind: 'hoses', solved: false, hoses: [0, 1, 2, 3, 4] }, { kind: 'taps', solved: false, taps: ['Trincando', 'Escurinha', 'Amarguinha', 'Geladinha'], pressure: 9, open: [2] }, { kind: 'valve', solved: false, liquid: 1, lamp: null },
  { kind: 'labels', solved: false, labels: [0, 3, 12, 14], pressed: [1] }, { kind: 'lights', solved: false, flashes: [0, 1, 2], typed: 0, stage: 3, stages: 4 },
];
const kegRules = ['Se não houver mangueira amarela, corte a segunda.', 'Se houver duas ou mais mangueiras vermelhas, corte a última vermelha.', 'Se a primeira for branca, corte a terceira.', 'Se houver só uma mangueira azul, corte a azul.', 'Se a última for verde, corte a primeira.', 'Se nada disso servir, corte a última.'];
const kegPages = (part) => { const cut = (l) => (part ? l.slice(part === 1 ? 0 : l.length / 2, part === 1 ? l.length / 2 : undefined) : l); return [
  { kind: 'hoses', rules: cut(kegRules.map((text, i) => ({ n: i + 1, text }))), of: 6 }, { kind: 'taps', names: cut(['Trincando', 'Amarguinha', 'Escura', 'Trincada', 'Geladinha', 'Amarga', 'Escurinha', 'Gelada'].map((name, i) => ({ n: i + 1, name }))), of: 8, below: 5, lowGoesDown: false },
  { kind: 'valve', rows: cut([[3, 6], [1, 4], [5, 2], [6, 3]].map((at, lamp) => ({ lamp, at }))) }, { kind: 'labels', columns: cut([[0, 5, 9, 12, 3, 14], [1, 4, 8, 13, 2, 6], [7, 10, 11, 15, 0, 1], [14, 2, 5, 13, 6, 9]]) }, { kind: 'lights', rows: cut([[0, 2], [1, 3], [2, 1], [3, 0]].map(([from, to]) => ({ from, to }))) }]; };
/** This phone with one module in front: the others look finished. */
const kegHand = (role, kind, extra = {}) => ({ role, modules: role === 'manual' ? [] : kegViews.map((v) => ({ ...v, solved: v.kind !== kind })), pages: role === 'barrel' ? [] : kegPages(extra.half?.part), solved: KINDS.filter((k) => k !== kind), half: null, ...extra });

const ROLES = ['wolf', 'wolf', 'seer', 'fool', 'hunter', 'wolf', ...Array(10).fill('villager')];
const face = (n) => people(n).map((x, i) => ({ id: x.id, name: x.name, role: ROLES[i] }));
const village = (n, dead, extra) => ({ subPhase: 'night', night: 11, aliveIds: people(n).slice(dead).map((x) => x.id), dead: face(n).slice(0, dead), counts: { wolf: 3, seer: 1, hunter: 1, fool: 1, villager: n - 6 }, doneIds: ['p9', 'p10'], hunterId: null, news: null, winner: null, everyone: null, timeLeftMs: 22000, totalTimeMs: 35000, ...extra });
const news = (cause, votes = null) => ({ cause, victim: { ...face(16)[3], name: LONG[1] }, gone: [face(16)[1], face(16)[2]], votes });
const votes = Object.fromEntries(people(16).slice(4).map((x, i) => [x.id, [null, 'p5', 'p6', 'p8'][i % 4]]));
const me = (role, extra = {}) => ({ myRole: role, alive: true, pack: [], packPicks: {}, canAct: true, readings: [], spiritQuestion: null, myAnswer: null, allRoles: null, ...extra });
const ghost = me('villager', { alive: false, allRoles: Object.fromEntries(face(16).map((f) => [f.id, f.role])) });

// [name, game, players, public state, private state, options]
const common = [
  ['quiz', 'quiz-battle', 20, quiz], ['quiz-result', 'quiz-battle', 20, quizR, {}, { results: true }],
  ['profile', 'profile', 16, profile, { lastWrongGuess: 'Carlos Drummond de Andrade', wrongCount: 2, guessesRemaining: 3 }],
  ['profile-end', 'profile', 16, { ...profile, subPhase: 'round_over', roundWinnerId: 'p1', roundWinnerName: LONG[1], roundWinnerClueIndex: 19, roundAnswer: 'Hospital São João da Boa Vista' }],
  ['code-breaker', 'code-breaker', 20, codeBreaker], ['code-breaker-result', 'code-breaker', 20, { ...codeBreaker, roundPhase: 'revealing', guesses: rows(10), secretCode: [1, 2, 3, 4] }, { mySubmission: [1, 1, 1, 1] }, { results: true }],
  ['3c-teams', 'three-clues', 20, clues(20, { subPhase: 'teams' })], ['3c-prepare', 'three-clues', 20, clues(20, { subPhase: 'prepare', word: null }), { team: 1, part: 'giver' }],
  ['3c-live', 'three-clues', 20, clues(20), { team: 1, part: 'giver' }], ['3c-end', 'three-clues', 20, clues(20, doneTurn), { team: 1 }, { results: true }],
  ['3c-final', 'three-clues', 20, clues(20, doneTurn), {}, { over: true }],
  ['3c-ind-pairs', 'three-clues', 20, solo(20, { subPhase: 'teams' })], ['3c-ind-prepare', 'three-clues', 20, solo(20, { subPhase: 'prepare', word: null }), { team: null, part: 'giver' }],
  ['3c-ind-live', 'three-clues', 20, solo(20, { skipsLeft: 0 }), { team: null, part: 'giver' }], ['3c-ind-end', 'three-clues', 20, solo(20, doneTurn), { team: null, part: 'audience' }, { results: true, me: 'p6' }],
  ['3c-ind-final', 'three-clues', 20, solo(20, doneTurn), {}, { over: true, wait: 2600 }],
  ['nap-teams', 'napkin-draw', 20, napTeams(20, { subPhase: 'teams', drawerId: null }), {}], ['nap-choosing', 'napkin-draw', 20, nap(20, { subPhase: 'choosing', category: null, mask: null, hits: [], wrong: [] }), { words: ['calçadão de Copacabana 2', 'gato', 'vira-lata caramelo'].map((text) => ({ text, category: 'Filmes e desenhos' })) }],
  ['nap-drawing', 'napkin-draw', 20, nap(20), { word: 'calçadão de Copacabana 2' }], ['nap-group', 'napkin-draw', 20, napTeams(20), { word: 'gato' }, { me: 'p15' }],
  ['nap-end', 'napkin-draw', 20, nap(20, napEnd), {}, { results: true }], ['nap-group-end', 'napkin-draw', 20, napTeams(20, napEnd), {}, { results: true }],
  ['nap-skipped', 'napkin-draw', 6, nap(6, { ...napEnd, word: null, skipped: true, hits: [], drawerPoints: 0 }), {}, { results: true }],
  ['nap-final', 'napkin-draw', 20, nap(20, napEnd), {}, { over: true, wait: 2600 }], ['nap-group-final', 'napkin-draw', 20, napTeams(20, napEnd), {}, { over: true }],
  ['hc-teams', 'hot-or-cold', 20, hotOrCold(20, { subPhase: 'teams', mode: 'group', teams: split(20), giverId: null })], ['hc-clue', 'hot-or-cold', 20, hotOrCold(20, { subPhase: 'clue', clue: null, doneIds: [] }), { target: 3, canSwap: true }],
  ['hc-guess', 'hot-or-cold', 20, hotOrCold(20), { target: 97 }], ['hc-reveal', 'hot-or-cold', 20, hotOrCold(20, heatEnd(20, true)), {}, { wait: 6500 }], ['hc-result', 'hot-or-cold', 20, hotOrCold(20, heatEnd(20, false)), {}, { results: true, me: 'p4' }],
  ['hc-group-end', 'hot-or-cold', 20, hotOrCold(20, { ...heatEnd(20, false), mode: 'group', teams: split(20), teamPoints: [280, 190] }), {}, { results: true }], ['hc-without-clue', 'hot-or-cold', 6, hotOrCold(6, { ...heatEnd(6), guesses: [], target: null, clue: null, skipped: true }), {}, { results: true }],
  ['hc-final', 'hot-or-cold', 20, hotOrCold(20, heatEnd(20, true)), {}, { over: true, awards, wait: 3600 }], ['hc-group-final', 'hot-or-cold', 20, hotOrCold(20, { ...heatEnd(20, true), mode: 'group', teams: split(20), teamPoints: [280, 190] }), {}, { over: true, awards, wait: 3600 }],
  ['lc-order', 'last-call', 20, lastCall(20, { subPhase: 'order', kind: 'boss_says', challenge: null, doneIds: [] }), mine()], ['lc-caneco', 'last-call', 20, task('boss_says', { challenge: { kind: 'boss_says', who: 'caneco' } }), mine()], ['lc-group', 'last-call', 20, lastCallTeams(20, { kind: 'toast', challenge: { kind: 'toast', ...TASKS.toast } }), mine()],
  ['lc-verdict', 'last-call', 20, lastCall(20, { subPhase: 'verdict', verdict: verdict({ losers: people(20).slice(5, 19).map((x) => x.id), out: ['p6', 'p8'], back: ['p3', 'p7'], best: { id: 'p3', ms: 1234 } }) }), mine({ result: true }), { me: 'p5' }],
  ['lc-forgiven', 'last-call', 6, lastCall(6, { subPhase: 'verdict', maxLives: 5, lives: Object.fromEntries(people(6).map((x) => [x.id, 5])), verdict: verdict({ best: null, forgiven: true }) }), mine({ result: false })],
  ['lc-group-verdict', 'last-call', 20, lastCallTeams(20, { subPhase: 'verdict', verdict: verdict({ losers: people(20).slice(0, 14).map((x) => x.id) }) }), mine({ result: false })],
  ['lc-end', 'last-call', 20, lastCall(20, { subPhase: 'end', champions: ['p1'] }), {}, { results: true }], ['lc-group-end', 'last-call', 20, lastCallTeams(20, { subPhase: 'end', wonBy: 0 }), {}, { results: true }],
  ['lc-final', 'last-call', 20, lastCall(20, { subPhase: 'end', champions: ['p1'] }), {}, { over: true, awards, wait: 3600 }],
  ['ou-teams', 'order-up', 20, rivals(20, { subPhase: 'teams' })], ['ou-shift-1', 'order-up', 20, orderUp(20, { subPhase: 'shift', shift: 1 }), hands({ order: null, buttons: [9, 34, 51] })], ['ou-shift', 'order-up', 8, orderUp(8, { subPhase: 'shift', twists: ['tour', 'undecided'] }), hands({ order: null })],
  ['ou-live', 'order-up', 20, orderUp(20), hands({ buttons: [9, 34, 51] })], ['ou-few', 'order-up', 5, orderUp(5), hands({ order: { id: 1, item: 8, leftMs: 2000, ttl: 12000, changed: false } })], ['ou-blackout', 'order-up', 8, orderUp(8, { twists: ['blackout'] }), hands({ order: null })],
  ['ou-tour', 'order-up', 20, orderUp(20, { bars: [orderUpBar(20, 2, { toast })] }), hands()], ['ou-rivals', 'order-up', 20, rivals(20), hands({ frozenMs: 60000 })],
  ['ou-rivals-mixed', 'order-up', 20, rivals(20, { bars: [orderUpBar(20, 0, { maxPatience: 11, toast }), orderUpBar(20, 1, { maxPatience: 11, patience: 0, closedMs: 7000, orders: [] })] }), hands({ order: null })],
  ['ou-end', 'order-up', 20, orderUp(20, { subPhase: 'end', closed: true }), {}, { results: true }], ['ou-rivals-end', 'order-up', 20, rivals(20, { subPhase: 'end' }), {}, { results: true }],
  ['ou-final', 'order-up', 20, orderUp(20, { subPhase: 'end', closed: true }), {}, { over: true, awards, record: { value: 12340, previous: 9870 }, wait: 3600 }], ['ou-rivals-final', 'order-up', 20, rivals(20, { subPhase: 'end' }), {}, { over: true, awards, wait: 3600 }],
  ['sv-roles', 'sleeping-village', 16, village(16, 0, { subPhase: 'roles' }), me('seer')],
  ['sv-roles-few', 'sleeping-village', 5, village(5, 0, { subPhase: 'roles', counts: { wolf: 1, seer: 0, hunter: 0, fool: 1, villager: 3 } }), me('fool')],
  ['sv-night', 'sleeping-village', 16, village(16, 0), me('wolf', { pack: ['p5', 'p0'], packPicks: { p5: 'p7', p0: 'p7' }, myPick: 'p8' })],
  ['sv-spirits', 'sleeping-village', 16, village(16, 9, { subPhase: 'spirits' }), { ...ghost, spiritQuestion: { targetId: 'p11', targetName: LONG[1] } }, { me: 'p2' }],
  ['sv-morning', 'sleeping-village', 16, village(16, 4, { subPhase: 'announcement', news: news('wolves') }), me('villager'), { wait: 3000 }],
  ['sv-foiled', 'sleeping-village', 16, village(16, 4, { subPhase: 'announcement', news: { ...news('wolves'), gone: [] } }), me('fool', { alive: false }), { me: 'p3', wait: 3000 }],
  ['sv-count', 'sleeping-village', 16, village(16, 4, { subPhase: 'announcement', news: { ...news('vote', votes), gone: [] } }), me('villager'), { wait: 3000 }],
  ['sv-hunter', 'sleeping-village', 16, village(16, 5, { subPhase: 'hunter', hunterId: 'p4' }), me('hunter', { alive: false }), { me: 'p4' }],
  ['sv-debate', 'sleeping-village', 16, village(16, 12, { subPhase: 'debate' }), me('seer')],
  ['sv-voting', 'sleeping-village', 16, village(16, 12, { subPhase: 'voting' }), me('villager', { myPick: null })],
  ['sv-voting-full', 'sleeping-village', 16, village(16, 0, { subPhase: 'voting' }), me('villager', { myPick: 'p4' })],
  ['sv-end', 'sleeping-village', 16, village(16, 9, { subPhase: 'end', winner: 'wolves', everyone: face(16) }), me('fool'), { results: true }],
  ['sv-final', 'sleeping-village', 16, village(16, 9, { subPhase: 'end', winner: 'wolves', everyone: face(16) }), me('fool'), { over: true }],
];
common.push(
  ['st-spin', 'stop', 20, stop(20, { subPhase: 'spin', letter: null, cards: null, doneIds: [] }), writer()], ['st-writing', 'stop', 20, stop(20, { subPhase: 'writing', cards: null }), writer({ answer: 'Banana de pijamas e o urso do parquinho' }), { me: 'p1' }],
  ['st-stop', 'stop', 20, stop(20, { doneIds: [] }), writer(), { wait: 700 }], ['st-review-20', 'stop', 20, stop(20), writer(), { wait: 2600 }], ['st-review-many', 'stop', 20, stop(20, { cards: words(20, 14) }), writer({ canAccuse: false }), { me: 'p5', wait: 2000 }], ['st-review-few', 'stop', 4, stop(4, { doneIds: ['p2'], cards: words(3, 2), blankIds: ['p3'], ideas: blank.ideas }), writer(), { me: 'p3', wait: 1600 }],
  ['st-review-blank', 'stop', 20, stop(20, { cards: words(12), ...blank }), writer(), { me: 'p0', wait: 2600 }], ['st-review-one', 'stop', 4, stop(4, { doneIds: [], cards: words(1), blankIds: ['p1', 'p2', 'p3'], ideas: blank.ideas }), writer(), { me: 'p1', wait: 1600 }], ['st-nobody', 'stop', 20, stop(20, { cards: [], blankIds: people(20).map((x) => x.id), ideas: blank.ideas }), writer({ canAccuse: false })],
  ['st-accusing', 'stop', 20, stop(20, { subPhase: 'accusing', trial: accused({ byId: 'p1', votedIds: [] }), doneIds: [] }), writer(), { me: 'p1', wait: 2600 }], ['st-voting', 'stop', 20, stop(20, { subPhase: 'voting', trial: accused(), doneIds: [] }), writer({ canAccuse: false }), { me: 'p0' }],
  ['st-voting-many', 'stop', 20, stop(20, { subPhase: 'voting', cards: words(20, 14), trial: accused({ picked: [0], at: 0 }), doneIds: [] }), writer({ canAccuse: false, vote: true }), { me: 'p1' }], ['st-voting-2', 'stop', 2, stop(2, { subPhase: 'voting', trial: accused({ byId: 'p0', picked: [1], at: 0, votedIds: ['p0'], need: 2 }), present: 2, doneIds: [] }), writer({ canAccuse: false }), { me: 'p1' }],
  ['st-guilty', 'stop', 20, stop(20, { subPhase: 'verdict', cards: words(20, 1, { 0: { guilty: true, points: 0 } }), trial: accused({ result: { yes: 12, no: 7 } }), doneIds: [] }), writer({ canAccuse: false }), { me: 'p0' }], ['st-absolved', 'stop', 6, stop(6, { subPhase: 'verdict', cards: words(6, 3, { 0: { guilty: false } }), trial: accused({ at: 1, result: { yes: 1, no: 5 } }), doneIds: [] }), writer({ canAccuse: false }), { me: 'p0' }],
  ['st-end-20', 'stop', 20, stop(20, { subPhase: 'over', cards: words(20, 1, { 1: { guilty: true, points: 0 }, 2: { guilty: true, points: 0 } }), doneIds: [] }), writer(), { results: true, me: 'p2' }], ['st-end-12', 'stop', 20, stop(20, { subPhase: 'over', cards: words(12), ...blank, doneIds: [] }), writer(), { results: true, me: 'p14' }],
  ['st-end-few', 'stop', 5, stop(5, { subPhase: 'over', cards: words(5, 2, { 2: { guilty: true, points: 0 } }), doneIds: [] }), writer(), { results: true, me: 'p0' }], ['st-final', 'stop', 20, stop(20, { subPhase: 'over', doneIds: [] }), {}, { over: true, awards: [{ title: 'Fora da Caixa', detail: '12 respostas que ninguém repetiu', ids: ['p1'] }, { title: 'Troll da Noite', detail: 'Condenação em 12 respostas', ids: ['p3', 'p1', 'p4'] }, { title: 'Vai com as Outras', detail: '12 respostas repetidas', ids: ['p1', 'p3'] }], wait: 3600 }],
  ['pk-teams', 'powder-keg', 9, kegs(9, 3, { subPhase: 'teams' }), { role: null, modules: [], pages: [], solved: [], half: null }], ['pk-intro', 'powder-keg', 9, kegs(9, 3, { subPhase: 'intro', round: 1 }), kegHand('manual', 'hoses', { half: { part: 1, otherId: 'p8' } }), { me: 'p1' }],
  ['pk-end', 'powder-keg', 9, kegEnd(9, 3), {}, { results: true, wait: 2200 }], ['pk-end-2', 'powder-keg', 4, kegEnd(4, 2), {}, { results: true, wait: 2200 }], ['pk-final', 'powder-keg', 9, kegEnd(9, 3), {}, { over: true, awards, wait: 3600 }],
);
// Where people type: the keyboard takes half of the phone
const TYPING = ['st-spin', 'st-writing', 'st-typing', 'nap-guess', 'nap-guess-short', 'hc-clue', 'profile'];
const only = tv ? [
  ['pk-live', 'powder-keg', 9, kegs(9, 3)], ['pk-live-2x3', 'powder-keg', 6, kegs(6, 2)], ['pk-live-2x2', 'powder-keg', 4, kegs(4, 2, {}, (t) => (t ? { waiting: true } : {}))], ['pk-live-3x2', 'powder-keg', 6, kegs(6, 3, {}, (t) => (t === 1 ? { state: 'boom', errors: 3 } : {}))],
  ['pk-intro-2', 'powder-keg', 4, kegs(4, 2, { subPhase: 'intro' })], ['pk-nobody', 'powder-keg', 9, kegs(9, 3, { subPhase: 'end' }, () => ({ state: 'boom', leftMs: 0 })), {}, { results: true, wait: 2200 }], ['lobby-pk', 'powder-keg', 9, null, {}, { phase: 'library' }], ['lobby-pk-5', 'powder-keg', 5, null, {}, { phase: 'library' }],
  ['detective', 'detective', 10, det], ['detective-end', 'detective', 10, detR], ['detective-result', 'detective', 10, detR, {}, { results: true }],
  ['lobby-3c', 'three-clues', 20, null, {}, { phase: 'library' }], ['lobby-3c-odd', 'three-clues', 6 /* one of them offline */, null, {}, { phase: 'library' }],
  ['lobby-st', 'stop', 20, null, {}, { phase: 'library' }], ['lobby-hc', 'hot-or-cold', 20, null, {}, { phase: 'library' }], ['lobby-lc', 'last-call', 20, null, {}, { phase: 'library' }], ['lobby-ou', 'order-up', 20, null, {}, { phase: 'library' }], ['menu', 'last-call', 20, null, {}, { phase: 'library', picker: true }],
  ['lobby-nap', 'napkin-draw', 20, null, {}, { phase: 'library' }], ['nap-gallery', 'napkin-draw', 20, nap(20, napEnd), {}, { over: true, gallery: works, wait: 1600 }], ['nap-gallery-3', 'napkin-draw', 20, nap(20, napEnd), {}, { over: true, gallery: works.slice(0, 3), wait: 1600 }],
  ['podium', 'quiz-battle', 20, quizR, {}, { over: true }], ['code-breaker-final', 'code-breaker', 20, { ...codeBreaker, secretCode: [1, 2, 3, 4] }, {}, { over: true }],
] : [
  ...KINDS.flatMap((k) => [[`pk-barrel-${k}`, 'powder-keg', 9, kegs(9, 3), kegHand('barrel', k)], [`pk-manual-${k}`, 'powder-keg', 4, kegs(4, 2), kegHand('manual', k)], [`pk-half-${k}`, 'powder-keg', 9, kegs(9, 3), kegHand('manual', k, { half: { part: 2, otherId: 'p1' } }), { me: 'p4' }]]),
  ['pk-both', 'powder-keg', 4, kegs(4, 2, {}, () => ({ waiting: true })), kegHand('both', 'hoses')], ['pk-solved', 'powder-keg', 4, kegs(4, 2), kegHand('barrel', 'none')], ['pk-boom', 'powder-keg', 9, kegs(9, 3, {}, () => ({ state: 'boom', errors: 3 })), kegHand('barrel', 'none')], ['lobby-pk', 'powder-keg', 9, null, {}, { phase: 'library' }],
  ['detective-answers', 'detective', 10, det, { myRole: 'witness', isMyTurnToAnswer: true }], ['detective-chooses', 'detective', 10, { ...det, currentSuspectId: null, subPhase: 'investigation' }, { myRole: 'detective', isMyTurnToAct: true }, { me: 'p0' }],
  ['detective-asks', 'detective', 10, { ...det, subPhase: 'investigation' }, { myRole: 'detective', isMyTurnToAct: true }, { me: 'p0' }], ['final', 'quiz-battle', 20, quizR, {}, { over: true, me: 'p0' }],
  ['3c-chair', 'three-clues', 20, clues(20), { team: 1, part: 'chair' }], ['3c-watching', 'three-clues', 20, clues(20), { team: 0, part: 'rival' }, { me: 'p2' }],
  ['3c-judge', 'three-clues', 20, clues(20, { judgeId: 'p5' }), { team: 1, part: 'judge' }, { me: 'p5' }], ['3c-without-buttons', 'three-clues', 20, clues(20, { judgeId: 'p5' }), { team: 1, part: 'giver' }],
  ['3c-ind-audience', 'three-clues', 20, solo(20), { team: null, part: 'audience' }, { me: 'p4' }],
  ['nap-guess', 'napkin-draw', 20, nap(20), { lastGuess: { n: 3, text: 'aquele filme do navio que afunda lá', close: true } }, { me: 'p2' }], ['nap-guess-short', 'napkin-draw', 20, nap(20, { mask: '____', category: 'Animais' }), { lastGuess: { n: 3, text: 'pato', close: false } }, { me: 'p2' }],
  ['nap-correct', 'napkin-draw', 20, nap(20), { word: 'calçadão de Copacabana 2' }, { me: 'p5' }], ['nap-not-counted', 'napkin-draw', 20, napTeams(20), { word: 'gato' }, { me: 'p15' }], ['nap-waiting', 'napkin-draw', 20, nap(20, { subPhase: 'choosing', hits: [] }), {}, { me: 'p4' }],
  ['st-typing', 'stop', 20, stop(20, { subPhase: 'writing', cards: null }), writer({ answer: 'As Aventuras de Pi e o tigre do barquinho' }), { me: 'p1' }], ['st-sent', 'stop', 20, stop(20, { subPhase: 'writing', cards: null }), writer({ answer: 'As Aventuras de Pi e o tigre do barquinho', done: true }), { me: 'p3' }],
  ['st-cried', 'stop', 20, stop(20, { subPhase: 'accusing', trial: accused({ votedIds: [] }), doneIds: [] }), writer(), { me: 'p0' }], ['st-ready', 'stop', 20, stop(20), writer(), { me: 'p4' }], ['lobby-st', 'stop', 20, null, {}, { phase: 'library' }],
  ['hc-guessing', 'hot-or-cold', 20, hotOrCold(20, { doneIds: [] }), { target: null, canSwap: false, myGuess: 100, done: false }, { me: 'p2' }], ['hc-locked', 'hot-or-cold', 20, hotOrCold(20), { target: null, canSwap: false, myGuess: 0, done: true }, { me: 'p4' }], ['hc-waiting', 'hot-or-cold', 20, hotOrCold(20, { subPhase: 'clue', clue: null }), { target: null }, { me: 'p2' }],
  ...Object.keys(TASKS).map((kind) => [`lc-${kind}`, 'last-call', 20, task(kind, { doneIds: [], ...(kind === 'fill' ? { maxLives: 5 } : {}) }), mine()]),
  ['lc-napkin', 'last-call', 20, task('bill'), mine({ napkinFrom: LONG[3] })], ['lc-done', 'last-call', 20, lastCallTeams(20), mine({ result: true })], ['lc-pest', 'last-call', 20, lastCall(20), mine({ canThrow: true, aim: 'p1' }), { me: 'p3' }], ['lc-pest-without', 'last-call', 20, lastCall(20), mine({ aim: 'p1' }), { me: 'p3' }],
  ['sv-ghost', 'sleeping-village', 16, village(16, 9, { subPhase: 'debate' }), ghost, { me: 'p2' }],
  ['lobby-sv', 'sleeping-village', 16, null, {}, { phase: 'library' }], ['lobby-3c', 'three-clues', 20, null, {}, { phase: 'library' }],
];

await L.scenario(`Screens ${mode} ${size}${parts > 1 ? ` (${share})` : ''}`, async () => {
  const page = await L.openPage({ w, h, touch: !tv, url: `${L.DEV}${tv ? '/tv' : '/join'}`, label: mode });
  await L.wait(900);
  const bad = []; let round = 1;
  for (const [name, gameId, n, pub, priv = {}, o = {}] of [...common, ...only].filter(([name]) => (filter === 'keyboard' ? TYPING.includes(name) && (h > 250 || name.startsWith('st-')) : name.startsWith(filter))).filter((_, i) => i % parts === part - 1)) {
    await page.evaluate(async ([gameId, NAMES, players, pub, priv, o, scribble, round]) => {
      const url = performance.getEntriesByType('resource').map((r) => r.name).find((x) => /room\.store\.ts/.test(x));
      const { useRoomStore } = await import(url);
      const phase = o.phase ?? (o.over ? 'game_over' : o.results ? 'phase_results' : 'playing');
      useRoomStore.setState({
        restoring: false, error: null, myPlayerId: o.me ?? 'p1', privateState: priv, countdown: null, stateReceivedAt: performance.now(),
        room: { code: 'WQMG', hostId: 'tv', hostConnected: true, players, phase, records: { 'order-up': 98760 }, currentGameId: gameId, currentGameName: NAMES[gameId], round: 1, totalRounds: 10 },
        gameState: pub && { gameId, round, // another round: nothing is left from the screen before
           totalRounds: 10, publicState: pub, participants: players.map((p) => p.id), timeLeftMs: null },
        phaseResults: o.results ? { gameId, round: 1, phaseScores: Object.fromEntries(players.map((p, i) => [p.id, i % 2 ? 0 : 900])), players, publicState: pub } : null,
        drawing: gameId === 'napkin-draw' && pub?.subPhase !== 'choosing' ? { turn: 7, ops: scribble } : null, gallery: o.gallery ?? [], galleryOpen: !!o.gallery, pickerOpen: !!o.picker,
        availableGames: [...[['quiz-battle', 5, 2, 20], ['profile', 15, 2, 16], ['code-breaker', 5, 1, 20], ['detective', 10, 3, 10], ['last-call', 5, 2, 20], ['order-up', 5, 2, 20], ['hot-or-cold', 10, 3, 20], ['powder-keg', 10, 4, 9], ['stop', 10, 2, 20], ['sleeping-village', 20, 5, 16]].map(([id, estimatedMinutes, minPlayers, maxPlayers]) => ({ id, name: NAMES[id], description: '', emoji: '', minPlayers, maxPlayers, estimatedMinutes, totalRounds: 3, tags: [], ...(id === 'powder-keg' ? { roundOptions: [1, 2, 3], totalRounds: 2, playerCounts: [4, 6, 9] } : id === 'last-call' ? { roundOptions: [1, 3, 5] } : id === 'stop' ? { roundOptions: [6, 12, 18, 24], totalRounds: 12 } : id === 'hot-or-cold' ? { roundOptions: [1, 2, 3], totalRounds: 1 } : {}) })), { id: 'napkin-draw', name: 'Guardanapo', description: '', emoji: '', minPlayers: 3, maxPlayers: 20, estimatedMinutes: 10, totalRounds: 1, roundOptions: [1, 2, 3], tags: [] }, { id: 'three-clues', name: '3 Pistas', description: '', emoji: '', minPlayers: 4, maxPlayers: 20, evenPlayers: true, estimatedMinutes: 10, totalRounds: 2, roundOptions: [1, 2, 3], tags: [] }],
        gameOver: o.over ? { gameId, players, publicState: pub, ...(o.awards ? { awards: o.awards } : {}), ...(o.record ? { record: o.record } : {}) } : null,
      });
    }, [gameId, NAMES, people(n), pub, priv, o, scribble, round++]);
    await L.wait(tv ? o.wait ?? 1100 : 300);
    await L.shot(page, `screen-${mode}-${w}-${name}`);
    const found = await L.audit(page, name);
    if (!found.length) L.ok(true, name);
    bad.push(...found);
  }
  if (bad.length) throw new Error(`${bad.length} layout problem(s):\n  ${bad.join('\n  ')}`);
});
