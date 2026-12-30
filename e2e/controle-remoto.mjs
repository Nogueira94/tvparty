import * as L from './lib.mjs';

/** Tudo na TV só com setas, OK e Voltar. */
await L.scenario('Controle remoto', async () => {
  const tv = await L.openTV();
  const keys = async (...list) => { for (const k of list) { await tv.keyboard.press(k); await L.wait(120); } };
  const focus = () => tv.evaluate(() => (document.activeElement?.innerText || document.activeElement?.getAttribute('aria-label') || '').replace(/\n/g, ' ').slice(0, 40));
  const at = async (re, what) => { const f = await focus(); L.ok(re.test(f), `${what}: o foco está em "${f}"`); };
  await L.wait(400); await at(/^Jogar/, 'abertura');
  await keys('Enter'); await L.wait(500);
  const walker = tv.getByTestId('caneco-passeando'), where = async () => (await walker.boundingBox()).x;
  const from = await where(); await L.wait(1200); L.ok((await where()) < from - 40, 'o Caneco entra andando no balcão');
  await L.wait(1500); await L.shot(tv, 'menu'); await at(/Quiz/, 'menu');
  await keys('ArrowRight'); await at(/Perfil/, 'direita'); await keys('ArrowRight'); await at(/Mega/, 'direita de novo'); await keys('ArrowRight'); await at(/Guardanapo/, 'mais uma'); await keys('ArrowRight'); await at(/3 Pistas/, 'fim da prateleira');
  await keys('ArrowDown'); await at(/Aldeia/, 'baixo'); await keys('ArrowLeft'); await at(/Detetive/, 'esquerda'); await keys('ArrowLeft'); await at(/Quente/, 'esquerda de novo'); await keys('ArrowLeft'); await at(/Sai um/, 'e de novo'); await keys('ArrowLeft'); await at(/Saideira/, 'começo da prateleira');
  await keys('ArrowUp'); await at(/Quiz/, 'cima'); await keys('Enter');
  const code = await L.roomCode(tv); const bots = []; for (const n of ['A', 'B', 'C']) bots.push(await L.bot(code, n));
  await L.wait(600); await at(/Começar/, 'sala');
  await keys('ArrowUp'); L.ok(!/Começar/.test(await focus()), 'cima chega às opções');
  await tv.getByRole('button', { name: 'Começar' }).focus(); await keys('ArrowRight'); await at(/Trocar/, 'direita do Começar');
  await keys('Enter'); await L.wait(400); await at(/Quiz/, 'troca de jogo'); await keys('Escape'); await tv.getByRole('dialog').waitFor({ state: 'detached' });
  await tv.getByRole('button', { name: 'Começar' }).focus(); await keys('Enter'); await tv.getByText('Pergunta 1 de').waitFor();
  await keys('Escape'); await tv.getByRole('dialog').waitFor(); await at(/Continuar/, 'pergunta antes de sair'); await keys('Escape'); await tv.getByRole('dialog').waitFor({ state: 'detached' });
  for (const s of bots) s.emit('game:action', { type: 'answer', data: { optionIndex: 0 } }, () => {});
  await tv.getByRole('button', { name: 'Próxima' }).waitFor(); await L.wait(500); await at(/Próxima/, 'resultado');
  await tv.getByText('Pergunta 2 de').waitFor({ timeout: 13_000 }); L.ok(true, 'avança sozinho');
  for (const s of bots) s.close();
});
