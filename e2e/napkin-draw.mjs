/** node e2e/napkin-draw.mjs individual|group */
import * as L from './lib.mjs';

const pixels = (page, id) => page.getByTestId(id).evaluate((c) => [...new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)]);
const inked = (list) => list.filter(Boolean).length;
const send = async (p, text) => { await p.getByLabel('Seu palpite').fill(text); await p.getByRole('button', { name: 'Enviar' }).click(); };
const option = (tv, row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
const tool = (p, name) => p.getByRole('button', { name }).click();
const pen = (p, name) => p.getByRole('radio', { name }).click();

/** Draws on the paper with a finger; points from 0 to 1. */
async function stroke(p, points) {
  const b = await p.getByTestId('sheet').boundingBox();
  const at = ([x, y]) => [b.x + x * b.width, b.y + y * b.height];
  await p.mouse.move(...at(points[0])); await p.mouse.down();
  for (const q of points.slice(1)) await p.mouse.move(...at(q), { steps: 6 });
  await p.mouse.up();
}
const ring = (cx, cy, r, n = 18) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);

/** A cat, more or less. */
async function cat(p) {
  await pen(p, 'Laranja'); await tool(p, 'Ponta grossa'); await stroke(p, ring(0.5, 0.5, 0.2)); await stroke(p, ring(0.5, 0.5, 0.1));
  await pen(p, 'Preto'); await tool(p, 'Ponta média');
  await stroke(p, ring(0.5, 0.5, 0.25)); await stroke(p, [[0.29, 0.37], [0.27, 0.17], [0.42, 0.26]]); await stroke(p, [[0.58, 0.26], [0.73, 0.17], [0.71, 0.37]]);
  await stroke(p, [[0.42, 0.45], [0.42, 0.5]]); await stroke(p, [[0.58, 0.45], [0.58, 0.5]]); await stroke(p, [[0.44, 0.6], [0.5, 0.64], [0.56, 0.6]]);
  await tool(p, 'Ponta fina'); for (const s of [-1, 1]) for (const y of [0.54, 0.58]) await stroke(p, [[0.5 + s * 0.12, y], [0.5 + s * 0.36, y - 0.03 + (y - 0.54) * 2]]);
}

async function arrives(tv, drawer, what) {
  let a, b;
  for (let i = 0; i < 40; i++) { [a, b] = [await pixels(drawer, 'sheet'), await pixels(tv, 'drawing')]; if (a.every((v, k) => v === b[k])) break; await L.wait(50); }
  L.ok(a.every((v, k) => v === b[k]), `${what}: TV differs from the phone (${inked(a)} and ${inked(b)} painted pixels)`);
  return a;
}
const drawerOf = (all) => L.whoSees(all, 'O que você desenha?', 20_000);
const choose = async (drawer, i = 0) => {
  await drawer.locator('button:has(span + span)').nth(i).click();
  await drawer.getByTestId('sheet').waitFor();
  return (await drawer.getByTestId('word').innerText()).trim();
};

