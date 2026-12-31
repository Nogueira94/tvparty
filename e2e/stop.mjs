/** node e2e/stop.mjs match|judging|final */
import * as L from './lib.mjs';

const option = (tv, row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
const field = (p) => p.getByLabel('Sua resposta');
// When the last one sends, the answers may already be there
const send = async (p, text) => { await field(p).fill(text); await p.getByRole('button', { name: 'Pronto' }).click(); await p.getByTestId('sent').or(p.getByRole('button', { name: 'PRÓXIMO' })).first().waitFor(); };
const card = (tv, text) => tv.getByTestId(`card-${text}`);
const total = async (tv, who) => +(await tv.getByTestId(`rank-${who}`).getByTestId('total').innerText());

/** The letter of the round, once the TV stops spinning. */
async function letterOf(tv, all) {
  await all[0].getByText(/^Escreva com a letra/).waitFor({ timeout: 15_000 });
  const letter = (await all[0].getByTestId('letter').innerText()).trim(); L.ok(/^[A-Z]$/.test(letter), `a letter: ${letter}`);
  await tv.waitForFunction((x) => document.querySelector('[data-testid=letter]')?.textContent.trim() === x, letter);
  return letter;
}
const onwards = async (tv, all) => { for (const p of all) await p.getByRole('button', { name: 'PRÓXIMO' }).click(); await tv.getByRole('button', { name: 'Próxima' }).waitFor(); await L.wait(1800); };
async function open(count, sizes = []) {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Stop'), all = [];
  for (let i = 0; i < count; i++) all.push(await L.phone(code, i, sizes[i]));
  await option(tv, 'Rodadas', '6'); await option(tv, 'Tempo para responder', '20s'); return { tv, code, all };
}

async function match() {
  const { tv, all } = await open(3, [{}, { w: 320, h: 568 }, { w: 844, h: 390 }]), [a, b, c] = all;
  const minutes = async () => +(/cerca de (\d+) min/.exec(await tv.locator('body').innerText())?.[1]), short = await minutes(); await option(tv, 'Rodadas', '24'); await L.wait(250); L.ok((await minutes()) > short, 'more rounds take longer'); await option(tv, 'Rodadas', '6'); await L.wait(250); await L.shot(tv, 'st-lobby');
  await L.start(tv);

  // While the letter spins: the keyboard may be open, but nothing can be sent
  await a.getByText('Toque no campo e prepare os dedos').waitFor(); await field(a).fill('zzz'); L.ok(await a.getByRole('button', { name: 'Pronto' }).isDisabled() && (await a.getByTestId('letter').innerText()).trim() === '?', 'nobody knows the letter yet'); await L.shot(a, 'st-phone-spin');
  let X = await letterOf(tv, all); L.ok((await field(a).inputValue()) === '', 'what was typed before is gone');
  const other = X === 'Z' ? 'A' : 'Z'; await field(a).fill(`${other}osé`); await a.getByText(`Tem que começar com ${X}`).waitFor(); L.ok(await a.getByRole('button', { name: 'Pronto' }).isDisabled(), 'another letter is refused');
  await send(a, `${X}osé`); await tv.getByText('1 de 3 terminou').waitFor(); await field(b).fill(`${X.toLowerCase()}oze`); await L.shot(tv, 'st-writing'); await L.shot(b, 'st-phone-writing'); await field(b).press('Enter'); await b.getByTestId('sent').waitFor(); await tv.getByText('2 de 3 terminaram').waitFor();
  for (const p of [tv, c]) L.ok(!new RegExp(`${X}os`, 'i').test(await p.locator('body').innerText()), 'nobody sees an answer before time');
  await a.reload(); await a.getByTestId('sent').getByText(`${X}osé`).waitFor(); await a.getByRole('button', { name: 'Mudar resposta' }).click(); await tv.getByText('1 de 3 terminou').waitFor(); L.ok((await field(a).inputValue()) === `${X}osé`, 'still there to change'); await a.getByRole('button', { name: 'Pronto' }).click();
  await send(c, `${X}ibirapitanga`); await tv.getByText('STOP!').first().waitFor();
  await card(tv, `${X}osé`).getByText('Ana e Rui').waitFor(); L.ok((await card(tv, `${X}osé`).getByTestId('points').innerText()) === '+5' && (await card(tv, `${X}ibirapitanga`).getByTestId('points').innerText()) === '+10', 'the same answer is worth half');
  await a.getByText('Igual a Rui').waitFor(); await c.getByText('Só você pensou nisso').waitFor(); await L.wait(900); await L.shot(tv, 'st-review'); await L.shot(b, 'st-phone-review');
  await onwards(tv, all); await a.getByText('+5', { exact: true }).waitFor(); await c.getByText('Só você pensou em').waitFor(); for (const [p, n] of [[a, 5], [b, 5], [c, 10]]) L.ok((await total(tv, p.who)) === n, `score of ${p.who}`); await L.shot(tv, 'st-results'); await L.next(tv);

  // Nobody presses anything: what is on the screen when the time ends counts, a wrong letter does not
  X = await letterOf(tv, all); await field(a).pressSequentially(`${X}unda`); await field(b).fill(`${X === 'Z' ? 'A' : 'Z'}ebu`); await L.wait(1500); L.ok(!(await tv.getByText(/terminou|terminaram/).innerText()).startsWith('1'), 'nobody is done'); await L.wait(14_000);
  await field(a).pressSequentially(' do fim'); await card(tv, `${X}unda do fim`).waitFor({ timeout: 12_000 }); await tv.getByText('Deu branco:').waitFor(); await tv.getByText('Dava para ser').waitFor(); await b.getByText('Fica para a próxima').waitFor(); await L.wait(1000); await L.shot(tv, 'st-blank');
  await onwards(tv, all); await b.getByText('Deu branco').waitFor(); L.ok((await total(tv, 'Ana')) === 15 && (await total(tv, 'Rui')) === 5, 'a blank is worth nothing'); await L.next(tv);

  // Passing, and leaving in the middle
  await letterOf(tv, all); for (const p of all) { await p.getByRole('button', { name: 'Passo' }).click(); if (p !== c) await p.getByText('Passou esta').waitFor(); } await tv.getByText('Deu branco em todo mundo').waitFor(); await a.getByText('Deu branco em todo mundo').waitFor(); await tv.getByRole('button', { name: 'Próxima' }).waitFor({ timeout: 9000 }); await L.next(tv);
  await a.getByText('Toque no campo').or(a.getByText('Escreva com a letra')).waitFor(); await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click(); await tv.getByTestId('room-code').waitFor();
}

async function judging() {
  const { tv, all } = await open(4, [{}, { w: 320, h: 568 }, {}, { w: 844, h: 390 }]), [a, b, c, d] = all; await L.start(tv);
  let X = await letterOf(tv, all); for (const [p, w] of [[a, 'osé'], [b, 'ibirapitanga'], [c, 'xpto'], [d, 'undufado']]) await send(p, X + w);
  await card(tv, `${X}xpto`).waitFor(); await b.getByRole('button', { name: 'PRÓXIMO' }).click(); await b.getByText('Tudo certo! Faltam 3').waitFor();

  // One presses, everybody knows
  const troll = (p) => p.getByRole('button', { name: /^TROLLOU/ }), innocent = (p) => p.getByRole('button', { name: 'NÃO TROLLOU' }); await troll(a).click(); await tv.getByText('Ana gritou TROLLOU!').waitFor(); for (const p of [b, c, d]) await p.getByText('Ana gritou TROLLOU!').waitFor();
  L.ok(await a.getByRole('button', { name: 'Julgar' }).isDisabled(), 'somebody has to be chosen'); const pick = (p, w) => p.getByRole('button', { name: new RegExp(`^${X}${w}`) }).click();
  await pick(a, 'osé'); await pick(a, 'xpto'); await pick(a, 'undufado'); await pick(a, 'osé'); await a.getByRole('button', { name: 'Julgar (2)' }).waitFor(); await tv.waitForFunction((x) => document.querySelector(`[data-testid="card-${x}"]`)?.dataset.picked === 'true', `${X}xpto`);
  await c.getByText('A sua resposta está na mira').waitFor(); L.ok(!(await b.getByText('na mira').count()), 'only whoever is accused'); await L.shot(tv, 'st-accusing'); await L.shot(a, 'st-phone-accusing'); await a.getByRole('button', { name: 'Julgar (2)' }).click();

  // One by one, on every phone
  await tv.getByTestId('judged').getByText(`${X}xpto`).waitFor(); await tv.getByText('acusação 1 de 2').waitFor(); await tv.getByText('3 votos condenam').waitFor(); await c.getByText('É a sua. Vai confessar?').waitFor(); await d.reload(); await d.getByTestId('judged').getByText(`${X}xpto`).waitFor(); await tv.getByText('3 votos condenam').waitFor();
  await troll(a).click(); await innocent(b).click(); await b.getByText('Voto feito. Faltam 2').waitFor(); await troll(b).click(); await innocent(c).click(); await tv.getByRole('img', { name: '3 de 4 votaram' }).waitFor(); await L.shot(tv, 'st-voting'); await L.shot(d, 'st-phone-voting'); await troll(d).click();
  await tv.getByTestId('stamp').getByText('TROLLOU!').waitFor(); await tv.getByText('A mesa condenou: zero pontos').waitFor(); await c.getByText('Você ficou sem os pontos.').waitFor(); await L.wait(500); await L.shot(tv, 'st-guilty');
  await tv.getByTestId('judged').getByText(`${X}undufado`).waitFor({ timeout: 9000 }); await tv.getByText('acusação 2 de 2').waitFor(); await troll(a).click(); await troll(b).click(); await innocent(c).click(); await innocent(d).click();
  await tv.getByTestId('stamp').getByText('Não trollou!').waitFor(); await d.getByText('Seus pontos estão salvos.').waitFor(); await L.wait(500); await L.shot(tv, 'st-absolved');
  await tv.getByRole('button', { name: 'Próxima' }).waitFor({ timeout: 9000 }); await c.getByText('Trollou e dançou').waitFor(); await L.wait(1800); await L.shot(tv, 'st-judged'); for (const [p, n] of [[a, 10], [b, 10], [c, 0], [d, 10]]) L.ok((await total(tv, p.who)) === n, `score of ${p.who}`); L.ok((await card(tv, `${X}xpto`).getAttribute('data-guilty')) === 'true', 'marked for all to see'); await L.next(tv);

  // Just a scare
  X = await letterOf(tv, all); for (const [p, w] of [[a, 'osé'], [b, 'ibirapitanga'], [c, 'xpto'], [d, 'undufado']]) await send(p, X + w);
  await troll(b).click(); await tv.getByText('Rui gritou TROLLOU!').waitFor(); await b.getByRole('button', { name: 'Deixa pra lá' }).click(); await b.getByText('Você já teve a sua chance').waitFor(); L.ok(await troll(a).isVisible(), 'the others still can'); await onwards(tv, all); for (const [p, n] of [[a, 20], [b, 20], [c, 10], [d, 20]]) L.ok((await total(tv, p.who)) === n, `score of ${p.who}`);
}

/** To the end with just two people, one of them with nothing to say. */
async function final() {
  const { tv, all } = await open(2), [a, b] = all; await L.start(tv);
  for (let round = 1; round <= 6; round++) {
    const X = await letterOf(tv, all); await tv.getByText(`Rodada ${round} de 6`).waitFor(); await send(a, `${X}osé`); if (round === 1) await send(b, `${X}ibirapitanga`); else await b.getByRole('button', { name: 'Passo' }).click();
    if (round === 1) { await a.getByRole('button', { name: /^TROLLOU/ }).click(); await a.getByRole('button', { name: new RegExp(`^${X}ibira`) }).click(); await a.getByRole('button', { name: 'Julgar (1)' }).click(); await tv.getByText('2 votos condenam').waitFor(); for (const p of all) await p.getByRole('button', { name: /^TROLLOU/ }).click(); await tv.getByRole('button', { name: 'Próxima' }).waitFor({ timeout: 9000 }); } else await onwards(tv, all);
    await L.next(tv);
  }
  await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor(); const cups = tv.getByRole('list', { name: 'Troféus' }); for (const x of ['Fora da Caixa', 'Troll da Noite', 'Dedo-Duro']) await cups.getByText(x).waitFor(); await L.wait(3200); await L.shot(tv, 'st-final');
  await a.getByText('60 pontos').waitFor(); await b.getByText('Troll da Noite').waitFor(); await L.shot(b, 'st-phone-final'); await tv.getByRole('button', { name: 'Jogar de novo' }).click(); await a.getByText('Toque no campo e prepare os dedos').or(a.getByText('Você está no balcão')).waitFor();
}

const mode = process.argv[2] ?? 'match';
await L.scenario(`Stop ${mode}`, { match, judging, final }[mode]);
