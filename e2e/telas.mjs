/** Monta as telas mais cheias possíveis e procura texto cortado:  node e2e/telas.mjs tv|celular LxA [parte/partes] [filtro do nome]  (precisa do Vite) */
import * as L from './lib.mjs';

const [, , mode = 'tv', size = '1280x720', share = '1/1', filter = ''] = process.argv;
const [part, parts] = share.split('/').map(Number);
const tv = mode === 'tv';
const [w, h] = size.split('x').map(Number);
const FACES = ['beer', 'pizza', 'rocket', 'star', 'ghost', 'crown', 'fire', 'lightning', 'diamond', 'skull', 'rainbow', 'mushroom'];
const LONG = ['Ana', 'Wanderley Mesqui', 'Zé', 'Maria Fernanda S', 'Tomás'];
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: LONG[i % 5], avatarId: FACES[i % 12], score: (n - i) * 437, connected: i !== 2, isHost: false, wins: i % 3, joinedAt: i }));
const NAMES = { 'quiz-battle': 'Quiz Battle', perfil: 'Perfil', 'mega-senha': 'Mega Senha', detetive: 'Detetive', 'tres-pistas': '3 Pistas', guardanapo: 'Guardanapo', saideira: 'Saideira', 'sai-um-chope': 'Sai um Chope!', 'ta-quente': 'Tá Quente, Tá Frio', 'aldeia-dorme': 'Aldeia Dorme' };

// ── Estados extremos ──
const quiz = { question: { id: 'q', text: 'Qual destas personalidades brasileiras foi a primeira a presidir a Academia Brasileira de Letras e em que ano?', options: ['Machado de Assis, em 1897', 'José Saramago, em 1998', 'Dióxido de carbono', 'Fernando Pessoa'] }, questionIndex: 9, totalQuestions: 15, timeLeftMs: 4300, totalTimeMs: 20000, answeredIds: ['p0', 'p3'], answeredCount: 2, totalPlayers: 20, revealData: null };
const quizR = { ...quiz, revealData: { correctIndex: 0, answers: people(17).map((x, i) => ({ playerId: x.id, optionIndex: i % 4, correct: i % 4 === 0, points: 900 })) } };
const perfil = { category: 'pessoa', currentClueIndex: 19, revealedClues: Array.from({ length: 20 }, (_, i) => (i % 3 ? 'Ganhou um prêmio importante.' : 'É conhecido por ter mudado a forma como o mundo inteiro olha para o tempo e o espaço.')), subPhase: 'guessing', roundWinnerId: null, roundWinnerName: null, roundWinnerClueIndex: null, roundAnswer: null, clueTimeLeftMs: 21000, subjectIndex: 9, totalSubjects: 10, guessMode: 'limited', guessLimit: 5, clueDurationMs: 30000, attempts: { p0: 3, p1: 12 } };
const rows = (k) => Array.from({ length: k }, (_, i) => ({ attempt: i + 1, guess: i === 3 ? null : [i % 6, (i + 1) % 6, (i * 2) % 6, 5], exact: i % 4, partial: 1, submittedBy: 'p1' }));
const mega = { guesses: rows(9), currentAttempt: 10, maxAttempts: 10, roundPhase: 'guessing', submittedCount: 0, won: false, timeLeftMs: 9000, totalTimeMs: 60000, secretCode: null };
const Q = 'Na noite em que o bolo desapareceu da cozinha, você estava mesmo no quarto dormindo como disse agora há pouco para todo mundo?';
const det = { subPhase: 'resposta', detetiveId: 'p0', detetiveName: 'Ana', currentSuspectId: 'p1', currentSuspectName: LONG[1], currentQuestion: Q, qaLog: Array.from({ length: 8 }, (_, i) => ({ suspectId: `p${i % 4 + 1}`, suspectName: LONG[(i % 4 + 1) % 5], question: i % 2 ? Q : 'Foi você?', answer: ['sim', 'nao', null][i % 3] })), accusedId: null, accusedName: null, culpadoId: null, detetiveCorrect: null, revealData: null, timeLeftMs: 22000, totalTimeMs: 30000, roundsLeft: 1, totalRounds: 9 };
const detR = { ...det, subPhase: 'revelacao', currentSuspectId: null, accusedId: 'p3', accusedName: LONG[3], culpadoId: 'p1', detetiveCorrect: false, revealData: people(10).map((x, i) => ({ playerId: x.id, playerName: x.name, role: i === 0 ? 'detetive' : i === 1 ? 'culpado' : 'testemunha' })) };

