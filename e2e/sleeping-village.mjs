import * as L from './lib.mjs';

// With five there is no hunter and no fortune teller, and the fool only wins by the vote
if (process.argv[2] === 'five') await L.scenario('Sleeping Village, five people', async () => {
  const tv = await L.openTV(), code = await L.createRoom(tv, 'Aldeia Dorme'), all = await L.phones(code, 5);
  await tv.getByRole('button', { name: '1 min' }).click(); await L.start(tv); await tv.getByRole('heading', { name: 'Quem mora na aldeia?' }).waitFor();
  for (const text of ['1 Lobo', '1 Bobo da corte', '3 Aldeões']) await tv.getByText(text, { exact: true }).waitFor();
  L.ok(!(await tv.getByText(/Cartomante|Caçador/).count()), 'three villagers, a wolf and a fool'); await L.wait(900); await L.shot(tv, 'sv-five-roles');
  const role = {};
  for (const p of all) {
    const b = await p.getByRole('button', { name: /Toque e segure/ }).boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); role[p.who] = await p.locator('button.select-none').innerText();
    if (/^Bobo/.test(role[p.who])) await L.shot(p, 'sv-five-fool');
    await p.mouse.up(); await p.getByRole('button', { name: 'Já decorei' }).click();
  }
  const who = (r) => all.filter((p) => role[p.who].startsWith(r)), [wolf] = who('Lobo'), [fool] = who('Bobo'), villagers = who('Aldeão');
  L.ok(wolf && fool && villagers.length === 3 && /Só assim você vence/.test(role[fool.who]), JSON.stringify(role));
  const tap = (p, name) => p.getByRole('group', { name: 'Aldeia' }).getByRole('button', { name }).click();
  await tv.getByRole('heading', { name: 'A aldeia dorme…' }).waitFor();
  for (const p of all) await tap(p, p === fool ? wolf.who : fool.who);
  // The wolf got the fool: nobody wins yet
  await tv.getByText('Era bobo da corte').waitFor(); await tv.getByTestId('narrator').locator('p.sr-only').filter({ hasText: 'Não era esse o plano.' }).waitFor({ state: 'attached' });
  await L.wait(2600); await L.shot(tv, 'sv-five-foiled'); await tv.getByRole('heading', { name: 'Quem é o lobo?' }).waitFor({ timeout: 15_000 }); L.ok(true, 'the game goes on without the fool');
});


