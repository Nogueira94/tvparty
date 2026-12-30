import test from 'node:test';
import assert from 'node:assert/strict';
import { DIAL_MAX, DIAL_STEP_MS, KEG_COLORS, LABEL_NAMES, LAMP_MS, LAMPS, MAX_ERRORS, TAP_PAIRS } from '@tv-party-games/shared';
import type { ManualPage, ModuleKind, ModuleView } from '@tv-party-games/shared';
import {
  powderKegDefinition as game, CALM_MS, END_MS, fuseFor, GRACE_MS, introMs, MODULE_POINTS, modulesIn, PATIENCE_MS, SPEED, TEAMS_MS, WIN_POINTS,
} from '../src/games/powder-keg/definition.js';
import { answerIn, buildModule, KINDS, pagesOf, touch, viewOf, writeManual } from '../src/games/powder-keg/modules.js';
import { answer, join } from './keg-solver.mjs';
import { clock, one, players, seed } from './helpers.js';

const FUSE = 180_000;

class Table {
  s: ReturnType<typeof game.initialize>; pass = clock(); ids: string[];
  constructor(n = 4, settings: Record<string, unknown> = {}, times = 1) { this.ids = players(n).map((p) => p.id); this.s = game.initialize(players(n), times, settings); }
  get p() { return game.getPublicState(this.s); }
  priv(id: string) { return game.getPrivateState(this.s, id); }
  wait(ms: number) { this.pass(ms); this.s = game.tick!(this.s); return this; }
  run(ms: number) { for (let i = 0; i < ms; i += 100) this.wait(100); return this; }
  live() { if (this.p.subPhase === 'teams') this.wait(TEAMS_MS); return this.wait(introMs(this.p.round)); }
  do(id: string, type: string, data: unknown = {}) { this.s = game.handleAction(this.s, id, { type, data } as never); return this; }
  here(...gone: string[]) { this.s = game.setActivePlayers!(this.s, this.ids.filter((id) => !gone.includes(id))); return this; }
  hands(k: number) { return this.p.teams[k]!.barrelId!; }
  views(k: number) { return this.priv(this.hands(k)).modules; }
  /** What the readers of a team have between them. */
  page(k: number, kind: ModuleKind): ManualPage {
    const pages = this.p.teams[k]!.manualIds.map((id) => this.priv(id).pages.find((x) => x.kind === kind)!);
    return pages.length === 1 ? pages[0]! : join(pages[0]!, pages[1]!);
  }
  at(k: number, kind: ModuleKind) { return this.views(k).findIndex((m) => m.kind === kind); }
  solve(k: number, i: number) {
    this.wait(CALM_MS);
    for (let guard = 0; guard < 30; guard++) {
      const id = this.hands(k), view = this.views(k)[i]; if (!view || view.solved) return this;
      const page = this.page(k, view.kind);
      if (view.kind !== 'valve') { this.do(id, 'touch', { module: i, at: answer(view, page) }); continue; }
      this.do(id, 'hold', { module: i }); const n = answer(this.views(k)[i]!, page)!;
      this.run(LAMP_MS + (n - 1) * DIAL_STEP_MS + 600).do(id, 'release', { module: i, at: n });
    }
    throw new Error('never solved');
  }
  solveAll(k: number) { for (let i = 0; i < this.p.kinds.length && this.p.subPhase === 'live'; i++) this.solve(k, i); return this; }
  /** Something that is surely wrong. */
  miss(k: number) {
    const id = this.hands(k), views = this.views(k), i = views.findIndex((m) => !m.solved && m.kind !== 'valve'), view = views[i]!, right = answer(view, this.page(k, view.kind));
    const used = view.kind === 'taps' ? view.open : view.kind === 'labels' ? view.pressed : [];
    return this.do(id, 'touch', { module: i, at: [0, 1, 2, 3].find((x) => x !== right && !used.includes(x)) });
  }
}

test('names: enough of them, none repeated', () => {
  assert.equal(KEG_COLORS.length, 5); assert.ok(LAMPS <= KEG_COLORS.length); assert.equal(LABEL_NAMES.length, 16);
  assert.equal(new Set(TAP_PAIRS.flat()).size, TAP_PAIRS.length * 2); assert.equal(new Set(LABEL_NAMES).size, LABEL_NAMES.length);
});

