/** node e2e/saideira.mjs gestos|partida|grupo   (gestos precisa do Vite) */
import * as L from './lib.mjs';

const tap = async (p, at) => { const b = await at.boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };

/** Resolve o desafio como uma pessoa: com o dedo, olhando a tela. */
async function solve(p) {
  const box = p.getByTestId('tarefa'), kind = await box.getAttribute('data-kind'), b = await box.boundingBox(), cx = b.x + b.width / 2;
  switch (kind) {
    case 'encher': {
      await p.mouse.move(cx, b.y + b.height * 0.6); await p.mouse.down();
      // Watches the beer rise and lets go a frame or two early, as the finger takes a moment
      await p.evaluate(() => new Promise((res) => { const box = document.querySelector('[data-line]'), beer = box.querySelector('[data-beer]'); (function look() { if (parseFloat(beer.style.height) >= box.dataset.line - box.dataset.speed * 0.03) res(); else requestAnimationFrame(look); })(); setTimeout(res, 5000); }));
      await p.mouse.up(); break;
    }
    case 'mosca': for (let i = 0; i < 40 && (await p.getByRole('button', { name: 'Mosca' }).count()); i++) {
      const f = await p.getByRole('button', { name: 'Mosca' }).boundingBox().catch(() => null); if (!f) break; await p.touchscreen.tap(f.x + f.width / 2, f.y + f.height / 2); await L.wait(190);
      if (await over(p)) break;
    } break;
    case 'garrafa': { const n = +(/de (\d+)/.exec(await box.getByRole('status').innerText())[1]); for (let i = 0; i < n; i++) { await p.mouse.move(cx, b.y + b.height * 0.85); await p.mouse.down(); await p.mouse.move(cx, b.y + b.height * 0.85 - 120, { steps: 4 }); await p.mouse.up(); await L.wait(40); } break; }
    case 'conta': { const sum = (await box.locator('[data-terms]').getAttribute('data-terms')).split(',').reduce((a, x) => a + +x, 0); await tap(p, box.getByRole('button', { name: String(sum), exact: true })); break; }
    case 'intruso': { const looks = await box.getByRole('button').evaluateAll((l) => l.map((e) => e.innerHTML)); await tap(p, box.getByRole('button').nth(looks.findIndex((x) => looks.filter((y) => y === x).length === 1))); break; }
    case 'mandou': if ((await box.locator('[data-who]').getAttribute('data-who')) === 'caneco') await tap(p, box.getByRole('button', { name: 'Apertar' })); break;
    case 'quieto': break;
    case 'sequencia': { const n = await box.getByRole('button').count(); for (let i = 1; i <= n; i++) await tap(p, box.getByRole('button', { name: `Bolacha ${i}`, exact: true })); break; }
    case 'brinde': {
      // O dedo leva um instante para chegar: mira um pouco antes
      await p.evaluate(() => new Promise((res) => { const g = document.querySelector('[data-testid=copo-solto]'); let was = +g.dataset.at; (function look() { const at = +g.dataset.at, step = at - was; was = at; if (Math.abs(at + step * 1.5) < Math.max(2, Math.abs(step))) res(); else requestAnimationFrame(look); })(); setTimeout(res, 5000); }));
      await p.touchscreen.tap(cx, b.y + b.height * 0.4); break;
    }
    case 'limpar': for (const s of await box.locator('[data-stain]').all()) { const r = await s.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x - 20, y); await p.mouse.down(); for (let k = 0; k < 4; k++) await p.mouse.move(x + (k % 2 ? -25 : 25), y, { steps: 3 }); await p.mouse.up(); } break;
  }
  return kind;
}
const over = (p) => p.evaluate(() => !document.querySelector('[data-testid=tarefa]') || document.querySelector('[data-testid=tarefa]').className.includes('pointer-events-none'));

