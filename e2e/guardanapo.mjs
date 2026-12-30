/** node e2e/guardanapo.mjs individual|grupo */
import * as L from './lib.mjs';

const pixels = (page, id) => page.getByTestId(id).evaluate((c) => [...new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)]);
const inked = (list) => list.filter(Boolean).length;
const send = async (p, text) => { await p.getByLabel('Seu palpite').fill(text); await p.getByRole('button', { name: 'Enviar' }).click(); };
const option = (tv, row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
const tool = (p, name) => p.getByRole('button', { name }).click();
const pen = (p, name) => p.getByRole('radio', { name }).click();

/** Risca o papel com o dedo; pontos de 0 a 1. */
async function stroke(p, points) {
  const b = await p.getByTestId('folha').boundingBox();
  const at = ([x, y]) => [b.x + x * b.width, b.y + y * b.height];
  await p.mouse.move(...at(points[0])); await p.mouse.down();
  for (const q of points.slice(1)) await p.mouse.move(...at(q), { steps: 6 });
  await p.mouse.up();
}
const ring = (cx, cy, r, n = 18) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);

/** Um gato, mais ou menos. */
async function cat(p) {
  await pen(p, 'Laranja'); await tool(p, 'Ponta grossa'); await stroke(p, ring(0.5, 0.5, 0.2)); await stroke(p, ring(0.5, 0.5, 0.1));
  await pen(p, 'Preto'); await tool(p, 'Ponta média');
  await stroke(p, ring(0.5, 0.5, 0.25)); await stroke(p, [[0.29, 0.37], [0.27, 0.17], [0.42, 0.26]]); await stroke(p, [[0.58, 0.26], [0.73, 0.17], [0.71, 0.37]]);
  await stroke(p, [[0.42, 0.45], [0.42, 0.5]]); await stroke(p, [[0.58, 0.45], [0.58, 0.5]]); await stroke(p, [[0.44, 0.6], [0.5, 0.64], [0.56, 0.6]]);
  await tool(p, 'Ponta fina'); for (const s of [-1, 1]) for (const y of [0.54, 0.58]) await stroke(p, [[0.5 + s * 0.12, y], [0.5 + s * 0.36, y - 0.03 + (y - 0.54) * 2]]);
}

async function arrives(tv, drawer, what) {
  let a, b;
  for (let i = 0; i < 40; i++) { [a, b] = [await pixels(drawer, 'folha'), await pixels(tv, 'desenho')]; if (a.every((v, k) => v === b[k])) break; await L.wait(50); }
  L.ok(a.every((v, k) => v === b[k]), `${what}: TV diferente do celular (${inked(a)} e ${inked(b)} pontos pintados)`);
  return a;
}
const drawerOf = (all) => L.whoSees(all, 'O que você desenha?', 20_000);
const choose = async (drawer, i = 0) => {
  await drawer.locator('button:has(span + span)').nth(i).click();
  await drawer.getByTestId('folha').waitFor();
  return (await drawer.getByTestId('palavra').innerText()).trim();
};

