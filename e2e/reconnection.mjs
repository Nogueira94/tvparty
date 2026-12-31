import * as L from './lib.mjs';

await L.scenario('Reconnection', async () => {
  const tv = await L.openTV();
  const code = await L.createRoom(tv, 'Quiz');
  const [a, r] = await L.phones(code, 2);
  const option = (p, s) => p.locator(`button:has(svg[aria-label=${s}])`);
  await tv.reload(); await tv.getByTestId('room-code').waitFor();
  L.ok((await L.roomCode(tv)) === code, 'TV reloads into the room');
  await L.start(tv); await L.wait(1200); await tv.reload();
  await option(a, 'Caneca').waitFor(); await a.reload(); await option(a, 'Caneca').click();
  await a.getByText('Resposta enviada!').waitFor(); await a.reload(); await a.getByText('Resposta enviada!').waitFor();
  L.ok(true, 'the answer survives a reload');
  await tv.reload(); await tv.getByText('Pergunta 1 de').waitFor();
  await r.context().setOffline(true); await L.wait(300); await r.context().setOffline(false);
  await option(r, 'Sardinha').click(); await tv.getByRole('button', { name: 'Próxima' }).waitFor();
  await tv.reload(); await tv.locator('[data-correct]').waitFor(); await a.reload(); await a.getByText(/Acertou|Errou/).first().waitFor();
  L.ok(true, 'everybody reloads on the result');
  const late = await L.phone(code, 2); L.ok(await late.getByText('Você chegou no meio').isVisible(), 'latecomers watch');
  await late.getByRole('button', { name: 'Sair da sala' }).click(); await late.getByRole('dialog').getByRole('button', { name: 'Sair', exact: true }).click();
  await late.getByText(/Quem é você|código/).first().waitFor();
  await tv.goto('about:blank'); await a.getByRole('alert').waitFor(); L.ok(true, 'the phone says the TV is gone');
  await tv.goBack(); await a.getByText('A TV perdeu').waitFor({ state: 'detached' });
  await tv.getByRole('button', { name: 'Terminar jogo' }).waitFor(); // the phone knows before a slow TV has drawn the match
  await tv.keyboard.press('Escape'); await tv.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await tv.getByRole('button', { name: 'Fechar sala' }).click(); await tv.getByRole('dialog').getByRole('button', { name: 'Fechar sala' }).click();
  await a.getByText('A TV fechou a sala').waitFor(); L.ok(true, 'closing the room tells the phones');
});