const pistas = (n, extra) => ({ subPhase: 'valendo', mode: 'grupo', turn: 7, totalTurns: 30, teams: [0, 1].map((t) => ({ ids: people(n).filter((_, i) => i % 2 === t).map((x) => x.id), score: 12300 - t * 400 })), scores: null, pairs: null, turnTeam: 1, giverId: 'p1', giverName: LONG[1], guesserId: 'p3', guesserName: LONG[3], judgeId: 'p1', word: 'fogos de artifício', wordNo: 9, wordMs: 6000, goal: 15, right: 12, skipsLeft: 5, totalSkips: 5, turnMs: 90000, log: Array.from({ length: 20 }, (_, i) => ({ word: ['fogos de artifício', 'mar', 'cachorro-quente', 'guarda-roupa'][i % 4], result: ['certo', 'pulou'][i % 2], points: i % 2 ? 0 : 280 })), bonus: 0, turnPoints: 2100, canUndo: true, canSwap: true, skipped: false, timeLeftMs: 23000, totalTimeMs: 90000, ...extra });
const solo = (n, extra) => pistas(n, { mode: 'individual', teams: null, turnTeam: null, scores: Object.fromEntries(people(n).map((x) => [x.id, x.score])), pairs: Array.from({ length: (n / 2) * 3 }, (_, i) => [`p${(2 * i + 1) % n}`, `p${(2 * i + 2) % n}`]), ...extra });
const doneTurn = { subPhase: 'fim_vez', word: null, right: 15, bonus: 900, turnPoints: 5400 };

const nap = (n, extra) => ({ subPhase: 'desenho', mode: 'individual', turn: 7, totalTurns: 60, teams: null, scores: Object.fromEntries(people(n).map((x) => [x.id, x.score])), drawerId: 'p1', drawerName: LONG[1], turnTeam: null, category: 'Filmes e desenhos', mask: 'c_____ __ _________ ___', word: null, hits: people(n).slice(3, 16).map((x, i) => ({ id: x.id, points: Math.max(100, 300 - i * 40) })), guessers: n - 1, wrong: Array.from({ length: 6 }, (_, i) => ({ n: i, id: `p${i * 2}`, text: i % 2 ? 'gato' : 'aquele filme do navio que afunda lá' })), drawerPoints: 180, teamPoints: null, counted: 0, skipped: false, timeLeftMs: 23000, totalTimeMs: 90000, ...extra });
const napTeams = (n, extra) => nap(n, { mode: 'grupo', scores: null, teams: [0, 1].map((t) => ({ ids: people(n).filter((_, i) => i % 2 === t).map((x) => x.id), score: 12300 - t * 400 })), turnTeam: 1, teamPoints: [1210, 1390], counted: 5, ...extra });
const napEnd = { subPhase: 'fim', mask: null, word: 'calçadão de Copacabana' };
const scribble = Array.from({ length: 9 }, (_, i) => ({ t: 'line', c: i, w: [3, 7, 16][i % 3], p: Array.from({ length: 40 }, (_, k) => Math.round(120 + (30 + i * 9) * (k % 2 ? Math.sin(k / 6) : Math.cos(k / 6)))) }));
const works = Array.from({ length: 23 }, (_, i) => ({ playerId: `p${i % 20}`, playerName: LONG[i % 5], word: i % 2 ? 'gato' : 'calçadão de Copacabana', hits: i % 4, strokes: scribble }));

