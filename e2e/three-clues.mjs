/** node e2e/three-clues.mjs group|individual */
import * as L from './lib.mjs';

const press = (p, name) => p.getByRole('button', { name }).click();
const board = (tv) => {
  const big = tv.getByTestId('word');
  const word = async () => (await big.innerText()).trim();
  return { big, word, changed: async (old) => { for (let i = 0; i < 40 && (await word()) === old; i++) await L.wait(50); return word(); } };
};

async function group() {
  const tv = await L.openTV();
  const code = await L.createRoom(tv, '3 Pistas');
  const all = await L.phones(code, 6);
  const option = (row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
  await option('Palavras', '5'); await option('Tempo', '45s'); await option('Pules', '1'); await option('Cada um joga', '1x');
  await L.wait(300); await L.shot(tv, '3c-lobby');
  await L.start(tv);

  await tv.getByText('Times sorteados').first().waitFor(); await L.wait(900);
  await L.shot(tv, '3c-teams'); await L.shot(all[0], '3c-phone-teams');
  const team = {};
  for (const p of all) team[p.who] = (await p.locator('h1').innerText()).includes('Chope') ? 0 : 1;
  L.ok(Object.values(team).filter((t) => t === 0).length === 3, 'three on each team');

  // Turn 1: everything the buttons do, until the goal is reached
  const giver = await L.whoSees(all, /^Você dá as pistas$/, 20_000);
  await L.wait(500); await L.shot(tv, '3c-prepare'); await L.shot(giver, '3c-phone-prepare');
  const before = await L.whoSees(all, 'Vá para a cadeira');
  await press(giver, 'Trocar pessoa'); await before.getByText('Vez do seu time').waitFor(); L.ok(true, 'the giver swaps the guesser');
  const chair = await L.whoSees(all, 'Vá para a cadeira'); await L.shot(chair, '3c-phone-chair');
  L.ok(team[chair.who] === team[giver.who] && chair !== giver, 'the pair is on the same team');
  await press(giver, 'Começar');
  const { big, word, changed } = board(tv);
  await big.waitFor(); let now = await word();
  L.ok((await giver.getByTestId('word').innerText()).trim() === now, 'giver and TV see the same word');
  for (const p of all) if (p !== giver) L.ok(!(await p.locator('body').innerText()).includes(now), `${p.who} does not get the word on screen`);
  L.ok(await chair.getByText('Não vire para a TV!').isVisible(), 'the chair knows what to do');
  L.ok(!(await giver.getByText('Outra pista').count()), 'clues are free');

  await press(giver, 'CORRETO'); now = await changed(now);
  const second = now; await press(giver, 'CORRETO'); now = await changed(now);
  await press(giver, 'Desfazer'); L.ok((await changed(now)) === second, 'undo brings the word back'); now = second;
  await press(giver, 'PULAR'); now = await changed(now);
  await giver.getByRole('button', { name: 'PULAR', disabled: true }).waitFor(); L.ok(true, 'the only skip is gone');
  await L.wait(2500); await L.shot(tv, '3c-live'); await L.shot(giver, '3c-phone-giver');
  L.ok(/^1/.test(await tv.getByTestId('hits').innerText()), 'skipping does not count for the goal');
  // Reloading midway loses neither the turn nor the points
  await giver.reload(); await giver.getByRole('button', { name: 'CORRETO' }).waitFor();
  await tv.reload(); await big.waitFor();
  L.ok((await word()) === now && (await giver.getByTestId('word').innerText()).trim() === now, 'TV and giver reload in the middle of the turn');
  for (let k = 0; k < 4; k++) { await press(giver, 'CORRETO'); if (k < 3) now = await changed(now); }
  await tv.getByText('acertaram 5 de 5').waitFor(); await tv.getByText('pelo tempo que sobrou').waitFor(); await L.wait(900);
  await L.shot(tv, '3c-end-turn'); await L.shot(giver, '3c-phone-end-turn');
  const won = (await tv.locator('h2').filter({ hasText: /^\+\d+$/ }).innerText()).slice(1);
  L.ok((await tv.getByTestId(`score-${team[giver.who]}`).innerText()) === won, 'the team adds the turn');
  await L.next(tv);

  // Turn 2: the other team, until time runs out
  const other = await L.whoSees(all, /^Você dá as pistas$/, 20_000);
  L.ok(team[other.who] !== team[giver.who], 'the turn goes to the other team');
  await press(other, 'Começar'); await other.getByRole('button', { name: 'CORRETO' }).dblclick(); // nervous finger
  await tv.getByText(/acertaram? [12] de 5/).waitFor({ timeout: 50_000 });
  L.ok(!(await tv.getByText('pelo tempo que sobrou').count()), 'no goal, no bonus');
  await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await tv.getByTestId('room-code').waitFor(); L.ok((await L.roomCode(tv)) === code, 'finishing returns to the same room');
}

async function individual() {
  const tv = await L.openTV();
  const code = await L.createRoom(tv, '3 Pistas');
  const all = await L.phones(code, 4);
  const extra = await L.bot(code, 'Extra');
  await tv.getByText('5 jogadores: falta 1 para fechar as duplas').waitFor();
  L.ok(await tv.getByRole('button', { name: 'Começar' }).isDisabled(), 'an odd number cannot start');
  extra.close();
  const option = (row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
  await option('Modo', 'Individual'); await option('Palavras', '5'); await option('Cada um joga', '2x');
  await tv.getByRole('button', { name: 'Começar', disabled: false }).waitFor();
  await L.wait(300); await L.shot(tv, '3c-ind-lobby');
  await L.start(tv);
  await tv.getByRole('heading', { name: 'Primeiras duplas' }).waitFor(); await L.wait(900);
  await L.shot(tv, '3c-ind-pairs'); await L.shot(all[0], '3c-ind-phone-pair');
  for (const p of all) await p.getByText('Sua dupla').waitFor();
  L.ok(!(await tv.locator('ol').innerText()).includes('Extra'), 'who is not playing is not in a pair');

  const total = {}, gave = {};
  const { big, word, changed } = board(tv);
  for (let turn = 1; turn <= 4; turn++) {
    const giver = await L.whoSees(all, /^Você dá as pistas$/, 20_000), chair = await L.whoSees(all, 'Vá para a cadeira');
    gave[giver.who] = (gave[giver.who] ?? 0) + 1;
    await press(giver, 'Começar'); await big.waitFor(); let now = await word();
    if (turn === 1) { await L.wait(400); await L.shot(tv, '3c-ind-live'); await L.shot(all.find((p) => p !== giver && p !== chair), '3c-ind-phone-audience'); }
    const n = turn === 2 ? 4 : 5; // the 2nd pair takes longer, so that the ranking has a winner
    for (let k = 0; k < n; k++) { await press(giver, 'CORRETO'); if (k < 4) now = await changed(now); }
    if (n === 4) { await L.wait(4000); await press(giver, 'CORRETO'); }
    const title = tv.getByRole('heading', { name: /para cada um/ }); await title.waitFor(); await L.wait(700);
    const points = +(await title.innerText()).match(/\d+/)[0];
    for (const p of [giver, chair]) total[p.who] = (total[p.who] ?? 0) + points;
    for (const p of all) L.ok((await tv.getByTestId(`rank-${p.who}`).locator('span').last().innerText()) === String(total[p.who] ?? 0), `${p.who} in the ranking of turn ${turn}`);
    L.ok((await tv.getByTestId(/^rank-/).count()) === 4, 'only players are in the ranking');
    if (turn === 1) { await L.shot(tv, '3c-ind-end-turn'); await L.shot(chair, '3c-ind-phone-end-turn'); }
    await L.next(tv);
  }
  L.ok(all.every((p) => gave[p.who] === 1), 'each one gave clues once');
  await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor(); await L.wait(2600);
  await L.shot(tv, '3c-ind-final');
  const best = Math.max(...Object.values(total));
  for (const p of all) {
    const champ = total[p.who] === best;
    await p.getByText(champ ? 'Você ganhou!' : /º lugar/).first().waitFor();
    L.ok(await p.getByText(`${total[p.who]} pontos`).isVisible(), `total of ${p.who} on the phone`);
    if (champ) await L.shot(p, '3c-ind-phone-final');
  }
}

const mode = process.argv[2] ?? 'group';
await L.scenario(`Three Clues ${mode}`, { group, individual }[mode]);
