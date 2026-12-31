import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import type { GameInfo, GameSettings } from '@tv-party-games/shared';
import { useRoomStore } from '../../stores/room.store.ts';
import { Button } from '../../shared/components/Button.tsx';
import { GameLogo, Icon } from '../../shared/pixel/art.tsx';
import { getSocket } from '../../socket.ts';
import { leaveRoom } from '../../session.ts';
import { sfx } from '../../audio/sound.ts';
import { themeFor } from '../../theme/games.ts';
import { DRAW_CATEGORIES } from '../../types/napkin-draw.ts';
import { PlayersBar } from '../components/PlayersBar.tsx';
import { GamePicker, playersLabel } from '../components/GamePicker.tsx';
import { Caneco } from '../components/Caneco.tsx';
import { cue, LINES, pick } from '../caneco.ts';

export const LOBBY_COUNTER = 11;

const defaultRounds = (g: GameInfo) =>
  g.roundOptions && !g.roundOptions.includes(g.totalRounds) ? g.roundOptions[Math.floor(g.roundOptions.length / 2)]! : g.totalRounds;

/** The address phones can actually reach, even when the TV itself opened "localhost". */
function useJoinHost(): string {
  const lanIp = useRoomStore((s) => s.lanIp);
  const { hostname, host, port } = window.location;
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  return local && lanIp ? `${lanIp}${port ? `:${port}` : ''}` : host;
}

