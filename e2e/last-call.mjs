/** node e2e/last-call.mjs gestures|match|group   (gestures needs Vite) */
import * as L from './lib.mjs';

const tap = async (p, at) => { const b = await at.boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };

/** Solves the task like a person: with a finger, looking at the screen. */
async function solve(p) {
  const box = p.getByTestId('task'), kind = await box.getAttribute('data-kind'), b = await box.boundingBox(), cx = b.x + b.width / 2;
  switch (kind) {
    case 'fill': {
      await p.mouse.move(cx, b.y + b.height * 0.6); await p.mouse.down();
      // Watches the beer rise and lets go a frame or two early, as the finger takes a moment
      await p.evaluate(() => new Promise((res) => { const box = document.querySelector('[data-line]'), beer = box.querySelector('[data-beer]'); (function look() { if (parseFloat(beer.style.height) >= box.dataset.line - box.dataset.speed * 0.03) res(); else requestAnimationFrame(look); })(); setTimeout(res, 5000); }));
      await p.mouse.up(); break;
    }
    case 'fly': for (let i = 0; i < 40 && (await p.getByRole('button', { name: 'Mosca' }).count()); i++) {
      const f = await p.getByRole('button', { name: 'Mosca' }).boundingBox().catch(() => null); if (!f) break; await p.touchscreen.tap(f.x + f.width / 2, f.y + f.height / 2); await L.wait(190);
      if (await over(p)) break;
    } break;
    case 'bottle': { const n = +(/de (\d+)/.exec(await box.getByRole('status').innerText())[1]); for (let i = 0; i < n; i++) { await p.mouse.move(cx, b.y + b.height * 0.85); await p.mouse.down(); await p.mouse.move(cx, b.y + b.height * 0.85 - 120, { steps: 4 }); await p.mouse.up(); await L.wait(40); } break; }
    case 'bill': { const sum = (await box.locator('[data-terms]').getAttribute('data-terms')).split(',').reduce((a, x) => a + +x, 0); await tap(p, box.getByRole('button', { name: String(sum), exact: true })); break; }
    case 'odd_one': { const looks = await box.getByRole('button').evaluateAll((l) => l.map((e) => e.innerHTML)); await tap(p, box.getByRole('button').nth(looks.findIndex((x) => looks.filter((y) => y === x).length === 1))); break; }
    case 'boss_says': if ((await box.locator('[data-who]').getAttribute('data-who')) === 'caneco') await tap(p, box.getByRole('button', { name: 'Apertar' })); break;
    case 'hands_off': break;
    case 'sequence': { const n = await box.getByRole('button').count(); for (let i = 1; i <= n; i++) await tap(p, box.getByRole('button', { name: `Bolacha ${i}`, exact: true })); break; }
    case 'toast': {
      // A finger takes a moment to land: aims a little early
      await p.evaluate(() => new Promise((res) => { const g = document.querySelector('[data-testid=loose-glass]'); let was = +g.dataset.at; (function look() { const at = +g.dataset.at, step = at - was; was = at; if (Math.abs(at + step * 1.5) < Math.max(2, Math.abs(step))) res(); else requestAnimationFrame(look); })(); setTimeout(res, 5000); }));
      await p.touchscreen.tap(cx, b.y + b.height * 0.4); break;
    }
    case 'wipe': for (const s of await box.locator('[data-stain]').all()) { const r = await s.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x - 20, y); await p.mouse.down(); for (let k = 0; k < 4; k++) await p.mouse.move(x + (k % 2 ? -25 : 25), y, { steps: 3 }); await p.mouse.up(); } break;
  }
  return kind;
}
const over = (p) => p.evaluate(() => !document.querySelector('[data-testid=task]') || document.querySelector('[data-testid=task]').className.includes('pointer-events-none'));

