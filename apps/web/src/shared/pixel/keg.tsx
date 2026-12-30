import { LABEL_NAMES } from '@tv-party-games/shared';
import type { SpriteArt } from './PixelSprite.tsx';
import { PixelSprite } from './PixelSprite.tsx';

const P = {
  W: '#B96A35', w: '#8A4B22', d: '#5E3216', L: '#DB9150', I: '#6A6399', i: '#3B3356', H: '#A79BC9', T: '#D9A05A', t: '#A8722F', K: '#1C0C33', R: '#E0352B', r: '#A3231C',
  Y: '#FFB51F', y: '#FFE36B', O: '#E8820C', F: '#FFF4DC', E: '#FF6A4D', S: '#6A6399', s: '#4A4270', G: '#C9B8E8', C: '#CFE9F5',
};
const ART = {
  keg: [
    '......wwwwwwwww......', '....wwWWWWWWWWWww....', '...wLWWWWWWWWWWWWd...', '..IHIIIIIIIIIIIIIIi..', '..wLWWwWWWWwWWWwWWd..', '.wLWWWwWWWWwWWWwWWWd.', '.wLWWWwWWWWwWWWwWWWd.', '.IHIIIIIIIIIIIIIIIIi.', '.wLWWKKKKKKKKKKKWWWd.', 'wLWWWKKRKRKKRKRKWWWWd',
    'wLWWWKKKRKKKKRKKWWWWd', 'wLWWWKKRKRKKRKRKWWWWd', 'wLWWWKKKKKKKKKKKWWWWd', '.wLWWWWKRRRRRKWWWWWd.', '.IHIIIIKKKKKKKIIIIIi.', '.wLWWWwWWWWwWWWwWWWd.', '.wLWWWwWWWWwWWWwWWWd.', '..wLWWwWWWWwWWWwWWd..', '..IHIIIIIIIIIIIIIIi..', '...wLWWWWWWWWWWWWd...', '....ddwwwwwwwwwdd....',
  ],
  safe: [
    '......wwwwwwwww......', '....wwWWWWWWWWWww....', '...wLWWWWWWWWWWWWd...', '..IHIIIIIIIIIIIIIIi..', '..wLWWwWWWWwWWWwWWd..', '.wLWWWwWWWWwWWWwWWWd.', '.wLWWWwWWWWwWWWwWWWd.', '.IHIIIIIIIIIIIIIIIIi.', '.wLWWFFFFFFFFFFFWWWd.', 'wLWWWFFKKFFFKKFFWWWWd',
    'wLWWWFFKKFFFKKFFWWWWd', 'wLWWWFFFFFFFFFFFWWWWd', 'wLWWWFKFFFFFFFKFWWWWd', '.wLWWFFKKKKKKKFFWWWd.', '.IHIIFFFFFFFFFFFIIIi.', '.wLWWWwWWWWwWWWwWWWd.', '.wLWWWwWWWWwWWWwWWWd.', '..wLWWwWWWWwWWWwWWd..', '..IHIIIIIIIIIIIIIIi..', '...wLWWWWWWWWWWWWd...', '....ddwwwwwwwwwdd....',
  ],
  boom: [
    '.........Y...........', '...Y....YYY......Y...', '...YY...YYY.....YY...', '....YYYYEYYYY..YYY...', '....YYEEEEEEYYYYY....', 'Y....YEEFFFEEEEYY....', 'YYY.YYEFFFFFFFEEYYYY.', '.YYYYEEFFyFFyFFEEYY..', '..YYEEFFyyyyyyFFEY...', '...YEFFFyyFFyyyFEEY..',
    '..YYEFFyyFFFFyyFFEYYY', '.YYEEFFyyFFFFyyFEEY..', 'YYYYEEFFyyFFyyFFEYY..', '..YYYEEFFyyyyyFFEEY..', '....YYEEFFFFFFFEEYYY.', '...YYYYEEEFFFEEEYYYY.', '...YY..YYEEEEEYYY..Y.', '..YY....YYYEYYYY.....', '..Y......YYY..YY.....', '.........YY....Y.....', '..........Y..........',
  ],
  spark: ['...Y...', '.Y.y.Y.', '..yFy..', 'YyFFFyY', '..yFy..', '.Y.y.Y.', '...Y...'],
  tap: ['....RRRR....', '...RRRRRR...', '....rRRr....', '.....KK.....', '.....KK.....', '..GGGGGGGG..', '.GGHHHHHHHG.', '.GGHHHHHHHG.', '.SSSSSSSSSS.', '........SSS.', '........HHS.', '........HHS.'],
  open: ['.RR.........', 'RRRR........', '.RRrKK......', '...rKKK.....', '.....KK.....', '..GGGGGGGG..', '.GGHHHHHHHG.', '.GGHHHHHHHG.', '.SSSSSSSSSS.', '........SSS.', '........HHS.', '........HHS.', '.........Y..', '........YY..', '........YO..', '.........O..'],
  wheel: [
    '......RRRRRR......', '....RRRRRRRRRR....', '...RRRr....rRRR...', '..RRr..R..R..rRR..', '.RRr...RRRR...rRR.', '.RR....rRRr....RR.', 'RRr.....RR.....rRR', 'RR.RR...RR...RR.RR', 'RR.RRRRRHHRRRRR.RR', 'RR.RRRRRHHRRRRR.RR', 'RR.RR...RR...RR.RR', 'RRr.....RR.....rRR', '.RR....rRRr....RR.', '.RRr...RRRR...rRR.', '..RRr..R..R..rRR..', '...RRRr....rRRR...', '....rRRRRRRRRr....', '......rrrrrr......',
  ],
  manual: ['.RRRRRRRRRRR.', 'RrRRRRRRRRRRR', 'RrRFFFFFFFRRR', 'RrRFKKKKKFRRR', 'RrRFFFFFFFRRR', 'RrRRRRRRRRRRR', 'RrRRRYYYRRRRR', 'RrRRRYKYRRRRR', 'RrRRRYYYRRRRR', 'RrRRRRRRRRRRR', 'RrRRRRRRRRRRR', 'RFFFFFFFFFFFF', 'RFFFFFFFFFFFF', '.RRRRRRRRRRRR'],
} satisfies Record<string, string[]>;

