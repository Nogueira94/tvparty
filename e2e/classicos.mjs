/** Uma partida de cada jogo antigo:  node e2e/classicos.mjs quiz|perfil|mega|detetive */
import * as L from './lib.mjs';

const snack = (p, name) => p.locator(`button:has(svg[aria-label=${name}])`);

const games = {
  async quiz(tv) {
    const code = await L.createRoom(tv, 'Quiz'); const ps = await L.phones(code, 3);
    await tv.getByRole('button', { name: '5', exact: true }).click(); await L.start(tv);
    for (let q = 1; q <= 5; q++) {
      await tv.getByText(`Pergunta ${q} de 5`).waitFor();
      for (const [i, s] of ['Caneca', 'Frango', 'Sardinha'].entries()) await snack(ps[i], s).click();
      await tv.getByRole('button', { name: 'Próxima' }).waitFor();
      for (const p of ps) await p.getByText(/^(Acertou!|Errou)$/).waitFor();
      L.ok(await tv.locator('[data-correct]').isVisible(), 'resposta certa na TV'); await L.next(tv);
    }
    await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor();
    await tv.getByRole('button', { name: 'Outro jogo' }).click();
    await tv.getByRole('dialog', { name: 'Trocar de jogo' }).waitFor(); await L.wait(600); await L.shot(tv, 'menu-troca');
    await tv.getByRole('dialog').getByRole('button', { name: /^Perfil/ }).click();
    await tv.getByRole('heading', { name: 'Perfil' }).waitFor(); L.ok(true, 'troca de jogo na mesma sala');
  },
  async perfil(tv) {
    const code = await L.createRoom(tv, 'Perfil'); const ps = await L.phones(code, 2); await L.start(tv);
    await ps[0].getByLabel('Seu palpite').fill('Batata frita'); await ps[0].getByRole('button', { name: 'Enviar' }).click();
    await ps[0].getByText('Não é “Batata frita”').waitFor(); L.ok(true, 'palpite errado avisado');
    L.ok(!(await tv.locator('body').innerText()).includes('Batata'), 'palpite errado é particular');
    await ps[1].getByLabel('Dicas').locator('li').nth(1).waitFor({ timeout: 33_000 }); L.ok(true, 'segunda dica chega');
  },
  async mega(tv) {
    const code = await L.createRoom(tv, 'Mega'); const ps = await L.phones(code, 3); await L.start(tv);
    const caps = ['Azul', 'Rosa', 'Laranja', 'Amarelo', 'Verde', 'Branco'];
    const rate = (g, s) => { let c = 0; for (let k = 0; k < 6; k++) c += Math.min(g.filter((x) => x === k).length, s.filter((x) => x === k).length); const e = g.filter((x, i) => x === s[i]).length; return `${e},${c - e}`; };
    let left = Array.from({ length: 1296 }, (_, i) => [i % 6, Math.floor(i / 6) % 6, Math.floor(i / 36) % 6, Math.floor(i / 216)]);
    let guess = [0, 0, 1, 1], won = false;
    for (let n = 1; n <= 10 && !won; n++) {
      const p = ps[n % 3]; const send = p.getByRole('button', { name: 'Tentar abrir' }); await send.waitFor();
      for (const c of guess) await p.getByRole('group', { name: 'Tampinhas' }).getByRole('button', { name: caps[c] }).click();
      await send.click(); await tv.getByRole('button', { name: 'Próxima' }).waitFor();
      const label = await tv.locator('ol[aria-label=Tentativas] li').nth(n - 1).locator('[aria-label*="no lugar"]').getAttribute('aria-label');
      const [e, q] = label.match(/\d+/g); won = e === '4';
      left = left.filter((s) => rate(guess, s) === `${e},${q}`); guess = left[0]; await L.next(tv);
    }
    L.ok(won, 'cofre aberto só com as dicas da TV'); await tv.getByRole('heading', { name: 'Cofre aberto!' }).waitFor();
  },
  async detetive(tv) {
    const code = await L.createRoom(tv, 'Detetive'); const ps = await L.phones(code, 4); await L.start(tv);
    await ps[0].getByRole('button', { name: /Toque e segure/ }).waitFor();
    for (let i = 0; i < 3; i++) {
      const d = await L.whoSees(ps, 'Quem você interroga?', 20_000); await d.locator('button.press').nth(2 + i).click();
      await d.getByLabel('Pergunta').fill('Foi você?'); await d.getByRole('button', { name: 'Perguntar' }).click();
      const s = await L.whoSees(ps, 'te pergunta'); await s.getByRole('button', { name: i % 2 ? 'NÃO' : 'SIM' }).click(); await L.wait(200);
    }
    const d = await L.whoSees(ps, 'Quem foi?'); await d.locator('button.press').nth(2).click(); await d.getByRole('button', { name: /^Acusar/ }).click();
    await tv.getByRole('heading', { name: /Culpado pego|O culpado escapou/ }).waitFor(); L.ok(true, 'veredito'); await L.wait(8500); await L.next(tv);
    await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor();
  },
};
const name = process.argv[2];
await L.scenario(`Clássico ${name}`, async () => { const tv = await L.openTV(); await games[name](tv); });
