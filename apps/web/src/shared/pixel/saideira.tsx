import type { SpriteArt } from './PixelSprite.tsx';
import { PixelSprite } from './PixelSprite.tsx';

const P = {
  F: '#FFF4DC', f: '#F0DDB8', Y: '#FFB51F', O: '#E8820C', H: '#F0DDB8', G: '#4FA23A', g: '#2E6E22', L: '#A8E88A', R: '#E0352B', r: '#A3231C', B: '#8A4B22', b: '#5E3216', T: '#D9A05A',
  K: '#1C0C33', W: '#FFFFFF', E: '#9A93B0', S: '#CFE9F5', C: '#4FD8E6', c: '#2A93B8', P: '#FF8FB4', D: '#3B3356', Q: '#E8A874',
};
const ART = {
  copo: ['..FFFFFF....', '.FFFFFFFF...', '.FFFFFFFFHH.', '.YFYYFFYY.H.', '.YOYOYOYY.H.', '.YOYOYOYY.H.', '.YOYOYOYYHH.', '.YOYOYOYY...', '.YYYYYYYY...', '..OOOOOO....'],
  semEspuma: ['............', '.H......H...', '.HYYYYYYHHH.', '.YYYYYYYY.H.', '.YOYOYOYY.H.', '.YOYOYOYY.H.', '.YOYOYOYYHH.', '.YOYOYOYY...', '.YYYYYYYY...', '..OOOOOO....'],
  virado: ['....FFFFFF..', '...FFFFFFFF.', '.HHFFFFFFFF.', '.H.YYFFYYFY.', '.H.YYOYOYOY.', '.H.YYOYOYOY.', '.HHYYOYOYOY.', '...YYOYOYOY.', '...YYYYYYYY.', '....OOOOOO..'],
  semAlca: ['..FFFFFF....', '.FFFFFFFF...', '.FFFFFFFF...', '.YFYYFFYY...', '.YOYOYOYY...', '.YOYOYOYY...', '.YOYOYOYY...', '.YOYOYOYY...', '.YYYYYYYY...', '..OOOOOO....'],
  meio: ['............', '.H......H...', '.H......HHH.', '.H......H.H.', '.H......H.H.', '.HFFFFFFH.H.', '.YYFYYFYYHH.', '.YOYOYOYY...', '.YYYYYYYY...', '..OOOOOO....'],
  mosca: ['.SS.....SS..', 'SWWS...SWWS.', 'SWWWS.SWWWS.', '.SWWSDSWWS..', '..SSDDDSS...', '.K.DDDDD.K..', '..KDDEDDK...', '.K.DDDDD.K..', '...RRDRR....', '...RRDRR....', '..K.....K...'],
  garrafa: ['.....gg.....', '.....gg.....', '.....GG.....', '.....GG.....', '....GLGG....', '...GLGGGG...', '...GLGGGG...', '...FFFFFF...', '...FYYYYF...', '...FYOOYF...', '...FFFFFF...', '...GLGGGG...', '...GLGGGG...', '...GGGGGG...', '...gggggg...'],
  tampinha: ['Y.Y.Y.Y.', 'YYYYYYYY', '.YOOOOY.', '.OOOOOO.'],
  conta: ['FFFFFFFFFF', 'FKKKKKKKKF', 'FFFFFFFFFF', 'FKKKFFFKKF', 'FFFFFFFFFF', 'FKKFFFFKKF', 'FFFFFFFFFF', 'FKKKKFFKKF', 'FFFFFFFFFF', 'FRRRRRRRRF', 'FFFFFRFRRF', 'FFFFFFFFFF', 'f.ff.ff.ff'],
  garcom: ['...KKKKKK...', '..KKKKKKKK..', '..KQQQQQQK..', '..QQQQQQQQ..', '..QKKQQKKQ..', '..QQKQQKQQ..', '..QQQQQQQQ..', '..KKKQQKKK..', '..QQKKKKQQ..', '...QQQQQQ...', '..WWRRRRWW..', '.KKWWRRWWKK.', '.KKKWWWWKKK.', '.KKKWKKWKKK.'],
  botao: ['....PRRRR...', '..PPRRRRRR..', '.PPRRRRRRRR.', '.PRRRRRRRRR.', '.RRRRRRRRRr.', '.RRRRRRRRrr.', 'ErrrrrrrrrrE', 'EErrrrrrrrEE', 'EEEEEEEEEEEE', '.DDDDDDDDDD.'],
  esponja: ['.YYYYYYYYYY.', 'YYOYYYYOYYYY', 'YYYYOYYYYYOY', 'YOYYYYYOYYYY', 'YYYYYYYYYYYY', 'GGGGGGGGGGGG', 'GGgGGGGgGGGG', '.gggggggggg.'],
  mancha: ['...BB...B...', '.BBBBBB.....', '.BBTBBBBB...', 'BBBBBBBBBB..', 'BBBBTBBBBBB.', '.BBBBBBBBBB.', 'B.BBBBBBTB..', '...BBBBBB..B', '....BB......'],
  bolacha: ['...TTTTTT...', '..TFFFFFFT..', '.TFFFFFFFFT.', 'TFFFFFFFFFFT', 'TFFFFFFFFFFT', 'TFFFFFFFFFFT', 'TFFFFFFFFFFT', 'TFFFFFFFFFFT', 'TFFFFFFFFFFT', '.TFFFFFFFFT.', '..TFFFFFFT..', '...TTTTTT...'],
  papel: ['....WWWfW.....', '..WWfWWWWWW...', '.WWWWfWWfWWW..', '.WfWWWWfWWWWW.', 'WWWfWWWWWWfWW.', 'WWWWWfWWWfWWWW', 'WfWWWWWfWWWWfW', 'WWWfWWWWWWfWWW', '.WWWWfWWWfWWW.', '.WWfWWWWWWWfW.', '..WWWWfWWWWW..', '....WWWWfW....'],
  maoAberta: ['....Q.Q.....', '..Q.Q.Q.Q...', '..Q.Q.Q.Q...', '..Q.Q.Q.Q...', '..QQQQQQQ...', 'Q.QQQQQQQ...', 'QQQQQQQQQ...', '.QQQQQQQQ...', '..QQQQQQ....', '...QQQQQ....', '...RRRRR....', '...RRRRR....'],
} satisfies Record<string, string[]>;

export type PropName = keyof typeof ART;
const SPRITES = Object.fromEntries(Object.entries(ART).map(([k, rows]): [string, SpriteArt] => [k, { rows, palette: P }]));

/** Things from the counter that Saideira plays with. */
export const Prop = ({ name, size, className, label }: { name: PropName; size: number | string; className?: string; label?: string }) =>
  <PixelSprite art={SPRITES[name]!} size={size} {...(className ? { className } : {})} {...(label ? { label } : {})} />;