const split = (n) => [0, 1].map((t) => ({ ids: people(n).filter((_, i) => i % 2 === t).map((x) => x.id), score: 12300 - t * 400 }));
const awards = [
  { title: 'Chato Profissional', detail: 'Voltou 12 vezes atrapalhando os outros', ids: ['p1'] }, { title: 'Surdo do Balcão', detail: 'Não ouviu 14 pedidos', ids: ['p3', 'p1', 'p4', 'p7'] }, { title: 'Alma Gêmea', detail: 'Em média, a 12 graus do ponto', ids: ['p3', 'p1'] },
];
const quente = (n, extra) => ({ subPhase: 'palpite', mode: 'individual', turn: 8, totalTurns: 60, teams: null, giverId: 'p1', giverName: LONG[1], cold: 'Péssimo para o primeiro encontro', hot: 'Ótimo para o primeiro encontro', clue: 'churrasco na casa da sogra no domingo', doneIds: people(n).slice(3, 11).map((x) => x.id), guessers: n - 1, target: null, guesses: null, giverPoints: 0, teamPoints: null, skipped: false, timeLeftMs: 23000, totalTimeMs: 30000, ...extra });
const heatEnd = (n, spread) => ({ subPhase: 'revelacao', target: 97, giverPoints: 180, timeLeftMs: 7000, totalTimeMs: 7500, guesses: people(n).filter((x) => x.id !== 'p1').map((x, i) => ({ id: x.id, value: spread ? Math.min(100, i * 5) : 92 + (i % 9), points: i % 4 ? 260 : i % 3 ? 0 : 300 })).sort((a, b) => a.value - b.value) });
const TASKS = {
  encher: { line: 74, tol: 7, speed: 38 }, mosca: { hits: 4, hopMs: 700, path: [[100, 100], [0, 0], [100, 0], [0, 100]] }, garrafa: { count: 4 }, conta: { terms: [48, 37, 29], options: [114, 104, 124, 113] }, intruso: { cells: 28, odd: 17, twist: 1 },
  mandou: { who: 'garcom' }, quieto: {}, sequencia: { spots: [15, 0, 3, 12, 5, 10, 6, 9] }, brinde: { tol: 9, swingMs: 1100 }, limpar: { spots: [0, 2, 4, 9, 11, 7] },
};
const beers = (n) => Object.fromEntries(people(n).map((x, i) => [x.id, [3, 2, 1, 0][i % 4]]));
const sai = (n, extra) => ({ subPhase: 'valendo', mode: 'individual', round: 3, totalRounds: 5, no: 18, kind: 'conta', fresh: false, challenge: { kind: 'conta', ...TASKS.conta }, maxLives: 3, lives: beers(n), teams: null, pools: null, poolMax: null, doneIds: people(n).slice(4, 9).map((x) => x.id), thrown: [{ from: 'p3', to: 'p1' }], verdict: null, champions: [], wonBy: null, points: Object.fromEntries(people(n).map((x) => [x.id, 480])), timeLeftMs: 6500, totalTimeMs: 7000, ...extra });
const saiTeams = (n, extra) => sai(n, { mode: 'grupo', lives: null, thrown: [], teams: split(n), pools: [21, 4], poolMax: [30, 30], ...extra });
const task = (kind, extra) => sai(20, { kind, challenge: { kind, ...TASKS[kind] }, timeLeftMs: 60000, totalTimeMs: 60000, ...extra });
const verdict = (extra) => ({ losers: [], out: [], back: [], best: { id: 'p1', ms: 1234 }, forgiven: false, ...extra });
const mine = (extra) => ({ napkinFrom: null, canThrow: false, aim: null, result: null, ...extra });
const chopeBar = (n, at, extra) => ({ ids: people(n).filter((_, i) => i % 2 === at || at === 2).map((x) => x.id), score: 12340, served: 87, lost: 12, patience: 9, maxPatience: 16, closedMs: 0, toast: null, orders: people(n).filter((_, i) => i % 2 === at || at === 2).slice(0, at === 2 ? 10 : 7).map((x, i) => ({ id: i, holderId: x.id, face: i % 6, leftMs: 20000 * (1 - i / 11), ttl: 20000 })), ...extra });
const gossip = [['servido', 'p1', 'Caipiroska de maracujá'], ['errado', 'p3', 'Espetinho de queijo coalho'], ['perdido', 'p1', 'Porção de batata frita']].map(([kind, byId, item], n) => ({ n, bar: 0, kind, byId, item }));
const chope = (n, extra) => ({ subPhase: 'valendo', mode: 'junto', turno: 11, totalTurnos: 12, twists: [], bars: [chopeBar(n, 2)], feed: gossip, closed: false, timeLeftMs: 23000, totalTimeMs: 40000, ...extra });
const rivals = (n, extra) => chope(n, { mode: 'rivais', turno: 5, totalTurnos: 5, bars: [chopeBar(n, 0, { maxPatience: 11 }), chopeBar(n, 1, { maxPatience: 11, patience: 2, score: 9990 })], feed: [...gossip, { ...gossip[1], n: 9, bar: 1 }], ...extra });
const hands = (extra) => ({ order: { id: 4, item: 35, leftMs: 9000, ttl: 12000, changed: true }, buttons: [9, 34, 51, 62], frozenMs: 0, ...extra });
const toast = { leftMs: 6000, totalMs: 9000, readyIds: ['p0', 'p4', 'p6'] };

