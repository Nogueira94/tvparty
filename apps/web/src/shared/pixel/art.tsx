import type { SpriteArt } from './PixelSprite.tsx';
import { PixelSprite } from './PixelSprite.tsx';

const C = {
  foam: '#FFF4DC', beer: '#FFB51F', amber: '#E8820C', light: '#FFE08A', rose: '#FF6B9A',
  cyan: '#4FD8E6', lime: '#8BE06A', ember: '#FF6A4D', wood: '#8A4B22', grape: '#7A4CC0', ink: '#1C0C33',
};

// ─── Game emblems ─────────────────────────────────────────────────────────────

const LOGOS: Record<string, SpriteArt> = {
  'quiz-battle': {
    palette: { Y: C.beer, L: C.light, O: C.amber },
    rows: [
      '.......LYYYYY...',
      '......LYYYYY....',
      '.....LYYYYO.....',
      '....LYYYYO......',
      '...LYYYYYYYYY...',
      '..LYYYYYYYYO....',
      '..OOOOYYYYO.....',
      '.....LYYYO......',
      '.....YYYO.......',
      '....LYYO........',
      '....YYO.........',
      '...LYO..........',
      '...YO...........',
    ],
  },
  profile: {
    palette: { C: C.cyan, D: '#2A93B8', F: C.foam },
    rows: [
      '....CCCCCCCC....',
      '...CCCCCCCCCD...',
      '...CCFFFFCCCD...',
      '...CFFCCFFCCD...',
      '...CCCCCFFCCD...',
      '...CCCCFFCCCD...',
      '...CCCFFCCCCD...',
      '...CCCCCCCCCD...',
      '....CCFFCCCD....',
      '.....CCCCCD.....',
      '..CCCCCCCCCCCD..',
      '.CCCCCCCCCCCCCD.',
      '.CCCCCCCCCCCCCD.',
    ],
  },
  'code-breaker': {
    palette: { S: '#F0DDB8', G: C.lime, D: '#4E9E38', R: C.rose, B: C.beer, P: C.grape, F: C.foam },
    rows: [
      '.....SSSSSS.....',
      '....SSSSSSSS....',
      '....SS....SS....',
      '....SS....SS....',
      '..GGGGGGGGGGGG..',
      '..GGGGGGGGGGGD..',
      '..GGRRRGGPPPGD..',
      '..GGRFRGGPFPGD..',
      '..GGRRRGGPPPGD..',
      '..GGGGGGGGGGGD..',
      '..GGBBBGGFFFGD..',
      '..GGBFBGGFSFGD..',
      '..GGBBBGGFFFGD..',
      '..GGGGGGGGGGGD..',
      '..GDDDDDDDDDDD..',
    ],
  },
  detective: {
    palette: { O: C.rose, F: C.foam, B: C.cyan, K: C.ink, W: C.wood, L: '#B96A35' },
    rows: [
      '...OOOOOO.......',
      '..OFFFFFFO......',
      '.OFFBBBBFFO.....',
      '.OFBBKKBBFO.....',
      '.OFBKKFKBFO.....',
      '.OFBKKKKBFO.....',
      '.OFBBKKBBFO.....',
      '.OFFBBBBFFO.....',
      '..OFFFFFFO......',
      '...OOOOOOLW.....',
      '.........LWW....',
      '..........LWW...',
      '...........LWW..',
      '............LWW.',
      '.............LW.',
    ],
  },
  'three-clues': {
    palette: { O: '#FF9A66', D: '#C4562A', L: '#FFC29E', F: C.foam },
    rows: [
      '..LLLLLLLLLLLL..',
      '.LOOOOOOOOOOOOD.',
      'LOOOOOOOOOOOOOOD',
      'LOOOOOOOOOOOOOOD',
      'LOFFFOFFFFOFFFOD',
      'LOFFFOFFFFOFFFOD',
      'LOFFFOFFFFOFFFOD',
      'LOOOOOOOOOOOOOOD',
      'LOOOOOOOOOOOOOOD',
      '.OOOOOOOOOOOOOD.',
      '..DDDOOOODDDDD..',
      '....OOOD........',
      '....OOD.........',
      '....OD..........',
    ],
  },
  'napkin-draw': {
    palette: { F: '#FFFDF7', S: '#E4D5B4', B: '#2A6FDB', R: '#E0352B', Y: C.beer, O: C.amber, W: '#F2C791', K: C.ink },
    rows: [
      '.............RR.',
      '............RRRR',
      '.FFFFFFFFFFYYRR.',
      'FFFFFFFFFFYYOO..',
      'FFFFFFFFFYYOOF..',
      'FFBBFFFFYYOOFF..',
      'FBFFBFFYYOOFFS..',
      'FBFFBFWWOOFFFS..',
      'FFFFBFWWWFFFFS..',
      'FFFBFFKWFFFFFS..',
      'FFBFFFBFFBBFFS..',
      'FFBFFBFFBFFFFS..',
      'FFFBBFFFFFFFFS..',
      'FFFFFFFFFFFFFS..',
      '.SSSSSSSSSSSS...',
    ],
  },
  'last-call': {
    palette: { F: C.foam, Y: C.beer, O: C.amber, H: '#F0DDB8', R: '#D93A2B', L: '#FFFFFF' },
    rows: [
      '.........FFFFF..',
      'LLL....FFFFFFFF.',
      '......FFFFFFFFF.',
      '..LL..YFYYFYYYHH',
      '......YYOYYOYYYH',
      'LLLL.YYOYYOYYY.H',
      '.....YYOYYOYYY.H',
      '..LL.YOYYOYYYHH.',
      '....YYOYYOYYY...',
      'LLL.YYYYYYYYY...',
      '....YYYYYYYY....',
      '....OOOOOOOO....',
      '..RRRRRRRRRRRR..',
    ],
  },
  'order-up': {
    palette: { Y: C.beer, L: C.light, O: C.amber, D: '#8A4B22', W: '#B96A35', R: '#D93A2B', P: C.rose },
    rows: [
      '..R....RR....R..',
      '...R...RR...R...',
      '.......DD.......',
      '.....LLYYYY.....',
      '....LLYYYYYO....',
      '...LLYYYYYYYO...',
      '...LYYYYYYYYO...',
      '..LLYYYYYYYYYO..',
      '..LYYYYYYYYYYO..',
      '..YYYYYYYYYYOO..',
      '..OOOOOOOOOOOO..',
      '.WWWWWWWWWWWWWW.',
      '.DDDDDDDDDDDDDD.',
    ],
  },
  'hot-or-cold': {
    palette: { F: C.foam, A: C.cyan, a: '#2A93B8', Y: C.beer, R: C.ember, r: '#C93F27', S: '#F0DDB8' },
    rows: [
      '......FFFF......',
      '.....FF..FF.....',
      '.....FRR.FF.....',
      '.....FRR.F......',
      '.....FRR.FF.....',
      '.....FYY.F......',
      '.....FYY.FF.....',
      '.....FYY.F......',
      '.....FAA.FF.....',
      '....FFAA.FF.....',
      '...FFAAAAAFF....',
      '...FAFAAAAaF....',
      '...FAFAAAAaF....',
      '...FFAAAAaFF....',
      '....FFaaaFF.....',
      '.....FFFFF......',
    ],
  },
  'powder-keg': {
    palette: { W: '#B96A35', w: C.wood, L: '#DB9150', I: '#6A6399', i: '#3B3356', T: '#D9A05A', Y: C.beer, F: C.foam, R: C.ember, K: C.ink },
    rows: [
      '...........Y.Y..',
      '............F...',
      '..........TY.Y..',
      '.......TTT......',
      '......T.........',
      '...wwwwwwwww....',
      '..wLWWwWWwWWw...',
      '..IIIIIIIIIIi...',
      '.wLWWKKKKKWWWw..',
      '.wLWKRKRKRKWWw..',
      '.wLWKKRRRKKWWw..',
      '.wLWKRKRKRKWWw..',
      '.wLWWKKKKKWWWw..',
      '..IIIIIIIIIIi...',
      '..wLWWwWWwWWw...',
      '...wwwwwwwww....',
    ],
  },
  stop: {
    palette: { R: '#E5402A', D: '#A3301C', F: C.foam },
    rows: [
      '.....RRRRRRRRR.....',
      '....RRRRRRRRRRR....',
      '...RRRRRRRRRRRRR...',
      '..RRRRRRRRRRRRRRR..',
      '.RRRRRRRRRRRRRRRRR.',
      'RRRRRRRRRRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRR',
      'RRFFFRFFFRFFFRFFFRR',
      'RRFRRRRFRRFRFRFRFRR',
      'RRFFFRRFRRFRFRFFFRR',
      'RRRRFRRFRRFRFRFRRRR',
      'RRFFFRRFRRFFFRFRRRR',
      'RRRRRRRRRRRRRRRRRRR',
      'RRRRRRRRRRRRRRRRRRR',
      '.RRRRRRRRRRRRRRRRR.',
      '..RRRRRRRRRRRRRRR..',
      '...RRRRRRRRRRRRR...',
      '....DDDDDDDDDDD....',
      '.....DDDDDDDDD.....',
    ],
  },
  'sleeping-village': {
    palette: { G: '#8F88BE', D: '#6A6399', P: C.rose, Y: C.beer, K: C.ink, W: C.foam },
    rows: [
      '.G............G.',
      '.GG..........GG.',
      '.GPG........GPG.',
      '.GPPGGGGGGGGPPG.',
      '.GGGGGDDDDGGGGG.',
      '.GGGGGGDDGGGGGG.',
      'GGYYYGGGGGGYYYGG',
      'GGGYKGGGGGGKYGGG',
      'GGGGGGWWWWGGGGGG',
      '.DGGGWWKKWWGGGD.',
      '..DGWWWKKWWWGD..',
      '...DWKWWWWKWD...',
      '....WWKKKKWW....',
      '.....WWWWWW.....',
    ],
  },
};

