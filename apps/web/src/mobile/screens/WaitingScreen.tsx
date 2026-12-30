import { useRoomStore } from '../../stores/room.store.ts';
import { Avatar } from '../../shared/components/Avatar.tsx';
import { GameLogo } from '../../shared/pixel/art.tsx';
import { themeFor } from '../../theme/games.ts';
import { sfx } from '../../audio/sound.ts';

/** The lobby on a phone: you're in, this is what's coming. */
export default function WaitingScreen() {
  const room = useRoomStore((s) => s.room);
  const myId = useRoomStore((s) => s.myPlayerId);
  if (!room) return null;
  const seat = room.players.findIndex((p) => p.id === myId);
  const me = room.players[seat];
  const theme = themeFor(room.currentGameId);

  return (
    <div className="scroll-soft flex min-h-0 flex-1 flex-col items-center gap-5 overflow-y-auto px-5 pb-5 pt-6">
      {me && (
        <button type="button" onClick={() => sfx.join(seat)} aria-label="Brindar" className="flex flex-col items-center [-webkit-touch-callout:none] active:-translate-y-2">
          <Avatar avatarId={me.avatarId} size={8} />
          <span className="-mt-1 h-3 w-44 bg-[#E0A15C]" /><span className="h-2 w-44 bg-[#8A4B22]" />
        </button>
      )}
      <div className="text-center" role="status">
        <h1 className="font-display text-4xl leading-none">Você está no balcão</h1>
        <p className="mt-2 text-lg text-lilac">O jogo começa na TV. Toque no seu personagem para brindar.</p>
      </div>

      {room.currentGameId && (
        <section className="px px-foam w-full max-w-sm p-4">
          <div className="mb-3 flex items-center gap-3"><GameLogo gameId={room.currentGameId} size={3} /><h2 className="font-display text-3xl leading-none">{room.currentGameName}</h2></div>
          <ol className="flex flex-col gap-2">
            {theme.steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3 text-base font-semibold leading-snug">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-ink font-display text-lg" style={{ color: theme.color }}>{i + 1}</span>{s}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="flex flex-wrap justify-center gap-x-1 gap-y-3" aria-label="Jogadores na sala">
        {room.players.filter((p) => p.id !== myId).map((p) => (
          <div key={p.id} className="flex w-[4.5rem] flex-col items-center">
            <Avatar avatarId={p.avatarId} size={2.75} connected={p.connected} />
            <span className="w-full truncate text-center text-sm">{p.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
