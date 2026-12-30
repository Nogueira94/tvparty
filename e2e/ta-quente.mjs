/** node e2e/ta-quente.mjs individual|grupo */
import * as L from './lib.mjs';

const option = (tv, row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
const slider = (p) => p.getByRole('slider');
const value = async (p) => +(await slider(p).getAttribute('aria-valuenow'));
const giverOf = (all) => L.whoSees(all, 'O que fica bem neste ponto?', 20_000);
const point = async (p) => +(await p.getByTestId('ponto').getAttribute('data-value'));

/** Arrasta com um dedo de verdade até a porcentagem pedida. */
async function drag(p, to) {
  const b = await p.getByTestId('regua').boundingBox(), touch = await p.context().newCDPSession(p);
  const pad = 20, at = (v) => ({ x: b.x + pad + (v / 100) * (b.width - pad * 2), y: b.y + b.height / 2, id: 1 }), from = await value(p);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at(from)] });
  for (let i = 1; i <= 8; i++) { await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at(from + ((to - from) * i) / 8)] }); await L.wait(16); }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const give = async (p, text) => { await p.getByLabel('Sua dica').fill(text); await p.getByRole('button', { name: 'Enviar' }).click(); };

async function individual() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Tá Quente');
  const all = [await L.phone(code, 0), await L.phone(code, 1, { w: 320, h: 568 }), await L.phone(code, 2, { w: 844, h: 390 })];
  await option(tv, 'Tempo para palpitar', '20s'); await L.wait(200); await L.shot(tv, 'tq-sala'); await L.start(tv);
  const total = Object.fromEntries(all.map((p) => [p.who, 0]));
  for (let turn = 1; turn <= 3; turn++) {
    const giver = await giverOf(all), [a, b] = all.filter((p) => p !== giver); await tv.getByText(`Dica ${turn} de 3`).waitFor();
    await tv.getByRole('heading', { name: `${giver.who} dá a dica` }).waitFor(); L.ok(!(await tv.getByTestId('ponto').count()) && !(await a.getByTestId('ponto').count()), 'o ponto é segredo');
    if (turn === 1) {
      const before = await tv.getByTestId('frio').innerText(); await giver.getByRole('button', { name: /Trocar termômetro/ }).click(); await tv.waitForFunction((x) => document.querySelector('[data-testid=frio]').innerText !== x, before);
      L.ok(!(await giver.getByRole('button', { name: /Trocar/ }).count()), 'só uma troca');
      await giver.getByLabel('Sua dica').fill('uns 80'); await giver.getByText('Sem números').waitFor(); L.ok(await giver.getByRole('button', { name: 'Enviar' }).isDisabled(), 'número não passa');
      await L.wait(300); await L.shot(tv, 'tq-dica'); await L.shot(giver, 'tq-cel-dica');
    }
    const target = await point(giver), clue = ['pizza de ontem', 'praia em julho', 'abraço de tia'][turn - 1]; await give(giver, clue);
    for (const p of [tv, a, b]) await p.getByTestId('dica').getByText(clue).waitFor(); await giver.getByText('Cara de paisagem!').waitFor();
    L.ok(await a.getByRole('button', { name: 'Cravar' }).isDisabled(), 'sem mexer, não crava'); await drag(a, target); L.ok(Math.abs((await value(a)) - target) <= 2, `o dedo leva ao lugar: ${await value(a)} e ${target}`);
    for (let k = 0; k < 4 && (await value(a)) !== target; k++) await a.getByRole('button', { name: (await value(a)) < target ? 'Um pouco mais quente' : 'Um pouco mais frio' }).click();
    L.ok((await value(a)) === target, 'as setas acertam o detalhe'); await a.getByRole('button', { name: 'Cravar' }).click(); await tv.getByText('1 de 2 cravou').waitFor();
    const far = target > 50 ? 5 : 95; await drag(b, far);
    if (turn === 1) {
      await a.getByRole('button', { name: 'Mudar de ideia' }).click(); await tv.getByText('0 de 2 cravaram').waitFor(); await a.reload(); await a.getByRole('slider').waitFor(); L.ok((await value(a)) === target, 'recarregar guarda o palpite');
      await L.shot(tv, 'tq-palpite'); await L.shot(a, 'tq-cel-palpite'); await a.getByRole('button', { name: 'Cravar' }).click();
    }
    if (turn === 2) { await slider(b).focus(); const v = await value(b); await b.keyboard.press('ArrowRight'); L.ok((await value(b)) === Math.min(100, v + 1), 'teclado também'); }
    // Na última, o tempo acaba sem cravar: vale onde parou
    if (turn < 3) await b.getByRole('button', { name: 'Cravar' }).click();
    await tv.getByRole('list', { name: 'Palpites' }).waitFor({ timeout: 25_000 }); await tv.getByText('Era aqui!').waitFor({ timeout: 8000 }); L.ok((await point(tv)) === target, 'a TV mostra o ponto certo');
    L.ok(+(await tv.getByTestId(`palpite-${a.who}`).getAttribute('data-value')) === target, 'e o palpite no lugar'); L.ok(Math.abs(+(await tv.getByTestId(`palpite-${b.who}`).getAttribute('data-value')) - far) <= 3, 'quem só arrastou também aparece');
    await tv.getByRole('button', { name: 'Próxima' }).waitFor(); await a.getByText('+300').waitFor(); await a.getByText('Em cima do ponto!').waitFor(); await b.getByText('Passou longe').waitFor(); await giver.getByText('+150').waitFor();
    total[a.who] += 300; total[giver.who] += 150; await L.wait(1700); if (turn === 1) { await L.shot(tv, 'tq-revela'); await L.shot(b, 'tq-cel-longe'); }
    for (const p of all) L.ok(+(await tv.getByTestId(`rank-${p.who}`).getByTestId('total').innerText()) === total[p.who], `placar de ${p.who}`); await L.next(tv);
  }
  await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor(); await tv.getByRole('list', { name: 'Troféus' }).getByText('Na Mosca').waitFor(); await L.wait(3200); await L.shot(tv, 'tq-final');
  for (const p of all) await p.getByText(`${total[p.who]} pontos`).waitFor(); await L.whoSees(all, 'Na Mosca');
}