async function individual() {
  const tv = await L.openTV();
  const code = await L.createRoom(tv, 'Guardanapo');
  const all = await L.phones(code, 4);
  await option(tv, 'Tempo', '60s');
  await tv.getByRole('button', { name: 'Próxima categoria' }).click(); await tv.getByRole('group', { name: 'Categoria' }).getByText('Animais').waitFor();
  L.ok(await tv.getByText(/cerca de 4 min/).count(), 'the duration follows the options');
  await L.wait(300); await L.shot(tv, 'nap-lobby'); await L.start(tv);

  // Turn 1: everything the sheet can do
  const d = await drawerOf(all), others = all.filter((p) => p !== d);
  await L.wait(900); await L.shot(tv, 'nap-choosing'); await L.shot(d, 'nap-phone-choosing');
  const word = await choose(d, 1);
  await tv.getByTestId('letters').waitFor();
  L.ok((await tv.getByTestId('letters').getAttribute('data-mask')) === word.replace(/[\p{L}\p{N}]/gu, '_'), 'the TV only shows the dashes');
  L.ok((await tv.getByTestId('category').innerText()) === 'Animais', 'the TV shows the category');
  for (const p of [tv, ...others]) L.ok(!(await p.locator('body').innerText()).includes(word), `${p.who ?? 'TV'} is not told the word`);
  await cat(d);
  const drawn = await arrives(tv, d, 'whole drawing');
  L.ok(inked(drawn) > 3000, `the drawing has ${inked(drawn)} pixels`);
  await stroke(d, [[0.1, 0.9], [0.9, 0.9]]); L.ok(inked(await arrives(tv, d, 'one more stroke')) > inked(drawn), 'a new stroke shows up');
  await tool(d, 'Desfazer'); L.ok((await arrives(tv, d, 'undo')).every((v, i) => v === drawn[i]), 'undo restores the drawing');
  await tool(d, 'Limpar tudo'); L.ok(inked(await arrives(tv, d, 'clear')) === 0, 'clear leaves it blank');
  await tool(d, 'Desfazer'); L.ok((await arrives(tv, d, 'undo the clear')).every((v, i) => v === drawn[i]), 'and it can be undone');
  await tool(d, 'Borracha'); await tool(d, 'Ponta grossa'); await stroke(d, [[0.1, 0.55], [0.35, 0.55]]);
  L.ok(inked(await arrives(tv, d, 'eraser')) < inked(drawn), 'the eraser erases'); await tool(d, 'Desfazer');
  // A real finger: the TV follows before it is lifted, the page does not scroll and a second finger does no harm
  const touch = await d.context().newCDPSession(d), box = await d.getByTestId('sheet').boundingBox();
  const finger = (type, ...at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x: box.x + x * box.width, y: box.y + y * box.height, id })) });
  await pen(d, 'Verde'); await tool(d, 'Ponta média'); await finger('touchStart', [0.05, 0.75]);
  for (let i = 1; i <= 10; i++) { await finger('touchMove', [0.05 + i * 0.01, 0.75 + i * 0.015]); await L.wait(16); }
  const live = await arrives(tv, d, 'stroke with the finger still down'); L.ok(inked(live) > inked(drawn), 'shows up live');
  await finger('touchStart', [0.15, 0.9], [0.8, 0.2]); await finger('touchMove', [0.15, 0.9], [0.95, 0.35]); await L.wait(150);
  L.ok((await arrives(tv, d, 'second finger')).every((v, i) => v === live[i]), 'the second finger does not draw'); await finger('touchEnd');
  await tool(d, 'Desfazer'); L.ok((await arrives(tv, d, 'a single stroke')).every((v, i) => v === drawn[i]), 'the whole gesture is a single stroke');
  // Nobody loses the drawing by reloading or going offline
  await tv.reload(); await tv.getByTestId('drawing').waitFor(); await arrives(tv, d, 'TV reloaded');
  await d.reload(); await d.getByTestId('sheet').waitFor(); L.ok((await arrives(tv, d, 'phone reloaded')).every((v, i) => v === drawn[i]), 'the whole paper comes back');
  await d.context().setOffline(true); await pen(d, 'Azul'); await stroke(d, [[0.08, 0.08], [0.3, 0.1]]); await L.wait(300); await d.context().setOffline(false);
  await stroke(d, [[0.7, 0.92], [0.9, 0.95]]); await L.wait(400); await arrives(tv, d, 'stroke made offline');
  // Guesses
  await send(others[0], 'dinossauro voador'); await others[0].getByText('Não é “dinossauro voador”').waitFor(); await tv.getByText('dinossauro voador').waitFor();
  const near = word.length > 4 ? word.slice(0, -1) + (word.endsWith('x') ? 'z' : 'x') : null;
  if (near) { await send(others[1], near); await others[1].getByText(/Quase!/).waitFor(); await L.wait(300); L.ok(!(await tv.getByText(near).count()), 'a close guess stays off the TV'); }
  await L.shot(others[1], 'nap-phone-guess');
  await send(others[1], word.toUpperCase()); await others[1].getByText('Você acertou!').waitFor(); await tv.getByText('1 de 3 acertaram').waitFor();
  await L.wait(400); await L.shot(tv, 'nap-drawing'); await L.shot(d, 'nap-phone-drawing'); await L.shot(others[1], 'nap-phone-correct');
  await send(others[2], word); await tv.getByText('2 de 3 acertaram').waitFor();
  await send(others[0], `o ${word}`); await tv.getByTestId('word').waitFor(); L.ok((await tv.getByTestId('word').innerText()) === word, 'the TV reveals the word');
  await tv.getByText('Todo mundo acertou').waitFor(); await L.wait(700); await L.shot(tv, 'nap-end'); await L.shot(d, 'nap-phone-end');
  const total = {}; const tally = async () => { for (const p of all) total[p.who] = +(await tv.getByTestId(`rank-${p.who}`).getByTestId('total').innerText()); };
  await tally(); L.ok([others[1], others[2], others[0]].map((p) => total[p.who]).join() === '300,250,220' && total[d.who] >= 120, `points by order: ${JSON.stringify(total)}`);

  // The other turns, quickly, to the end
  for (let turn = 2; turn <= 4; turn++) {
    await L.next(tv); await tv.getByText(`Desenho ${turn} de 4`).waitFor();
    const who = await drawerOf(all), w = await choose(who);
    L.ok(inked(await pixels(who, 'sheet')) === 0 && inked(await pixels(tv, 'drawing')) === 0, 'a new napkin every turn');
    if (turn < 4) { await stroke(who, ring(0.5, 0.5, 0.1 * turn)); await arrives(tv, who, `turn ${turn}`); }
    for (const p of all) if (p !== who) { await send(p, w); await p.getByText('Você acertou!').or(p.getByText(/^\+\d+$/)).first().waitFor(); }
    await tv.getByTestId('word').waitFor(); await tally();
  }
  await L.next(tv); await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor(); await L.wait(2600); await L.shot(tv, 'nap-final');
  const best = Math.max(...Object.values(total));
  for (const p of all) { await p.getByText(`${total[p.who]} pontos`).waitFor(); if (total[p.who] === best) await p.getByText('Você ganhou!').waitFor(); }
  await tv.getByRole('button', { name: 'Ver desenhos' }).click(); await tv.getByRole('dialog', { name: 'Galeria' }).waitFor(); await L.wait(1100);
  L.ok((await tv.getByRole('dialog').getByRole('img', { name: /, por / }).count()) === 3, 'the gallery has the three drawings'); await L.shot(tv, 'nap-gallery');
  await tv.keyboard.press('Escape'); await tv.getByRole('dialog').waitFor({ state: 'detached' }); L.ok(await tv.getByRole('button', { name: 'Jogar de novo' }).isVisible(), 'Back only closes the gallery');
  await tv.getByRole('button', { name: 'Jogar de novo' }).click(); await tv.getByTestId('room-code').waitFor(); L.ok((await L.roomCode(tv)) === code, 'same room');
}