export default function LobbyScreen() {
  const room = useRoomStore((s) => s.room)!;
  const games = useRoomStore((s) => s.availableGames);
  const { pickerOpen, setPickerOpen, setConfirm } = useRoomStore();
  const game = games.find((g) => g.id === room.currentGameId) ?? null;
  const [rounds, setRounds] = useState(1);
  const [settings, setSettings] = useState<GameSettings>({});
  const [refused, setError] = useState<string | null>(null);
  // The game that has just ended by itself says why here
  const broken = useRoomStore((s) => s.error), forget = useRoomStore((s) => s.setError);
  const error = refused ?? broken;
  const host = useJoinHost();

  useEffect(() => {
    if (!game) return;
    setRounds(defaultRounds(game));
    setSettings({});
    setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id]);

  const here = room.players.filter((p) => p.connected).length;
  const missing = game ? Math.max(0, game.minPlayers - here) : 0;
  const tooMany = game ? here > game.maxPlayers : false;
  const odd = !!game?.evenPlayers && here % 2 === 1;
  const inTeams = [settings.napkinDrawMode, settings.hotOrColdMode, settings.lastCallMode].includes('group') || settings.orderUpMode === 'rivals';
  const fewForTeams = inTeams && here < 4;
  const kegTeams = settings.powderKegTeams ?? (here > 6 ? 'trios' : 'pairs');
  const wrongCount = game?.id === 'powder-keg' ? kegCount(here, kegTeams) : null;
  const record = game && room.records?.[game.id];
  const canStart = !!game && missing === 0 && !tooMany && !odd && !fewForTeams && !wrongCount;

  useEffect(() => {
    if (here > 0) return;
    cue('holding_sign', pick(LINES.empty), 6000);
    const id = setInterval(() => cue('pointing', pick(LINES.empty), 5000), 12000);
    return () => clearInterval(id);
  }, [here]);

  function start() {
    forget(null);
    getSocket().emit('host:start-game', { rounds, settings }, (res) => setError(res.ok ? null : res.error ?? 'Não deu para começar.'));
  }

  function pickGame(gameId: string) {
    forget(null);
    getSocket().emit('host:select-game', { gameId }, (res) => {
      if (res.ok) setPickerOpen(false); else setError(res.error ?? null);
    });
  }

  const theme = themeFor(game?.id);
  const status = error
    ?? (tooMany ? `Este jogo leva até ${game!.maxPlayers} jogadores`
      : missing > 0 ? (here === 0 ? `Esperando jogadores (mínimo ${game!.minPlayers})` : `Falta${missing > 1 ? 'm' : ''} ${missing} jogador${missing > 1 ? 'es' : ''}`)
      : odd ? `${here} jogadores: falta 1 para fechar as duplas`
      : fewForTeams ? `${here} jogadores: ${settings.orderUpMode === 'rivals' ? 'com dois bares' : 'em grupo'}, falta${here < 3 ? 'm' : ''} mais ${4 - here}`
      : wrongCount ?? `${here} jogador${here === 1 ? '' : 'es'} no balcão`);
  const minutes = game?.id === 'three-clues' ? cluesMinutes(here, rounds, settings) : game?.id === 'napkin-draw' ? drawingMinutes(here, rounds, settings)
    : game?.id === 'hot-or-cold' ? thermoMinutes(here, rounds, settings) : game?.id === 'last-call' ? lastRoundMinutes(here, rounds, settings) : game?.id === 'order-up' ? barMinutes(settings) : game?.id === 'powder-keg' ? kegMinutes(rounds, kegTeams, settings)
    : game?.id === 'stop' ? stopMinutes(rounds, settings) : game?.estimatedMinutes;

  return (
    <div className="absolute inset-0">
      <div className="absolute inset-0" aria-hidden={pickerOpen}>
      <div className="absolute inset-x-8 top-6 flex gap-9">
        {/* How to get in: the one thing everybody must read from the sofa */}
        <section className="px px-foam flex w-[56rem] gap-8 p-7 [--n:0.375rem]" aria-label="Entrar na sala">
          <QRCodeSVG
            value={`http${window.location.protocol === 'https:' ? 's' : ''}://${host}/join/${room.code}`}
            bgColor="#FFF4DC" fgColor="#1C0C33" level="M"
            style={{ width: '23.5rem', height: '23.5rem', flexShrink: 0 }} shapeRendering="crispEdges"
          />
          <div className="flex min-w-0 flex-1 flex-col justify-between">
            <div className="flex items-center gap-3 font-display text-4xl leading-tight">
              <Icon name="phone" size={2.6} />Aponte a câmera
            </div>
            <div>
              <div className="text-2xl text-ink/75">ou abra no celular</div>
              <div className={`font-bold leading-tight ${host.length > 21 ? 'text-xl' : 'text-[1.6rem]'}`}>{host}/join</div>
            </div>
            <div>
              <div className="text-2xl text-ink/75">Código da sala</div>
              <div className="font-display text-[7.6rem] leading-[0.95] tracking-[0.06em]" data-testid="room-code">{room.code}</div>
            </div>
          </div>
        </section>

        <section className="flex min-w-0 flex-1 flex-col gap-5 pt-1" aria-label="Jogo escolhido">
          <div className="flex items-start gap-5">
            {game && <GameLogo gameId={game.id} size={6.5} />}
            <div className="min-w-0 flex-1">
              <h1 className="w-fit font-display text-6xl leading-none" style={{ color: theme.color }}>{game?.name ?? 'Escolha um jogo'}</h1>
              {game && <p className="mt-2 text-2xl text-lilac">{playersLabel(game)} jogadores{game.evenPlayers ? ', em número par' : ''}, cerca de {minutes} min{record ? <>. Recorde da noite: <b className="text-beer">{record}</b></> : null}</p>}
            </div>
          </div>

          {game && (
            <ol className="flex flex-col gap-2">
              {theme.steps.map((text, i) => (
                <li key={text} className="flex items-center gap-4 text-[1.7rem] leading-snug">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center bg-ink font-display text-3xl" style={{ color: theme.color }}>{i + 1}</span>
                  {text}
                </li>
              ))}
            </ol>
          )}

          {game && <Options game={game} here={here} rounds={rounds} setRounds={setRounds} settings={settings} setSettings={setSettings} />}
        </section>
      </div>

      <div className="absolute inset-x-8 flex items-center gap-5" style={{ top: '33.5rem' }}>
        <Button primary={canStart} variant="go" size="xl" sound="none" disabled={!canStart} key={String(canStart)}
          onClick={() => { sfx.open(); start(); }}>Começar</Button>
        <p className={`text-3xl font-semibold ${error || tooMany ? 'text-ember' : 'text-foam'}`} role="status">{status}</p>
        <span className="flex-1" />
        <Button variant="quiet" size="lg" onClick={() => setPickerOpen(true)} {...(!game ? { primary: true } : {})}><Icon name="swap" size={1.5} />Trocar de jogo</Button>
        <Button variant="quiet" size="lg" sound="back" onClick={() => (room.players.length ? setConfirm('room') : leaveRoom())}><Icon name="door" size={1.5} />Fechar sala</Button>
      </div>

      <PlayersBar players={room.players} counter={LOBBY_COUNTER} max={9} seats={8} showWins />
      <div className="absolute right-6" style={{ bottom: `${LOBBY_COUNTER - 1}rem` }}><Caneco size={16} /></div>
      </div>

        {pickerOpen && (
          <motion.div data-nav-scope role="dialog" aria-label="Trocar de jogo" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ duration: 0.15 }} className="absolute inset-0 z-30 bg-ink/95 px-9 pt-7">
            <div className="mb-6 flex h-[4.5rem] items-center gap-6">
              <Button variant="quiet" size="lg" sound="back" onClick={() => setPickerOpen(false)}>Voltar</Button>
              <h2 className="font-display text-6xl">E agora, o que vai ser?</h2>
            </div>
            <GamePicker games={games} onPick={pickGame} current={room.currentGameId} />
          </motion.div>
        )}
    </div>
  );
}