const ROLES = ['lobo', 'lobo', 'cartomante', 'bobo', 'cacador', 'lobo', ...Array(10).fill('aldeao')];
const face = (n) => people(n).map((x, i) => ({ id: x.id, name: x.name, role: ROLES[i] }));
const aldeia = (n, dead, extra) => ({ subPhase: 'noite', night: 11, aliveIds: people(n).slice(dead).map((x) => x.id), dead: face(n).slice(0, dead), counts: { lobo: 3, cartomante: 1, cacador: 1, bobo: 1, aldeao: n - 6 }, doneIds: ['p9', 'p10'], hunterId: null, news: null, winner: null, everyone: null, timeLeftMs: 22000, totalTimeMs: 35000, ...extra });
const news = (cause, votes = null) => ({ cause, victim: { ...face(16)[3], name: LONG[1] }, gone: [face(16)[1], face(16)[2]], votes });
const votes = Object.fromEntries(people(16).slice(4).map((x, i) => [x.id, [null, 'p5', 'p6', 'p8'][i % 4]]));
const me = (role, extra = {}) => ({ myRole: role, alive: true, pack: [], packPicks: {}, canAct: true, readings: [], spiritQuestion: null, myAnswer: null, allRoles: null, ...extra });
const ghost = me('aldeao', { alive: false, allRoles: Object.fromEntries(face(16).map((f) => [f.id, f.role])) });

