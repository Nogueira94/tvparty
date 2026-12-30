/** node e2e/powder-keg.mjs modules|pairs|trios   (modules needs Vite) */
import * as L from './lib.mjs';
import { answer, join } from '../apps/server/test/keg-solver.mjs';

const COLORS = ['vermelha', 'azul', 'amarela', 'verde', 'branca'];
const panel = (p, kind) => p.locator(`[data-testid=panel][data-kind=${kind}]`);
const open = async (p, kind) => { await p.locator(`[role=tab][data-kind=${kind}]`).tap(); await panel(p, kind).waitFor(); };
const button = (p, at) => p.getByTestId('panel').locator(`[data-at="${at}"]`);

/** The page of the manual as it is on the screen. */
async function read(p, kind) {
  await open(p, kind);
  return panel(p, kind).evaluate((box, kind) => {
    const all = (id) => [...box.querySelectorAll(`[data-testid=${id}]`)], n = (x) => +x;
    if (kind === 'hoses') return { kind, rules: all('rule').map((e) => ({ n: +e.dataset.n, text: e.lastElementChild.textContent })) };
    if (kind === 'taps') { const d = all('direction')[0]; return { kind, names: all('tap-name').map((e) => ({ n: +e.firstElementChild.textContent, name: e.lastElementChild.textContent })), below: +d.dataset.below, lowGoesDown: d.dataset.low === 'down' }; }
    if (kind === 'valve') return { kind, rows: all('valve-row').map((e) => ({ lamp: +e.dataset.lamp, at: [...e.children].slice(1).map((c) => +c.textContent) })) };
    if (kind === 'labels') return { kind, columns: all('column').map((e) => e.dataset.labels.split(',').map(n)), labelIds: Object.fromEntries(all('column').flatMap((e) => { const ids = e.dataset.labels.split(','); return [...e.querySelectorAll('[aria-label]')].map((x, i) => [x.getAttribute('aria-label'), +ids[i]]); })) };
    return { kind, rows: all('light-row').map((e) => ({ from: +e.dataset.from, to: +e.dataset.to })) };
  }, kind);
}
const manual = async (readers, kind) => { const pages = await Promise.all(readers.map((p) => read(p, kind))); const whole = pages.length > 1 ? join(...pages) : pages[0]; if (kind === 'labels') whole.labelIds = Object.assign({}, ...pages.map((x) => x.labelIds)); return whole; };

/** What is in front of the person at the barrel. */
async function look(p, kind, page) {
  const box = panel(p, kind);
  switch (kind) {
    case 'hoses': return { kind, hoses: await box.locator('[data-at]').evaluateAll((l, colors) => l.map((e) => colors.indexOf(e.getAttribute('aria-label').split(', ')[1])), COLORS) };
    case 'taps': return { kind, taps: await box.locator('[data-at]').evaluateAll((l) => l.map((e) => e.lastElementChild.textContent)), pressure: +(await p.getByTestId('pressure').getAttribute('data-n')), open: await box.locator('[data-at]:disabled').evaluateAll((l) => l.map((e) => +e.dataset.at)) };
    case 'labels': return { kind, labels: await box.locator('[data-at]').evaluateAll((l, names) => l.map((e) => names[e.querySelector('[aria-label]').getAttribute('aria-label')] ?? -1), page.labelIds), pressed: await box.locator('[data-at]:disabled').evaluateAll((l) => l.map((e) => +e.dataset.at)) };
    default: {
      // Watches the lights go by, from the first to the last
      const stage = +(await p.getByTestId('stage').getAttribute('data-n'));
      const seen = await p.waitForFunction((n) => { const e = document.querySelector('[data-testid=lights]'); window.__lights ??= {}; if (window.__lights.n !== n) window.__lights = { n, list: [] }; const at = +e.dataset.step; if (at >= 0) window.__lights.list[at] = +e.dataset.lit; return window.__lights.list.filter((x) => x !== undefined).length === n && window.__lights.list; }, stage, { polling: 60, timeout: 20_000 });
      return { kind, flashes: await seen.jsonValue(), typed: 0, stage };
    }
  }
}

async function turnValve(p, page) {
  const b = await p.getByTestId('valve').boundingBox(), liquid = +(await p.getByTestId('liquid').getAttribute('data-n'));
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down();
  await p.locator('[data-testid=lamp]:not([data-n=""])').waitFor(); const lamp = +(await p.getByTestId('lamp').getAttribute('data-n')), n = answer({ kind: 'valve', liquid, lamp }, page);
  await p.waitForFunction((n) => document.querySelector('[data-testid=dial]').textContent === String(n), n, { polling: 30 }); await p.mouse.up(); return n;
}