else await L.scenario('Sleeping Village', async () => {
  const tv = await L.openTV();
  const title = (text) => tv.getByRole('heading', { name: text }); 
  const narrator = tv.getByTestId('narrator');
  /** The story is typed out: partial at first, complete at the end. */
  const writes = async (re) => {
    const typed = () => narrator.locator('p[aria-hidden]').evaluate((p) => p.firstChild?.nodeType === 3 ? p.firstChild.data : '');
    await narrator.locator('p.sr-only').filter({ hasText: re }).waitFor({ state: 'attached' });
    const full = await narrator.locator('p.sr-only').innerText(), early = await typed();
    for (let i = 0; i < 120 && (await typed()) !== full; i++) await L.wait(100);
    L.ok(early.length < full.length && (await typed()) === full, `the narrator writes "${full}" (started at "${early}")`);
  };
  const code = await L.createRoom(tv, 'Aldeia Dorme');
  const all = await L.phones(code, 6);
  await tv.getByRole('button', { name: '1 min' }).click();
  await L.shot(tv, 'sv-lobby');
  await L.start(tv);
  await title('Quem mora na aldeia?').waitFor();
  await writes(/Bem-vindos à aldeia/);
  await L.shot(tv, 'sv-roles');

  // Everybody peeks at their own role
  const role = {}, FILES = { Lobo: 'wolf', Cartomante: 'seer', 'Caçador': 'hunter', 'Bobo da corte': 'fool', 'Aldeão': 'villager' };
  for (const p of all) {
    const card = p.getByRole('button', { name: /Toque e segure/ });
    await L.wait(50);
    L.ok(await p.getByRole('button', { name: 'Já decorei' }).isDisabled(), 'the role must be seen first');
    const b = await card.boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down();
    const text = await p.locator('button.select-none').innerText();
    role[p.who] = Object.keys(FILES).find((r) => text.startsWith(r));
    await L.shot(p, `sv-phone-role-${FILES[role[p.who]]}`);
    await p.mouse.up();
    await p.getByRole('button', { name: /Toque e segure/ }).waitFor();
  }
  const by = (r) => all.find((p) => role[p.who] === r);
  const wolf = by('Lobo'), seer = by('Cartomante'), hunter = by('Caçador'), fool = by('Bobo da corte');
  const villagers = all.filter((p) => role[p.who] === 'Aldeão');
  L.ok(wolf && seer && hunter && fool && villagers.length === 2, `roles: ${JSON.stringify(role)}`);
  for (const p of all) await p.getByRole('button', { name: 'Já decorei' }).click();

  const tap = (p, who) => p.getByRole('group', { name: 'Aldeia' }).getByRole('button', { name: who }).click();
  const night = async (n, victim, asked) => {
    await tv.getByText(`Noite ${n}`).waitFor();
    for (const p of all) if (p.living !== false) await p.getByText('Escolha alguém').waitFor();
    for (const p of all) {
      if (p.living === false || p === wolf) continue;
      await tap(p, p === seer ? asked.who : p === wolf ? victim.who : (all.find((x) => x !== p && x.living !== false)).who);
    }
    await L.wait(500); await L.shot(tv, `sv-night${n}`);
    await tap(wolf, victim.who);
  };

  // Night 1: a villager dies
  await title('A aldeia dorme…').waitFor();
  await L.shot(villagers[0], 'sv-phone-night');
  const [first] = villagers;
  await night(1, first, wolf);
  await tv.getByText('não escapou dos lobos').waitFor(); await writes(new RegExp(`O sol nasceu, mas ${first.who} não acordou`));
  await L.shot(tv, 'sv-morning');
  L.ok(await tv.getByText('Era aldeão', { exact: true }).isVisible(), 'role of the dead is revealed');
  await first.getByText('Você morreu').waitFor(); first.living = false;

  // Debate, then a vote for nobody
  await title('Quem é o lobo?').waitFor({ timeout: 15_000 });
  await L.shot(tv, 'sv-debate'); await L.shot(seer, 'sv-phone-debate'); await L.shot(first, 'sv-phone-ghost');
  L.ok(await first.getByText('Você é um fantasma').isVisible(), 'the dead become ghosts');
  const living = () => all.filter((p) => p.living !== false);
  for (const p of living()) await p.getByRole('button', { name: 'Pronto para votar' }).click();
  await title('Quem sai da aldeia?').waitFor();
  await tap(seer, wolf.who);
  await L.wait(300); await L.shot(seer, 'sv-phone-vote'); await L.shot(tv, 'sv-vote');
  for (const p of living()) if (p !== seer) await p.getByRole('button', { name: 'Ninguém', exact: true }).click();
  await title('Ninguém sai hoje').waitFor(); await L.wait(600);
  await L.shot(tv, 'sv-count');
  L.ok(await tv.getByLabel('Votos').getByText(wolf.who).isVisible(), 'the TV shows who got votes');

  // A phone reloaded in the middle of the night keeps its role and place
  await tv.getByText('Noite 2').waitFor({ timeout: 15_000 });
  await wolf.reload(); await wolf.getByText('Escolha quem morre hoje.').waitFor();
  await tv.reload(); await title('A aldeia dorme…').waitFor();
  L.ok(true, 'TV and phone reload in the middle of the night');
  await tv.mouse.click(5, 400); // the browser only allows sound after a tap

  // Night 2: the seer asks, the dead answers, the hunter falls
  await night(2, hunter, wolf);
  await first.getByText(`${wolf.who} é lobo?`).waitFor();
  await title('Os mortos sussurram').waitFor(); await L.wait(400);
  await L.shot(tv, 'sv-spirits'); await L.shot(first, 'sv-phone-spirit');
  await first.getByRole('button', { name: 'SIM' }).click();
  await hunter.getByText('Você morreu').waitFor(); hunter.living = false;
  await hunter.getByText('Seu último tiro').waitFor({ timeout: 15_000 });
  await L.wait(400);
  await L.shot(tv, 'sv-hunter'); await L.shot(hunter, 'sv-phone-hunter');
  await tap(hunter, wolf.who);
  await hunter.getByRole('button', { name: 'Atirar' }).click();
  await tv.getByText('levou o último tiro').waitFor();

  // The end
  await tv.getByRole('heading', { name: 'A aldeia venceu!' }).waitFor({ timeout: 15_000 });
  await L.wait(1500); await L.shot(tv, 'sv-end');
  await wolf.getByText('Você perdeu').waitFor(); await first.getByText('Você venceu!').waitFor();
  await L.shot(first, 'sv-phone-end');
  await tv.getByRole('button', { name: 'Próxima' }).waitFor({ timeout: 15_000 });
  await L.next(tv);
  await tv.getByRole('button', { name: 'Jogar de novo' }).waitFor(); await L.wait(1200);
  await L.shot(tv, 'sv-final'); await L.shot(fool, 'sv-phone-final');
  await fool.getByText('Você era bobo da corte').waitFor();
  L.ok(true, 'right ending');
});