async function grupo() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Tá Quente'), all = await L.phones(code, 3);
  await option(tv, 'Modo', 'Em grupo'); await tv.getByText('3 jogadores: em grupo, falta mais 1').waitFor(); L.ok(await tv.getByRole('button', { name: 'Começar' }).isDisabled(), 'três não formam times');
  all.push(await L.phone(code, 3), await L.phone(code, 4, { w: 320, h: 568 })); await tv.getByRole('button', { name: 'Começar', disabled: false }).waitFor(); await L.start(tv);
  await tv.getByRole('heading', { name: 'Time do Chope' }).waitFor(); await L.wait(700); const team = {}; for (const p of all) team[p.who] = (await p.locator('h1').innerText()).includes('Chope') ? 0 : 1;
  let before = [0, 0];
  for (let turn = 1; turn <= 2; turn++) {
    const giver = await giverOf(all), target = await point(giver), others = all.filter((p) => p !== giver); await give(giver, 'café da vó');
    for (const p of others) { await p.getByRole('slider').waitFor(); await drag(p, team[p.who] === 0 ? target : target > 50 ? 3 : 97); await p.getByRole('button', { name: 'Cravar' }).click(); }
    await tv.getByRole('button', { name: 'Próxima' }).waitFor({ timeout: 12_000 }); await L.wait(500); const now = [+(await tv.getByTestId('placar-0').innerText()), +(await tv.getByTestId('placar-1').innerText())];
    L.ok(now[0] - before[0] >= 250 && now[1] === 0, `o time que acertou pontua: ${before} e ${now}`); before = now; await L.shot(tv, `tq-grupo-${turn}`); await L.shot(giver, 'tq-cel-grupo-fim'); await L.next(tv);
  }
  await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click(); await tv.getByTestId('room-code').waitFor();
}

const mode = process.argv[2] ?? 'individual';
await L.scenario(`Tá Quente, Tá Frio ${mode}`, { individual, grupo }[mode]);