test('whoever only reads the manual solves every barrel, thousands of times', () => {
  const rnd = seed(7), counts = new Map<string, number>();
  for (let n = 0; n < 4000; n++) {
    const manual = writeManual(), kind = KINDS[n % KINDS.length]!, level = 1 + Math.floor(rnd() * 4), [page] = pagesOf(manual, [kind], null);
    let m = buildModule(kind, manual, level), steps = 0;
    if (m.kind === 'valve') { assert.equal(answer(viewOf({ ...m, heldAt: 1 }), page!), m.target); assert.ok(m.target >= 1 && m.target <= DIAL_MAX); continue; }
    while (!m.solved) { const r = touch(m, answer(viewOf(m), page!)!); assert.ok(r?.ok, `${kind}: ${JSON.stringify(m)}`); m = r.module; assert.ok(++steps <= 10); }
    if (m.kind === 'hoses') { const k = String(m.cut); counts.set(k, (counts.get(k) ?? 0) + 1); }
    if (m.kind === 'lights') assert.equal(steps, (m.answers.length * (m.answers.length + 1)) / 2);
  }
  assert.ok([...counts.values()].every((c) => c < 0.6 * 800), 'no hose is nearly always the answer');
});

test('the manual changes every time and both halves are the whole of it', () => {
  seed(3); const seen = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const m = writeManual(), whole = pagesOf(m, KINDS, null), a = pagesOf(m, KINDS, 1), b = pagesOf(m, KINDS, 2);
    whole.forEach((page, k) => assert.deepEqual(join(a[k]!, b[k]!), page)); seen.add(JSON.stringify(whole));
    assert.ok(m.lights.every((x, j) => x !== j), 'never the same colour that flashed');
    m.columns.forEach((c) => { assert.equal(new Set(c).size, 6); assert.ok(c.every((x) => LABEL_NAMES[x])); });
    assert.equal(new Set(m.columns.flat()).size, 16, 'every label is somewhere');
  }
  assert.equal(seen.size, 200);
});

test('who can play: 4 or 6 in pairs, 6 or 9 in trios', () => {
  const ok = (n: number, mode?: string) => game.refuse!(n, mode ? { powderKegTeams: mode } : {}) === null;
  assert.deepEqual([3, 4, 5, 6, 7, 8, 9, 10].filter((n) => ok(n, 'pairs')), [4, 6]); assert.deepEqual([3, 4, 5, 6, 7, 8, 9, 10].filter((n) => ok(n, 'trios')), [6, 9]);
  assert.deepEqual([4, 5, 6, 7, 8, 9].filter((n) => ok(n)), [4, 6, 9], 'nothing chosen: whatever fits');
  assert.match(game.refuse!(5, {})!, /4 ou 6/); assert.match(game.refuse!(4, { powderKegTeams: 'trios' })!, /6 ou 9/);
  for (const [n, mode, teams, size] of [[4, 'pairs', 2, 2], [6, 'pairs', 3, 2], [6, 'trios', 2, 3], [9, 'trios', 3, 3]] as const) {
    const t = new Table(n, { powderKegTeams: mode }, 2); assert.deepEqual(t.p.teams.map((x) => x.ids.length), Array(teams).fill(size)); assert.equal(new Set(t.p.teams.flatMap((x) => x.ids)).size, n); assert.equal(t.p.totalRounds, 2 * size);
  }
});

test('settings: only known fuses, and more time when there is more to disarm', () => {
  assert.equal(new Table(4, { powderKegFuseMs: 120_000 }).p.fuseMs, 120_000); for (const bad of [1, '120000', null, -5]) assert.equal(new Table(4, { powderKegFuseMs: bad }).p.fuseMs, FUSE);
  assert.deepEqual([1, 2, 3, 4, 9].map(modulesIn), [3, 4, 5, 5, 5]); assert.equal(fuseFor(FUSE, 3), FUSE + 60_000);
});