// [nome, jogo, jogadores, estado público, privado, opções]
const common = [
  ['quiz', 'quiz-battle', 20, quiz], ['quiz-resultado', 'quiz-battle', 20, quizR, {}, { results: true }],
  ['perfil', 'perfil', 16, perfil, { lastWrongGuess: 'Carlos Drummond de Andrade', wrongCount: 2, guessesRemaining: 3 }],
  ['perfil-fim', 'perfil', 16, { ...perfil, subPhase: 'round_over', roundWinnerId: 'p1', roundWinnerName: LONG[1], roundWinnerClueIndex: 19, roundAnswer: 'Leonardo da Vinci' }],
  ['mega', 'mega-senha', 20, mega], ['mega-resultado', 'mega-senha', 20, { ...mega, roundPhase: 'revealing', guesses: rows(10), secretCode: [1, 2, 3, 4] }, { mySubmission: [1, 1, 1, 1] }, { results: true }],
  ['3p-times', 'tres-pistas', 20, pistas(20, { subPhase: 'times' })], ['3p-preparar', 'tres-pistas', 20, pistas(20, { subPhase: 'preparar', word: null }), { team: 1, part: 'mestre' }],
  ['3p-valendo', 'tres-pistas', 20, pistas(20), { team: 1, part: 'mestre' }], ['3p-fim', 'tres-pistas', 20, pistas(20, doneTurn), { team: 1 }, { results: true }],
  ['3p-final', 'tres-pistas', 20, pistas(20, doneTurn), {}, { over: true }],
  ['3p-ind-duplas', 'tres-pistas', 20, solo(20, { subPhase: 'times' })], ['3p-ind-preparar', 'tres-pistas', 20, solo(20, { subPhase: 'preparar', word: null }), { team: null, part: 'mestre' }],
  ['3p-ind-valendo', 'tres-pistas', 20, solo(20, { skipsLeft: 0 }), { team: null, part: 'mestre' }], ['3p-ind-fim', 'tres-pistas', 20, solo(20, doneTurn), { team: null, part: 'plateia' }, { results: true, me: 'p6' }],
  ['3p-ind-final', 'tres-pistas', 20, solo(20, doneTurn), {}, { over: true, wait: 2600 }],
  ['nap-times', 'guardanapo', 20, napTeams(20, { subPhase: 'times', drawerId: null }), {}], ['nap-escolha', 'guardanapo', 20, nap(20, { subPhase: 'escolha', category: null, mask: null, hits: [], wrong: [] }), { words: ['calçadão de Copacabana', 'gato', 'vira-lata caramelo'].map((text) => ({ text, category: 'Filmes e desenhos' })) }],
  ['nap-desenho', 'guardanapo', 20, nap(20), { word: 'calçadão de Copacabana' }], ['nap-grupo', 'guardanapo', 20, napTeams(20), { word: 'gato' }, { me: 'p15' }],
  ['nap-fim', 'guardanapo', 20, nap(20, napEnd), {}, { results: true }], ['nap-grupo-fim', 'guardanapo', 20, napTeams(20, napEnd), {}, { results: true }],
  ['nap-pulado', 'guardanapo', 6, nap(6, { ...napEnd, word: null, skipped: true, hits: [], drawerPoints: 0 }), {}, { results: true }],
  ['nap-final', 'guardanapo', 20, nap(20, napEnd), {}, { over: true, wait: 2600 }], ['nap-grupo-final', 'guardanapo', 20, napTeams(20, napEnd), {}, { over: true }],
  ['tq-times', 'ta-quente', 20, quente(20, { subPhase: 'times', mode: 'grupo', teams: split(20), giverId: null })], ['tq-dica', 'ta-quente', 20, quente(20, { subPhase: 'dica', clue: null, doneIds: [] }), { target: 3, canSwap: true }],
  ['tq-palpite', 'ta-quente', 20, quente(20), { target: 97 }], ['tq-revela', 'ta-quente', 20, quente(20, heatEnd(20, true)), {}, { wait: 6500 }], ['tq-resultado', 'ta-quente', 20, quente(20, heatEnd(20, false)), {}, { results: true, me: 'p4' }],
  ['tq-grupo-fim', 'ta-quente', 20, quente(20, { ...heatEnd(20, false), mode: 'grupo', teams: split(20), teamPoints: [280, 190] }), {}, { results: true }], ['tq-sem-dica', 'ta-quente', 6, quente(6, { ...heatEnd(6), guesses: [], target: null, clue: null, skipped: true }), {}, { results: true }],
  ['tq-final', 'ta-quente', 20, quente(20, heatEnd(20, true)), {}, { over: true, awards, wait: 3600 }], ['tq-grupo-final', 'ta-quente', 20, quente(20, { ...heatEnd(20, true), mode: 'grupo', teams: split(20), teamPoints: [280, 190] }), {}, { over: true, awards, wait: 3600 }],
  ['sd-ordem', 'saideira', 20, sai(20, { subPhase: 'ordem', kind: 'mandou', challenge: null, doneIds: [] }), mine()], ['sd-caneco', 'saideira', 20, task('mandou', { challenge: { kind: 'mandou', who: 'caneco' } }), mine()], ['sd-grupo', 'saideira', 20, saiTeams(20, { kind: 'brinde', challenge: { kind: 'brinde', ...TASKS.brinde } }), mine()],
  ['sd-placar', 'saideira', 20, sai(20, { subPhase: 'placar', verdict: verdict({ losers: people(20).slice(5, 19).map((x) => x.id), out: ['p6', 'p8'], back: ['p3', 'p7'], best: { id: 'p3', ms: 1234 } }) }), mine({ result: true }), { me: 'p5' }],
  ['sd-perdoa', 'saideira', 6, sai(6, { subPhase: 'placar', maxLives: 5, lives: Object.fromEntries(people(6).map((x) => [x.id, 5])), verdict: verdict({ best: null, forgiven: true }) }), mine({ result: false })],
  ['sd-grupo-placar', 'saideira', 20, saiTeams(20, { subPhase: 'placar', verdict: verdict({ losers: people(20).slice(0, 14).map((x) => x.id) }) }), mine({ result: false })],
  ['sd-fim', 'saideira', 20, sai(20, { subPhase: 'fim', champions: ['p1'] }), {}, { results: true }], ['sd-grupo-fim', 'saideira', 20, saiTeams(20, { subPhase: 'fim', wonBy: 0 }), {}, { results: true }],
  ['sd-final', 'saideira', 20, sai(20, { subPhase: 'fim', champions: ['p1'] }), {}, { over: true, awards, wait: 3600 }],
  ['ch-times', 'sai-um-chope', 20, rivals(20, { subPhase: 'times' })], ['ch-turno-1', 'sai-um-chope', 20, chope(20, { subPhase: 'turno', turno: 1 }), hands({ order: null, buttons: [9, 34, 51] })], ['ch-turno', 'sai-um-chope', 8, chope(8, { subPhase: 'turno', twists: ['excursao', 'indeciso'] }), hands({ order: null })],
  ['ch-valendo', 'sai-um-chope', 20, chope(20), hands({ buttons: [9, 34, 51] })], ['ch-poucos', 'sai-um-chope', 5, chope(5), hands({ order: { id: 1, item: 8, leftMs: 2000, ttl: 12000, changed: false } })], ['ch-luz', 'sai-um-chope', 8, chope(8, { twists: ['luz'] }), hands({ order: null })],
  ['ch-excursao', 'sai-um-chope', 20, chope(20, { bars: [chopeBar(20, 2, { toast })] }), hands()], ['ch-rivais', 'sai-um-chope', 20, rivals(20), hands({ frozenMs: 60000 })],
  ['ch-rivais-misto', 'sai-um-chope', 20, rivals(20, { bars: [chopeBar(20, 0, { maxPatience: 11, toast }), chopeBar(20, 1, { maxPatience: 11, patience: 0, closedMs: 7000, orders: [] })] }), hands({ order: null })],
  ['ch-fim', 'sai-um-chope', 20, chope(20, { subPhase: 'fim', closed: true }), {}, { results: true }], ['ch-rivais-fim', 'sai-um-chope', 20, rivals(20, { subPhase: 'fim' }), {}, { results: true }],
  ['ch-final', 'sai-um-chope', 20, chope(20, { subPhase: 'fim', closed: true }), {}, { over: true, awards, record: { value: 12340, previous: 9870 }, wait: 3600 }], ['ch-rivais-final', 'sai-um-chope', 20, rivals(20, { subPhase: 'fim' }), {}, { over: true, awards, wait: 3600 }],
  ['ald-papeis', 'aldeia-dorme', 16, aldeia(16, 0, { subPhase: 'papeis' }), me('cartomante')],
  ['ald-noite', 'aldeia-dorme', 16, aldeia(16, 0), me('lobo', { pack: ['p5', 'p0'], packPicks: { p5: 'p7', p0: 'p7' }, myPick: 'p8' })],
  ['ald-espiritos', 'aldeia-dorme', 16, aldeia(16, 9, { subPhase: 'espiritos' }), { ...ghost, spiritQuestion: { targetId: 'p11', targetName: LONG[1] } }, { me: 'p2' }],
  ['ald-manha', 'aldeia-dorme', 16, aldeia(16, 4, { subPhase: 'anuncio', news: news('lobos') }), me('aldeao'), { wait: 3000 }],
  ['ald-apuracao', 'aldeia-dorme', 16, aldeia(16, 4, { subPhase: 'anuncio', news: { ...news('voto', votes), gone: [] } }), me('aldeao'), { wait: 3000 }],
  ['ald-cacador', 'aldeia-dorme', 16, aldeia(16, 5, { subPhase: 'cacador', hunterId: 'p4' }), me('cacador', { alive: false }), { me: 'p4' }],
  ['ald-debate', 'aldeia-dorme', 16, aldeia(16, 12, { subPhase: 'debate' }), me('cartomante')],
  ['ald-votacao', 'aldeia-dorme', 16, aldeia(16, 12, { subPhase: 'votacao' }), me('aldeao', { myPick: null })],
  ['ald-votacao-cheia', 'aldeia-dorme', 16, aldeia(16, 0, { subPhase: 'votacao' }), me('aldeao', { myPick: 'p4' })],
  ['ald-fim', 'aldeia-dorme', 16, aldeia(16, 9, { subPhase: 'fim', winner: 'lobos', everyone: face(16) }), me('bobo'), { results: true }],
  ['ald-final', 'aldeia-dorme', 16, aldeia(16, 9, { subPhase: 'fim', winner: 'lobos', everyone: face(16) }), me('bobo'), { over: true }],
];
const only = tv ? [
  ['detetive', 'detetive', 10, det], ['detetive-fim', 'detetive', 10, detR], ['detetive-resultado', 'detetive', 10, detR, {}, { results: true }],
  ['sala-3p', 'tres-pistas', 20, null, {}, { phase: 'library' }], ['sala-3p-impar', 'tres-pistas', 6 /* um deles sem sinal */, null, {}, { phase: 'library' }],
  ['sala-tq', 'ta-quente', 20, null, {}, { phase: 'library' }], ['sala-sd', 'saideira', 20, null, {}, { phase: 'library' }], ['sala-ch', 'sai-um-chope', 20, null, {}, { phase: 'library' }], ['cardapio', 'saideira', 20, null, {}, { phase: 'library', picker: true }],
  ['sala-nap', 'guardanapo', 20, null, {}, { phase: 'library' }], ['nap-galeria', 'guardanapo', 20, nap(20, napEnd), {}, { over: true, gallery: works, wait: 1600 }], ['nap-galeria-3', 'guardanapo', 20, nap(20, napEnd), {}, { over: true, gallery: works.slice(0, 3), wait: 1600 }],
  ['podio', 'quiz-battle', 20, quizR, {}, { over: true }], ['mega-final', 'mega-senha', 20, { ...mega, secretCode: [1, 2, 3, 4] }, {}, { over: true }],
] : [
  ['detetive-responde', 'detetive', 10, det, { myRole: 'testemunha', isMyTurnToAnswer: true }], ['detetive-escolhe', 'detetive', 10, { ...det, currentSuspectId: null, subPhase: 'investigacao' }, { myRole: 'detetive', isMyTurnToAct: true }, { me: 'p0' }],
  ['detetive-pergunta', 'detetive', 10, { ...det, subPhase: 'investigacao' }, { myRole: 'detetive', isMyTurnToAct: true }, { me: 'p0' }], ['final', 'quiz-battle', 20, quizR, {}, { over: true, me: 'p0' }],
  ['3p-cadeira', 'tres-pistas', 20, pistas(20), { team: 1, part: 'cadeira' }], ['3p-assiste', 'tres-pistas', 20, pistas(20), { team: 0, part: 'rival' }, { me: 'p2' }],
  ['3p-juiz', 'tres-pistas', 20, pistas(20, { judgeId: 'p5' }), { team: 1, part: 'juiz' }, { me: 'p5' }], ['3p-sem-botoes', 'tres-pistas', 20, pistas(20, { judgeId: 'p5' }), { team: 1, part: 'mestre' }],
  ['3p-ind-plateia', 'tres-pistas', 20, solo(20), { team: null, part: 'plateia' }, { me: 'p4' }],
  ['nap-palpite', 'guardanapo', 20, nap(20), { lastGuess: { n: 3, text: 'aquele filme do navio que afunda lá', close: true } }, { me: 'p2' }], ['nap-palpite-curto', 'guardanapo', 20, nap(20, { mask: '____', category: 'Animais' }), { lastGuess: { n: 3, text: 'pato', close: false } }, { me: 'p2' }],
  ['nap-acertou', 'guardanapo', 20, nap(20), { word: 'calçadão de Copacabana' }, { me: 'p5' }], ['nap-nao-soma', 'guardanapo', 20, napTeams(20), { word: 'gato' }, { me: 'p15' }], ['nap-espera', 'guardanapo', 20, nap(20, { subPhase: 'escolha', hits: [] }), {}, { me: 'p4' }],
  ['tq-palpitar', 'ta-quente', 20, quente(20, { doneIds: [] }), { target: null, canSwap: false, myGuess: 100, done: false }, { me: 'p2' }], ['tq-cravado', 'ta-quente', 20, quente(20), { target: null, canSwap: false, myGuess: 0, done: true }, { me: 'p4' }], ['tq-espera', 'ta-quente', 20, quente(20, { subPhase: 'dica', clue: null }), { target: null }, { me: 'p2' }],
  ...Object.keys(TASKS).map((kind) => [`sd-${kind}`, 'saideira', 20, task(kind, { doneIds: [], ...(kind === 'encher' ? { maxLives: 5 } : {}) }), mine()]),
  ['sd-guardanapo', 'saideira', 20, task('conta'), mine({ napkinFrom: LONG[3] })], ['sd-feito', 'saideira', 20, saiTeams(20), mine({ result: true })], ['sd-chato', 'saideira', 20, sai(20), mine({ canThrow: true, aim: 'p1' }), { me: 'p3' }], ['sd-chato-sem', 'saideira', 20, sai(20), mine({ aim: 'p1' }), { me: 'p3' }],
  ['ald-fantasma', 'aldeia-dorme', 16, aldeia(16, 9, { subPhase: 'debate' }), ghost, { me: 'p2' }],
  ['sala-aldeia', 'aldeia-dorme', 16, null, {}, { phase: 'library' }], ['sala-3p', 'tres-pistas', 20, null, {}, { phase: 'library' }],
];

