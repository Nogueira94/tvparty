/** node e2e/sai-um-chope.mjs junto|turnos|rivais */
import * as L from './lib.mjs';

const option = (tv, row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
/** O que cada celular mostra agora, de uma vez. */
const look = (p) => p.evaluate(() => ({ order: document.querySelector('[data-testid=pedido]')?.dataset.item ?? null, name: document.querySelector('[data-testid=pedido] h1')?.innerText ?? null, buttons: [...document.querySelectorAll('button[data-item]:not([disabled])')].map((e) => e.dataset.item), toast: [...document.querySelectorAll('button')].some((e) => /^Brinde!/.test(e.innerText.trim())) }));
const press = async (p, item) => { const b = await p.locator(`button[data-item="${item}"]`).boundingBox().catch(() => null); if (b) await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };

/** Uma mesa que se escuta: alguém grita, quem tem o botão aperta. Devolve quantos serviu. */
async function serve(crew) {
  const seen = await Promise.all(crew.map(look)); if (seen.some((s) => s.toast)) { await Promise.all(crew.map((p) => p.getByRole('button', { name: /Brinde/ }).tap({ timeout: 1500 }).catch(() => {}))); return 'brinde'; }
  let n = 0; for (const s of seen) { if (!s.order) continue; const k = seen.findIndex((x) => x.buttons.includes(s.order)); if (k >= 0) { await press(crew[k], s.order); n++; } } await L.wait(60); return n;
}
/** Uma mesa surda. */
async function ruin(crew, until) {
  for (const end = Date.now() + 50_000; Date.now() < end && !(await until());) { const seen = await Promise.all(crew.map(look)), wanted = seen.map((s) => s.order); await Promise.all(seen.map((s, i) => { const free = s.buttons.filter((x) => !wanted.includes(x)), b = free[Math.floor(Math.random() * free.length)]; return b && press(crew[i], b); })); await L.wait(60); }
}

async function junto() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Sai um Chope'), all = [await L.phone(code, 0), await L.phone(code, 1, { w: 320, h: 568 }), await L.phone(code, 2, { w: 844, h: 390 })];
  await option(tv, 'Movimento', 'Tranquilo'); await tv.getByText(/cerca de 6 min/).waitFor(); L.ok(!(await tv.getByText('Recorde da noite').count()), 'ainda sem recorde'); await L.shot(tv, 'ch-sala'); await L.start(tv);
  await tv.getByTestId('turno').getByText('Turno 1').waitFor(); await all[0].getByText('Você serve isto aqui:').waitFor(); await L.wait(500); await L.shot(tv, 'ch-turno'); await L.shot(all[0], 'ch-cel-turno');
  await tv.getByTestId('cliente').first().waitFor(); await L.wait(1500); await L.shot(tv, 'ch-valendo'); await L.shot(all[0], 'ch-cel-valendo');
  for (let i = 0; i < 3; i++) { const names = (await Promise.all(all.map(look))).map((s) => s.name?.replace('!', '')).filter(Boolean), text = await tv.getByRole('main').innerText(); for (const n of names) L.ok(!text.split('\n').some((l) => l.includes(n) && !/serviu|pediu|sem /i.test(l)), `a TV não conta o pedido: ${n}`); await serve(all); }
  const score = async () => +(await tv.getByTestId('placar-0').innerText()); while ((await score()) < 80) await serve(all); L.ok((await score()) % 10 === 0, 'dez por cliente no primeiro turno'); L.ok(await tv.getByText(/ serviu /).count(), 'a TV conta quem serviu');
  // Apertou errado: perde um cliente, trava um instante
  const left = async () => +(await tv.getByTestId('paciencia').getAttribute('data-left')), had = await left(); const asked = new Map(), since = Date.now(); let wrong = null;
  // Pedido que acabou de sair ainda é perdoado: escolhe um botão que ninguém pede há um tempo
  for (; !wrong; await L.wait(50)) { const seen = await Promise.all(all.map(look)), now = Date.now(); for (const x of seen) if (x.order) asked.set(x.order, now); wrong = seen[0].buttons.find((x) => now - Math.max(since, asked.get(x) ?? 0) > 2500) ?? null; if (wrong) await press(all[0], wrong); }
  await all[0].getByText('Calma!').waitFor({ timeout: 2000 }); await tv.getByText(/^Ninguém pediu .*, Ana!$/).waitFor(); L.ok((await left()) < had, 'a paciência cai'); await L.shot(tv, 'ch-errado'); await L.shot(all[0], 'ch-cel-calma');
  await all[1].reload(); await all[1].locator('button[data-item]').first().waitFor(); L.ok((await look(all[1])).buttons.length === 4, 'recarregar devolve os botões');
  await ruin(all, () => tv.getByRole('button', { name: 'Próxima' }).isVisible()); await tv.getByText('O bar fechou!').waitFor(); await L.shot(tv, 'ch-fim'); await L.shot(all[0], 'ch-cel-fim'); await L.next(tv);
  await tv.getByText('É o primeiro recorde da noite').waitFor(); await tv.getByRole('list', { name: 'Troféus' }).getByText('Garçom do Mês').waitFor(); await L.wait(3000); await L.shot(tv, 'ch-final'); const best = +(await tv.locator('dl dd').first().innerText()); L.ok(best >= 80, `recorde ${best}`); for (const p of all) await p.getByText(`${best} pontos`).waitFor();
  await tv.getByRole('button', { name: 'Jogar de novo' }).click(); await tv.getByText(`Recorde da noite: ${best}`).waitFor(); await L.shot(tv, 'ch-sala-recorde');
}

