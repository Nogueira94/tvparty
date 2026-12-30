import type { MenuBase, MenuMark } from '@tv-party-games/shared';
import { MENU_ITEMS } from '@tv-party-games/shared';
import type { SpriteArt } from './PixelSprite.tsx';
import { PixelSprite } from './PixelSprite.tsx';

/** One paint box for everything the bar serves. */
const P = {
  G: '#4FA23A', L: '#B7E36A', R: '#E0352B', P: '#FF8FB4', O: '#FF9A2E', Y: '#FFD23F', B: '#8A4B22', T: '#D9A05A', W: '#FFFFFF', C: '#FFF0C2',
  K: '#1C0C33', S: '#6FC8F0', D: '#2A6FDB', V: '#7A4CC0', E: '#9A93B0', N: '#4A230E', A: '#CFE9F5', F: '#F0DDB8',
};
const art = (...rows: string[]): SpriteArt => ({ rows, palette: P });

const BASES: Record<MenuBase, SpriteArt> = {
  caipirinha: art('.......RR...', '......RR....', 'AAAAAARAAAA.', 'AWWLWWWWLWA.', 'ALWWGLWWWWA.', 'AWGLWWWLGWA.', 'AWWWWLGWWWA.', '.AWLWWWWLA..', '.AAAAAAAAA..'),
  caipiroska: art('.....DD.....', '....DD......', '.AAADAAAA...', '.AWWWWWWA...', '.ASWLWWSA...', '.AWWWWLWA...', '.AWLWSWWA...', '..AWWWWA....', '...AAAA.....', '....AA......', '....AA......', '..AAAAAA....'),
  juice: art('......GG....', '.....GG.....', '.AAAAAAAA...', '.AOOOOOOA...', '.AOYOOOOA...', '.AOYOOOOA...', '.AOYOOOOA...', '.AOOOOOOA...', '.AOOOOOOA...', '..AOOOOA....', '..AAAAAA....'),
  water: art('....DDD.....', '....DDD.....', '....SSS.....', '...SSSSS....', '...SWSSS....', '...DDDDD....', '...DWWWD....', '...DDDDD....', '...SWSSS....', '...SWSSS....', '...SSSSS....'),
  lemonade: art('.AAAAAAA....', 'AALLLLLA....', '.ALWLLLAAA..', '.ALLWLLA.A..', '.ALLLLLA.A..', '.ALWLLLA.A..', '.ALLLWLAAA..', '.ALLLLLA....', '.AALLLAA....', '..AAAAA.....'),
  beer: art('..CCCCCC....', '.CCCCCCCC...', '.CCCCCCCCTT.', '.YCYYCCYY.T.', '.YOYOYOYY.T.', '.YOYOYOYY.T.', '.YOYOYOYYTT.', '.YYYYYYYY...', '..OOOOOO....'),
  coffee: art('...E..E.....', '..E..E......', '...E..E.....', '............', '.WWWWWWWW...', '.WBBBBBBWWW.', '.WWWWWWWW.W.', '.WWWWWWWWWW.', '..WWWWWW....', 'EEEEEEEEEE..'),
  pastry: art('.TTTTTTTTTT.', 'TYYYYYYYYYYT', 'TYTYYYYYTYYT', 'TYYYYTYYYYYT', 'TYYYYYYYYYYT', 'TYTYYYTYYYYT', 'TYYYYYYYYTYT', '.TBTBTBTBTT.'),
  croquette: art('.....TT.....', '.....OT.....', '....OOTT....', '....OYOT....', '...OYOOOT...', '..OYOOOOOT..', '..OOOOTOOT..', '..OOTOOOOT..', '..TOOOOOTT..', '...TTTTTT...'),
  skewer: art('..........TT', '.........TT.', '......BBT...', '.....BRRB...', '.....BRRB...', '....TBBB....', '..BBT.......', '.BRRB.......', '.BRRB.......', '.TBBB.......', 'TT..........'),
  snack_plate: art('...Y..Y.Y...', '..YYYYYYYY..', '.YYTYYTYYYY.', 'EEEEEEEEEEEE', 'EWWWWWWWWWWE', '.EWWWWWWWWE.', '..EWWWWWWE..', '...EEEEEE...'),
  bread: art('...TTTTTT...', '..TYYYYYYT..', '.TYYTYYTYYT.', '.TYTYYTYYYT.', 'TYYYYYYYYYYT', 'TTTTTTTTTTTT', 'TCCCCCCCCCCT', '.TTTTTTTTTT.'),
  broth: art('....E.E.....', '...E.E......', '....E.E.....', '............', '..RRRRRRR...', '..RNNNNNR...', '..RRRRRRR...', '..RRRRRRR...', '...RRRRR....', '...RRRRR....'),
  flan: art('....NNNN....', '...NNNNNN...', '...NONNON...', '..YNYYYNYY..', '..YYYYYYYY..', '..YYYYYYYY..', '.YYYYYYYYYY.', 'EEEEEEEEEEEE'),
};