export function GameLogo({ gameId, size, className }: { gameId: string; size: number; className?: string }) {
  const art = LOGOS[gameId];
  return art ? <PixelSprite art={art} size={size} {...(className ? { className } : {})} /> : null;
}

// ─── Quiz options are bar snacks: shape + name + letter, never colour alone ───

const SNACKS: { name: string; color: string; art: SpriteArt }[] = [
  {
    name: 'Caneca', color: C.beer,
    art: {
      palette: { F: C.foam, Y: C.beer, O: C.amber, H: '#F0DDB8' },
      rows: [
        '..FFFFFF....',
        '.FFFFFFFF...',
        '.FFFFFFFFHH.',
        '.YFYYFFYY.H.',
        '.YOYOYOYY.H.',
        '.YOYOYOYY.H.',
        '.YOYOYOYYHH.',
        '.YOYOYOYY...',
        '.YYYYYYYY...',
        '..OOOOOO....',
      ],
    },
  },
  {
    name: 'Frango', color: C.rose,
    art: {
      palette: { R: '#A83A2C', P: '#D9634A', L: '#F0967A', W: '#FFFFFF' },
      rows: [
        '...RRRRRR...',
        '..RPLLPPRR..',
        '.RPLLPPPPRR.',
        '.RPLPPPPPRR.',
        '.RPPPPPPPRR.',
        '.RRPPPPPRR..',
        '..RRPPPRR...',
        '...RRRRR....',
        '..WWRR......',
        'WWWW........',
        'WWWWW.......',
        '..WW........',
      ],
    },
  },
  {
    name: 'Sardinha', color: C.cyan,
    art: {
      palette: { S: '#7FA9D8', L: '#D6EAFB', D: '#3F6CA8', K: C.ink },
      rows: [
        '............',
        '...DDDDD....',
        '..DSSSSSD..D',
        '.SSSDSDSSDDD',
        'SKSSSDSDSSDD',
        'SSSSDSDSSSDD',
        '.LLLLLLLLDDD',
        '..LLLLLL...D',
        '....DD......',
      ],
    },
  },
  {
    name: 'Azeitona', color: C.lime,
    art: {
      palette: { G: '#4FA23A', L: '#A8E88A', R: C.ember, W: '#E9C38B' },
      rows: [
        '..........WW',
        '.........WW.',
        '...GGGGGWW..',
        '..GLLGGGGG..',
        '.GLLGGRRGGG.',
        '.GLGGRRRRGG.',
        '.GGGGRRRRGG.',
        '.GGGGGRRGGG.',
        '..GGGGGGGG..',
        '...GGGGGG...',
      ],
    },
  },
];

