import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { PlayedItem } from '@tv-party-games/shared';
import { fill } from './deck.js';
import type { Deck } from './deck.js';

/** Goes up whenever the module below has to change. */
export const CONTRACT = 1;

export interface MatchRecord {
  id: string;                          // the same if it is sent twice
  tv: string | null;                   // a random number the browser of the TV made up
  game: string;
  players: number;
  rounds: number;
  settings: Record<string, string | number | boolean>;
  startedAt: string;
  endedAt: string;
  finished: boolean;                   // false: somebody gave up in the middle
  played: PlayedItem[];
}

/** What a module in CONTENT_STORE exports. It lives outside this repository, and may be slow, broken or absent. */
export interface ContentModule {
  contract: number;
  /** Everything that can be played: deck id → items, in the format of the starter set. */
  load(): Promise<Record<string, unknown[]>>;
  /** What this TV has already played: deck id → keys, the oldest first. */
  seen(tv: string): Promise<Record<string, string[]>>;
  record(match: MatchRecord): Promise<void>;
  close?(): Promise<void>;
}

export interface StoreOptions {
  decks: readonly Deck<unknown>[];
  module?: string | undefined;         // path of the module; without it only the starter set is used
  cache?: string | undefined;          // file with the last good copy
  log?: (text: string) => void;
  reloadMs?: number;
  retryMs?: number;
  patienceMs?: number;
}

const MAX_WAITING = 200;               // matches kept while the module is down
const MAX_TRIES = 6;

/**
 * Between the matches and wherever the content comes from. Nothing here ever throws or keeps a match waiting:
 * when something fails there is the last good copy, and then the starter set.
 */
export class ContentStore {
  private module: ContentModule | null = null;
  private waiting: { match: MatchRecord; tries: number }[] = [];
  private timer: NodeJS.Timeout | null = null;
  private sending: Promise<boolean> | null = null;
  private closed = false;
  private readonly log: (text: string) => void;
  private readonly reloadMs: number;
  private readonly retryMs: number;
  private readonly patienceMs: number;

  constructor(private readonly options: StoreOptions) {
    this.log = options.log ?? ((text) => console.log(`[content] ${text}`));
    this.reloadMs = options.reloadMs ?? 10 * 60_000;
    this.retryMs = options.retryMs ?? 15_000;
    this.patienceMs = options.patienceMs ?? 10_000;
  }

  /** Resolves when the first attempt is over, well or badly. The server does not need to wait for it. */
  async start(): Promise<void> {
    if (!this.options.module) return;
    const copy = await this.readCache();
    if (copy) this.take(copy, 'the last good copy');
    await this.round();
  }

  async seen(tv: string): Promise<Record<string, string[]>> {
    if (!this.module) return {};
    try {
      const all = await this.within(this.module.seen(tv));
      return Object.fromEntries(Object.entries(all).filter(([, keys]) => Array.isArray(keys) && keys.every((k) => typeof k === 'string')));
    } catch (e) {
      this.log(`could not tell what this TV has played: ${reason(e)}`);
      return {};
    }
  }

  record(match: MatchRecord): void {
    if (!this.options.module || this.closed) return;
    this.waiting.push({ match, tries: 0 });
    if (this.waiting.length > MAX_WAITING) this.waiting.shift();
    // While the first round is not over there is no module, and it sends what is waiting when it ends
    void this.send().then((well) => { if (!well) this.again(this.retryMs); });
  }

  /** Last chance for what is waiting. */
  async close(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    // One that is refused goes to the end of the line: it must not take the others with it
    for (let left = this.waiting.length + 1; left > 0 && this.waiting.length; left--) {
      if (!(await this.send()) && this.waiting.length) this.waiting.push(this.waiting.shift()!);
    }
    this.closed = true;
    try { if (this.module?.close) await this.within(this.module.close()); } catch { /* going away anyway */ }
  }

  // ─── Internals ──────────────────────────────────────────────────────────────

  private async round(): Promise<void> {
    let well = false;
    try {
      this.module ??= await this.open();
      const all = await this.within(this.module.load());
      if (this.take(all, 'the store')) await this.writeCache(all);
      well = true;
    } catch (e) {
      this.log(`the store is not available: ${reason(e)}. What was already loaded stays`);
    }
    // It has just answered, so a match it refuses now is the problem, and not the connection
    if (well) well = await this.send(true);
    this.again(well ? this.reloadMs : this.retryMs);
  }

  private again(ms: number): void {
    if (this.timer) clearTimeout(this.timer);
    if (this.closed) return;
    this.timer = setTimeout(() => void this.round(), ms);
    this.timer.unref();
  }

  private async open(): Promise<ContentModule> {
    const found = (await import(pathToFileURL(resolve(this.options.module!)).href)) as Partial<ContentModule>;
    if (found.contract !== CONTRACT) throw new Error(`it speaks version ${found.contract} of the contract, and this game speaks ${CONTRACT}`);
    return found as ContentModule;
  }

  private take(all: unknown, from: string): boolean {
    const decks = (typeof all === 'object' && all !== null ? all : {}) as Record<string, unknown>;
    const said = this.options.decks.filter((d) => d.id in decks).map((d) => {
      const { kept, refused } = fill(d, decks[d.id]);
      return `${d.id} ${kept || 'starter set'}${refused ? ` (${refused} refused)` : ''}`;
    });
    this.log(`from ${from}: ${said.join(', ') || 'nothing'}`);
    return said.length > 0;
  }

  /** False when something is still waiting because the module failed. */
  private send(counts = false): Promise<boolean> {
    if (!this.module || !this.waiting.length) return Promise.resolve(true);
    return (this.sending ??= this.empty(this.module, counts));
  }

  private async empty(module: ContentModule, counts: boolean): Promise<boolean> {
    let well = true;
    while (this.waiting.length) {
      const next = this.waiting[0]!;
      try {
        await this.within(module.record(next.match));
        this.waiting = this.waiting.filter((x) => x !== next);
      } catch (e) {
        // The others wait for the next round, in the same order
        if (counts && ++next.tries >= MAX_TRIES) this.waiting = this.waiting.filter((x) => x !== next);
        this.log(`could not save a match: ${reason(e)}`);
        well = false;
        break;
      }
    }
    this.sending = null;
    return well;
  }

  private within<T>(promise: Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout;
    const late = new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error('no answer')), this.patienceMs); });
    return Promise.race([promise, late]).finally(() => clearTimeout(timer));
  }

  private async readCache(): Promise<unknown> {
    if (!this.options.cache) return null;
    try { return JSON.parse(await readFile(this.options.cache, 'utf8')) as unknown; } catch { return null; }
  }

  private async writeCache(all: unknown): Promise<void> {
    const { cache } = this.options;
    if (!cache) return;
    try {
      await mkdir(dirname(cache), { recursive: true });
      await writeFile(`${cache}.new`, JSON.stringify(all));
      await rename(`${cache}.new`, cache); // never half a file
    } catch (e) {
      this.log(`could not keep a copy: ${reason(e)}`);
    }
  }
}

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));