async function individual() {
  const tv = await L.openTV();
  const code = await L.createRoom(tv, 'Guardanapo');
  const all = await L.phones(code, 4);
  await option(tv, 'Tempo', '60s');
  await tv.getByRole('button', { name: 'Próxima categoria' }).click(); await tv.getByRole('group', { name: 'Categoria' }).getByText('Animais').waitFor();
  L.ok(await tv.getByText(/cerca de 4 min/).count(), 'a duração acompanha as opções');
  await L.wait(300); await L.shot(tv, 'nap-sala'); await L.start(tv);

  // Rodada 1: tudo o que a folha faz
  const d = await drawerOf(all), others = all.filter((p) => p !== d);
  await L.wait(900); await L.shot(tv, 'nap-escolha'); await L.shot(d, 'nap-cel-escolha');
  const word = await choose(d, 1);
  await tv.getByTestId('letras').waitFor();
  L.ok((await tv.getByTestId('letras').getAttribute('data-mask')) === word.replace(/[\p{L}\p{N}]/gu, '_'), 'a TV só mostra os tracinhos');
  L.ok((await tv.getByTestId('categoria').innerText()) === 'Animais', 'a TV mostra a categoria');
  for (const p of [tv, ...others]) L.ok(!(await p.locator('body').innerText()).includes(word), `${p.who ?? 'TV'} não recebe a palavra`);
  await cat(d);
  const drawn = await arrives(tv, d, 'desenho inteiro');
  L.ok(inked(drawn) > 3000, `o desenho tem ${inked(drawn)} pontos`);
  await stroke(d, [[0.1, 0.9], [0.9, 0.9]]); await L.ok(inked(await arrives(tv, d, 'mais um traço')) > inked(drawn), 'traço novo aparece');
  await tool(d, 'Desfazer'); L.ok((await arrives(tv, d, 'desfazer')).every((v, i) => v === drawn[i]), 'desfazer volta ao que era');
  await tool(d, 'Limpar tudo'); L.ok(inked(await arrives(tv, d, 'limpar')) === 0, 'limpar deixa em branco');
  await tool(d, 'Desfazer'); L.ok((await arrives(tv, d, 'desfazer o limpar')).every((v, i) => v === drawn[i]), 'e dá para voltar atrás');
  await tool(d, 'Borracha'); await tool(d, 'Ponta grossa'); await stroke(d, [[0.1, 0.55], [0.35, 0.55]]);
  L.ok(inked(await arrives(tv, d, 'borracha')) < inked(drawn), 'a borracha apaga'); await tool(d, 'Desfazer');
  // Dedo de verdade: a TV acompanha antes de ele sair da tela, a página não rola e o segundo dedo não atrapalha
  const touch = await d.context().newCDPSession(d), box = await d.getByTestId('folha').boundingBox();
  const finger = (type, ...at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x: box.x + x * box.width, y: box.y + y * box.height, id })) });
  await pen(d, 'Verde'); await tool(d, 'Ponta média'); await finger('touchStart', [0.05, 0.75]);
  for (let i = 1; i <= 10; i++) { await finger('touchMove', [0.05 + i * 0.01, 0.75 + i * 0.015]); await L.wait(16); }
  const live = await arrives(tv, d, 'traço com o dedo ainda na tela'); L.ok(inked(live) > inked(drawn), 'aparece ao vivo');
  await finger('touchStart', [0.15, 0.9], [0.8, 0.2]); await finger('touchMove', [0.15, 0.9], [0.95, 0.35]); await L.wait(150);
  L.ok((await arrives(tv, d, 'segundo dedo')).every((v, i) => v === live[i]), 'o segundo dedo não risca'); await finger('touchEnd');
  await tool(d, 'Desfazer'); L.ok((await arrives(tv, d, 'um traço só')).every((v, i) => v === drawn[i]), 'o dedo inteiro é um traço só');
  // Ninguém perde o desenho ao recarregar ou ficar sem rede
  await tv.reload(); await tv.getByTestId('desenho').waitFor(); await arrives(tv, d, 'TV recarregada');
  await d.reload(); await d.getByTestId('folha').waitFor(); L.ok((await arrives(tv, d, 'celular recarregado')).every((v, i) => v === drawn[i]), 'o papel volta inteiro');
  await d.context().setOffline(true); await pen(d, 'Azul'); await stroke(d, [[0.08, 0.08], [0.3, 0.1]]); await L.wait(300); await d.context().setOffline(false);
  await stroke(d, [[0.7, 0.92], [0.9, 0.95]]); await L.wait(400); await arrives(tv, d, 'traço feito sem rede');
  // Palpites
  await send(others[0], 'dinossauro voador'); await others[0].getByText('Não é “dinossauro voador”').waitFor(); await tv.getByText('dinossauro voador').waitFor();
  const near = word.length > 4 ? word.slice(0, -1) + (word.endsWith('x') ? 'z' : 'x') : null;
  if (near) { await send(others[1], near); await others[1].getByText(/Quase!/).waitFor(); await L.wait(300); L.ok(!(await tv.getByText(near).count()), 'o quase não aparece na TV'); }
  await L.shot(others[1], 'nap-cel-palpite');
  await send(others[1], word.toUpperCase()); await others[1].getByText('Você acertou!').waitFor(); await tv.getByText('1 de 3 acertaram').waitFor();
  await L.wait(400); await L.shot(tv, 'nap-desenho'); await L.shot(d, 'nap-cel-desenho'); await L.shot(others[1], 'nap-cel-acertou');
  await send(others[2], word); await tv.getByText('2 de 3 acertaram').waitFor();
  await send(others[0], `o ${word}`); await tv.getByTestId('palavra').waitFor(); L.ok((await tv.getByTestId('palavra').innerText()) === word, 'a TV revela a palavra');
  await tv.getByText('Todo mundo acertou').waitFor(); await L.wait(700); await L.shot(tv, 'nap-fim'); await L.shot(d, 'nap-cel-fim');
  const total = {}; const tally = async () => { for (const p of all) total[p.who] = +(await tv.getByTestId(`rank-${p.who}`).getByTestId('total').innerText()); };
  await tally(); L.ok([others[1], others[2], others[0]].map((p) => total[p.who]).join() === '300,250,220' && total[d.who] >= 120, `pontos por ordem: ${JSON.stringify(total)}`);

  // As outras rodadas, rápidas, até o fim
  for (let turn = 2; turn <= 4; turn++) {
    await L.next(tv); await tv.getByText(`Desenho ${turn} de 4`).waitFor();
    const who = await drawerOf(all), w = await choose(who);
    L.ok(inked(await pixels(who, 'folha')) === 0 && inked(await pixels(tv, 'desenho')) === 0, 'guardanapo novo a cada rodada');
    if (turn < 4) { await stroke(who, ring(0.5, 0.5, 0.1 * turn)); await arrives(tv, who, `rodada ${turn}`); }
    for (const p of all) if (p !== who) { await send(p, w); await p.getByText('Você acertou!').or(p.getByText(/^\+\d+$/)).first().waitFor(); }
    await tv.getByTestId('palavra').waitFor(); await tally();
  }
  await L.next(tv); await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor(); await L.wait(2600); await L.shot(tv, 'nap-final');
  const best = Math.max(...Object.values(total));
  for (const p of all) { await p.getByText(`${total[p.who]} pontos`).waitFor(); if (total[p.who] === best) await p.getByText('Você ganhou!').waitFor(); }
  await tv.getByRole('button', { name: 'Ver desenhos' }).click(); await tv.getByRole('dialog', { name: 'Galeria' }).waitFor(); await L.wait(1100);
  L.ok((await tv.getByRole('dialog').getByRole('img', { name: /, por / }).count()) === 3, 'a galeria tem os três desenhos'); await L.shot(tv, 'nap-galeria');
  await tv.keyboard.press('Escape'); await tv.getByRole('dialog').waitFor({ state: 'detached' }); L.ok(await tv.getByRole('button', { name: 'Jogar de novo' }).isVisible(), 'Voltar só fecha a galeria');
  await tv.getByRole('button', { name: 'Jogar de novo' }).click(); await tv.getByTestId('room-code').waitFor(); L.ok((await L.roomCode(tv)) === code, 'mesma sala');
}