export const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
export const snackFor = (i: number) => SNACKS[i % SNACKS.length]!;
export function Snack({ index, size }: { index: number; size: number }) {
  const s = snackFor(index);
  return <PixelSprite art={s.art} size={size} label={s.name} />;
}

// ─── Three Clues: the chair with its back to the TV ─────────────────────────────

const CHAIR: SpriteArt = {
  palette: { W: '#B96A35', D: C.wood, R: C.ember, r: '#C93F27' },
  rows: [
    'WWWWWWWWWWWW',
    'WRRRRRRRRRRW',
    'WRRRRRRRRRRW',
    'WRRRRRRRRRRW',
    'WrrrrrrrrrrW',
    'WWWWWWWWWWWW',
    'W..........W',
    'WRRRRRRRRRRW',
    'rrrrrrrrrrrr',
    'DD........DD',
    'DD........DD',
    'DD........DD',
    'DD........DD',
  ],
};
export const Chair = ({ size }: { size: number }) => <PixelSprite art={CHAIR} size={size} label="Cadeira" />;

// ─── Code Breaker pegs are bottle caps, each with its own mark ──────────────────

const CAP_SYMBOLS: { name: string; color: string; rim: string; mark: string[] }[] = [
  { name: 'Azul', color: '#7DA2FF', rim: '#3F62D6', mark: ['.XXXX.', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', '.XXXX.'] },
  { name: 'Rosa', color: '#FF8FB4', rim: '#D93A72', mark: ['XX..XX', 'XXXXXX', 'XXXXXX', '.XXXX.', '..XX..', '......'] },
  { name: 'Laranja', color: '#FFA35C', rim: '#D4570F', mark: ['..XX..', '..XX..', '.XXXX.', '.XXXX.', 'XXXXXX', 'XXXXXX'] },
  { name: 'Amarelo', color: '#FFE36B', rim: '#D79A00', mark: ['..XX..', 'XXXXXX', 'XXXXXX', '.XXXX.', 'XX..XX', 'X....X'] },
  { name: 'Verde', color: '#A2EC84', rim: '#3F9A2B', mark: ['..XX..', '..XX..', 'XXXXXX', 'XXXXXX', '..XX..', '..XX..'] },
  { name: 'Branco', color: '#FFFFFF', rim: '#A89BC4', mark: ['XXXXXX', 'X....X', 'X....X', 'X....X', 'X....X', 'XXXXXX'] },
];

const CAPS: SpriteArt[] = CAP_SYMBOLS.map(({ color, rim, mark }) => {
  const rows = Array.from({ length: 18 }, (_, y) => Array.from({ length: 18 }, (_, x) => {
    const dx = x - 8.5, dy = y - 8.5;
    const r = Math.hypot(dx, dy);
    const mx = x - 6, my = y - 6;
    if (mark[my]?.[mx] === 'X') return 'K';
    if (r < 6.3) return 'C';
    return r < 7.7 + (Math.cos(Math.atan2(dy, dx) * 14) > 0 ? 1 : 0) ? 'R' : '.';
  }).join(''));
  return { rows, palette: { C: color, R: rim, K: C.ink } };
});

export const CAP_COUNT = CAPS.length;
export const capName = (i: number) => CAP_SYMBOLS[i]?.name ?? '';

export function Cap({ color, size }: { color: number | null; size: number }) {
  const art = color === null ? undefined : CAPS[color];
  if (!art) {
    return (
      <span
        className="block rounded-full bg-ink/60 border-dashed border-grape"
        style={{ width: `${size}rem`, height: `${size}rem`, borderWidth: `${size / 16}rem` }}
        aria-hidden
      />
    );
  }
  return <PixelSprite art={art} size={size} outline label={capName(color!)} />;
}

// ─── Icons (one colour, follow the text) ──────────────────────────────────────

const ICONS = {
  person: ['...XXX...', '..XXXXX..', '..XXXXX..', '...XXX...', '.........', '..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', 'XXXXXXXXX'],
  paw: ['..XX.XX..', '..XX.XX..', 'XX.....XX', 'XX.XXX.XX', '..XXXXX..', '.XXXXXXX.', '.XXXXXXX.', '..XX.XX..'],
  pin: ['..XXXXX..', '.XXXXXXX.', '.XX...XX.', '.XX...XX.', '.XXXXXXX.', '..XXXXX..', '...XXX...', '...XXX...', '....X....'],
  apple: ['.....XX..', '....XX...', '.XXX.XXX.', 'XXXXXXXXX', 'X.XXXXXXX', 'X.XXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XX.XX..'],
  umbrella: ['....X....', '..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', 'X..XXX..X', '....X....', '....X....', '..X.X....', '..XXX....'],
  drop: ['....X....', '...XXX...', '..XXXXX..', '.XXXXXXX.', 'XX.XXXXXX', 'XX.XXXXXX', 'XX..XXXXX', '.XX..XXX.', '..XXXXX..'],
  briefcase: ['...XXX...', '...X.X...', 'XXXXXXXXX', 'XXXXXXXXX', 'XXXX.XXXX', '....X....', 'XXX...XXX', 'XXXXXXXXX', 'XXXXXXXXX'],
  bus: ['XXXXXXXXX', 'X..X..X.X', 'X..X..X.X', 'X..X..X.X', 'XXXXXXXXX', 'XXXXXXXXX', 'X.XXXXX.X', '.XX...XX.'],
  ball: ['..XXXXX..', '.X.XXX.X.', 'X...X...X', 'XX.....XX', 'XXX...XXX', 'XX.....XX', 'X..XXX..X', '.X.XXX.X.', '..XXXXX..'],
  film: ['XX.XX.XX.', '.XX.XX.XX', 'XXXXXXXXX', 'X..X....X', 'X..XX...X', 'X..XXX..X', 'X..XX...X', 'X..X....X', 'XXXXXXXXX'],
  car: ['..XXXXX..', '.X..X..X.', '.X..X..X.', 'XXXXXXXXX', 'X.XXXXX.X', 'XXXXXXXXX', 'XX.....XX', 'XX.....XX'],
  siren: ['X...X...X', '.X.....X.', '...XXX...', '..XXXXX..', '..X.XXX..', '..XXXXX..', '..XXXXX..', 'XXXXXXXXX', 'XXXXXXXXX'],
  hoses: ['X...X...X', 'X...X...X', 'XX..X..XX', '.X..X..X.', '.X..X..X.', '.XX.X.XX.', '..X.X.X..', '..X.X.X..', '..X.X.X..'],
  taps: ['..XXXX...', '...XX....', '...XX....', 'XXXXXXX..', 'XXXXXXXX.', 'XXXXXXXXX', '......XXX', '.........', '.......X.'],
  valve: ['..XXXXX..', '.X..X..X.', 'X...X...X', 'X...X...X', 'XXXXXXXXX', 'X...X...X', 'X...X...X', '.X..X..X.', '..XXXXX..'],
  labels: ['XXXXXX...', 'X....XX..', 'X.XX.X.X.', 'X.XX.X..X', 'X....X..X', 'X.XX.X..X', 'X....X.X.', 'X....XX..', 'XXXXXX...'],
  lights: ['...XXX...', '..XXXXX..', '.XXXXXXX.', '.XX.X.XX.', '.XXX.XXX.', '..XXXXX..', '...XXX...', '...XXX...', '....X....'],
  book: ['XXXX.XXXX', 'X..X.X..X', 'X..XXX..X', 'X...X...X', 'X...X...X', 'X...X...X', 'X...X...X', 'XXXXXXXXX', '....X....'],
  keg: ['...XXX.X.', '..X...X..', '.XXXXXX..', 'X.X..X.X.', 'XXXXXXXX.', 'X.X..X.X.', 'XXXXXXXX.', 'X.X..X.X.', '.XXXXXX..'],
  frio: ['...X.X...', 'X...X...X', '.X.XXX.X.', '..XX.XX..', '.XX.X.XX.', '..XX.XX..', '.X.XXX.X.', 'X...X...X', '...X.X...'],
  fire: ['....X....', '....XX...', '...XXX...', '.X.XXXX..', '.XXXXXXX.', 'XXXXXXXXX', 'XXX.XX.XX', 'XX...X.XX', '.XX...XX.'],
  heart: ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'],
  bell: ['....X....', '..XXXXX..', '.XXXXXXX.', '.XXXXXXX.', 'XXXXXXXXX', '.........', 'XXXXXXXXX'],
  mug: ['.XXXXX...', 'XXXXXXX..', 'XXXXXXXXX', 'X.X.X.X.X', 'X.X.X.X.X', 'X.X.X.XXX', 'X.X.X.X..', 'XXXXXXX..'],
  pencil: ['......XX.', '.....XXXX', '....X.XXX', '...XXX.X.', '..XXXXX..', '.XXXXX...', 'X.XXX....', 'X..X.....', 'XXX......'],
  eraser: ['.....XX..', '....XXXX.', '...XXXXXX', '..X.XXXXX', '.X...XXX.', 'X.....X..', '.X...X...', '..XXX....'],
  trash: ['...XXX...', 'XXXXXXXXX', '.........', '.XXXXXXX.', '.X.X.X.X.', '.X.X.X.X.', '.X.X.X.X.', '.XXXXXXX.'],
  check: ['........X', '.......XX', '......XX.', 'X....XX..', 'XX..XX...', '.XXXX....', '..XX.....'],
  cross: ['XX....XX', 'XXX..XXX', '.XXXXXX.', '..XXXX..', '..XXXX..', '.XXXXXX.', 'XXX..XXX', 'XX....XX'],
  arrow: ['....X...', '....XX..', 'XXXXXXX.', 'XXXXXXXX', 'XXXXXXX.', '....XX..', '....X...'],
  back: ['...X....', '..XX....', '.XXXXXXX', 'XXXXXXXX', '.XXXXXXX', '..XX....', '...X....'],
  music: ['...XXXXXX', '...XXXXXX', '...X....X', '...X....X', '...X....X', '.XXX..XXX', 'XXXX.XXXX', '.XX...XX.'],
  sound: ['....X...X.', '...XX.X..X', 'XXXXX..X.X', 'XXXXX..X.X', 'XXXXX..X.X', '...XX.X..X', '....X...X.'],
  mute: ['....X.....', '...XX.X.X.', 'XXXXX.X.X.', 'XXXXX..X..', 'XXXXX.X.X.', '...XX.X.X.', '....X.....'],
  people: ['.XX...XX.', 'XXXX.XXXX', 'XXXX.XXXX', '.XX...XX.', '.........', 'XXXX.XXXX', 'XXXX.XXXX', 'XXXX.XXXX'],
  clock: ['..XXXX..', '.X....X.', 'X..X...X', 'X..X...X', 'X..XXX.X', 'X......X', '.X....X.', '..XXXX..'],
  cup: ['XXXXXXXXX', 'X.XXXXX.X', 'X.XXXXX.X', '.XXXXXXX.', '..XXXXX..', '....X....', '...XXX...', '..XXXXX..'],
  crown: ['X...X...X', 'XX.XXX.XX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '.........', '.XXXXXXX.'],
  skull: ['..XXXXX..', '.XXXXXXX.', 'XXXXXXXXX', 'X..XXX..X', 'X..XXX..X', 'XXXX.XXXX', '.XXXXXXX.', '..X.X.X..'],
  eye: ['...XXXXX...', '.XX.....XX.', 'X...XXX...X', 'X...XXX...X', 'X...XXX...X', '.XX.....XX.', '...XXXXX...'],
  search: ['.XXXX...', 'X....X..', 'X....X..', 'X....X..', 'X....X..', '.XXXXX..', '.....XX.', '......XX'],
  undo: ['..X......', '.XX......', 'XXXXXXX..', '.XX....X.', '..X.....X', '........X', '.......X.', '...XXXX..'],
  swap: ['...X.....', '..XXXXXXX', '...X....X', '.........', 'X....X...', 'XXXXXXX..', '.....X...'],
  door: ['XXXXXX...', 'X....X...', 'X....X.X.', 'X....X.XX', 'X..XXXXXX', 'X....X.XX', 'X....X.X.', 'X....X...', 'XXXXXX...'],
  moon: ['...XXXX.', '..XXX...', '.XXX....', '.XXX....', '.XXX....', '.XXXX..X', '..XXXXX.', '...XXX..'],
  ghost: ['..XXXXX..', '.XXXXXXX.', 'XX.XXX.XX', 'XX.XXX.XX', 'XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', 'X.XX.XX.X'],
  phone: ['XXXXXX', 'X....X', 'X....X', 'X....X', 'X....X', 'X....X', 'XXXXXX', 'XX..XX', 'XXXXXX'],
} satisfies Record<string, string[]>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 1.25, className = '', label }: { name: IconName; size?: number; className?: string; label?: string }) {
  const rows: string[] = ICONS[name];
  const w = Math.max(...rows.map((r) => r.length));
  let d = '';
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'X') d += `M${x} ${y}h1v1h-1z`; }));
  return (
    <svg
      viewBox={`0 0 ${w} ${rows.length}`}
      shapeRendering="crispEdges"
      className={`shrink-0 ${className}`}
      style={{ width: `${size}rem`, height: `${size}rem` }}
      fill="currentColor"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <path d={d} />
    </svg>
  );
}
