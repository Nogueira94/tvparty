import * as L from './lib.mjs';

/** Everything on the TV with just the arrows, OK and Back. */
await L.scenario('Remote control', async () => {
  const tv = await L.openTV();
  const keys = async (...list) => { for (const k of list) { await tv.keyboard.press(k); await L.wait(120); } };
  const focus = () => tv.evaluate(() => (document.activeElement?.innerText || document.activeElement?.getAttribute('aria-label') || '').replace(/\n/g, ' ').slice(0, 40));
  const at = async (re, what) => { const f = await focus(); L.ok(re.test(f), `${what}: focus is on "${f}"`); };
  await L.wait(400); await at(/^Jogar/, 'title');
  await keys('Enter'); await L.wait(500);
  const walker = tv.getByTestId('caneco-stroll'), where = async () => (await walker.boundingBox()).x;
  const from = await where(); await L.wait(1200); L.ok((await where()) < from - 40, 'Caneco walks in along the counter');
  await L.wait(1500); await L.shot(tv, 'menu'); await at(/Quiz/, 'menu');
  for (const [re, what] of [[/Perfil/, 'right'], [/Stop/, 'right again'], [/Mega/, 'one more'], [/Guardanapo/, 'and one more'], [/3 Pistas/, 'end of the shelf']]) { await keys('ArrowRight'); await at(re, what); }
  await keys('ArrowDown'); await at(/Aldeia/, 'down'); for (const [re, what] of [[/Detetive/, 'left'], [/Barril/, 'left again'], [/Quente/, 'one more'], [/Sai um/, 'and one more'], [/Saideira/, 'start of the shelf']]) { await keys('ArrowLeft'); await at(re, what); }
  await keys('ArrowUp'); await at(/Quiz|Perfil/, 'up'); if (/Perfil/.test(await focus())) await keys('ArrowLeft'); await at(/Quiz/, 'back to the first'); await keys('Enter');
  const code = await L.roomCode(tv); const bots = []; for (const n of ['A', 'B', 'C']) bots.push(await L.bot(code, n));
  await L.wait(600); await at(/Começar/, 'lobby');
  await keys('ArrowUp'); L.ok(!/Começar/.test(await focus()), 'up reaches the options');
  await tv.getByRole('button', { name: 'Começar' }).focus(); await keys('ArrowRight'); await at(/Trocar/, 'right of start');
  await keys('Enter'); await L.wait(400); await at(/Quiz/, 'game switcher'); await keys('Escape'); await tv.getByRole('dialog').waitFor({ state: 'detached' });
  await tv.getByRole('button', { name: 'Começar' }).focus(); await keys('Enter'); await tv.getByText('Pergunta 1 de').waitFor();
  await keys('Escape'); await tv.getByRole('dialog').waitFor(); await at(/Continuar/, 'asks before leaving'); await keys('Escape'); await tv.getByRole('dialog').waitFor({ state: 'detached' });
  for (const s of bots) s.emit('game:action', { type: 'answer', data: { optionIndex: 0 } }, () => {});
  await tv.getByRole('button', { name: 'Próxima' }).waitFor(); await L.wait(500); await at(/Próxima/, 'result');
  await tv.getByText('Pergunta 2 de').waitFor({ timeout: 13_000 }); L.ok(true, 'moves on by itself');
  for (const s of bots) s.close();
});
