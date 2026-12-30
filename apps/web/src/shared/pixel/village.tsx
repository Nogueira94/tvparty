import type { SpriteArt } from './PixelSprite.tsx';
import { PixelSprite } from './PixelSprite.tsx';
import type { SleepingVillageRole } from '../../types/sleeping-village.ts';
import { ROLES } from '../../types/sleeping-village.ts';

// Same build as the players' characters: hat, face, body, feet on a 16-pixel grid.
const SKIN = '#F4C38C', INK = '#1C0C33', FOAM = '#FFF4DC', BEER = '#FFB51F';

const ROLE_ART: Record<SleepingVillageRole, SpriteArt> = {
  villager: {
    palette: { H: '#F2CE62', h: '#B98A2E', S: SKIN, K: INK, G: '#6CB84F', B: '#8A4B22' },
    rows: [
      '....HHHHHHH.....',
      '....HHHHHHH.....',
      '.HHHhhhhhhhHHH..',
      '..SSSSSSSSSSS...',
      '..SSSSSSSSSSS...',
      '..SKSSSSSSSKS...',
      '..SSSSSSSSSSS...',
      '..SSSSKKKSSSS...',
      '..GGBGGGGGBGG...',
      '.GGGBGGGGGBGGG..',
      '.GGGBBBBBBBGGG..',
      '.GGGBBBBBBBGGG..',
      '.SSGBBBBBBBGSS..',
      '..BBB.....BBB...',
    ],
  },
  wolf: {
    palette: { G: '#8F88BE', D: '#6A6399', P: '#FF6B9A', Y: BEER, K: INK, W: FOAM },
    rows: [
      '..G.........G...',
      '..GG.......GG...',
      '..GPG.....GPG...',
      '..GGGGGGGGGGG...',
      '..GGGGGGGGGGG...',
      '..GYKGGGGGKYG...',
      '..GGGWWKWWGGG...',
      '..GGWWWWWWWGG...',
      '...GWKWKWKWG....',
      '..DGGWWWWWGGD...',
      '.DGGGWWWWWGGGD..',
      '.DGGGWWWWWGGGD..',
      '.WWGGGWWWGGGWW..',
      '..GGG.....GGG...',
    ],
  },
  hunter: {
    palette: { C: '#4E9E38', c: '#2F6B22', R: '#FF6A4D', S: SKIN, K: INK, B: '#7A3F1A', V: '#C98A4B', Y: BEER, L: '#A9B1C6', W: '#8A4B22' },
    rows: [
      '.........R......',
      '...CCCCCCRC.....',
      '..CCCCCCCCCC..L.',
      '.cccccccccccc.L.',
      '..SSSSSSSSSSS.L.',
      '..SKSSSSSSSKS.L.',
      '..SSSSSSSSSSS.L.',
      '..BBBBKKKBBBB.L.',
      '..VBBBBBBBBBV.L.',
      '.VVVBBBBBBBVVVL.',
      '.VVVVVVVVVVVVSS.',
      '.VVVVVYYVVVVVWW.',
      '.SSVVVVVVVVV.WW.',
      '..WWW.....WWW...',
    ],
  },
  seer: {
    palette: { P: '#9A6AE0', p: '#6B3FB0', Y: BEER, S: SKIN, H: '#5C3317', K: INK, R: '#D93A72', C: '#4FD8E6', L: '#DFFAFD' },
    rows: [
      '....PPPPPPP.....',
      '...PPPPYPPPP....',
      '..PPPPYYYPPPP...',
      '..YYYYYYYYYYY...',
      '..HSSSSSSSSSH...',
      '..HSKSSSSSKSH...',
      '.YHSSSSSSSSSHY..',
      '..HSSSRRRSSSH...',
      '..HHPPPPPPPHH...',
      '.PPPPPCCCPPPPP..',
      '.PPPSCLCCCSPPP..',
      '.PPPSCCCCCSPPP..',
      '..PPPpCCCpPPP...',
      '..PPPPPPPPPPP...',
    ],
  },
  fool: {
    palette: { R: '#FF6B9A', C: '#4FD8E6', Y: BEER, S: FOAM, K: INK, N: '#FF6A4D' },
    rows: [
      '.Y...........Y..',
      '.RR....Y....CC..',
      '.RRRR.RRC.CCCC..',
      '..RRRRRRCCCCC...',
      '..YYYYYYYYYYY...',
      '..SKSSSSSSSKS...',
      '..SSSSNNNSSSS...',
      '..SKSSNNNSSKS...',
      '..SSKKKKKKKSS...',
      '.YRYRYRYCYCYCY..',
      '.RRRRRRRCCCCCC..',
      '.RRRRRRRCCCCCC..',
      '.SSCCCCCRRRRSS..',
      '..CCC.....RRR...',
    ],
  },
};

export function RoleSprite({ role, size, className }: { role: SleepingVillageRole; size: number; className?: string }) {
  return <PixelSprite art={ROLE_ART[role]} size={size} label={ROLES[role].name} {...(className ? { className } : {})} />;
}

