/** node e2e/order-up.mjs together|shifts|rivals */
import * as L from './lib.mjs';

const option = (tv, row, name) => tv.getByRole('group', { name: row }).getByRole('button', { name, exact: true }).click();
/** What each phone shows now, in one go. */
const look = (p) => p.evaluate(() => ({ order: document.querySelector('[data-testid=order]')?.dataset.item ?? null, name: document.querySelector('[data-testid=order] h1')?.innerText ?? null, buttons: [...document.querySelectorAll('button[data-item]:not([disabled])')].map((e) => e.dataset.item), toast: [...document.querySelectorAll('button')].some((e) => /^Brinde!/.test(e.innerText.trim())) }));
const press = async (p, item) => { const b = await p.locator(`button[data-item="${item}"]`).boundingBox().catch(() => null); if (b) await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };

/** A table that listens: somebody shouts, whoever has the button presses it. Returns how many were served. */
async function serve(crew) {
  const seen = await Promise.all(crew.map(look)); if (seen.some((s) => s.toast)) { await Promise.all(crew.map((p) => p.getByRole('button', { name: /Brinde/ }).tap({ timeout: 1500 }).catch(() => {}))); return 'toast'; }
  let n = 0; for (const s of seen) { if (!s.order) continue; const k = seen.findIndex((x) => x.buttons.includes(s.order)); if (k >= 0) { await press(crew[k], s.order); n++; } } await L.wait(60); return n;
}
/** A deaf table. */
async function ruin(crew, until) {
  for (const end = Date.now() + 50_000; Date.now() < end && !(await until());) { const seen = await Promise.all(crew.map(look)), wanted = seen.map((s) => s.order); await Promise.all(seen.map((s, i) => { const free = s.buttons.filter((x) => !wanted.includes(x)), b = free[Math.floor(Math.random() * free.length)]; return b && press(crew[i], b); })); await L.wait(60); }
}

async function together() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Sai um Chope'), all = [await L.phone(code, 0), await L.phone(code, 1, { w: 320, h: 568 }), await L.phone(code, 2, { w: 844, h: 390 })];
  await option(tv, 'Movimento', 'Tranquilo'); await tv.getByText(/cerca de 6 min/).waitFor(); L.ok(!(await tv.getByText('Recorde da noite').count()), 'no record yet'); await L.shot(tv, 'ou-lobby'); await L.start(tv);
  await tv.getByTestId('shift').getByText('Turno 1').waitFor(); await all[0].getByText('Você serve isto aqui:').waitFor(); await L.wait(500); await L.shot(tv, 'ou-shift'); await L.shot(all[0], 'ou-phone-shift');
  await tv.getByTestId('customer').first().waitFor(); await L.wait(1500); await L.shot(tv, 'ou-live'); await L.shot(all[0], 'ou-phone-live');
  for (let i = 0; i < 3; i++) { const names = (await Promise.all(all.map(look))).map((s) => s.name?.replace('!', '')).filter(Boolean), text = await tv.getByRole('main').innerText(); for (const n of names) L.ok(!text.split('\n').some((l) => l.includes(n) && !/serviu|pediu|sem /i.test(l)), `the TV does not give the order away: ${n}`); await serve(all); }
  const score = async () => +(await tv.getByTestId('score-0').innerText()); while ((await score()) < 80) await serve(all); L.ok((await score()) % 10 === 0, 'ten per customer in the first shift'); L.ok(await tv.getByText(/ serviu /).count(), 'the TV says who served');
  // Wrong press: loses a customer, freezes for a moment
  const left = async () => +(await tv.getByTestId('patience').getAttribute('data-left')), had = await left(); const asked = new Map(), since = Date.now(); let wrong = null;
  // An order that has just gone is still forgiven: picks a button nobody has asked for in a while
  for (; !wrong; await L.wait(50)) { const seen = await Promise.all(all.map(look)), now = Date.now(); for (const x of seen) if (x.order) asked.set(x.order, now); wrong = seen[0].buttons.find((x) => now - Math.max(since, asked.get(x) ?? 0) > 2500) ?? null; if (wrong) await press(all[0], wrong); }
  await all[0].getByText('Calma!').waitFor({ timeout: 2000 }); await tv.getByText(/^Ninguém pediu .*, Ana!$/).waitFor(); L.ok((await left()) < had, 'patience drops'); await L.shot(tv, 'ou-wrong'); await L.shot(all[0], 'ou-phone-calm');
  await all[1].reload(); await all[1].locator('button[data-item]').first().waitFor(); L.ok((await look(all[1])).buttons.length === 4, 'reloading brings the buttons back');
  await ruin(all, () => tv.getByRole('button', { name: 'Próxima' }).isVisible()); await tv.getByText('O bar fechou!').waitFor(); await L.shot(tv, 'ou-end'); await L.shot(all[0], 'ou-phone-end'); await L.next(tv);
  await tv.getByText('É o primeiro recorde da noite').waitFor(); await tv.getByRole('list', { name: 'Troféus' }).getByText('Garçom do Mês').waitFor(); await L.wait(3000); await L.shot(tv, 'ou-final'); const best = +(await tv.locator('dl dd').first().innerText()); L.ok(best >= 80, `record ${best}`); for (const p of all) await p.getByText(`${best} pontos`).waitFor();
  await tv.getByRole('button', { name: 'Jogar de novo' }).click(); await tv.getByText(`Recorde da noite: ${best}`).waitFor(); await L.shot(tv, 'ou-lobby-record');
}