test('secrets: the barrel for one, the manual for the others, nothing for the TV', () => {
  for (const [n, mode] of [[4, 'pairs'], [6, 'trios'], [9, 'trios']] as const) {
    const t = new Table(n, { powderKegTeams: mode }); for (const id of t.ids) assert.deepEqual(t.priv(id), { role: null, modules: [], pages: [], solved: [], half: null });
    t.wait(TEAMS_MS); for (const id of t.ids) { const x = t.priv(id); assert.ok(x.role); assert.equal(x.modules.length + x.pages.length, 0, 'nothing to read before the fuse is lit'); }
    t.wait(introMs(1));
    for (const k of t.p.teams.keys()) {
      const { barrelId, manualIds } = t.p.teams[k]!, hands = t.priv(barrelId!); assert.equal(hands.role, 'barrel'); assert.equal(hands.pages.length, 0); assert.equal(hands.modules.length, 3);
      for (const id of manualIds) { const x = t.priv(id); assert.equal(x.role, 'manual'); assert.equal(x.modules.length, 0); assert.equal(x.pages.length, 3); if (mode === 'trios') { assert.ok(manualIds.includes(x.half!.otherId) && x.half!.otherId !== id); } else assert.equal(x.half, null); }
    }
    const pub = JSON.stringify(t.p); for (const word of ['hoses":', 'flashes', 'order', 'target', 'cut', 'rules', 'columns', 'pressure', 'answers']) assert.ok(!pub.includes(word), word);
    for (const id of t.ids) for (const m of t.priv(id).modules) for (const word of ['cut', 'order', 'target', 'answers', 'heldAt']) assert.ok(!(word in m), word);
  }
});

test('equally hard: same modules and same manual for everybody, but never the same answer', () => {
  for (let i = 1; i <= 80; i++) {
    seed(i); const t = new Table(i % 2 ? 6 : 9).live(), sorted = t.p.teams.map((_, k) => [...t.views(k)].sort((x, y) => x.kind.localeCompare(y.kind)));
    const size = (v: ModuleView) => (v.kind === 'hoses' ? v.hoses.length : v.kind === 'lights' ? v.stages : 4);
    sorted[0]!.forEach((m, j) => {
      for (const other of sorted) { assert.equal(other[j]!.kind, m.kind); assert.equal(size(other[j]!), size(m)); } assert.deepEqual(t.page(0, m.kind), t.page(1, m.kind));
      const answers = t.s.teams.map((x) => answerIn(x.modules.find((y) => y.kind === m.kind)!)); assert.equal(new Set(answers).size, answers.length, `${m.kind}: ${answers}`);
    });
  }
});

test('disarming: whoever finishes first wins, 10 per module and 50 for the round', () => {
  const t = new Table(4).live().solve(1, 0); assert.equal(t.p.teams[1]!.done, 1); t.solveAll(0);
  assert.deepEqual([t.p.subPhase, t.p.winner, t.p.wonBy, t.p.teams[0]!.state], ['end', 0, 'disarmed', 'disarmed']);
  assert.deepEqual(t.p.teams.map((x) => x.gained), [3 * MODULE_POINTS + WIN_POINTS, MODULE_POINTS]);
  const scores = game.getPhaseScores(t.s); for (const id of t.p.teams[0]!.ids) assert.equal(scores[id], 80); for (const id of t.p.teams[1]!.ids) assert.equal(scores[id], 10);
  assert.ok(!game.isPhaseOver(t.s)); t.wait(END_MS); assert.ok(game.isPhaseOver(t.s)); assert.ok(!game.isGameOver(t.s)); assert.equal(t.p.news.at(-1)!.kind, 'disarmed');
});