/** Gets it wrong on purpose. */
async function fail(p) {
  const box = p.getByTestId('task'), kind = await box.getAttribute('data-kind'); if (kind === 'hands_off') await tap(p, box);
  else if (kind === 'boss_says' && (await box.locator('[data-who]').getAttribute('data-who')) === 'waiter') await tap(p, box.getByRole('button', { name: 'Apertar' }));
}

const TASKS = {
  fill: { line: 70, tol: 6, speed: 45 }, fly: { hits: 3, hopMs: 900, path: [[10, 90], [90, 10], [50, 50], [0, 0], [100, 100]] }, bottle: { count: 3 }, bill: { terms: [48, 37, 29], options: [104, 114, 124, 113] }, odd_one: { cells: 28, odd: 17, twist: 2 },
  boss_says: { who: 'caneco' }, hands_off: {}, sequence: { spots: [15, 0, 3, 12, 5, 10] }, toast: { tol: 9, swingMs: 1100 }, wipe: { spots: [0, 2, 4, 9] },
};
const RIGHT = { fly: 3, bottle: 3, bill: 1, odd_one: 17, boss_says: true, hands_off: false, sequence: 6, wipe: 4 };

/** The ten tasks, with a finger, in portrait, in landscape and on a small phone. */
async function gestures() {
  await Promise.all([[390, 844], [844, 390], [320, 568]].map(async ([w, h]) => {
    const p = await L.openPage({ w, h, touch: true, url: `${L.DEV}/join`, label: `${w}x${h}` }); await L.wait(900);
    const show = (kind, c, ms) => p.evaluate(async ([kind, c, ms]) => {
      const load = (re) => import(performance.getEntriesByType('resource').map((x) => x.name).find((x) => re.test(x)));
      const { useRoomStore } = await load(/room\.store\.ts/), { getSocket } = await load(/src\/socket\.ts/); window.__sent = []; getSocket().emit = (_, m) => { if (m?.type === 'done') window.__sent.push(m.data); };
      const players = ['p0', 'p1'].map((id) => ({ id, name: id, avatarId: 'beer', score: 0, connected: true, isHost: false, wins: 0, joinedAt: 0 })); window.__no = (window.__no ?? 0) + 1;
      useRoomStore.setState({ restoring: false, myPlayerId: 'p0', privateState: { napkinFrom: null, canThrow: false, aim: null, result: null }, stateReceivedAt: performance.now(), phaseResults: null, gameOver: null, countdown: null,
        room: { code: 'WQMG', hostId: 'tv', hostConnected: true, players, phase: 'playing', records: {}, currentGameId: 'last-call', currentGameName: 'Saideira', round: 1, totalRounds: 1 },
        gameState: { gameId: 'last-call', round: 1, totalRounds: 1, participants: ['p0', 'p1'], timeLeftMs: null, publicState: { subPhase: 'live', mode: 'individual', round: 1, totalRounds: 1, no: window.__no, kind, fresh: false, challenge: { kind, ...c }, maxLives: 3, lives: { p0: 3, p1: 3 }, teams: null, pools: null, poolMax: null, doneIds: [], thrown: [], verdict: null, champions: [], wonBy: null, points: {}, timeLeftMs: ms, totalTimeMs: ms } } });
    }, [kind, c, ms]);
    const sent = async () => { await p.waitForFunction(() => window.__sent.length); await L.wait(60); const all = await p.evaluate(() => window.__sent); L.ok(all.length === 1, 'answers only once'); return all[0]; };
    for (const [kind, c] of Object.entries(TASKS)) {
      await show(kind, c, kind === 'hands_off' ? 900 : 9000); await p.getByTestId('task').waitFor(); await L.wait(80); await solve(p); const { value, ms } = await sent();
      const close = kind === 'fill' ? Math.abs(value - c.line) <= c.tol : kind === 'toast' ? Math.abs(value) <= c.tol : value === RIGHT[kind];
      L.ok(close, `${kind} ${w}x${h}: sent ${value}`); L.ok(ms > 0 && ms < 9500, `${kind}: stopwatch ${ms}`);
    }
    // And the slips
    await show('hands_off', {}, 5000); await L.wait(80); await fail(p); L.ok((await sent()).value === true, 'touched it, lost');
    await show('boss_says', { who: 'waiter' }, 700); await L.wait(80); L.ok((await sent()).value === false, 'not obeying the waiter is the answer');
    await show('bill', TASKS.bill, 700); L.ok((await sent()).value === null, 'time ran out without an answer');
    await show('fill', TASKS.fill, 9000); await L.wait(80); const b = await p.getByTestId('task').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await L.wait(20); await p.mouse.up(); await L.wait(150);
    L.ok(!(await p.evaluate(() => window.__sent.length)), 'an accidental tap does not count'); await p.mouse.down(); L.ok((await sent()).value === 100, 'spilled'); await p.mouse.up();
    await show('sequence', TASKS.sequence, 9000); await L.wait(80); await tap(p, p.getByRole('button', { name: 'Bolacha 3' })); await L.wait(80); L.ok(!(await p.evaluate(() => window.__sent.length)), 'out of order does not count'); await solve(p); L.ok((await sent()).value === 6, 'and it can go on');
    await show('bottle', TASKS.bottle, 1500); await L.wait(80); await p.mouse.move(b.x + 60, b.y + b.height * 0.8); await p.mouse.down(); for (let i = 0; i < 12; i++) { await p.mouse.move(b.x + 60, b.y + b.height * 0.8 - i * 8); await L.wait(70); } await p.mouse.up(); L.ok((await sent()).value === null, 'too slow does not open it');
  }));
}