/** Turns times their length, plus the time it takes to sit down and read the score. */
function cluesMinutes(here: number, times: number, s: GameSettings): number {
  const n = Math.max(4, here + (here % 2));
  const turns = s.cluesMode === 'individual' ? (n / 2) * times : 2 * Math.ceil((n / 2) * times / 2);
  return Math.max(1, Math.round((turns * ((s.cluesTurnMs ?? 60_000) + 25_000)) / 60_000));
}

/** People rarely need the whole time; then there is choosing the word and reading the score. */
function drawingMinutes(here: number, times: number, s: GameSettings): number {
  const n = Math.max(3, here);
  const turns = (s.napkinDrawMode === 'group' ? n + (n % 2) : n) * times;
  return Math.max(1, Math.round((turns * ((s.napkinDrawTurnMs ?? 90_000) * 0.7 + 20_000)) / 60_000));
}

/** A clue, a guess, the point falling and the score. */
function thermoMinutes(here: number, times: number, s: GameSettings): number {
  const n = Math.max(3, here);
  const turns = (s.hotOrColdMode === 'group' ? n + (n % 2) : n) * times;
  return Math.max(1, Math.round((turns * (20_000 + (s.hotOrColdGuessMs ?? 30_000) * 0.7 + 16_000)) / 60_000));
}

/** Measured over hundreds of simulated matches. */
function lastRoundMinutes(here: number, rounds: number, s: GameSettings): number {
  const n = Math.max(2, here), lives = s.lastCallLives ?? 3;
  const each = (s.lastCallMode === 'group' ? 1.9 : Math.min(3.1, 0.55 + 0.75 * Math.log2(n))) * (lives === 2 ? 0.7 : lives === 5 ? 1.45 : 1);
  return Math.max(1, Math.round(each * rounds));
}

const barMinutes = (s: GameSettings): number => (s.orderUpMode === 'rivals' ? 4 : { calm: 6, normal: 5, fire: 3 }[s.orderUpPace ?? 'normal']);

/** The draw, most of the time to write, a look at the answers, now and then an accusation, and the score. */
const stopMinutes = (rounds: number, s: GameSettings): number => Math.max(1, Math.round((rounds * (4_000 + (s.stopAnswerMs ?? 30_000) * 0.7 + 25_000)) / 60_000));

/** Rounds usually end with some fuse left; then there is the introduction and the score. */
function kegMinutes(times: number, teams: 'pairs' | 'trios', s: GameSettings): number {
  return Math.max(1, Math.round((times * (teams === 'pairs' ? 2 : 3) * ((s.powderKegFuseMs ?? 180_000) * 0.75 + 25_000)) / 60_000));
}

