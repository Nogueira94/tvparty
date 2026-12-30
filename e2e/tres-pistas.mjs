/** node e2e/tres-pistas.mjs grupo|individual */
import * as L from './lib.mjs';

const press = (p, name) => p.getByRole('button', { name }).click();
const board = (tv) => {
  const big = tv.getByTestId('palavra');
  const word = async () => (await big.innerText()).trim();
  return { big, word, changed: async (old) => { for (let i = 0; i < 40 && (await word()) === old; i++) await L.wait(50); return word(); } };
};

async function grupo() {
  const tv = await L.openTV();
  const code = await L.createRoom(tv, '3 Pistas');
  const all = await L.phones(code, 6);
  const option = (row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
  await option('Palavras', '5'); await option('Tempo', '45s'); await option('Pules', '1'); await option('Cada um joga', '1x');
  await L.wait(300); await L.shot(tv, '3p-sala');
  await L.start(tv);

  await tv.getByText('Times sorteados').first().waitFor(); await L.wait(900);
  await L.shot(tv, '3p-times'); await L.shot(all[0], '3p-cel-times');
  const team = {};
  for (const p of all) team[p.who] = (await p.locator('h1').innerText()).includes('Chope') ? 0 : 1;
  L.ok(Object.values(team).filter((t) => t === 0).length === 3, 'três em cada time');

  // Rodada 1: tudo o que os botões fazem, até bater a meta
  const giver = await L.whoSees(all, /^Você dá as pistas$/, 20_000);
  await L.wait(500); await L.shot(tv, '3p-preparar'); await L.shot(giver, '3p-cel-preparar');
  const before = await L.whoSees(all, 'Vá para a cadeira');
  await press(giver, 'Trocar pessoa'); await before.getByText('Vez do seu time').waitFor(); L.ok(true, 'o mestre troca quem senta');
  const chair = await L.whoSees(all, 'Vá para a cadeira'); await L.shot(chair, '3p-cel-cadeira');
  L.ok(team[chair.who] === team[giver.who] && chair !== giver, 'a dupla é do mesmo time');
  await press(giver, 'Começar');
  const { big, word, changed } = board(tv);
  await big.waitFor(); let now = await word();
  L.ok((await giver.getByTestId('palavra').innerText()).trim() === now, 'mestre e TV veem a mesma palavra');
  for (const p of all) if (p !== giver) L.ok(!(await p.locator('body').innerText()).includes(now), `${p.who} não recebe a palavra na tela`);
  L.ok(await chair.getByText('Não vire para a TV!').isVisible(), 'a cadeira sabe o que fazer');
  L.ok(!(await giver.getByText('Outra pista').count()), 'as pistas são livres');

  await press(giver, 'CORRETO'); now = await changed(now);
  const second = now; await press(giver, 'CORRETO'); now = await changed(now);
  await press(giver, 'Desfazer'); L.ok((await changed(now)) === second, 'desfazer traz a palavra de volta'); now = second;
  await press(giver, 'PULAR'); now = await changed(now);
  await giver.getByRole('button', { name: 'PULAR', disabled: true }).waitFor(); L.ok(true, 'acabou o único pule');
  await L.wait(2500); await L.shot(tv, '3p-valendo'); await L.shot(giver, '3p-cel-mestre');
  L.ok(/^1/.test(await tv.getByTestId('acertos').innerText()), 'pular não conta para a meta');
  // Recarregar no meio não perde a vez nem os pontos
  await giver.reload(); await giver.getByRole('button', { name: 'CORRETO' }).waitFor();
  await tv.reload(); await big.waitFor();
  L.ok((await word()) === now && (await giver.getByTestId('palavra').innerText()).trim() === now, 'TV e mestre recarregam no meio da rodada');
  for (let k = 0; k < 4; k++) { await press(giver, 'CORRETO'); if (k < 3) now = await changed(now); }
  await tv.getByText('acertaram 5 de 5').waitFor(); await tv.getByText('pelo tempo que sobrou').waitFor(); await L.wait(900);
  await L.shot(tv, '3p-fim-vez'); await L.shot(giver, '3p-cel-fim-vez');
  const won = (await tv.locator('h2').filter({ hasText: /^\+\d+$/ }).innerText()).slice(1);
  L.ok((await tv.getByTestId(`placar-${team[giver.who]}`).innerText()) === won, 'o time soma a rodada');
  await L.next(tv);

  // Rodada 2: o outro time, até o tempo acabar
  const other = await L.whoSees(all, /^Você dá as pistas$/, 20_000);
  L.ok(team[other.who] !== team[giver.who], 'a vez passa para o outro time');
  await press(other, 'Começar'); await other.getByRole('button', { name: 'CORRETO' }).dblclick(); // dedo nervoso
  await tv.getByText(/acertaram? [12] de 5/).waitFor({ timeout: 50_000 });
  L.ok(!(await tv.getByText('pelo tempo que sobrou').count()), 'sem meta, sem bônus');
  await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await tv.getByTestId('room-code').waitFor(); L.ok((await L.roomCode(tv)) === code, 'terminar volta para a mesma sala');
}

async function individual() {
  const tv = await L.openTV();
  const code = await L.createRoom(tv, '3 Pistas');
  const all = await L.phones(code, 4);
  const extra = await L.bot(code, 'Extra');
  await tv.getByText('5 jogadores: falta 1 para fechar as duplas').waitFor();
  L.ok(await tv.getByRole('button', { name: 'Começar' }).isDisabled(), 'número ímpar não começa');
  extra.close();
  const option = (row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
  await option('Modo', 'Individual'); await option('Palavras', '5'); await option('Cada um joga', '2x');
  await tv.getByRole('button', { name: 'Começar', disabled: false }).waitFor();
  await L.wait(300); await L.shot(tv, '3p-ind-sala');
  await L.start(tv);
  await tv.getByRole('heading', { name: 'Primeiras duplas' }).waitFor(); await L.wait(900);
  await L.shot(tv, '3p-ind-duplas'); await L.shot(all[0], '3p-ind-cel-dupla');
  for (const p of all) await p.getByText('Sua dupla').waitFor();
  L.ok(!(await tv.locator('ol').innerText()).includes('Extra'), 'quem não joga não entra nas duplas');

  const total = {}, gave = {};
  const { big, word, changed } = board(tv);
  for (let turn = 1; turn <= 4; turn++) {
    const giver = await L.whoSees(all, /^Você dá as pistas$/, 20_000), chair = await L.whoSees(all, 'Vá para a cadeira');
    gave[giver.who] = (gave[giver.who] ?? 0) + 1;
    await press(giver, 'Começar'); await big.waitFor(); let now = await word();
    if (turn === 1) { await L.wait(400); await L.shot(tv, '3p-ind-valendo'); await L.shot(all.find((p) => p !== giver && p !== chair), '3p-ind-cel-plateia'); }
    const n = turn === 2 ? 4 : 5; // a 2ª dupla demora mais, para o ranking ter um vencedor
    for (let k = 0; k < n; k++) { await press(giver, 'CORRETO'); if (k < 4) now = await changed(now); }
    if (n === 4) { await L.wait(4000); await press(giver, 'CORRETO'); }
    const title = tv.getByRole('heading', { name: /para cada um/ }); await title.waitFor(); await L.wait(700);
    const points = +(await title.innerText()).match(/\d+/)[0];
    for (const p of [giver, chair]) total[p.who] = (total[p.who] ?? 0) + points;
    for (const p of all) L.ok((await tv.getByTestId(`rank-${p.who}`).locator('span').last().innerText()) === String(total[p.who] ?? 0), `${p.who} no ranking da rodada ${turn}`);
    L.ok((await tv.getByTestId(/^rank-/).count()) === 4, 'só quem joga aparece no ranking');
    if (turn === 1) { await L.shot(tv, '3p-ind-fim-vez'); await L.shot(chair, '3p-ind-cel-fim-vez'); }
    await L.next(tv);
  }
  L.ok(all.every((p) => gave[p.who] === 1), 'cada um deu pistas uma vez');
  await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor(); await L.wait(2600);
  await L.shot(tv, '3p-ind-final');
  const best = Math.max(...Object.values(total));
  for (const p of all) {
    const champ = total[p.who] === best;
    await p.getByText(champ ? 'Você ganhou!' : /º lugar/).first().waitFor();
    L.ok(await p.getByText(`${total[p.who]} pontos`).isVisible(), `total de ${p.who} no celular`);
    if (champ) await L.shot(p, '3p-ind-cel-final');
  }
}

const mode = process.argv[2] ?? 'grupo';
await L.scenario(`3 Pistas ${mode}`, { grupo, individual }[mode]);
