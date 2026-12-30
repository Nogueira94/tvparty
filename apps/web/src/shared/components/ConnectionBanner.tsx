import { useEffect, useState } from 'react';
import { useRoomStore } from '../../stores/room.store.ts';

/** Appears only when the connection has been down long enough to matter. */
export function ConnectionBanner() {
  const online = useRoomStore((s) => s.connectionStatus === 'connected');
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (online) { setShow(false); return; }
    const id = setTimeout(() => setShow(true), 1500);
    return () => clearTimeout(id);
  }, [online]);
  if (!show) return null;
  return (
    <div role="alert" className="absolute inset-x-0 bottom-0 z-50 bg-brasa py-[0.75em] text-center text-base font-bold text-ink [html.tv_&]:text-3xl">
      Sem conexão com o servidor. Tentando voltar…
    </div>
  );
}