/** Why these people cannot make even teams, or null. */
function kegCount(here: number, teams: 'pairs' | 'trios'): string | null {
  const counts = teams === 'pairs' ? [4, 6] : [6, 9], who = `${here} jogadores: em ${teams === 'pairs' ? 'duplas' : 'trios'}`;
  if (here < 4 || counts.includes(here)) return null;
  const more = counts.find((n) => n > here);
  return more ? `${who}, falta${more - here > 1 ? 'm' : ''} ${more - here} para ${more}` : `${who}, são no máximo ${counts[1]}`;
}

function Options({ game, here, rounds, setRounds, settings, setSettings }: {
  game: GameInfo; here: number; rounds: number; setRounds: (n: number) => void;
  settings: GameSettings; setSettings: (s: GameSettings) => void;
}) {
  const mode = settings.profileGuessMode ?? 'unlimited';
  return (
    <div className="flex flex-wrap gap-x-10 gap-y-3">
      {game.id === 'three-clues' && <CluesOptions times={rounds} setTimes={setRounds} settings={settings} setSettings={setSettings} />}
      {game.id === 'napkin-draw' && <DrawingOptions times={rounds} setTimes={setRounds} settings={settings} setSettings={setSettings} />}
      {game.id === 'hot-or-cold' && <ThermoOptions times={rounds} setTimes={setRounds} settings={settings} setSettings={setSettings} />}
      {game.id === 'last-call' && <LastRoundOptions times={rounds} setTimes={setRounds} settings={settings} setSettings={setSettings} />}
      {game.id === 'order-up' && <BarOptions settings={settings} setSettings={setSettings} />}
      {game.id === 'powder-keg' && <KegOptions here={here} times={rounds} setTimes={setRounds} settings={settings} setSettings={setSettings} />}
      {game.roundOptions && !['three-clues', 'napkin-draw', 'hot-or-cold', 'last-call', 'powder-keg'].includes(game.id) && (
        <Row label={game.id === 'quiz-battle' ? 'Perguntas' : 'Rodadas'}>
          {game.roundOptions.map((n) => <Chip key={n} on={rounds === n} onClick={() => setRounds(n)}>{n}</Chip>)}
        </Row>
      )}
      {game.id === 'stop' && (
        <Row label="Tempo para responder">
          {[20, 30, 45, 60].map((s) => (
            <Chip key={s} on={(settings.stopAnswerMs ?? 30_000) === s * 1000} onClick={() => setSettings({ stopAnswerMs: s * 1000 })}>{s}s</Chip>
          ))}
        </Row>
      )}
      {game.id === 'quiz-battle' && (
        <Row label="Tempo">
          {[10, 20, 30].map((s) => (
            <Chip key={s} on={(settings.quizTimeLimitMs ?? 20_000) === s * 1000} onClick={() => setSettings({ quizTimeLimitMs: s * 1000 })}>{s}s</Chip>
          ))}
        </Row>
      )}
      {game.id === 'sleeping-village' && (
        <Row label="Debate">
          {[1, 2, 3].map((m) => (
            <Chip key={m} on={(settings.villageDebateMs ?? 120_000) === m * 60_000} onClick={() => setSettings({ villageDebateMs: m * 60_000 })}>{m} min</Chip>
          ))}
        </Row>
      )}
      {game.id === 'profile' && (
        <Row label="Palpites">
          <Chip on={mode === 'unlimited'} onClick={() => setSettings({ profileGuessMode: 'unlimited' })}>Livres</Chip>
          <Chip on={mode === 'one_per_tip'} onClick={() => setSettings({ profileGuessMode: 'one_per_tip' })}>1 por dica</Chip>
          {[3, 5].map((n) => (
            <Chip key={n} on={mode === 'limited' && settings.profileGuessLimit === n} onClick={() => setSettings({ profileGuessMode: 'limited', profileGuessLimit: n })}>{n} no total</Chip>
          ))}
        </Row>
      )}
    </div>
  );
}