async function match() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Saideira'), all = [await L.phone(code, 0), await L.phone(code, 1, { w: 320, h: 568 }), await L.phone(code, 2, { w: 844, h: 390 }), await L.phone(code, 3)];
  const option = (row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click(); await option('Chopes por pessoa', '2'); await option('Rodadas', '1'); await tv.getByText(/cerca de 1 min/).waitFor(); await L.wait(200); await L.shot(tv, 'lc-lobby'); await L.start(tv);
  const [ana, , ze, pest] = all; let flew = false, hit = false, champion = false; const solved = {};
  const back = `${pest.who} voltou ao balcão!`, forgiven = 'A casa perdoa!', tape = await L.recorder(tv, [new RegExp(back), new RegExp(forgiven)]);
  const present = `Presente de ${pest.who}!`, gift = await L.recorder(ze, [new RegExp(present)]);
  // The game does not wait for a slow browser: always play the task that is on the TV now
  const upcoming = async (after) => { const h = await tv.waitForFunction((n) => { const t = document.body.innerText; return /A saideira é de/.test(t) ? -1 : +(/desafio (\d+)/.exec(t)?.[1] ?? 0) > n && document.querySelector('[data-testid=shout]') ? +/desafio (\d+)/.exec(t)[1] : 0; }, after, { timeout: 15_000 }); return h.jsonValue(); };
  for (let no = await upcoming(0); no > 0; no = await upcoming(no)) {
    if (no === 1) { await L.wait(500); await L.shot(tv, 'lc-order'); await L.shot(ana, 'lc-phone-order'); }
    const pick = pest.getByRole('button', { name: ze.who }); let napkin = false;
    if (await pick.isVisible()) { await L.shot(pest, 'lc-phone-pest'); await pick.click(); await pest.getByText(`Mirando em ${ze.who}`).waitFor(); await tv.getByText(`${pest.who} jogou um guardanapo em ${ze.who}!`).waitFor(); await tape.clear(); napkin = flew = true; }
    await ana.getByTestId('task').waitFor();
    // Everybody plays at once, as in a real match. First only the pest gets it wrong; later, all but Ana
    const others = all.slice(1).map(async (p) => {
      if (!(await p.getByTestId('task').waitFor({ timeout: 1500 }).then(() => true, () => false))) return;
      if (napkin && p === ze) { await gift.until(present); await L.shot(ze, 'lc-phone-napkin'); L.ok(!(await ana.getByTestId('flying-napkin').count()), 'only on one face'); }
      // It swallows every touch while it is there
      await p.getByTestId('flying-napkin').waitFor({ state: 'hidden' });
      await (p === pest || flew ? fail(p) : solve(p)).catch(() => {});
    });
    // Out of time counts as a miss: the gestures have a test of their own
    const kind = await ana.getByTestId('task').getAttribute('data-kind'); await Promise.all([solve(ana).catch(() => {}), ...others]);
    solved[kind] = await ana.getByText('Feito!').or(ana.getByText(/Salvo|melhor|perdoa/)).first().waitFor({ timeout: 9000 }).then(() => true, () => false);
    if (no === 1) { await L.wait(150); await L.shot(tv, 'lc-live'); }
    await tv.getByTestId('verdict').or(tv.getByText(/A saideira é de/)).first().waitFor({ timeout: 12_000 }); await L.wait(450); await L.shot(tv, `lc-verdict-${no}`);
    if (napkin) { hit = await tape.seen(back); L.ok(hit || await tape.seen(forgiven), `the pest comes back (${kind})`); await L.shot(pest, 'lc-phone-back'); }
  }
  champion = await tv.getByText(/A saideira é de/).isVisible(); L.ok(champion, 'somebody wins'); L.ok(flew, 'a napkin was thrown'); L.ok(Object.values(solved).filter((x) => !x).length <= 1, `tasks solved: ${JSON.stringify(solved)}`); await tv.getByText(`A saideira é de ${ana.who}!`).waitFor(); await ana.getByText('A saideira é sua!').waitFor(); await L.shot(tv, 'lc-end');
  await L.next(tv); await tv.getByRole('list', { name: 'Troféus' }).waitFor(); if (hit) await tv.getByRole('list', { name: 'Troféus' }).getByText('Chato Profissional').waitFor(); await L.wait(3200); await L.shot(tv, 'lc-final'); await ana.getByText('Você ganhou!').waitFor(); if (hit) await pest.getByText('Chato Profissional').waitFor(); await L.shot(pest, 'lc-phone-final');
}