test('mistakes: the fuse burns faster and the third one blows it up', () => {
  const t = new Table(4).live(); const left = () => t.p.teams[0]!.leftMs; t.run(10_000); assert.equal(left(), FUSE - 10_000);
  t.miss(0); assert.deepEqual([t.p.teams[0]!.errors, t.p.teams[0]!.speed], [1, SPEED[1]]); t.miss(0); assert.equal(t.p.teams[0]!.errors, 1, 'a double tap is one mistake');
  const at = left(); t.run(10_000); assert.equal(left(), at - 13_000); assert.equal(t.p.teams[1]!.leftMs, FUSE - 20_000, 'the other fuse is not to blame');
  t.miss(0).wait(CALM_MS); assert.equal(t.p.teams[0]!.speed, SPEED[2]); assert.equal(t.p.subPhase, 'live'); t.miss(0);
  assert.deepEqual([t.p.teams[0]!.state, t.p.teams[0]!.errors, t.p.subPhase, t.p.winner, t.p.wonBy], ['boom', MAX_ERRORS, 'end', 1, 'standing']); assert.deepEqual(t.p.teams.map((x) => x.gained), [0, WIN_POINTS]);
});

test('three teams: one blows up and the other two go on', () => {
  const t = new Table(6).live(); for (let i = 0; i < 3; i++) t.miss(0).wait(CALM_MS); assert.deepEqual([t.p.teams[0]!.state, t.p.subPhase], ['boom', 'live']);
  assert.equal(t.priv(t.p.teams[0]!.ids[0]!).modules.length + t.priv(t.p.teams[0]!.ids[1]!).modules.length, 0, 'nothing left to touch'); const id = t.hands(0); t.do(id, 'touch', { module: 0, at: 0 }); assert.equal(t.p.teams[0]!.errors, 3);
  const frozen = t.p.teams[0]!.leftMs; t.run(3000); assert.equal(t.p.teams[0]!.leftMs, frozen); t.solveAll(2); assert.deepEqual([t.p.winner, t.p.wonBy], [2, 'disarmed']);
});

test('out of time: whoever made more mistakes goes first; with none, everybody goes', () => {
  const t = new Table(4).live().miss(0).run(FUSE / SPEED[1]! + 200); assert.deepEqual([t.p.winner, t.p.wonBy, t.p.teams[0]!.state, t.p.teams[0]!.leftMs], [1, 'standing', 'boom', 0]);
  const u = new Table(6).live().run(FUSE + 200); assert.deepEqual([u.p.winner, u.p.wonBy, u.p.subPhase], [null, null, 'end']); assert.ok(u.p.teams.every((x) => x.state === 'boom' && x.gained === 0));
});

test('the valve: lamp only while held, forgiving before it and around the number', () => {
  const find = () => { for (let i = 1; ; i++) { seed(i); const t = new Table(4).live(); if (t.at(0, 'valve') >= 0) return t; } };
  let t = find(), i = t.at(0, 'valve'), id = t.hands(0); const lamp = () => (t.views(0)[i] as Extract<ModuleView, { kind: 'valve' }>).lamp;
  assert.equal(lamp(), null); t.do(id, 'hold', { module: i }); assert.notEqual(lamp(), null); t.wait(300).do(id, 'release', { module: i, at: 0 }); assert.deepEqual([lamp(), t.p.teams[0]!.errors], [null, 0], 'too early is not a mistake');
  t.do(id, 'hold', { module: i }).run(5000).do(id, 'let-go'); assert.deepEqual([lamp(), t.p.teams[0]!.errors], [null, 0], 'neither is a finger that slips'); t.do(id, 'release', { module: i, at: 3 }); assert.equal(t.p.teams[0]!.errors, 0, 'nobody was holding it');
  t.do(id, 'hold', { module: i }); const n = answer(t.views(0)[i]!, t.page(0, 'valve'))!; t.run(LAMP_MS + (n + 1) * DIAL_STEP_MS + 100).do(id, 'release', { module: i, at: n }); assert.equal(t.p.teams[0]!.errors, 1, 'a number that was long gone');
  t.wait(CALM_MS); t.do(id, 'hold', { module: i }).run(LAMP_MS + (n - 1) * DIAL_STEP_MS + 1500).do(id, 'release', { module: i, at: n }); assert.ok(t.views(0)[i]!.solved, 'the network was late, the finger was not');
  t = find(); i = t.at(0, 'valve'); id = t.hands(0); t.do(id, 'hold', { module: i }); const m = answer(t.views(0)[i]!, t.page(0, 'valve'))!; t.run(LAMP_MS + (DIAL_MAX + m - 1) * DIAL_STEP_MS + 400).do(id, 'release', { module: i, at: m }); assert.ok(t.views(0)[i]!.solved, 'second time around');
});