function CluesOptions({ times, setTimes, settings, setSettings }: {
  times: number; setTimes: (n: number) => void; settings: GameSettings; setSettings: (s: GameSettings) => void;
}) {
  const set = (change: GameSettings) => setSettings({ ...settings, ...change });
  const { cluesMode = 'group', cluesWords = 10, cluesTurnMs = 60_000, cluesSkips = 3 } = settings;
  return (
    <>
      <Row label="Modo">
        <Chip on={cluesMode === 'group'} onClick={() => set({ cluesMode: 'group' })}>Em grupo</Chip>
        <Chip on={cluesMode === 'individual'} onClick={() => set({ cluesMode: 'individual' })}>Individual</Chip>
      </Row>
      <Row label="Palavras">{[5, 10, 15].map((n) => <Chip key={n} on={cluesWords === n} onClick={() => set({ cluesWords: n })}>{n}</Chip>)}</Row>
      <Row label="Tempo">{[45, 60, 90].map((s) => <Chip key={s} on={cluesTurnMs === s * 1000} onClick={() => set({ cluesTurnMs: s * 1000 })}>{s}s</Chip>)}</Row>
      <Row label="Pules">{[1, 3, 5].map((n) => <Chip key={n} on={cluesSkips === n} onClick={() => set({ cluesSkips: n })}>{n}</Chip>)}</Row>
      <Row label="Cada um joga">{[1, 2, 3].map((n) => <Chip key={n} on={times === n} onClick={() => setTimes(n)}>{n}x</Chip>)}</Row>
    </>
  );
}

function DrawingOptions({ times, setTimes, settings, setSettings }: {
  times: number; setTimes: (n: number) => void; settings: GameSettings; setSettings: (s: GameSettings) => void;
}) {
  const set = (change: GameSettings) => setSettings({ ...settings, ...change });
  const { napkinDrawMode = 'individual', napkinDrawTurnMs = 90_000 } = settings;
  const at = DRAW_CATEGORIES.findIndex((c) => c.id === settings.napkinDrawCategory);
  const turn = (by: number) => {
    sfx.move();
    const { napkinDrawCategory: _, ...rest } = settings;
    const { id } = DRAW_CATEGORIES[(at + by + DRAW_CATEGORIES.length) % DRAW_CATEGORIES.length]!;
    setSettings(id ? { ...rest, napkinDrawCategory: id } : rest);
  };
  return (
    <>
      <Row label="Modo">
        <Chip on={napkinDrawMode === 'individual'} onClick={() => set({ napkinDrawMode: 'individual' })}>Individual</Chip>
        <Chip on={napkinDrawMode === 'group'} onClick={() => set({ napkinDrawMode: 'group' })}>Em grupo</Chip>
      </Row>
      <Row label="Tempo">{[60, 90, 120].map((s) => <Chip key={s} on={napkinDrawTurnMs === s * 1000} onClick={() => set({ napkinDrawTurnMs: s * 1000 })}>{s}s</Chip>)}</Row>
      <Row label="Categoria">
        <button type="button" aria-label="Categoria anterior" onClick={() => turn(-1)} className="px press flex items-center px-3 text-lilac"><Icon name="back" size={1.6} /></button>
        <span className="px px-beer w-[17rem] whitespace-nowrap px-2 py-1.5 text-center font-display text-3xl leading-none" role="status">{DRAW_CATEGORIES[at]?.label}</span>
        <button type="button" aria-label="Próxima categoria" onClick={() => turn(1)} className="px press flex items-center px-3 text-lilac"><Icon name="arrow" size={1.6} /></button>
      </Row>
      <Row label="Cada um desenha">{[1, 2, 3].map((n) => <Chip key={n} on={times === n} onClick={() => setTimes(n)}>{n}x</Chip>)}</Row>
    </>
  );
}

interface OptionProps { times: number; setTimes: (n: number) => void; settings: GameSettings; setSettings: (s: GameSettings) => void }

