import * as L from './lib.mjs';

/** Lets a test hide the tab, as the phone does when it locks or shows another one, and cut the connection without a word. */
const phoneTricks = () => {
  let hidden = false;
  Object.defineProperty(Document.prototype, 'hidden', { get: () => hidden });
  window.__hide = (x) => { hidden = x; document.dispatchEvent(new Event('visibilitychange')); };
};

// One phone is one person: whatever they do with the QR code, they are still themselves
await L.scenario('Same phone', async () => {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Quiz');
  const [ana, rui] = await L.phones(code, 2);
  const onTV = (name) => tv.getByText(name, { exact: true });
  const option = (p, s) => p.locator(`button:has(svg[aria-label=${s}])`);
  const elsewhere = (p) => p.getByRole('heading', { name: 'Você está em outra aba' });
  const inRoom = (p) => p.getByText('Você está no balcão');
  const alone = async (what) => L.ok((await onTV('Ana').count()) === 1 && !(await onTV('Ana 2').count()) && !(await tv.getByText('sem sinal').count()), what);
  await onTV('Rui').waitFor();

  // In the lobby
  const tab = await L.scanAgain(ana, code); await inRoom(tab).waitFor(); await elsewhere(ana).waitFor();
  await L.shot(ana, 'same-phone-moved'); const wrong = await L.audit(ana, 'moved'); L.ok(!wrong.length, wrong.join('; '));
  await alone('scanning again does not create another Ana');
  await ana.getByRole('button', { name: 'Jogar nesta aba' }).click(); await inRoom(ana).waitFor(); await elsewhere(tab).waitFor();
  await alone('the first tab takes the seat back');
  await tab.close(); await L.wait(300); await alone('closing the tab without the seat changes nothing');

  // The browser was closed, and the address typed without the code
  const other = await ana.context().newPage(); await ana.close(); await tv.getByText('sem sinal').waitFor();
  const typed = await L.scanAgain({ context: () => other.context(), who: 'Ana' }, ''); await inRoom(typed).waitFor(); await tv.getByText('sem sinal').waitFor({ state: 'detached' });
  await alone('the address without a code goes back to the room too'); L.ok(new URL(typed.url()).pathname === `/join/${code}`, 'and the address says which one'); await other.close();

  // In the middle of a question
  await L.start(tv); await option(typed, 'Caneca').click(); await typed.getByText('Resposta enviada!').waitFor();
  const mid = await L.scanAgain(typed, code); await mid.getByText('Resposta enviada!').waitFor(); await elsewhere(typed).waitFor(); L.ok(true, 'the answer is still there in the new tab'); await typed.close();

  // Leaving and coming back: the same name and face are waiting, and another name is fine
  await mid.getByRole('button', { name: 'Sair da sala' }).click(); await mid.getByRole('dialog').getByRole('button', { name: 'Sair', exact: true }).click();
  await mid.getByRole('heading', { name: 'Quem é você?' }).waitFor(); await mid.reload(); await mid.getByRole('heading', { name: 'Quem é você?' }).waitFor();
  L.ok((await mid.getByLabel('Seu nome').inputValue()) === 'Ana' && await mid.getByRole('radio', { name: L.FACES[0] }).isChecked(), 'who left is asked again, with the same name and face');
  await mid.getByLabel('Seu nome').fill('Ana Maria'); await mid.getByRole('button', { name: 'Entrar' }).click(); await mid.getByText('Ana Maria').waitFor();
  L.ok(!(await mid.getByText('Você chegou no meio').count()), 'and goes back to the same match');
  await onTV('Ana Maria').waitFor(); L.ok(!(await onTV('Ana').count()), 'once on the TV');
  await option(rui, 'Caneca').click(); await tv.getByRole('button', { name: 'Próxima' }).waitFor();
  await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click(); await inRoom(mid).waitFor();

  // A forgotten tab, in the background, does not take the seat from the one in use
  const back = await L.scanAgain(mid, code, { init: phoneTricks }); await inRoom(back).waitFor(); await elsewhere(mid).waitFor();
  await back.evaluate(() => window.__hide(true)); await mid.getByRole('button', { name: 'Jogar nesta aba' }).click(); await inRoom(mid).waitFor();
  await back.evaluate(() => dispatchEvent(new Event('online'))); await L.wait(1500);
  L.ok(await inRoom(mid).isVisible(), 'a hidden tab stays quiet');
  await back.evaluate(() => window.__hide(false)); await inRoom(back).waitFor(); await elsewhere(mid).waitFor(); L.ok(true, 'the tab on screen is the one that plays'); await mid.close();

  // A phone that was locked: the connection is dead and nobody has said so
  await back.close(); let dead = false;
  const locked = await rui.context().newPage(); await locked.addInitScript(phoneTricks);
  await locked.routeWebSocket(/socket\.io/, (ws) => { const server = ws.connectToServer(), mine = !dead; ws.onMessage((m) => { if (!(mine && dead)) server.send(m); }); server.onMessage((m) => { if (!(mine && dead)) ws.send(m); }); });
  await locked.goto(`${L.BASE}/join/${code}`); await inRoom(locked).waitFor();
  await L.wait(1500); dead = true; await locked.evaluate(() => window.__hide(true)); await L.wait(500);
  await tv.getByRole('button', { name: 'Trocar de jogo' }).click(); await tv.getByRole('button', { name: /^Stop/ }).click(); await tv.getByRole('heading', { name: 'Stop' }).waitFor(); // it does not hear this
  const from = Date.now(); await locked.evaluate(() => window.__hide(false)); await locked.getByText('Stop').first().waitFor({ timeout: 6000 });
  L.ok(Date.now() - from < 5000, `awake in ${Date.now() - from} ms`);

  // The party is over: another night, the same phone is not told about the old room
  await tv.getByRole('button', { name: 'Fechar sala' }).click(); await tv.getByRole('dialog').getByRole('button', { name: 'Fechar sala' }).click();
  await locked.getByText('A TV fechou a sala').waitFor(); L.ok(new URL(locked.url()).pathname === '/join', 'the code of a closed room leaves the address');
});