test('only the hands on the barrel, and only real parts of it', () => {
  const t = new Table(4).live(), id = t.hands(0), before = JSON.stringify(t.p.teams); const reader = t.p.teams[0]!.manualIds[0]!;
  t.do(reader, 'touch', { module: 0, at: 0 }).do('nobody', 'touch', { module: 0, at: 0 });
  for (const data of [null, {}, { module: 9, at: 0 }, { module: '0', at: 0 }, { module: 0 }, { module: 0, at: 99 }, { module: 0, at: -1 }, { module: 0, at: 0.5 }, { module: 0, at: NaN }, { module: -1, at: 0 }, 'x', 5]) for (const type of ['touch', 'hold', 'release', 'let-go', 'other']) if (!(type === 'hold' && (data as { module?: unknown })?.module === 0)) t.do(id, type, data);
  assert.equal(JSON.stringify(t.p.teams), before);
  const u = new Table(4); u.do(u.hands(0), 'touch', { module: 0, at: 0 }); assert.equal(u.p.teams[0]!.errors, 0, 'not before the fuse is lit');
});

test('roles rotate: everybody has every part the same number of times', () => {
  for (const [n, mode, size] of [[4, 'pairs', 2], [9, 'trios', 3]] as const) {
    const t = new Table(n, { powderKegTeams: mode }, 2), hands = new Map<string, number>(), first = new Map<string, number>(); let manual = '';
    for (let r = 1; r <= 2 * size; r++) {
      assert.equal(t.p.round, r); t.live(); assert.equal(t.p.kinds.length, modulesIn(r)); const now = JSON.stringify(t.page(0, t.p.kinds[0]!)); assert.notEqual(now, manual); manual = now;
      for (const k of t.p.teams.keys()) { hands.set(t.hands(k), (hands.get(t.hands(k)) ?? 0) + 1); const id = t.p.teams[k]!.manualIds[0]!; first.set(id, (first.get(id) ?? 0) + 1); }
      t.solveAll(r % t.p.teams.length).wait(END_MS); assert.equal(game.isGameOver(t.s), r === 2 * size); if (r < 2 * size) t.s = game.nextPhase(t.s);
    }
    for (const id of t.ids) { assert.equal(hands.get(id), 2); assert.equal(first.get(id), 2); }
  }
});

test('no signal: the fuse waits, then the part changes hands, then it goes back', () => {
  let t = new Table(4).live(); const [hands, reader] = [t.hands(0), t.p.teams[0]!.manualIds[0]!]; t.solve(0, 0).run(1000); const left = t.p.teams[0]!.leftMs, other = t.p.teams[1]!.leftMs;
  t.here(hands).wait(100).run(GRACE_MS - 300); assert.ok(t.p.teams[0]!.waiting); assert.ok(left - t.p.teams[0]!.leftMs <= 100, 'stopped'); assert.ok(other - t.p.teams[1]!.leftMs >= GRACE_MS - 300, 'the others go on');
  assert.equal(t.priv(reader).role, 'manual'); t.run(400); assert.ok(!t.p.teams[0]!.waiting); assert.deepEqual([t.priv(reader).role, t.priv(reader).modules.length, t.priv(reader).pages.length, t.priv(reader).modules[0]!.solved], ['both', 3, 3, true]);
  t.solve(0, 1); assert.equal(t.p.teams[0]!.done, 2, 'alone, but possible'); t.here(); const before = t.s; t.wait(100); assert.notEqual(t.s, before, 'everybody hears about it'); assert.deepEqual([t.priv(hands).role, t.priv(reader).role, t.p.teams[0]!.done], ['barrel', 'manual', 2]);
  // Coming back in time changes nothing
  t = new Table(4).live(); const x = t.hands(0); t.here(x).wait(100).run(3000).here().wait(100); assert.deepEqual([t.hands(0), t.p.teams[0]!.waiting], [x, false]);
  // Trios: the barrel changes hands, or one person gets the whole manual
  t = new Table(6, { powderKegTeams: 'trios' }).live(); const kind = t.p.kinds[0]!, [a, b] = t.p.teams[0]!.manualIds as [string, string], whole = JSON.stringify(t.page(0, kind)); t.here(b).run(GRACE_MS + 200); assert.deepEqual([t.priv(a).role, t.priv(a).half], ['manual', null]); assert.equal(JSON.stringify(t.page(0, kind)), whole);
  t.here(t.hands(0)).run(GRACE_MS + 200); assert.equal(t.p.teams[0]!.manualIds.length, 1); assert.notEqual(t.hands(0), t.p.teams[0]!.manualIds[0]);
});