async function grupo() {
  const tv = await L.openTV();
  const code = await L.createRoom(tv, 'Guardanapo');
  const all = await L.phones(code, 3);
  await option(tv, 'Modo', 'Em grupo'); await tv.getByText('3 jogadores: em grupo, falta mais 1').waitFor();
  L.ok(await tv.getByRole('button', { name: 'Começar' }).isDisabled(), 'três não formam times');
  all.push(await L.phone(code, 3), await L.phone(code, 4, { w: 320, h: 568 }));
  await tv.getByRole('button', { name: 'Começar', disabled: false }).waitFor(); await L.start(tv);
  await tv.getByRole('heading', { name: 'Time do Chope' }).waitFor(); await L.wait(900); await L.shot(tv, 'nap-times');
  const team = {}; for (const p of all) team[p.who] = (await p.locator('h1').innerText()).includes('Chope') ? 0 : 1;
  const score = async () => [+(await tv.getByTestId('placar-0').innerText()), +(await tv.getByTestId('placar-1').innerText())];
  let before = [0, 0], turnTeam = null;
  for (let turn = 1; turn <= 2; turn++) {
    const d = await drawerOf(all); L.ok(team[d.who] !== turnTeam, 'os times se alternam'); turnTeam = team[d.who];
    const w = await choose(d, 2); await cat(d); await arrives(tv, d, `rodada ${turn}`);
    const others = all.filter((p) => p !== d);
    for (const p of others.slice(0, -1)) { await send(p, w); await p.getByText('Você acertou!').waitFor(); }
    await L.wait(300); await L.shot(tv, `nap-grupo-${turn}`); await send(others.at(-1), w);
    await tv.getByText(/melhor(es)? palpites? de cada time/).waitFor(); await L.wait(500);
    const now = await score(), gain = await Promise.all([0, 1].map(async (t) => +(await tv.getByRole('region', { name: t ? 'Time do Petisco' : 'Time do Chope' }).innerText()).match(/\+(\d+) neste/)[1]));
    L.ok(now[0] === before[0] + gain[0] && now[1] === before[1] + gain[1], `o placar soma: ${before} + ${gain} = ${now}`); L.ok(gain[turnTeam] > 0 && gain[1 - turnTeam] > 0, 'os dois times pontuam');
    before = now; if (turn === 1) { await L.shot(tv, 'nap-grupo-fim'); await L.shot(d, 'nap-cel-grupo-fim'); }
    await L.next(tv);
  }
  await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click(); await tv.getByTestId('room-code').waitFor();
}

const mode = process.argv[2] ?? 'individual';
await L.scenario(`Guardanapo ${mode}`, { individual, grupo }[mode]);