/** Erra de propósito. */
async function fail(p) {
  const box = p.getByTestId('tarefa'), kind = await box.getAttribute('data-kind'); if (kind === 'quieto') await tap(p, box);
  else if (kind === 'mandou' && (await box.locator('[data-who]').getAttribute('data-who')) === 'garcom') await tap(p, box.getByRole('button', { name: 'Apertar' }));
}

const TASKS = {
  encher: { line: 70, tol: 6, speed: 45 }, mosca: { hits: 3, hopMs: 900, path: [[10, 90], [90, 10], [50, 50], [0, 0], [100, 100]] }, garrafa: { count: 3 }, conta: { terms: [48, 37, 29], options: [104, 114, 124, 113] }, intruso: { cells: 28, odd: 17, twist: 2 },
  mandou: { who: 'caneco' }, quieto: {}, sequencia: { spots: [15, 0, 3, 12, 5, 10] }, brinde: { tol: 9, swingMs: 1100 }, limpar: { spots: [0, 2, 4, 9] },
};
const RIGHT = { mosca: 3, garrafa: 3, conta: 1, intruso: 17, mandou: true, quieto: false, sequencia: 6, limpar: 4 };

/** Os dez desafios, com o dedo, em pé, deitado e num celular pequeno. */
async function gestos() {
  await Promise.all([[390, 844], [844, 390], [320, 568]].map(async ([w, h]) => {
    const p = await L.openPage({ w, h, touch: true, url: `${L.DEV}/join`, label: `${w}x${h}` }); await L.wait(900);
    const show = (kind, c, ms) => p.evaluate(async ([kind, c, ms]) => {
      const load = (re) => import(performance.getEntriesByType('resource').map((x) => x.name).find((x) => re.test(x)));
      const { useRoomStore } = await load(/room\.store\.ts/), { getSocket } = await load(/src\/socket\.ts/); window.__sent = []; getSocket().emit = (_, m) => { if (m?.type === 'done') window.__sent.push(m.data); };
      const players = ['p0', 'p1'].map((id) => ({ id, name: id, avatarId: 'beer', score: 0, connected: true, isHost: false, wins: 0, joinedAt: 0 })); window.__no = (window.__no ?? 0) + 1;
      useRoomStore.setState({ restoring: false, myPlayerId: 'p0', privateState: { napkinFrom: null, canThrow: false, aim: null, result: null }, stateReceivedAt: performance.now(), phaseResults: null, gameOver: null, countdown: null,
        room: { code: 'WQMG', hostId: 'tv', hostConnected: true, players, phase: 'playing', records: {}, currentGameId: 'saideira', currentGameName: 'Saideira', round: 1, totalRounds: 1 },
        gameState: { gameId: 'saideira', round: 1, totalRounds: 1, participants: ['p0', 'p1'], timeLeftMs: null, publicState: { subPhase: 'valendo', mode: 'individual', round: 1, totalRounds: 1, no: window.__no, kind, fresh: false, challenge: { kind, ...c }, maxLives: 3, lives: { p0: 3, p1: 3 }, teams: null, pools: null, poolMax: null, doneIds: [], thrown: [], verdict: null, champions: [], wonBy: null, points: {}, timeLeftMs: ms, totalTimeMs: ms } } });
    }, [kind, c, ms]);
    const sent = async () => { await p.waitForFunction(() => window.__sent.length); await L.wait(60); const all = await p.evaluate(() => window.__sent); L.ok(all.length === 1, 'responde uma vez só'); return all[0]; };
    for (const [kind, c] of Object.entries(TASKS)) {
      await show(kind, c, kind === 'quieto' ? 900 : 9000); await p.getByTestId('tarefa').waitFor(); await L.wait(80); await solve(p); const { value, ms } = await sent();
      const close = kind === 'encher' ? Math.abs(value - c.line) <= c.tol : kind === 'brinde' ? Math.abs(value) <= c.tol : value === RIGHT[kind];
      L.ok(close, `${kind} ${w}x${h}: mandou ${value}`); L.ok(ms > 0 && ms < 9500, `${kind}: cronômetro ${ms}`);
    }
    // E os tropeços
    await show('quieto', {}, 5000); await L.wait(80); await fail(p); L.ok((await sent()).value === true, 'encostou, perdeu');
    await show('mandou', { who: 'garcom' }, 700); await L.wait(80); L.ok((await sent()).value === false, 'não obedecer ao garçom é a resposta');
    await show('conta', TASKS.conta, 700); L.ok((await sent()).value === null, 'o tempo acabou sem resposta');
    await show('encher', TASKS.encher, 9000); await L.wait(80); const b = await p.getByTestId('tarefa').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await L.wait(20); await p.mouse.up(); await L.wait(150);
    L.ok(!(await p.evaluate(() => window.__sent.length)), 'um toque à toa não vale'); await p.mouse.down(); L.ok((await sent()).value === 100, 'derramou'); await p.mouse.up();
    await show('sequencia', TASKS.sequencia, 9000); await L.wait(80); await tap(p, p.getByRole('button', { name: 'Bolacha 3' })); await L.wait(80); L.ok(!(await p.evaluate(() => window.__sent.length)), 'fora de ordem não conta'); await solve(p); L.ok((await sent()).value === 6, 'e dá para continuar');
    await show('garrafa', TASKS.garrafa, 1500); await L.wait(80); await p.mouse.move(b.x + 60, b.y + b.height * 0.8); await p.mouse.down(); for (let i = 0; i < 12; i++) { await p.mouse.move(b.x + 60, b.y + b.height * 0.8 - i * 8); await L.wait(70); } await p.mouse.up(); L.ok((await sent()).value === null, 'devagar não abre');
  }));
}

