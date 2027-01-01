import type { MascotAnimName } from '../../shared/mascot/Mascot.tsx';
import type { sfx } from '../../audio/sound.ts';
import type { SleepingVillageFace, SleepingVillagePublicState } from '../../types/sleeping-village.ts';
import { ROLES } from '../../types/sleeping-village.ts';

type Quiet = { [K in keyof typeof sfx]: (typeof sfx)[K] extends () => void ? K : never }[keyof typeof sfx];
interface Line { anim: MascotAnimName; text: string; sounds: [Quiet, number][] }

const was = (f: SleepingVillageFace) => `Era ${f.role === 'seer' ? 'a' : 'o'} ${ROLES[f.role].name.toLowerCase()}`;
const plain = (f: SleepingVillageFace) => (f.role === 'villager' || f.role === 'wolf' ? `Era ${ROLES[f.role].name.toLowerCase()}` : was(f));
/** Steady per night, so a TV that reloads tells the same story. */
const turn = <T,>(list: readonly T[], n: number): T => list[n % list.length]!;

/** The light on the village, which also picks the music and the ambience. */
export function hourOf(p: SleepingVillagePublicState): 'night' | 'day' | 'dusk' {
  if (p.subPhase === 'roles' || p.subPhase === 'night' || p.subPhase === 'spirits') return 'night';
  return p.subPhase === 'debate' || (p.subPhase === 'announcement' && p.news?.cause === 'wolves') ? 'day' : 'dusk';
}

/** What the narrator writes on the TV when a phase begins. */
export function narrate(p: SleepingVillagePublicState): Line {
  const left = p.news?.gone.length ? ` ${p.news.gone.map((g) => g.name).join(' e ')} ${p.news.gone.length > 1 ? 'foram' : 'foi'} embora da aldeia.` : '';
  switch (p.subPhase) {
    case 'roles':
      return { anim: 'surprise', text: 'Bem-vindos à aldeia. Vejam seus papéis e não mostrem para ninguém.', sounds: [['suspense', 0]] };
    case 'night':
      return {
        anim: 'sleepy', sounds: [['howl', 300]],
        text: p.night === 1
          ? 'Fechem as janelas e olhem só para o próprio celular. Quem os lobos escolherem não acorda.'
          : turn(['A noite caiu de novo. Os lobos estão com fome.', 'Tudo quieto. Mas nem todo mundo está de olho fechado.', 'Mais uma noite. Escolham com calma.'], p.night),
      };
    case 'spirits':
      return { anim: 'surprised', text: 'Silêncio. A cartomante está falando com os mortos.', sounds: [['spirits', 0]] };
    case 'announcement': {
      const v = p.news?.victim;
      const foiled = v?.role === 'fool' && !left ? ' Não era esse o plano.' : ''; // the fool only wins by the vote
      if (p.news?.cause === 'vote') {
        return v
          ? { anim: v.role === 'wolf' ? 'woohoo' : 'oops', text: `A aldeia decidiu: ${v.name} está fora. ${plain(v)}!`, sounds: [['stamp', 0], [v.role === 'wolf' ? 'correct' : 'lose', 500]] }
          : { anim: 'confused', text: 'Muita conversa e nenhum acordo. A noite vem aí.', sounds: [['miss', 0]] };
      }
      if (p.news?.cause === 'shot') {
        return v
          ? { anim: 'surprised', text: `O caçador atirou em ${v.name}. ${plain(v)}!${foiled}`, sounds: [['shot', 0]] }
          : { anim: 'thoughtful', text: 'O caçador respirou fundo e baixou a arma.', sounds: [['miss', 0]] };
      }
      return v
        ? { anim: 'sad', text: `O sol nasceu, mas ${v.name} não acordou. ${plain(v)}.${foiled}${left}`, sounds: [['rooster', 0], ['lose', 1300]] }
        : { anim: 'excited', text: `O sol nasceu e todas as portas se abriram.${left}`, sounds: [['rooster', 0]] };
    }
    case 'hunter': {
      const h = p.dead.find((d) => d.id === p.hunterId)?.name ?? 'O caçador';
      return { anim: 'challenging', text: `${h} era o caçador e tem um último tiro. Quem vai junto?`, sounds: [['suspense', 0]] };
    }
    case 'debate':
      return { anim: 'explaining', text: turn(['O dia é de vocês. Quem acordou com cara de lobo?', 'Alguém aqui está mentindo. Quem?', 'Podem acusar. Mas com jeitinho.'], p.night), sounds: [['bell', 0]] };
    case 'voting':
      return { anim: 'pointing', text: 'Chega de conversa. Decidam no celular antes que escureça.', sounds: [['bell', 0]] };
    case 'end':
      return p.winner === 'fool' ? { anim: 'laughing', text: 'Era tudo o que o bobo da corte queria. E ninguém desconfiou.', sounds: [['reveal', 0]] }
        : p.winner === 'wolves' ? { anim: 'surprise', text: 'De manhã, só se ouviam uivos. Os lobos tomaram conta de tudo.', sounds: [['howl', 0]] }
        : { anim: 'victory', text: 'Não sobrou nenhum lobo. Hoje dá para dormir de janela aberta.', sounds: [['reveal', 0]] };
  }
}