await L.scenario(`Telas ${mode} ${size}${parts > 1 ? ` (${share})` : ''}`, async () => {
  const page = await L.openPage({ w, h, touch: !tv, url: `${L.DEV}${tv ? '/tv' : '/join'}`, label: mode });
  await L.wait(900);
  const bad = [];
  for (const [name, gameId, n, pub, priv = {}, o = {}] of [...common, ...only].filter(([name]) => name.startsWith(filter)).filter((_, i) => i % parts === part - 1)) {
    await page.evaluate(async ([gameId, NAMES, players, pub, priv, o, scribble]) => {
      const url = performance.getEntriesByType('resource').map((r) => r.name).find((x) => /room\.store\.ts/.test(x));
      const { useRoomStore } = await import(url);
      const phase = o.phase ?? (o.over ? 'game_over' : o.results ? 'phase_results' : 'playing');
      useRoomStore.setState({
        restoring: false, error: null, myPlayerId: o.me ?? 'p1', privateState: priv, countdown: null, stateReceivedAt: performance.now(),
        room: { code: 'WQMG', hostId: 'tv', hostConnected: true, players, phase, records: { 'sai-um-chope': 98760 }, currentGameId: gameId, currentGameName: NAMES[gameId], round: 1, totalRounds: 10 },
        gameState: pub && { gameId, round: 1, totalRounds: 10, publicState: pub, participants: players.map((p) => p.id), timeLeftMs: null },
        phaseResults: o.results ? { gameId, round: 1, phaseScores: Object.fromEntries(players.map((p, i) => [p.id, i % 2 ? 0 : 900])), players, publicState: pub } : null,
        drawing: gameId === 'guardanapo' && pub?.subPhase !== 'escolha' ? { turn: 7, ops: scribble } : null, gallery: o.gallery ?? [], galleryOpen: !!o.gallery, pickerOpen: !!o.picker,
        availableGames: [...[['quiz-battle', 5, 2, 20], ['perfil', 15, 2, 16], ['mega-senha', 5, 1, 20], ['detetive', 10, 3, 10], ['saideira', 5, 2, 20], ['sai-um-chope', 5, 2, 20], ['ta-quente', 10, 3, 20], ['aldeia-dorme', 20, 5, 16]].map(([id, estimatedMinutes, minPlayers, maxPlayers]) => ({ id, name: NAMES[id], description: '', emoji: '', minPlayers, maxPlayers, estimatedMinutes, totalRounds: 3, tags: [], ...(id === 'saideira' ? { roundOptions: [1, 3, 5] } : id === 'ta-quente' ? { roundOptions: [1, 2, 3], totalRounds: 1 } : {}) })), { id: 'guardanapo', name: 'Guardanapo', description: '', emoji: '', minPlayers: 3, maxPlayers: 20, estimatedMinutes: 10, totalRounds: 1, roundOptions: [1, 2, 3], tags: [] }, { id: 'tres-pistas', name: '3 Pistas', description: '', emoji: '', minPlayers: 4, maxPlayers: 20, evenPlayers: true, estimatedMinutes: 10, totalRounds: 2, roundOptions: [1, 2, 3], tags: [] }],
        gameOver: o.over ? { gameId, players, publicState: pub, ...(o.awards ? { awards: o.awards } : {}), ...(o.record ? { record: o.record } : {}) } : null,
      });
    }, [gameId, NAMES, people(n), pub, priv, o, scribble]);
    await L.wait(tv ? o.wait ?? 1100 : 300);
    await L.shot(page, `tela-${mode}-${w}-${name}`);
    const found = await L.audit(page, name);
    if (!found.length) L.ok(true, name);
    bad.push(...found);
  }
  if (bad.length) throw new Error(`${bad.length} problema(s) de layout:\n  ${bad.join('\n  ')}`);
});