test('no signal: nobody can stop the fuse for ever, and an empty team still blows up', () => {
  const t = new Table(4).live(), id = t.hands(0); const start = t.p.teams[0]!.leftMs; for (let i = 0; i < 12; i++) t.here(id).wait(100).run(6000).here().wait(100);
  assert.ok(start - t.p.teams[0]!.leftMs >= 12 * 6200 - PATIENCE_MS - 2500, `${start - t.p.teams[0]!.leftMs}`);
  const u = new Table(4).live(); u.here(...u.p.teams[0]!.ids).run(FUSE - 20_000); assert.equal(u.p.subPhase, 'live'); assert.equal(u.hands(0), null); u.solveAll(1); assert.equal(u.p.winner, 1);
  // Gone since the round before: no waiting
  const v = new Table(4, {}, 2).live(), gone = v.hands(0); v.here(gone).run(GRACE_MS + 200).solveAll(1).wait(END_MS); v.s = game.nextPhase(v.s); v.here(gone).live().wait(100); assert.ok(!v.p.teams[0]!.waiting); assert.equal(v.priv(v.hands(0)).role, 'both');
});

test('halves of a manual: it does not matter who reads first', () => {
  seed(11);
  for (let n = 0; n < 1000; n++) {
    const manual = writeManual(), kind = KINDS[n % KINDS.length]!, [a] = pagesOf(manual, [kind], 1), [b] = pagesOf(manual, [kind], 2);
    const m = buildModule(kind, manual, 2), view = viewOf(m.kind === 'valve' ? { ...m, heldAt: 1 } : m);
    assert.equal(answer(view, join(b!, a!)), answer(view, join(a!, b!)), kind);
  }
});

test('a phone that drops or comes back only lets go of the valve it was holding', () => {
  const lampOf = (t: Table, k: number) => (t.views(k)[t.at(k, 'valve')] as Extract<ModuleView, { kind: 'valve' }>).lamp;
  for (let i = 1; ; i++) {
    seed(i); const t = new Table(9).live(); if (t.at(0, 'valve') < 0) continue;
    const hands = t.hands(1), [reader] = t.p.teams[1]!.manualIds, [other] = t.p.teams[0]!.manualIds, far = t.hands(0);
    t.do(hands, 'hold', { module: t.at(1, 'valve') }); const lamp = lampOf(t, 1); assert.notEqual(lamp, null);
    const holds = (what: string) => { assert.equal(t.hands(1), hands); assert.equal(lampOf(t, 1), lamp, what); };
    t.here(other!); holds('a reader of another team drops'); t.here(); holds('and comes back');
    t.here(far); holds('the hands of another team drop'); t.run(GRACE_MS + 500); holds('and give the barrel away'); t.here(); holds('and take it back');
    t.here(reader!); holds('their own reader drops'); t.run(GRACE_MS + 500); holds('and gives the pages away'); t.here(); holds('and takes them back');
    t.here(hands); assert.equal(lampOf(t, 1), null, 'whoever was holding it drops');
    break;
  }
});

test('whoever comes back to the barrel finds the valve free', () => {
  for (let i = 1; ; i++) {
    seed(i); const t = new Table(4).live(), k = t.at(0, 'valve'); if (k < 0) continue;
    const first = t.hands(0); t.here(first).run(GRACE_MS + 500); const second = t.hands(0); assert.notEqual(second, first);
    t.do(second, 'hold', { module: k }).here(); assert.equal(t.hands(0), first);
    assert.equal((t.views(0)[k] as Extract<ModuleView, { kind: 'valve' }>).lamp, null); break;
  }
});

