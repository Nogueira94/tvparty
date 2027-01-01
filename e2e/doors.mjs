/** Addresses, old sessions and refusals: everything that decides who gets in, as people see it. */
import * as L from './lib.mjs';

/** What the device keeps of its seat: the TV in the tab, the phone in the whole browser. */
const session = (page, change) => page.evaluate((patch) => {
  if (!location.pathname.startsWith('/join')) return JSON.parse(sessionStorage.getItem('tvpg:tv'));
  const [s, ...others] = JSON.parse(localStorage.getItem('tvpg:seats')); if (patch) localStorage.setItem('tvpg:seats', JSON.stringify([{ ...s, ...patch }, ...others])); return s;
}, change);

/** A page that hears what the test wants besides what the server says. */
async function wired(page) {
  let say; await page.routeWebSocket(/socket\.io/, (ws) => { const server = ws.connectToServer(); ws.onMessage((m) => server.send(m)); server.onMessage((m) => ws.send(m)); say = (event, data) => ws.send(`42${JSON.stringify([event, data])}`); });
  await page.reload(); return (event, data) => say(event, data);
}

await L.scenario('Doors', async () => {
  // Each address opens what it should, and the ones that do not exist lead somewhere
  for (const [path, w, h, url, sees] of [
    ['/', 1280, 720, '/', 'Jogar'], ['/tv', 1280, 720, '/tv', 'Jogar'], ['/tv/', 1280, 720, '/tv/', 'Jogar'], ['/', 390, 844, '/join', 'código'], ['/tv', 390, 844, '/tv', 'Jogar'],
    ['/join', 1280, 720, '/join', 'código'], ['/join/', 390, 844, '/join/', 'código'], ['/join/ab', 390, 844, '/join/ab', 'código'], ['/join/abcd', 390, 844, '/join/abcd', 'Quem é você'],
  ]) {
    const p = await L.openPage({ w, h, url: L.BASE + path, label: path }); await p.getByText(new RegExp(sees, 'i')).first().waitFor();
    L.ok(new URL(p.url()).pathname === url, `${path} went to ${p.url()}`); await p.context().close();
  }
  const lost = await L.openPage({ w: 1280, h: 720, url: `${L.DEV}/nothing/here`, label: 'lost' }); await lost.getByRole('button', { name: 'Jogar' }).waitFor(); L.ok(new URL(lost.url()).pathname === '/', 'an address that does not exist becomes the TV'); await lost.context().close();

  const tv = await L.openTV(), code = await L.createRoom(tv, 'Quiz'), [ana, rui] = await L.phones(code, 2);
  const mine = await session(ana); L.ok(mine.secret?.length >= 32 && mine.secret !== (await session(tv)).secret && mine.secret !== (await session(rui)).secret, 'each device keeps a secret of its own');
  L.ok(!(await rui.content()).includes(mine.playerId) && !(await tv.content()).includes(mine.secret), 'nothing of it is on the page');

  // Comes back with the secret, more than once
  for (let i = 0; i < 3; i++) { await ana.reload(); await ana.getByText('Você está no balcão').waitFor(); } L.ok((await session(ana)).secret === mine.secret, 'the same secret after three reloads');
  await tv.reload(); await tv.getByTestId('room-code').waitFor(); L.ok((await L.roomCode(tv)) === code, 'and the TV too');

  // Somebody with the id of another is told the room is over and may start again
  for (const secret of ['x'.repeat(32), '']) {
    const thief = await L.phone(code, 2); await session(thief, { playerId: mine.playerId, secret });
    await thief.reload(); await thief.getByRole('alert').getByText('Esta sala já fechou').waitFor(); L.ok(await thief.getByText(/código/i).first().isVisible(), 'back to the code'); await thief.context().close();
  }
  // And with no secret at all, or with rubbish in its place, it is a phone that was never here
  for (const seats of [[{ code, playerId: mine.playerId }], { code }, 'x']) {
    const thief = await L.phone(code, 2); await thief.evaluate((x) => localStorage.setItem('tvpg:seats', JSON.stringify(x)), seats);
    await thief.reload(); await thief.getByRole('heading', { name: 'Quem é você?' }).waitFor(); L.ok(!(await thief.getByRole('alert').count()), 'asked who they are'); await thief.context().close();
  }
  await ana.reload(); await ana.getByText('Você está no balcão').waitFor(); L.ok(true, 'nothing happened to her');

  // A game that breaks says so on the TV, until something else is chosen
  const say = await wired(tv); await tv.getByTestId('room-code').waitFor(); await L.wait(300); say('error', { code: 'game-failed', message: 'Opa, este jogo travou! Já dá para começar de novo.' });
  await tv.getByRole('status').getByText('este jogo travou').waitFor(); L.ok((await L.audit(tv, 'broken game')).length === 0, (await L.audit(tv, 'broken game')).join('\n')); await L.shot(tv, 'broken-game');
  await L.start(tv); await ana.getByText(/Pergunta|1 de/).or(ana.locator('button:has(svg[aria-label=Caneca])')).first().waitFor(); L.ok(!(await tv.getByText('travou').isVisible()), 'and it goes away');

  // No room for another: the TV says why, and tries again when asked
  const full = await L.openPage({ w: 1280, h: 720, url: `${L.BASE}/`, label: 'full', init: undefined }); await full.routeWebSocket(/socket\.io/, (ws) => { const server = ws.connectToServer(); server.onMessage((m) => ws.send(m)); ws.onMessage((m) => { const id = /^42(\d+)\["room:create"/.exec(String(m))?.[1]; if (id) ws.send(`43${id}[{"ok":false,"error":"O bar está lotado. Tente de novo daqui a pouco."}]`); else server.send(m); }); });
  await full.reload(); await full.getByRole('button', { name: 'Jogar' }).click(); await full.getByRole('button', { name: /^Quiz/ }).click(); await full.getByText('O bar está lotado').waitFor(); L.ok((await L.audit(full, 'full')).length === 0, (await L.audit(full, 'full')).join('\n')); await L.shot(full, 'full-bar');
});
