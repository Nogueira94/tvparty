import * as L from './lib.mjs';

await L.scenario('Aldeia Dorme', async () => {
  const tv = await L.openTV();
  const title = (text) => tv.getByRole('heading', { name: text }); 
  const narrator = tv.getByTestId('narrador');
  /** A história aparece aos poucos: começa pela metade e termina inteira. */
  const writes = async (re) => {
    const typed = () => narrator.locator('p[aria-hidden]').evaluate((p) => p.firstChild?.nodeType === 3 ? p.firstChild.data : '');
    await narrator.locator('p.sr-only').filter({ hasText: re }).waitFor({ state: 'attached' });
    const full = await narrator.locator('p.sr-only').innerText(), early = await typed();
    for (let i = 0; i < 120 && (await typed()) !== full; i++) await L.wait(100);
    L.ok(early.length < full.length && (await typed()) === full, `o narrador escreve "${full}" (começou em "${early}")`);
  };
  const code = await L.createRoom(tv, 'Aldeia Dorme');
  const all = await L.phones(code, 6);
  await tv.getByRole('button', { name: '1 min' }).click();
  await L.shot(tv, 'ald-lobby');
  await L.start(tv);
  await title('Quem mora na aldeia?').waitFor();
  await writes(/Bem-vindos à aldeia/);
  await L.shot(tv, 'ald-papeis');

  // Cada um espia o próprio papel
  const role = {};
  for (const p of all) {
    const card = p.getByRole('button', { name: /Toque e segure/ });
    await L.wait(50);
    L.ok(await p.getByRole('button', { name: 'Já decorei' }).isDisabled(), 'precisa olhar o papel antes');
    const b = await card.boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down();
    const text = await p.locator('button.select-none').innerText();
    role[p.who] = ['Lobo', 'Cartomante', 'Caçador', 'Bobo da corte', 'Aldeão'].find((r) => text.startsWith(r));
    await L.shot(p, `ald-cel-papel-${role[p.who]?.split(' ')[0].toLowerCase()}`);
    await p.mouse.up();
    await p.getByRole('button', { name: /Toque e segure/ }).waitFor();
  }
  const by = (r) => all.find((p) => role[p.who] === r);
  const wolf = by('Lobo'), teller = by('Cartomante'), hunter = by('Caçador'), fool = by('Bobo da corte');
  const villagers = all.filter((p) => role[p.who] === 'Aldeão');
  L.ok(wolf && teller && hunter && fool && villagers.length === 2, `papéis: ${JSON.stringify(role)}`);
  for (const p of all) await p.getByRole('button', { name: 'Já decorei' }).click();

  const tap = (p, who) => p.getByRole('group', { name: 'Aldeia' }).getByRole('button', { name: who }).click();
  const night = async (n, victim, asked) => {
    await tv.getByText(`Noite ${n}`).waitFor();
    for (const p of all) if (p.living !== false) await p.getByText('Escolha alguém').waitFor();
    for (const p of all) {
      if (p.living === false || p === wolf) continue;
      await tap(p, p === teller ? asked.who : p === wolf ? victim.who : (all.find((x) => x !== p && x.living !== false)).who);
    }
    await L.wait(500); await L.shot(tv, `ald-noite${n}`);
    await tap(wolf, victim.who);
  };

  // Noite 1: morre um aldeão
  await title('A aldeia dorme…').waitFor();
  await L.shot(villagers[0], 'ald-cel-noite');
  const [first] = villagers;
  await night(1, first, wolf);
  await tv.getByText('não escapou dos lobos').waitFor(); await writes(new RegExp(`O sol nasceu, mas ${first.who} não acordou`));
  await L.shot(tv, 'ald-manha');
  L.ok(await tv.getByText('Era aldeão', { exact: true }).isVisible(), 'papel do morto revelado');
  await first.getByText('Você morreu').waitFor(); first.living = false;

  // Debate e voto em ninguém
  await title('Quem é o lobo?').waitFor({ timeout: 15_000 });
  await L.shot(tv, 'ald-debate'); await L.shot(teller, 'ald-cel-debate'); await L.shot(first, 'ald-cel-fantasma');
  L.ok(await first.getByText('Você é um fantasma').isVisible(), 'morto vira fantasma');
  const living = () => all.filter((p) => p.living !== false);
  for (const p of living()) await p.getByRole('button', { name: 'Pronto para votar' }).click();
  await title('Quem sai da aldeia?').waitFor();
  await tap(teller, wolf.who);
  await L.wait(300); await L.shot(teller, 'ald-cel-voto'); await L.shot(tv, 'ald-voto');
  for (const p of living()) if (p !== teller) await p.getByRole('button', { name: 'Ninguém', exact: true }).click();
  await title('Ninguém sai hoje').waitFor(); await L.wait(600);
  await L.shot(tv, 'ald-apuracao');
  L.ok(await tv.getByLabel('Votos').getByText(wolf.who).isVisible(), 'a TV mostra quem recebeu votos');

  // Celular recarregado no meio da noite mantém papel e lugar
  await tv.getByText('Noite 2').waitFor({ timeout: 15_000 });
  await wolf.reload(); await wolf.getByText('Escolha quem morre hoje.').waitFor();
  await tv.reload(); await title('A aldeia dorme…').waitFor();
  L.ok(true, 'TV e celular recarregam no meio da noite');
  await tv.mouse.click(5, 400); // o navegador só libera som depois de um toque

  // Noite 2: a cartomante pergunta, o morto responde, o caçador cai
  await night(2, hunter, wolf);
  await first.getByText(`${wolf.who} é lobo?`).waitFor();
  await title('Os mortos sussurram').waitFor(); await L.wait(400);
  await L.shot(tv, 'ald-espiritos'); await L.shot(first, 'ald-cel-espirito');
  await first.getByRole('button', { name: 'SIM' }).click();
  await hunter.getByText('Você morreu').waitFor(); hunter.living = false;
  await hunter.getByText('Seu último tiro').waitFor({ timeout: 15_000 });
  await L.wait(400);
  await L.shot(tv, 'ald-cacador'); await L.shot(hunter, 'ald-cel-cacador');
  await tap(hunter, wolf.who);
  await hunter.getByRole('button', { name: 'Atirar' }).click();
  await tv.getByText('levou o último tiro').waitFor();

  // Fim
  await tv.getByRole('heading', { name: 'A aldeia venceu!' }).waitFor({ timeout: 15_000 });
  await L.wait(1500); await L.shot(tv, 'ald-fim');
  await wolf.getByText('Você perdeu').waitFor(); await first.getByText('Você venceu!').waitFor();
  await L.shot(first, 'ald-cel-fim');
  await tv.getByRole('button', { name: 'Próxima' }).waitFor({ timeout: 15_000 });
  await L.next(tv);
  await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor(); await L.wait(1200);
  await L.shot(tv, 'ald-final'); await L.shot(fool, 'ald-cel-final');
  await fool.getByText('Você era bobo da corte').waitFor();
  L.ok(true, 'final certo');
});