const MARKS: Record<MenuMark, SpriteArt> = {
  lemon: art('..GGG..', '.GLLLG.', 'GLWLWLG', 'GLLWLLG', 'GLWLWLG', '.GLLLG.', '..GGG..'),
  lime: art('.....G.', '..LLL..', '.LWLLL.', 'LLLLLLL', 'LLLLLLL', '.LLLLL.', '..LLL..'),
  strawberry: art('.GGGGG.', 'RRGGGRR', 'RYRRRYR', 'RRRYRRR', '.RYRRR.', '..RRR..', '...R...'),
  passion_fruit: art('..VVV..', '.VYYYV.', 'VYKYKYV', 'VYYKYYV', 'VYKYKYV', '.VYYYV.', '..VVV..'),
  cashew: art('..TT...', '..TTT..', '..OOO..', '.OYOOO.', '.OYOOO.', '.OOOOO.', '..OOO..'),
  pineapple: art('.G.G.G.', '..GGG..', '..YOY..', '.YOYOY.', '.OYOYO.', '.YOYOY.', '..YOY..'),
  kiwi: art('..BBB..', '.BLLLB.', 'BLKLKLB', 'BLLWLLB', 'BLKLKLB', '.BLLLB.', '..BBB..'),
  orange: art('....GG.', '..OOG..', '.OYOOO.', 'OYOOOOO', 'OOOOOOO', '.OOOOO.', '..OOO..'),
  mango: art('...B...', '..RRO..', '.RROOY.', '.ROOYY.', 'ROOYYY.', 'OOYYY..', '.YYY...'),
  bubbles: art('.S...S.', 'SWS.SWS', '.S...S.', '...S...', '..SWS..', '.S.S.S.', 'SWS.SWS'),
  nothing: art('R.....R', 'RR...RR', '.RR.RR.', '..RRR..', '.RR.RR.', 'RR...RR', 'R.....R'),
  coconut: art('..BBB..', '.BBBBB.', 'BBWWWBB', 'BWWAWWB', 'BWAAAWB', '.BWWWB.', '..BBB..'),
  tap: art('..RRR..', '...E...', 'EEEEEE.', 'EEEEEEE', '.....EE', '.......', '.....S.'),
  milk: art('..DDD..', '..WWW..', '.WWWWW.', '.WWWWW.', '.DDDDD.', '.WWWWW.', '.WWWWW.'),
  sun: art('Y..Y..Y', '..YYY..', '.YYYYY.', 'YYYWYYY', '.YYYYY.', '..YYY..', 'Y..Y..Y'),
  moon: art('..CCC..', '.CCC...', 'CCC....', 'CCC....', 'CCC...C', '.CCCCC.', '..CCC..'),
  grape: art('...G...', '..GG...', 'VVPVVVV', '.VVVPV.', '..VPV..', '..VVV..', '...V...'),
  sugar: art('.......', '.WWWWW.', 'WWWWWEE', 'WWWWWEE', 'WWWWWEE', 'WWWWWEE', '.EEEEE.'),
  cinnamon: art('.B....B', 'BTB..BT', 'BTB.BTB', '.BTBTB.', '..BTB..', '.BTBTB.', 'BTB.BTB'),
  cheese: art('.....YY', '...YYYY', '.YYYYYY', 'YYYYYYY', 'YOYYYOY', 'YYYOYYY', 'YYYYYYY'),
  meat: art('.RRRR..', 'RRPRRR.', 'RPWPRRR', 'RRPRRRR', 'RRRRRRR', '.RRRRWW', '...RRWW'),
  palm_heart: art('.CCC...', 'CTCTC..', 'CCTCCC.', 'CTCTCCC', '.CCCCCC', '..CCCCC', '....CC.'),
  shrimp: art('..PPPP.', '.PPWPPP', 'PPP..KP', 'PP.....', 'PPP....', '.PPPPR.', '..PP.RR'),
  wind: art('.SSS...', '....S..', 'SSSSS.S', '......S', 'SSSSSSS', '.......', '.SSSS..'),
  tomato: art('..GGG..', '.RRGRR.', 'RWRRRRR', 'RWRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..'),
  chicken: art('..TTT..', '.TOTTT.', 'TOTTTTT', 'TTTTTT.', '.TTTT..', '....WW.', '.....WW'),
  heart: art('.RR.RR.', 'RPRRRRR', 'RPRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'),
  sausage: art('.....RR', '....RRB', '...RPR.', '..RPR..', '.RPR...', 'BRR....', 'BB.....'),
  potato: art('Y.Y.Y.Y', 'Y.Y.Y.Y', 'YYYYYYY', 'RRRRRRR', 'RRRYRRR', '.RRRRR.', '.RRRRR.'),
  cassava: art('.....BB', '....BWB', '...BWB.', '..BWB..', '.BWWB..', 'BWWB...', 'BBB....'),
  olive: art('.......', '..GGG..', '.GLGGG.', 'GLGGRRG', 'GGGGRRG', '.GGGGG.', '..GGG..'),
  peanut: art('..TTT..', '.TFTFT.', '.TTFTT.', '..TTT..', '.TFTFT.', '.TTFTT.', '..TTT..'),
  garlic: art('...T...', '...W...', '..WWW..', '.WEWEW.', 'WWEWEWW', 'WWEWEWW', '.WWWWW.'),
  egg: art('..WWW..', '.WWWWW.', 'WWYYYWW', 'WWYOYWW', 'WWYYYW.', '.WWWWWW', '...WWW.'),
  beans: art('.NNN...', 'NNBNN..', 'NBNNNN.', 'NNN.NNN', 'NNNNNNN', '.NNNNNN', '..NNNN.'),
  pumpkin: art('...G...', '..GG...', '.ORORO.', 'ORORORO', 'ORORORO', 'ORORORO', '.ORORO.'),
  fish: art('.......', '.SSS..D', 'SKSSSDD', 'SSSSSSD', 'SSSSSDD', '.AAA..D', '.......'),
};