function ThermoOptions({ times, setTimes, settings, setSettings }: OptionProps) {
  const { hotOrColdMode = 'individual', hotOrColdGuessMs = 30_000 } = settings;
  return (
    <>
      <Row label="Modo">
        <Chip on={hotOrColdMode === 'individual'} onClick={() => setSettings({ ...settings, hotOrColdMode: 'individual' })}>Individual</Chip>
        <Chip on={hotOrColdMode === 'group'} onClick={() => setSettings({ ...settings, hotOrColdMode: 'group' })}>Em grupo</Chip>
      </Row>
      <Row label="Tempo para palpitar">{[20, 30, 45].map((s) => <Chip key={s} on={hotOrColdGuessMs === s * 1000} onClick={() => setSettings({ ...settings, hotOrColdGuessMs: s * 1000 })}>{s}s</Chip>)}</Row>
      <Row label="Cada um dá a dica">{[1, 2, 3].map((n) => <Chip key={n} on={times === n} onClick={() => setTimes(n)}>{n}x</Chip>)}</Row>
    </>
  );
}

function LastRoundOptions({ times, setTimes, settings, setSettings }: OptionProps) {
  const { lastCallMode = 'individual', lastCallLives = 3 } = settings;
  return (
    <>
      <Row label="Modo">
        <Chip on={lastCallMode === 'individual'} onClick={() => setSettings({ ...settings, lastCallMode: 'individual' })}>Individual</Chip>
        <Chip on={lastCallMode === 'group'} onClick={() => setSettings({ ...settings, lastCallMode: 'group' })}>Em grupo</Chip>
      </Row>
      <Row label="Chopes por pessoa">{[2, 3, 5].map((n) => <Chip key={n} on={lastCallLives === n} onClick={() => setSettings({ ...settings, lastCallLives: n })}>{n}</Chip>)}</Row>
      <Row label="Rodadas">{[1, 3, 5].map((n) => <Chip key={n} on={times === n} onClick={() => setTimes(n)}>{n}</Chip>)}</Row>
    </>
  );
}

function KegOptions({ here, times, setTimes, settings, setSettings }: OptionProps & { here: number }) {
  const { powderKegTeams = here > 6 ? 'trios' : 'pairs', powderKegFuseMs = 180_000 } = settings;
  return (
    <>
      <Row label="Modo">
        <Chip on={powderKegTeams === 'pairs'} onClick={() => setSettings({ ...settings, powderKegTeams: 'pairs' })}>Duplas (4 ou 6)</Chip>
        <Chip on={powderKegTeams === 'trios'} onClick={() => setSettings({ ...settings, powderKegTeams: 'trios' })}>Trios (6 ou 9)</Chip>
      </Row>
      <Row label="Pavio">{[2, 3, 4].map((m) => <Chip key={m} on={powderKegFuseMs === m * 60_000} onClick={() => setSettings({ ...settings, powderKegFuseMs: m * 60_000 })}>{m} min</Chip>)}</Row>
      <Row label="Cada um no barril">{[1, 2, 3].map((n) => <Chip key={n} on={times === n} onClick={() => setTimes(n)}>{n}x</Chip>)}</Row>
    </>
  );
}

function BarOptions({ settings, setSettings }: Pick<OptionProps, 'settings' | 'setSettings'>) {
  const { orderUpMode = 'together', orderUpPace = 'normal' } = settings;
  return (
    <>
      <Row label="Modo">
        <Chip on={orderUpMode === 'together'} onClick={() => setSettings({ ...settings, orderUpMode: 'together' })}>Todos juntos</Chip>
        <Chip on={orderUpMode === 'rivals'} onClick={() => setSettings({ ...settings, orderUpMode: 'rivals' })}>Dois bares</Chip>
      </Row>
      <Row label="Movimento">
        {([['calm', 'Tranquilo'], ['normal', 'Normal'], ['fire', 'Pegando fogo']] as const).map(([id, label]) => <Chip key={id} on={orderUpPace === id} onClick={() => setSettings({ ...settings, orderUpPace: id })}>{label}</Chip>)}
      </Row>
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <div className="ml-2 text-2xl text-lilac">{label}</div>
      <div className="flex gap-1">{children}</div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={() => { sfx.tap(); onClick(); }}
      className={`px press px-4 py-1.5 font-display text-3xl leading-none ${on ? 'px-beer' : 'text-lilac'}`}>
      {children}
    </button>
  );
}