/** Two whole shifts: new buttons, the twist of the moment and the game going on. */
async function shifts() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Sai um Chope'), all = await L.phones(code, 3); await option(tv, 'Movimento', 'Tranquilo'); await L.start(tv);
  await tv.getByTestId('customer').first().waitFor({ timeout: 15_000 }); const first = (await look(all[0])).buttons.join();
  while (!(await tv.getByTestId('shift').isVisible())) await serve(all); await tv.getByTestId('shift').getByText('Turno 2').waitFor(); const twist = await tv.locator('[data-testid^=twist-]').getAttribute('data-testid'); await L.wait(700); await L.shot(tv, `ou-${twist}`); await L.shot(all[0], `ou-phone-${twist}`);
  await all[0].locator('button[data-item]').first().waitFor(); L.ok((await all[0].locator('button[data-item]').evaluateAll((l) => l.map((e) => e.dataset.item).join())) !== first, 'new buttons every shift');
  await tv.getByTestId('customer').first().waitFor(); const before = +(await tv.getByTestId('score-0').innerText()), mine = (await look(all[0])).buttons.join(); let toasts = 0, moved = false; if (twist.endsWith('blackout')) L.ok(!(await all[0].locator('button[data-item]').first().innerText()).trim(), 'in the dark, no names');
  while (await tv.getByTestId('patience').isVisible()) { if ((await serve(all)) === 'toast') { toasts++; await L.wait(300); } const now = (await look(all[0])).buttons.join(); if (now && now !== mine) moved = true; }
  if (twist.endsWith('tour')) L.ok(toasts >= 2, `toasts: ${toasts}`); if (twist.endsWith('swap')) L.ok(moved, 'the buttons moved to another phone');
  await tv.getByTestId('shift').getByText('Turno 3').waitFor(); await tv.getByTestId('customer').first().waitFor(); L.ok(+(await tv.getByTestId('score-0').innerText()) > before + 100, 'the second shift is worth more');
}

async function rivals() {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Sai um Chope'), all = await L.phones(code, 3); await option(tv, 'Movimento', 'Pegando fogo'); await option(tv, 'Modo', 'Dois bares'); await tv.getByText('3 jogadores: com dois bares, falta mais 1').waitFor(); L.ok(await tv.getByRole('button', { name: 'Começar' }).isDisabled(), 'three cannot run two bars');
  all.push(await L.phone(code, 3), await L.phone(code, 4)); await tv.getByRole('button', { name: 'Começar', disabled: false }).waitFor(); await L.start(tv); await tv.getByRole('heading', { name: 'Time do Chope' }).waitFor(); await L.wait(600);
  const crews = [[], []]; for (const p of all) crews[(await p.locator('h1').innerText()).includes('Chope') ? 0 : 1].push(p); L.ok(Math.abs(crews[0].length - crews[1].length) === 1, 'balanced teams');
  await tv.getByTestId('customer').first().waitFor({ timeout: 20_000 }); for (let i = 0; i < 6; i++) await serve(crews[0]); L.ok(+(await tv.getByTestId('score-0').innerText()) > 0 && +(await tv.getByTestId('score-1').innerText()) === 0, 'each bar with its own score'); await L.shot(tv, 'ou-rivals');
  await ruin(crews[1], () => tv.getByText('Fechado!').isVisible()); await crews[1][0].getByText('Fechado!').waitFor(); await L.shot(tv, 'ou-closed'); await serve(crews[0]); L.ok(!(await crews[0][0].getByText('Fechado!').count()), 'the other bar goes on');
  await crews[1][0].locator('[data-testid=order]').waitFor({ timeout: 20_000 }); L.ok(true, 'and opens again'); await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click(); await tv.getByTestId('room-code').waitFor();
}

const mode = process.argv[2] ?? 'together';
await L.scenario(`Order Up ${mode}`, { together, shifts, rivals }[mode]);
