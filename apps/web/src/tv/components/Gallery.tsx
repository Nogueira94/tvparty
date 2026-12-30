import { useState } from 'react';
import { motion } from 'framer-motion';
import type { GalleryItem } from '@tv-party-games/shared';
import { Button } from '../../shared/components/Button.tsx';
import { Icon } from '../../shared/pixel/art.tsx';
import { Napkin, StillDrawing } from '../../shared/drawing/Napkin.tsx';

const PER_PAGE = 8;

/** Every napkin of the game on the wall, eight at a time. */
export function Gallery({ items, onClose }: { items: GalleryItem[]; onClose: () => void }) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(items.length / PER_PAGE);
  const shown = items.slice(page * PER_PAGE, (page + 1) * PER_PAGE);
  const big = items.length <= 3;
  return (
    <motion.div data-nav-scope role="dialog" aria-label="Galeria" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}
      className="absolute inset-0 z-30 flex flex-col bg-ink/95 px-9 pb-4 pt-6">
      <div className="flex h-[4.5rem] shrink-0 items-center gap-6 pr-[10rem]">
        <Button primary variant="quiet" size="lg" sound="back" onClick={onClose}>Voltar</Button>
        <h2 className="flex-1 font-display text-6xl">Obras de arte da noite</h2>
        {pages > 1 && (
          <div className="flex items-center gap-3">
            <Button variant="quiet" size="lg" aria-label="Página anterior" onClick={() => setPage((p) => (p + pages - 1) % pages)}><Icon name="back" size={1.6} /></Button>
            <span className="whitespace-nowrap font-display text-4xl" role="status">{page + 1} de {pages}</span>
            <Button variant="quiet" size="lg" aria-label="Próxima página" onClick={() => setPage((p) => (p + 1) % pages)}><Icon name="arrow" size={1.6} /></Button>
          </div>
        )}
      </div>
      <ul className="mx-auto flex w-full max-w-[108rem] flex-1 flex-wrap content-center justify-center gap-x-8 gap-y-3">
        {shown.map((g, i) => (
          <motion.li key={`${page}-${i}`} initial={{ y: '-6rem', rotate: 0, opacity: 0 }} animate={{ y: 0, rotate: [-1.6, 1.2, -0.8, 1.7][i % 4]!, opacity: 1 }} transition={{ delay: i * 0.08, type: 'spring', stiffness: 220, damping: 16 }}
            className={big ? 'w-[33rem]' : 'w-[21rem]'}>
            <Napkin plain><StillDrawing strokes={g.strokes} label={`${g.word}, por ${g.playerName}`} /></Napkin>
            <p className={`mt-1.5 truncate text-center font-display leading-tight text-beer ${big ? 'text-5xl' : 'text-3xl'}`}>{g.word}</p>
            <p className="flex items-center justify-center gap-2 text-2xl leading-tight">
              <span className="truncate">{g.playerName}</span>
              <span className={`flex shrink-0 items-center gap-1 font-bold ${g.hits ? 'text-lime' : 'text-lilac'}`}><Icon name={g.hits ? 'check' : 'cross'} size={1.2} label={g.hits === 1 ? 'pessoa acertou' : 'pessoas acertaram'} />{g.hits}</span>
            </p>
          </motion.li>
        ))}
      </ul>
    </motion.div>
  );
}