const isDone = (p, kind) => p.locator(`[role=tab][data-kind=${kind}][aria-label$=desarmado]`).count();
const live = (p) => p.getByTestId('desk').count();

async function defuse(hands, readers, kind) {
  const page = await manual(readers, kind); await open(hands, kind);
  for (let guard = 0; guard < 12 && (await live(hands)) && !(await isDone(hands, kind)); guard++) {
    if (kind === 'valve') { await turnValve(hands, page); await L.wait(400); continue; }
    const view = await look(hands, kind, page);
    if (kind === 'lights') { for (let typed = 0; typed < view.flashes.length; typed++) { await button(hands, answer({ ...view, typed }, page)).tap(); await L.wait(120); } await L.wait(300); continue; }
    // One at a time: the phone shows it before the next, however slow the machine
    const at = answer(view, page); await button(hands, at).tap();
    await hands.waitForFunction(([kind, at]) => !document.querySelector('[data-testid=desk]') || document.querySelector(`[role=tab][data-kind=${kind}][aria-label$=desarmado]`) || document.querySelector(`[data-testid=panel] [data-at="${at}"]:disabled`), [kind, at]);
  }
  L.ok(!(await live(hands)) || (await isDone(hands, kind)), `${kind} is disarmed`);
}
const kindsOf = (p) => p.locator('[role=tab]').evaluateAll((l) => l.map((e) => e.dataset.kind));

/** Touches something that is surely wrong. */
async function blunder(hands, readers) {
  const kind = (await kindsOf(hands)).find((k) => k !== 'valve' && k !== 'lights') ?? 'lights', page = await manual(readers, kind); await open(hands, kind);
  const view = await look(hands, kind, page), right = answer(view, page), used = view.open ?? view.pressed ?? [];
  await button(hands, [0, 1, 2, 3].find((x) => x !== right && !used.includes(x))).tap(); await L.wait(850);
}