async function group() {
  const tv = await L.openTV();
  const code = await L.createRoom(tv, 'Guardanapo');
  const all = await L.phones(code, 3);
  await option(tv, 'Modo', 'Em grupo'); await tv.getByText('3 jogadores: em grupo, falta mais 1').waitFor();
  L.ok(await tv.getByRole('button', { name: 'Começar' }).isDisabled(), 'three cannot form teams');
  all.push(await L.phone(code, 3), await L.phone(code, 4, { w: 320, h: 568 }));
  await tv.getByRole('button', { name: 'Começar', disabled: false }).waitFor(); await L.start(tv);
  await tv.getByRole('heading', { name: 'Time do Chope' }).waitFor(); await L.wait(900); await L.shot(tv, 'nap-teams');
  const team = {}; for (const p of all) team[p.who] = (await p.locator('h1').innerText()).includes('Chope') ? 0 : 1;
  const score = async () => [+(await tv.getByTestId('score-0').innerText()), +(await tv.getByTestId('score-1').innerText())];
  let before = [0, 0], turnTeam = null;
  for (let turn = 1; turn <= 2; turn++) {
    const d = await drawerOf(all); L.ok(team[d.who] !== turnTeam, 'the teams take turns'); turnTeam = team[d.who];
    const w = await choose(d, 2); await cat(d); await arrives(tv, d, `turn ${turn}`);
    const others = all.filter((p) => p !== d);
    for (const p of others.slice(0, -1)) { await send(p, w); await p.getByText('Você acertou!').waitFor(); }
    await L.wait(300); await L.shot(tv, `nap-group-${turn}`); await send(others.at(-1), w);
    await tv.getByText(/melhor(es)? palpites? de cada time/).waitFor(); await L.wait(500);
    const now = await score(), gain = await Promise.all([0, 1].map(async (t) => +(await tv.getByRole('region', { name: t ? 'Time do Petisco' : 'Time do Chope' }).innerText()).match(/\+(\d+) neste/)[1]));
    L.ok(now[0] === before[0] + gain[0] && now[1] === before[1] + gain[1], `the score adds up: ${before} + ${gain} = ${now}`); L.ok(gain[turnTeam] > 0 && gain[1 - turnTeam] > 0, 'both teams score');
    before = now; if (turn === 1) { await L.shot(tv, 'nap-group-end'); await L.shot(d, 'nap-phone-group-end'); }
    await L.next(tv);
  }
  await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click(); await tv.getByTestId('room-code').waitFor();
}

const mode = process.argv[2] ?? 'individual';
await L.scenario(`Napkin Draw ${mode}`, { individual, group }[mode]);