async function group() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Saideira'), all = await L.phones(code, 4); const option = (row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
  await option('Modo', 'Em grupo'); await option('Chopes por pessoa', '2'); await option('Rodadas', '3'); await L.start(tv); await tv.getByRole('heading', { name: 'Time do Chope' }).waitFor(); await L.wait(600);
  const team = {}; for (const p of all) team[p.who] = (await p.locator('h1').innerText()).includes('Chope') ? 0 : 1;
  for (let no = 1; no <= 2; no++) {
    await tv.getByText(`Rodada 1 de 3, desafio ${no}`).waitFor({ timeout: 15_000 }); await all[0].getByTestId('task').waitFor();
    await Promise.all(all.map((p) => (team[p.who] === 0 ? solve(p) : fail(p)))); await tv.getByTestId('verdict').waitFor({ timeout: 12_000 }); await L.wait(600); await L.shot(tv, `lc-group-${no}`);
    L.ok(+(await tv.getByTestId('beers-0').innerText()) >= +(await tv.getByTestId('beers-1').innerText()), 'the barrel of whoever misses runs dry'); L.ok(+(await tv.getByTestId('beers-1').innerText()) === 4 - 2 * no, 'two beers less');
  }
  await tv.getByText('A rodada é do Time do Chope!').waitFor(); await L.wait(500); await L.shot(tv, 'lc-group-end'); for (const p of all) await p.getByText(team[p.who] ? 'Seu time secou primeiro' : 'Seu time levou a rodada!').waitFor();
  await L.next(tv); await tv.getByText('Rodada 2 de 3, desafio 1').waitFor(); L.ok((await tv.getByTestId('beers-1').innerText()) === '4', 'barrels full again');
}

const mode = process.argv[2] ?? 'gestures';
await L.scenario(`Last Call ${mode}`, { gestures, match, group }[mode]);