/** Who plays with whom, read from the phones while the teams are on the screen. */
async function crews(phones) {
  const teams = {}; await Promise.all(phones.map(async (p) => { const h = p.getByRole('heading', { name: /^Time d/ }); await h.waitFor({ timeout: 15_000 }); (teams[(await h.innerText()).trim()] ??= []).push(p); }));
  return ['Time do Chope', 'Time do Petisco', 'Time da Sardinha'].map((n) => teams[n]).filter(Boolean);
}
async function roles(crew) {
  await Promise.all(crew.map((p) => p.getByTestId('desk').waitFor({ timeout: 25_000 }))); const role = await Promise.all(crew.map((p) => p.getByTestId('desk').getAttribute('data-role')));
  return { hands: crew[role.indexOf('barrel')], readers: crew.filter((_, i) => role[i] === 'manual') };
}
const setup = (tv) => (row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
const n = async (tv, id) => +(await tv.getByTestId(id).getAttribute('data-n'));

/** Every module under a finger, in portrait, in landscape and on a small phone: what is sent to the server. */
async function modules() {
  await Promise.all([[390, 844], [844, 390], [320, 568]].map(async ([w, h]) => {
    const p = await L.openPage({ w, h, touch: true, url: `${L.DEV}/join`, label: `${w}x${h}` }); await L.wait(900); const size = `${w}x${h}`;
    const show = (view) => p.evaluate(async (view) => {
      const load = (re) => import(performance.getEntriesByType('resource').map((x) => x.name).find((x) => re.test(x)));
      const { useRoomStore } = await load(/room\.store\.ts/), { getSocket } = await load(/src\/socket\.ts/); window.__sent = []; getSocket().emit = (_, m) => { if (m?.type) window.__sent.push([m.type, m.data.module, m.data.at ?? null]); };
      const players = ['p0', 'p1', 'p2', 'p3'].map((id) => ({ id, name: id, avatarId: 'beer', score: 0, connected: true, isHost: false, wins: 0, joinedAt: 0 })), keg = (ids) => ({ ids, score: 0, gained: 0, barrelId: ids[0], manualIds: [ids[1]], done: 0, errors: 0, leftMs: 180000, speed: 1, waiting: false, state: 'lit' });
      useRoomStore.setState({ restoring: false, myPlayerId: 'p0', privateState: { role: 'barrel', modules: [view], pages: [], solved: [], half: null }, stateReceivedAt: performance.now(), phaseResults: null, gameOver: null, countdown: null,
        room: { code: 'WQMG', hostId: 'tv', hostConnected: true, players, phase: 'playing', records: {}, currentGameId: 'powder-keg', currentGameName: 'Barril', round: 1, totalRounds: 2 },
        gameState: { gameId: 'powder-keg', round: 1, totalRounds: 2, participants: players.map((x) => x.id), timeLeftMs: null, publicState: { subPhase: 'live', mode: 'pairs', round: 1, totalRounds: 2, kinds: [view.kind], teams: [keg(['p0', 'p1']), keg(['p2', 'p3'])], fuseMs: 180000, winner: null, wonBy: null, news: [], timeLeftMs: 0, totalTimeMs: 0 } } });
    }, { solved: false, ...view });
    const sent = async (want, what) => { await L.wait(120); const got = await p.evaluate(() => window.__sent.splice(0)); L.ok(JSON.stringify(got) === JSON.stringify(want), `${what} ${size}: sent ${JSON.stringify(got)}`); };
    await show({ kind: 'hoses', hoses: [0, 1, 2, 3, 4] }); await button(p, 4).tap(); await sent([['touch', 0, 4]], 'last hose');
    await show({ kind: 'taps', taps: ['Clara', 'Escurinha', 'Amarguinha', 'Trincando'], pressure: 3, open: [1] }); await button(p, 2).tap(); await sent([['touch', 0, 2]], 'tap'); L.ok(await button(p, 1).isDisabled(), 'an open tap stays open');
    await show({ kind: 'labels', labels: [0, 5, 9, 15], pressed: [] }); await button(p, 3).tap(); await sent([['touch', 0, 3]], 'label');
    await show({ kind: 'lights', flashes: [2, 0], typed: 0, stage: 2, stages: 3 }); L.ok(JSON.stringify((await look(p, 'lights')).flashes) === '[2,0]', 'the lights go by in order'); await button(p, 1).tap(); await sent([['touch', 0, 1]], 'light');
    // The valve: held to the number, let go too soon, and a finger that slips
    await show({ kind: 'valve', liquid: 1, lamp: null }); const b = await p.getByTestId('valve').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await L.wait(200); await p.mouse.up(); await sent([['hold', 0, null], ['release', 0, 0]], 'before the lamp');
    await p.mouse.down(); await sent([['hold', 0, null]], 'hold'); await p.evaluate(async () => { const { useRoomStore } = await import(performance.getEntriesByType('resource').map((x) => x.name).find((x) => /room\.store\.ts/.test(x))); const s = useRoomStore.getState(); useRoomStore.setState({ privateState: { ...s.privateState, modules: [{ ...s.privateState.modules[0], lamp: 2 }] } }); });
    await p.locator('[data-testid=lamp][data-n="2"]').waitFor(); await p.getByText('Luz amarela').waitFor(); await p.waitForFunction(() => document.querySelector('[data-testid=dial]').textContent === '3', null, { polling: 30 }); await p.mouse.up(); await sent([['release', 0, 3]], 'the number on the dial');
    await p.mouse.down(); await L.wait(150); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await sent([['hold', 0, null], ['let-go', 0, null]], 'a call comes in'); await p.mouse.up(); await sent([], 'and nothing else');
  }));
}

async function pairs() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Barril de Pólvora'), all = await Promise.all([[390, 844], [320, 568], [844, 390], [390, 844]].map(([w, h], i) => L.phone(code, i, { w, h }))), option = setup(tv);
  await option('Cada um no barril', '1x'); await option('Pavio', '2 min'); await L.shot(tv, 'keg-lobby'); await L.start(tv);
  const [chope, petisco] = await crews(all); L.ok(chope.length === 2 && petisco.length === 2, 'two pairs'); await L.wait(400); await L.shot(tv, 'keg-teams'); await tv.getByText(/3 módulos e 2:00 de pavio/).waitFor(); await L.wait(700); await L.shot(tv, 'keg-intro');
  let a = await roles(chope), b = await roles(petisco); const first = a.hands; L.ok(!(await a.readers[0].locator('[data-at]').count()), 'the reader has nothing to touch'); L.ok(!(await a.hands.locator('[data-testid=rule],[data-testid=tap-name],[data-testid=column]').count()), 'and the hands have nothing to read');
  await L.shot(a.hands, 'keg-phone-barrel'); await L.shot(a.readers[0], 'keg-phone-manual');
  await blunder(b.hands, b.readers); await tv.locator('[data-testid=errors-1][data-n="1"]').waitFor(); await tv.getByText('Pavio mais rápido!').waitFor(); L.ok((await n(tv, 'errors-0')) === 0, 'only their mistake'); await L.shot(tv, 'keg-live');
  for (const kind of await kindsOf(a.hands)) await defuse(a.hands, a.readers, kind);
  await tv.getByText('Time do Chope desarmou primeiro!').waitFor(); await L.wait(1100); await L.shot(tv, 'keg-end'); for (const p of chope) await p.getByText('Vocês desarmaram!').waitFor(); for (const p of petisco) await p.getByText('Outro time foi mais rápido').waitFor(); L.ok((await tv.getByTestId('score-0').innerText()) === '80', '30 for the modules, 50 for the round');
  // Second round: they swap places, and a page of the manual survives a reload
  await L.next(tv); await tv.getByText('O manual mudou inteiro!', { exact: false }).waitFor(); a = await roles(chope); b = await roles(petisco); L.ok(a.hands !== first, 'they swap places'); const kinds = await kindsOf(b.hands); L.ok(kinds.length === 4, 'one more module');
  await b.readers[0].reload(); b = await roles(petisco); await defuse(b.hands, b.readers, kinds[0]); for (let i = 0; i < 3; i++) await blunder(a.hands, a.readers);
  await tv.getByText('Só sobrou o Time do Petisco!').waitFor(); await a.hands.getByText('Cabum!').waitFor(); await L.wait(900); await L.shot(tv, 'keg-boom'); await L.shot(a.hands, 'keg-phone-boom');
  await L.next(tv); await tv.getByRole('list', { name: 'Troféus' }).getByText('Pavio Curto').waitFor(); await tv.getByText('Time do Chope venceu!').waitFor(); await L.wait(3000); await L.shot(tv, 'keg-final'); await chope[0].getByText('Seu time ganhou!').waitFor(); await L.shot(chope[0], 'keg-phone-final');
}