export type KegArt = keyof typeof ART;
const SPRITES = Object.fromEntries(Object.entries(ART).map(([k, rows]): [string, SpriteArt] => [k, { rows, palette: P }]));
export const Keg = ({ art, size, className, label }: { art: KegArt; size: number | string; className?: string; label?: string }) =>
  <PixelSprite art={SPRITES[art]!} size={size} {...(className ? { className } : {})} {...(label ? { label } : {})} />;

/** The strange labels, in the order of LABEL_NAMES. Look-alikes come in twos: they have to be described well. */
const LABELS: string[][] = [
  ['.XXXXXXX...', 'XXXXXXXXX..', '.X.....XXX.', '.X.X.X.X.X.', '.X.X.X.X.X.', '.X.....X.X.', '.XX...XX.X.', '.X.XXX.XXX.', '.X.....X...', '.XXXXXXX...', '...........'],
  ['.XXXXXXX...', 'XXXXXXXXX..', '.X.....XXX.', '.X.X.X.X.X.', '.X.X.X.X.X.', '.X.....X.X.', '.X.XXX.X.X.', '.XX...XXXX.', '.X.....X...', '.XXXXXXX...', '...........'],
  ['...........', '...XXXX....', '.XXXXXXX..X', 'XX.XXXXXXXX', 'XXXXXXXXXXX', 'XXXXXXXXXX.', '..XXXXXXXXX', 'XXXXXXXX.XX', '.XXXXXX...X', '...XXX.....', '...........'],
  ['...........', '....X.X.X..', '.XX.X.X.X.X', 'X.XXX.X.XXX', 'XXXXXXXXXX.', 'XXXXXXXXXX.', '..XXX.X.XXX', 'XXX.X.X.X.X', '....X.X.X..', '...........', '...........'],
  ['....XXX....', '....XXX....', '....X.X....', '...XX.XX...', '..X.....X..', '..X.XXX.X..', '..XX.X.XX..', '..XX.X.XX..', '..X.XXX.X..', '..X.....X..', '..XXXXXXX..'],
  ['....XXX....', '....XXX....', '....X.X....', '...XX.XX...', '..X.....X..', '..X.X.X.X..', '..XXXXXXX..', '..XXXXXXX..', '..X.XXX.X..', '..X..X..X..', '..XXXXXXX..'],
  ['...........', '...........', '..XXXXXXX..', '.XXXXXXXXX.', '..XXXXXXX..', '...X.X.X...', '...X.X.X...', '..XXXXXXX..', '..X..X..X..', '.XX..X..XX.', '.X...X...X.'],
  ['...........', '...........', 'XXXXXXXXXXX', 'XXXXXXXXXXX', '.XX.....XX.', '.XX.....XX.', '.XX.....XX.', '.XX.....XX.', '.XX.....XX.', '.XX.....XX.', '...........'],
  ['..XXXXXXX..', '.XX.....XX.', 'XX.......XX', 'X...XXX...X', 'X..XX.XX..X', 'X..X...X..X', 'X..XX..X..X', 'X...XXXX.XX', 'XX......XX.', '.XX........', '..XXXXXXX..'],
  ['.........X.', '..XXXX..X.X', '.XX..XX..XX', 'XX.XX.XX.XX', 'X.X.XX.X.X.', 'X.X..X.XXX.', 'X.XX.X.XXX.', 'XX..XX.XXX.', '.XXXX.XXXX.', 'XXXXXXXXX..', '...........'],
  ['...XXXX....', '..XX..XX...', '..X....X...', '..XX..XX...', '...XXXX....', '....XX.....', '....XX.....', '....XX.....', '....XXXX...', '....XX.....', '....XXXX...'],
  ['.XXXXXXXXX.', '.XXXXXXXXX.', '....XX.....', '....XX.....', '....XXX....', '......XX...', '...XXXX....', '...XX......', '...XXXX....', '......XX...', '.....XX....'],
  ['...........', '.XXXXXXXXX.', '.XXXXXXXXX.', '...........', '.XXXXXXXXX.', '.XXXXXXXXX.', '.XXX.X.XXX.', '.XX..X..XX.', '.X...X...X.', '...........', '...........'],
  ['...XXXXX...', '..XX.XXXX..', '.XXXXXX.XX.', 'XX..XXXXXXX', 'XX..XX..XXX', 'XXXXXX..XXX', '...X...X...', '...X...X...', '...X...X...', '...XX.XX...', '....XXX....'],
  ['...XXXXX...', '..XXXXXXX..', '..X.XXX.X..', '..X.XXX.X..', '..XXXXXXX..', '..XXXXXXX..', '.XXXXXXXXX.', 'XX.X.X.X.XX', 'X..X.X.X..X', '..XX.X.XX..', '..X..X..X..'],
  ['....XXX....', '....XXX....', 'X...XXX....', 'XX..XXX...X', 'XX..XXX..XX', 'XXXXXXX..XX', '.XXXXXX..XX', '....XXXXXXX', '....XXXXXX.', '....XXX....', '...XXXXX...'],
];
const LABEL_ART: SpriteArt[] = LABELS.map((rows) => ({ rows, palette: { X: '#1C0C33' } }));
export const labelName = (i: number): string => LABEL_NAMES[i] ?? '';
export const KegLabel = ({ index, size }: { index: number; size: number | string }) =>
  <PixelSprite art={LABEL_ART[index]!} size={size} outline={false} label={labelName(index)} />;