async function partida() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Saideira'), all = [await L.phone(code, 0), await L.phone(code, 1, { w: 320, h: 568 }), await L.phone(code, 2, { w: 844, h: 390 }), await L.phone(code, 3)];
  const option = (row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click(); await option('Chopes por pessoa', '2'); await option('Rodadas', '1'); await tv.getByText(/cerca de 1 min/).waitFor(); await L.wait(200); await L.shot(tv, 'sd-sala'); await L.start(tv);
  const [ana, , ze, chato] = all; let flew = false, hit = false, champion = false; const solved = {};
  const back = `${chato.who} voltou ao balcão!`, forgiven = 'A casa perdoa!', tape = await L.recorder(tv, [new RegExp(back), new RegExp(forgiven)]);
  const present = `Presente de ${chato.who}!`, gift = await L.recorder(ze, [new RegExp(present)]);
  // The game does not wait for a slow browser: always play the task that is on the TV now
  const upcoming = async (after) => { const h = await tv.waitForFunction((n) => { const t = document.body.innerText; return /A saideira é de/.test(t) ? -1 : +(/desafio (\d+)/.exec(t)?.[1] ?? 0) > n && document.querySelector('[data-testid=grito]') ? +/desafio (\d+)/.exec(t)[1] : 0; }, after, { timeout: 15_000 }); return h.jsonValue(); };
  for (let no = await upcoming(0); no > 0; no = await upcoming(no)) {
    if (no === 1) { await L.wait(500); await L.shot(tv, 'sd-ordem'); await L.shot(ana, 'sd-cel-ordem'); }
    const pick = chato.getByRole('button', { name: ze.who }); let napkin = false;
    if (await pick.isVisible()) { await L.shot(chato, 'sd-cel-chato'); await pick.click(); await chato.getByText(`Mirando em ${ze.who}`).waitFor(); await tv.getByText(`${chato.who} jogou um guardanapo em ${ze.who}!`).waitFor(); await tape.clear(); napkin = flew = true; }
    await ana.getByTestId('tarefa').waitFor();
    // Everybody plays at once, as in a real match. First only the pest gets it wrong; later, all but Ana
    const others = all.slice(1).map(async (p) => {
      if (!(await p.getByTestId('tarefa').waitFor({ timeout: 1500 }).then(() => true, () => false))) return;
      if (napkin && p === ze) { await gift.until(present); await L.shot(ze, 'sd-cel-guardanapo'); L.ok(!(await ana.getByTestId('guardanapo-voador').count()), 'só no rosto de um'); }
      await (p === chato || flew ? fail(p) : solve(p)).catch(() => {});
    });
    // Out of time counts as a miss: the gestures have a test of their own
    const kind = await ana.getByTestId('tarefa').getAttribute('data-kind'); await Promise.all([solve(ana).catch(() => {}), ...others]);
    solved[kind] = await ana.getByText('Feito!').or(ana.getByText(/Salvo|melhor|perdoa/)).first().waitFor({ timeout: 9000 }).then(() => true, () => false);
    if (no === 1) { await L.wait(150); await L.shot(tv, 'sd-valendo'); }
    await tv.getByTestId('veredito').or(tv.getByText(/A saideira é de/)).first().waitFor({ timeout: 12_000 }); await L.wait(450); await L.shot(tv, `sd-placar-${no}`);
    if (napkin) { hit = await tape.seen(back); L.ok(hit || await tape.seen(forgiven), `o chato volta (${kind})`); await L.shot(chato, 'sd-cel-voltou'); }
  }
  champion = await tv.getByText(/A saideira é de/).isVisible(); L.ok(champion, 'alguém ganha'); L.ok(flew, 'teve guardanapo'); L.ok(Object.values(solved).filter((x) => !x).length <= 1, `desafios resolvidos: ${JSON.stringify(solved)}`); await tv.getByText(`A saideira é de ${ana.who}!`).waitFor(); await ana.getByText('A saideira é sua!').waitFor(); await L.shot(tv, 'sd-fim');
  await L.next(tv); await tv.getByRole('list', { name: 'Troféus' }).waitFor(); if (hit) await tv.getByRole('list', { name: 'Troféus' }).getByText('Chato Profissional').waitFor(); await L.wait(3200); await L.shot(tv, 'sd-final'); await ana.getByText('Você ganhou!').waitFor(); if (hit) await chato.getByText('Chato Profissional').waitFor(); await L.shot(chato, 'sd-cel-final');
}