async function trios() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Barril de Pólvora'), all = await L.phones(code, 5), option = setup(tv), go = tv.getByRole('button', { name: 'Começar' });
  await tv.getByText('5 jogadores: em duplas, falta 1 para 6').waitFor(); L.ok(await go.isDisabled(), 'five cannot start');
  all.push(...await Promise.all([5, 6, 7].map((i) => L.phone(code, i)))); await tv.getByText('8 jogadores: em trios, falta 1 para 9').waitFor(); L.ok(await go.isDisabled(), 'nor eight'); all.push(await L.phone(code, 8));
  await option('Modo', 'Duplas (4 ou 6)'); await tv.getByText('9 jogadores: em duplas, são no máximo 6').waitFor(); L.ok(await go.isDisabled(), 'nor nine in pairs'); await option('Modo', 'Trios (6 ou 9)'); await option('Cada um no barril', '1x'); await L.start(tv);
  const teams = await crews(all); L.ok(teams.length === 3 && teams.every((x) => x.length === 3), 'three trios'); const [a, b, c] = await Promise.all(teams.map(roles)); await L.wait(500); await L.shot(tv, 'keg-trios');
  for (const p of a.readers) await p.getByTestId('other-half').first().waitFor({ state: 'attached' }); await L.shot(a.readers[0], 'keg-phone-half');
  // Somebody loses signal: their fuse waits, the other reader gets the whole manual, and gives half of it back
  const signal = async () => {
    const [stays, leaves] = a.readers; await leaves.context().setOffline(true); await tv.getByText('Pavio parado: sem sinal').waitFor({ timeout: 20_000 }); const clock = () => tv.getByTestId('clock-0').innerText(), was = await clock(), theirs = await tv.getByTestId('clock-2').innerText(); await L.wait(2200); L.ok((await clock()) === was, 'the fuse waits'); L.ok((await tv.getByTestId('clock-2').innerText()) !== theirs, 'only that one'); await L.shot(tv, 'keg-waiting');
    await stays.getByTestId('other-half').first().waitFor({ state: 'detached', timeout: 15_000 }); await defuse(a.hands, [stays], (await kindsOf(a.hands))[0]); await leaves.context().setOffline(false); await stays.getByTestId('other-half').first().waitFor({ state: 'attached', timeout: 15_000 }); await leaves.getByTestId('desk').waitFor(); L.ok(true, 'half each again');
  };
  const explode = async () => { for (let i = 0; i < 3; i++) await blunder(b.hands, b.readers); await tv.locator('[data-testid=keg-1][data-state=boom]').waitFor(); L.ok(await live(a.hands), 'the others go on'); };
  // The three tables play at once, as in a real match; the third keeps its last module for the end
  const kinds = await kindsOf(c.hands), last = kinds.pop(); await Promise.all([signal(), explode(), (async () => { for (const kind of kinds) await defuse(c.hands, c.readers, kind); })()]);
  await defuse(c.hands, c.readers, last);
  await tv.getByText('Time da Sardinha desarmou primeiro!').waitFor(); await L.wait(1100); await L.shot(tv, 'keg-trios-end'); await L.next(tv); await tv.getByText('Rodada 2 de 3').waitFor(); const [next] = await Promise.all(teams.map(roles)); L.ok(next.hands !== a.hands, 'somebody else is at the barrel');
}

const what = process.argv[2] ?? 'modules';
await L.scenario(`Powder Keg ${what}`, { modules, pairs, trios }[what]);