test('somebody holding the valve drops: it lets go by itself', () => {
  for (let i = 1; ; i++) { seed(i); const t = new Table(4).live(), k = t.at(0, 'valve'); if (k < 0) continue; const id = t.hands(0); t.do(id, 'hold', { module: k }).here(id); const v = t.views(0)[k] as Extract<ModuleView, { kind: 'valve' }>; assert.equal(v.lamp, null); assert.equal(t.p.teams[0]!.errors, 0); break; }
});

test('awards: hands, voice and mistakes', () => {
  const t = new Table(6, { powderKegTeams: 'trios' }).live().miss(1).solveAll(0), { barrelId, manualIds } = t.p.teams[0]!, by = Object.fromEntries(game.getAwards!(t.s).map((a) => [a.title, a]));
  assert.deepEqual(by['Mãos de Fada']!.ids, [barrelId]); assert.deepEqual([...by['Manual Ambulante']!.ids].sort(), [...manualIds].sort()); assert.deepEqual(by['Pavio Curto']!.ids, [t.p.teams[1]!.barrelId]); assert.match(by['Pavio Curto']!.detail, /^1 erro /); assert.match(by['Mãos de Fada']!.detail, /3 partes/);
  assert.deepEqual(game.getAwards!(new Table(4).live().run(FUSE + 200).s), []);
});

test('somebody leaves during the countdown: uneven teams still play', () => {
  for (const [n, mode] of [[3, 'pairs'], [5, 'pairs'], [5, 'trios'], [8, 'trios']] as const) { const t = new Table(n, { powderKegTeams: mode }).live(); assert.ok(t.p.teams.every((x) => x.ids.length && x.barrelId && x.manualIds.length)); t.solveAll(t.p.teams.length - 1); assert.equal(t.p.winner, t.p.teams.length - 1); }
});

test('300 random matches: always an end, never a stuck team, points add up', () => {
  for (let n = 1; n <= 300; n++) {
    const rnd = seed(n), [count, mode] = one([[4, 'pairs'], [6, 'pairs'], [6, 'trios'], [9, 'trios']] as const, rnd), t = new Table(count, { powderKegTeams: mode, powderKegFuseMs: one([120_000, 180_000, 240_000], rnd) }), total = new Map<string, number>(); let gone: string[] = [];
    for (let guard = 0; ; guard++) {
      assert.ok(guard < 6000, `match ${n} never ends`); t.wait(one([100, 400, 900], rnd));
      if (rnd() < 0.02) { gone = t.ids.filter(() => rnd() < 0.25); t.here(...gone); }
      const { p } = t; assert.ok(p.teams.every((x) => x.leftMs >= 0 && x.leftMs <= p.fuseMs && x.errors <= MAX_ERRORS && x.done <= p.kinds.length));
      if (p.subPhase === 'live') {
        const k = Math.floor(rnd() * p.teams.length), team = p.teams[k]!;
        if (team.state === 'lit' && team.barrelId && !gone.includes(team.barrelId)) {
          if (rnd() < 0.04) { if (t.views(k).some((m) => !m.solved && m.kind !== 'valve')) t.miss(k); } else if (rnd() < 0.05) t.solve(k, Math.floor(rnd() * p.kinds.length)); else t.do(team.barrelId, one(['hold', 'let-go'], rnd), { module: Math.floor(rnd() * 5) });
        }
      }
      if (!game.isPhaseOver(t.s)) continue;
      for (const [id, v] of Object.entries(game.getPhaseScores(t.s))) total.set(id, (total.get(id) ?? 0) + v);
      assert.ok(t.p.teams.filter((x) => x.gained >= WIN_POINTS).length <= 1); if (game.isGameOver(t.s)) break; t.s = game.nextPhase(t.s); t.here(...gone);
    }
    for (const team of t.p.teams) for (const id of team.ids) assert.equal(total.get(id), team.score); assert.equal(t.p.round, t.p.totalRounds);
  }
});