const house = (window: string): SpriteArt => ({
  palette: { R: '#C4562A', r: '#8F3A1A', W: '#F0DDB8', w: '#C9B08A', D: '#6B3719', L: window, C: '#7A6FA8' },
  rows: [
    '.........CC...',
    '......RR.CC...',
    '.....RRRRCC...',
    '....RRRRRRR...',
    '...RRRRRRRRR..',
    '..RRRRRRRRRRR.',
    '.rrrrrrrrrrrrr',
    '..WWWWWWWWWWw.',
    '..WLLWWWWWDDw.',
    '..WLLWWWWWDDw.',
    '..WWWWWWWWDDw.',
    '..WWWWWWWWDDw.',
  ],
});
const LIT = house('#FFD75E');
const DARK = house('#2E1653');

const TOMB: SpriteArt = {
  palette: { G: '#B9B2D6', D: '#8A82AE', K: '#4B4373', L: '#6CB84F' },
  rows: [
    '...GGGGG...',
    '..GGGGGGD..',
    '.GGGGKGGGD.',
    '.GGGKKKGGD.',
    '.GGGGKGGGD.',
    '.GGGGKGGGD.',
    '.GGGGGGGGD.',
    '.GGGGGGGGD.',
    'LGGLGGGLGDL',
    'LLLLLLLLLLL',
  ],
};

const disc = (color: string, spots: string, dots: [number, number, number][]): SpriteArt => ({
  palette: { M: color, S: spots },
  rows: Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => {
    if (Math.hypot(x - 7.5, y - 7.5) > 7.7) return '.';
    return dots.some(([dx, dy, r]) => Math.hypot(x - dx, y - dy) <= r) ? 'S' : 'M';
  }).join('')),
});
const MOON = disc('#FFF0B8', '#E8CF86', [[5, 5, 1.6], [10.5, 9, 2], [6, 11, 1.1]]);
const SUN = disc('#FFD23F', '#FFE98F', [[5, 5, 2.2]]);

export const Tomb = ({ size }: { size: number }) => <PixelSprite art={TOMB} size={size} label="Lápide" />;

type Hour = 'night' | 'day' | 'dusk';
const SKY: Record<Hour, { bands: [string, string, string]; hill: string; ground: string }> = {
  night: { bands: ['#120C30', '#1B1445', '#28205E'], hill: '#1D1A4A', ground: '#2B4A3A' },
  day: { bands: ['#5CCFE0', '#86DFEA', '#B9EEF2'], hill: '#7CC46A', ground: '#5FA84A' },
  dusk: { bands: ['#4A2368', '#8C3A6E', '#D9634A'], hill: '#5B2C63', ground: '#5C5A35' },
};
const STARS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 61 + 7) % 100, y: (i * 37 + 5) % 62, big: i % 5 === 0, t: 2 + (i % 4) }));

/** The village where it all happens: one house per player, dark once they are gone. */
export function Village({ hour, houses }: { hour: Hour; houses: { id: string; alive: boolean }[] }) {
  const s = SKY[hour];
  const size = Math.min(8.5, 104 / houses.length - 0.6);
  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden
      style={{ background: `linear-gradient(${s.bands[0]} 0 38%, ${s.bands[1]} 38% 66%, ${s.bands[2]} 66%)` }}>
      {hour === 'night' && STARS.map((st, i) => (
        <i key={i} className="absolute block bg-foam" style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.big ? '0.4rem' : '0.25rem', height: st.big ? '0.4rem' : '0.25rem', animation: `blink ${st.t}s steps(2) infinite` }} />
      ))}
      <div className="absolute right-[5rem] top-[2.5rem]"><PixelSprite art={hour === 'day' ? SUN : MOON} size={9} outline={false} /></div>
      <div className="absolute -left-[4%] bottom-0 h-[13rem] w-[52%]" style={{ background: s.hill, clipPath: 'polygon(0 60%,12% 60%,12% 40%,30% 40%,30% 20%,52% 20%,52% 40%,72% 40%,72% 65%,88% 65%,88% 100%,0 100%)' }} />
      <div className="absolute -right-[4%] bottom-0 h-[11rem] w-[58%]" style={{ background: s.hill, clipPath: 'polygon(0 100%,0 70%,18% 70%,18% 45%,40% 45%,40% 20%,66% 20%,66% 45%,85% 45%,85% 30%,100% 30%,100% 100%)' }} />
      <div className="absolute inset-x-0 bottom-0 h-[2.6rem] border-t-[0.375rem] border-ink" style={{ background: s.ground }} />
      <div className="absolute inset-x-0 bottom-[1.4rem] flex items-end justify-center gap-[0.6rem]">
        {houses.map((h) => (
          <div key={h.id} className="relative">
            <PixelSprite art={h.alive && hour !== 'day' ? LIT : DARK} size={size} />
            {!h.alive && <div className="absolute -bottom-[0.8rem] left-0"><PixelSprite art={TOMB} size={size * 0.55} /></div>}
          </div>
        ))}
      </div>
    </div>
  );
}