async function grupo() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Saideira'), all = await L.phones(code, 4); const option = (row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
  await option('Modo', 'Em grupo'); await option('Chopes por pessoa', '2'); await option('Rodadas', '3'); await L.start(tv); await tv.getByRole('heading', { name: 'Time do Chope' }).waitFor(); await L.wait(600);
  const team = {}; for (const p of all) team[p.who] = (await p.locator('h1').innerText()).includes('Chope') ? 0 : 1;
  for (let no = 1; no <= 2; no++) {
    await tv.getByText(`Rodada 1 de 3, desafio ${no}`).waitFor({ timeout: 15_000 }); await all[0].getByTestId('tarefa').waitFor();
    await Promise.all(all.map((p) => (team[p.who] === 0 ? solve(p) : fail(p)))); await tv.getByTestId('veredito').waitFor({ timeout: 12_000 }); await L.wait(600); await L.shot(tv, `sd-grupo-${no}`);
    L.ok(+(await tv.getByTestId('chopes-0').innerText()) >= +(await tv.getByTestId('chopes-1').innerText()), 'o barril de quem erra esvazia'); L.ok(+(await tv.getByTestId('chopes-1').innerText()) === 4 - 2 * no, 'dois chopes a menos');
  }
  await tv.getByText('A rodada é do Time do Chope!').waitFor(); await L.wait(500); await L.shot(tv, 'sd-grupo-fim'); for (const p of all) await p.getByText(team[p.who] ? 'Seu time secou primeiro' : 'Seu time levou a rodada!').waitFor();
  await L.next(tv); await tv.getByText('Rodada 2 de 3, desafio 1').waitFor(); L.ok((await tv.getByTestId('chopes-1').innerText()) === '4', 'barris cheios de novo');
}

const mode = process.argv[2] ?? 'gestos';
await L.scenario(`Saideira ${mode}`, { gestos, partida, grupo }[mode]);