/** Dois turnos inteiros: troca de botões, o imprevisto da vez e o jogo seguindo. */
async function turnos() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Sai um Chope'), all = await L.phones(code, 3); await option(tv, 'Movimento', 'Tranquilo'); await L.start(tv);
  await tv.getByTestId('cliente').first().waitFor({ timeout: 15_000 }); const first = (await look(all[0])).buttons.join();
  while (!(await tv.getByTestId('turno').isVisible())) await serve(all); await tv.getByTestId('turno').getByText('Turno 2').waitFor(); const twist = await tv.locator('[data-testid^=imprevisto-]').getAttribute('data-testid'); await L.wait(700); await L.shot(tv, `ch-${twist}`); await L.shot(all[0], `ch-cel-${twist}`);
  await all[0].locator('button[data-item]').first().waitFor(); L.ok((await all[0].locator('button[data-item]').evaluateAll((l) => l.map((e) => e.dataset.item).join())) !== first, 'botões novos a cada turno');
  await tv.getByTestId('cliente').first().waitFor(); const before = +(await tv.getByTestId('placar-0').innerText()), mine = (await look(all[0])).buttons.join(); let toasts = 0, moved = false; if (twist.endsWith('luz')) L.ok(!(await all[0].locator('button[data-item]').first().innerText()).trim(), 'no escuro, sem nomes');
  while (await tv.getByTestId('paciencia').isVisible()) { if ((await serve(all)) === 'brinde') { toasts++; await L.wait(300); } const now = (await look(all[0])).buttons.join(); if (now && now !== mine) moved = true; }
  if (twist.endsWith('excursao')) L.ok(toasts >= 2, `brindes: ${toasts}`); if (twist.endsWith('troca')) L.ok(moved, 'os botões trocaram de celular');
  await tv.getByTestId('turno').getByText('Turno 3').waitFor(); await tv.getByTestId('cliente').first().waitFor(); L.ok(+(await tv.getByTestId('placar-0').innerText()) > before + 100, 'o segundo turno vale mais');
}

async function rivais() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Sai um Chope'), all = await L.phones(code, 3); await option(tv, 'Movimento', 'Pegando fogo'); await option(tv, 'Modo', 'Dois bares'); await tv.getByText('3 jogadores: com dois bares, falta mais 1').waitFor(); L.ok(await tv.getByRole('button', { name: 'Começar' }).isDisabled(), 'três não abrem dois bares');
  all.push(await L.phone(code, 3), await L.phone(code, 4)); await tv.getByRole('button', { name: 'Começar', disabled: false }).waitFor(); await L.start(tv); await tv.getByRole('heading', { name: 'Time do Chope' }).waitFor(); await L.wait(600);
  const crews = [[], []]; for (const p of all) crews[(await p.locator('h1').innerText()).includes('Chope') ? 0 : 1].push(p); L.ok(Math.abs(crews[0].length - crews[1].length) === 1, 'times equilibrados');
  await tv.getByTestId('cliente').first().waitFor({ timeout: 20_000 }); for (let i = 0; i < 6; i++) await serve(crews[0]); L.ok(+(await tv.getByTestId('placar-0').innerText()) > 0 && +(await tv.getByTestId('placar-1').innerText()) === 0, 'cada bar com seu placar'); await L.shot(tv, 'ch-rivais');
  await ruin(crews[1], () => tv.getByText('Fechado!').isVisible()); await crews[1][0].getByText('Fechado!').waitFor(); await L.shot(tv, 'ch-fechado'); await serve(crews[0]); L.ok(!(await crews[0][0].getByText('Fechado!').count()), 'o outro bar continua');
  await crews[1][0].locator('[data-testid=pedido]').waitFor({ timeout: 20_000 }); L.ok(true, 'e abre de novo'); await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click(); await tv.getByTestId('room-code').waitFor();
}

const mode = process.argv[2] ?? 'junto';
await L.scenario(`Sai um Chope! ${mode}`, { junto, turnos, rivais }[mode]);