/** What it is and what is in it, side by side: enough to go by when the lights are out. */
export function MenuPicture({ item, size }: { item: number; size: number }) {
  const m = MENU_ITEMS[item];
  if (!m) return null;
  return (
    <span className="flex shrink-0 items-end" aria-hidden>
      <PixelSprite art={BASES[m.base]} size={size} />
      <span style={{ marginLeft: `${-size * 0.08}rem` }}><PixelSprite art={MARKS[m.mark]} size={size * 0.68} /></span>
    </span>
  );
}

// ─── The customers ───────────────────────────────────────────────────────────

const LOOKS = [
  { H: '#4A230E', S: '#E8A874', C: '#4FD8E6' }, { H: '#E8820C', S: '#FFD2A8', C: '#8BE06A' }, { H: '#1C0C33', S: '#9A5B34', C: '#FFB51F' },
  { H: '#C9B3EE', S: '#FFD2A8', C: '#FF6B9A' }, { H: '#8A4B22', S: '#C98250', C: '#FFF4DC' }, { H: '#FFD23F', S: '#F4BC90', C: '#7DA2FF' },
];
const HAIR = [
  ['...HHHHHH...', '..HHHHHHHH..', '..HSSSSSSH..'], ['..HHHHHHHH..', '.HHHHHHHHHH.', '.HHSSSSSSHH.'], ['..H.HH.HH...', '..HHHHHHHH..', '..HHSSSSHH..'],
  ['....HHHH....', '...HHHHHH...', '..HHHHHHHH..'], ['............', '...SSSSSS...', '..SSSSSSSS..'], ['..HHHHHHHH..', '.HHHHHHHHHH.', '.HSSSSSSSSH.'],
];
const face = (i: number, mad: boolean): SpriteArt => ({
  palette: { ...LOOKS[i]!, K: '#1C0C33', R: '#E0352B', W: '#FFFFFF' },
  rows: [
    ...HAIR[i]!, mad ? '..SKSSSSKS..' : '..SSSSSSSS..', mad ? '..SSKSSKSS..' : '..SSKSSKSS..', mad ? '..RSKSSKSR..' : '..SSKSSKSS..', '..SSSSSSSS..',
    mad ? '..SSKKKKSS..' : '..SSKSSKSS..', mad ? '..SKSSSSKS..' : '..SSSKKSSS..', '...SSSSSS...', '..CCCSSCCC..', '.CCCCCCCCCC.', '.CCCCCCCCCC.',
  ],
});
const CALM = LOOKS.map((_, i) => face(i, false)), MAD = LOOKS.map((_, i) => face(i, true));
export const Customer = ({ face: i, mad, size }: { face: number; mad: boolean; size: number }) => <PixelSprite art={(mad ? MAD : CALM)[i % LOOKS.length]!} size={size} />;
