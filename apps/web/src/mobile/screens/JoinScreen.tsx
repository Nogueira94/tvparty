import { useState } from 'react';
import type { FormEvent } from 'react';
import { AVATARS } from '@tv-party-games/shared';
import type { AvatarId } from '@tv-party-games/shared';
import { getSocket } from '../../socket.ts';
import { useRoomStore } from '../../stores/room.store.ts';
import { Button } from '../../shared/components/Button.tsx';
import { AvatarPicker } from '../../shared/components/Avatar.tsx';
import { Logo } from '../../shared/components/Logo.tsx';
import { MascotSimple } from '../../shared/mascot/Mascot.tsx';
import { sfx } from '../../audio/sound.ts';
import { seatIn } from '../../session.ts';

const remembered = (key: string) => { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } };
const NAME_KEY = 'tvpg:name', FACE_KEY = 'tvpg:face';

export default function JoinScreen() {
  const urlCode = /^\/join\/([^/]*)/.exec(window.location.pathname)?.[1]?.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) ?? '';
  const [name, setName] = useState(() => remembered(NAME_KEY));
  // The face of last time. The first time, a random one, so a full table doesn't end up as twelve wizards
  const [avatarId, setAvatarId] = useState<AvatarId>(() => (AVATARS.find((a) => a.id === remembered(FACE_KEY)) ?? AVATARS[Math.floor(Math.random() * AVATARS.length)]!).id);
  const [busy, setBusy] = useState(false);
  const error = useRoomStore((s) => s.error);
  const setError = useRoomStore((s) => s.setError);
  // Arriving here with an error means the room is gone: the code in the address is no use any more
  const [code, setCode] = useState(error ? '' : urlCode);
  const [step, setStep] = useState<'code' | 'who'>(!error && urlCode.length === 4 ? 'who' : 'code');

  function join(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    const seat = seatIn(code); // this phone was already in this room: the same person comes back
    getSocket().timeout(8000).emit('room:join', { code, name: name.trim(), avatarId, ...(seat && { seat: { playerId: seat.playerId, secret: seat.secret } }) }, (err, res) => {
      setBusy(false);
      if (err) { setError('A sala não respondeu. Você está no mesmo Wi-Fi da TV?'); return; }
      if (!res.ok) {
        setError(res.error ?? 'Não deu para entrar.');
        if (/sala/i.test(res.error ?? '')) setStep('code');
        return;
      }
      sfx.correct();
      try { localStorage.setItem(NAME_KEY, name.trim()); localStorage.setItem(FACE_KEY, avatarId); } catch { /* private mode */ }
    });
  }

  const alert = error && <p role="alert" className="mx-1 bg-ember px-4 py-2 text-center text-base font-bold leading-snug text-ink">{error}</p>;

  if (step === 'code') {
    return (
      <form className="flex flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-5 py-6" onSubmit={(e) => { e.preventDefault(); if (code.length === 4) { setError(null); sfx.tap(); setStep('who'); } }}>
        <div className="flex flex-col items-center"><Logo size={2.5} /><MascotSimple anim="waving" size={9} /></div>
        <div className="flex w-full max-w-sm flex-col gap-3">
          <label htmlFor="code" className="text-center text-xl font-semibold">Qual é o código na TV?</label>
          <input id="code" value={code} autoFocus autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="ABCD"
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
            className="field py-3 text-center font-display !text-6xl tracking-[0.2em]" />
          {alert}
          <Button type="submit" size="lg" sound="none" disabled={code.length < 4}>Continuar</Button>
        </div>
      </form>
    );
  }

  return (
    <form className="flex min-h-0 flex-1 flex-col gap-4 px-4 pb-4 pt-5" onSubmit={join}>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl">Quem é você?</h1>
        <button type="button" onClick={() => { sfx.back(); setStep('code'); }} className="px-2 py-2 text-base text-lilac underline underline-offset-4">Sala <b className="font-display text-xl text-beer">{code}</b></button>
      </div>
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={16} placeholder="Seu nome" aria-label="Seu nome" autoComplete="off" enterKeyHint="go"
        className="field px-4 py-3 text-2xl" />
      <div className="scroll-soft -mx-1 min-h-0 flex-1 overflow-y-auto pb-1"><AvatarPicker selected={avatarId} onSelect={setAvatarId} /></div>
      {alert}
      <Button type="submit" size="lg" sound="none" disabled={busy || !name.trim()}>{busy ? 'Entrando…' : 'Entrar'}</Button>
    </form>
  );
}
