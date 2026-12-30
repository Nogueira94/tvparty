import type { MascoteAnimName } from '../../shared/mascote/Mascote.tsx';
import type { sfx } from '../../audio/sound.ts';
import type { AldeiaFace, AldeiaPublicState } from '../../types/aldeia-dorme.ts';
import { ROLES } from '../../types/aldeia-dorme.ts';

type Quiet = { [K in keyof typeof sfx]: (typeof sfx)[K] extends () => void ? K : never }[keyof typeof sfx];
interface Line { anim: MascoteAnimName; text: string; sounds: [Quiet, number][] }

const was = (f: AldeiaFace) => `Era ${f.role === 'cartomante' ? 'a' : 'o'} ${ROLES[f.role].name.toLowerCase()}`;
const plain = (f: AldeiaFace) => (f.role === 'aldeao' || f.role === 'lobo' ? `Era ${ROLES[f.role].name.toLowerCase()}` : was(f));
/** Steady per night, so a TV that reloads tells the same story. */
const turn = <T,>(list: readonly T[], n: number): T => list[n % list.length]!;

/** The light on the village, which also picks the music and the ambience. */
export function hourOf(p: AldeiaPublicState): 'noite' | 'dia' | 'tarde' {
  if (p.subPhase === 'papeis' || p.subPhase === 'noite' || p.subPhase === 'espiritos') return 'noite';
  return p.subPhase === 'debate' || (p.subPhase === 'anuncio' && p.news?.cause === 'lobos') ? 'dia' : 'tarde';
}

/** What the narrator writes on the TV when a phase begins. */
export function narrate(p: AldeiaPublicState): Line {
  const left = p.news?.gone.length ? ` ${p.news.gone.map((g) => g.name).join(' e ')} ${p.news.gone.length > 1 ? 'foram' : 'foi'} embora da aldeia.` : '';
  switch (p.subPhase) {
    case 'papeis':
      return { anim: 'surpresa', text: 'Bem-vindos à aldeia. Vejam seus papéis e não mostrem para ninguém.', sounds: [['suspense', 0]] };
    case 'noite':
      return {
        anim: 'com_sono', sounds: [['howl', 300]],
        text: p.night === 1
          ? 'Fechem as janelas e olhem só para o próprio celular. Quem os lobos escolherem não acorda.'
          : turn(['A noite caiu de novo. Os lobos estão com fome.', 'Tudo quieto. Mas nem todo mundo está de olho fechado.', 'Mais uma noite. Escolham com calma.'], p.night),
      };
    case 'espiritos':
      return { anim: 'surpreso', text: 'Silêncio. A cartomante está falando com os mortos.', sounds: [['spirits', 0]] };
    case 'anuncio': {
      const v = p.news?.victim;
      if (p.news?.cause === 'voto') {
        return v
          ? { anim: v.role === 'lobo' ? 'uhul' : 'ops', text: `A aldeia decidiu: ${v.name} está fora. ${plain(v)}!`, sounds: [['stamp', 0], [v.role === 'lobo' ? 'correct' : 'lose', 500]] }
          : { anim: 'confuso', text: 'Muita conversa e nenhum acordo. A noite vem aí.', sounds: [['miss', 0]] };
      }
      if (p.news?.cause === 'tiro') {
        return v
          ? { anim: 'surpreso', text: `O caçador atirou em ${v.name}. ${plain(v)}!`, sounds: [['shot', 0]] }
          : { anim: 'pensativo', text: 'O caçador respirou fundo e baixou a arma.', sounds: [['miss', 0]] };
      }
      return v
        ? { anim: 'triste', text: `O sol nasceu, mas ${v.name} não acordou. ${plain(v)}.${left}`, sounds: [['rooster', 0], ['lose', 1300]] }
        : { anim: 'empolgado', text: `O sol nasceu e todas as portas se abriram.${left}`, sounds: [['rooster', 0]] };
    }
    case 'cacador': {
      const h = p.dead.find((d) => d.id === p.hunterId)?.name ?? 'O caçador';
      return { anim: 'desafiando', text: `${h} era o caçador e tem um último tiro. Quem vai junto?`, sounds: [['suspense', 0]] };
    }
    case 'debate':
      return { anim: 'explicando', text: turn(['O dia é de vocês. Quem acordou com cara de lobo?', 'Alguém aqui está mentindo. Quem?', 'Podem acusar. Mas com jeitinho.'], p.night), sounds: [['bell', 0]] };
    case 'votacao':
      return { anim: 'apontando', text: 'Chega de conversa. Decidam no celular antes que escureça.', sounds: [['bell', 0]] };
    case 'fim':
      return p.winner === 'bobo' ? { anim: 'hahaha', text: 'Era tudo o que o bobo da corte queria. E ninguém desconfiou.', sounds: [['reveal', 0]] }
        : p.winner === 'lobos' ? { anim: 'surpresa', text: 'De manhã, só se ouviam uivos. Os lobos tomaram conta de tudo.', sounds: [['howl', 0]] }
        : { anim: 'comemorando_vitoria', text: 'Não sobrou nenhum lobo. Hoje dá para dormir de janela aberta.', sounds: [['reveal', 0]] };
  }
}
