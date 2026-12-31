import { create } from 'zustand';
import type { MascotAnimName } from '../shared/mascot/Mascot.tsx';

/** What the host of the bar is doing and saying. Anyone on the TV can cue him. */
interface CanecoState { anim: MascotAnimName; text: string | null; cue: number }

export const useCaneco = create<CanecoState>(() => ({ anim: 'idle', text: null, cue: 0 }));

let quiet: ReturnType<typeof setTimeout>;

export function cue(anim: MascotAnimName, text: string | null = null, holdMs = 4500): void {
  clearTimeout(quiet);
  useCaneco.setState((s) => ({ anim, text, cue: s.cue + 1 }));
  if (text) quiet = setTimeout(() => useCaneco.setState({ text: null }), holdMs);
}

const lastPick = new Map<readonly string[], number>();
/** Random line, never the same one twice in a row. */
export function pick(lines: readonly string[]): string {
  let i = Math.floor(Math.random() * lines.length);
  if (i === lastPick.get(lines)) i = (i + 1) % lines.length;
  lastPick.set(lines, i);
  return lines[i]!;
}

export const LINES = {
  welcome: ['Opa! O bar está aberto.', 'Pode chegar! Tem lugar no balcão.', 'Celular na mão, copo na mesa.'],
  empty: ['Isto aqui está muito parado…', 'Aponta a câmera para o código!', 'Quem chega primeiro escolhe o lugar.'],
  joined: ['Olha quem chegou: {n}!', '{n} já está no balcão.', 'Boa noite, {n}!', 'Abre espaço para {n}!'],
  ready: ['Já dá para começar!', 'Por mim, a gente começa.', 'Falta alguém ou bora?'],
  hurry: ['Está acabando!', 'Último gole!', 'Corre, gente!'],
  someRight: ['Mandou bem!', 'É isso aí!', 'Tem gênio neste balcão.'],
  allRight: ['Todo mundo acertou? Suspeito…', 'Essa foi fácil demais.'],
  noneRight: ['Ninguém? Ai, ai…', 'Vou fingir que não vi.', 'Essa doeu.'],
  wrongGuess: ['Não, não é isso.', 'Frio, frio…', 'Boa tentativa, {n}.'],
  capsMiss: ['Quase! Conversem entre vocês.', 'Hmm, o cofre nem se mexeu.', 'Já sabem mais do que antes.'],
  draws: ['{n} vai desenhar. Boa sorte para nós!', 'Dedos aquecidos, {n}?', 'Um guardanapo para {n}, por favor!'],
  badDrawing: ['Isso era um desenho?', 'Vou emoldurar. No banheiro.', 'Arte moderna, talvez.'],
  allGuessed: ['Todo mundo? Que artista!', 'Esse vai para a parede do bar!'],
  clue: ['{n}, uma dica! Sem números.', 'Capricha na dica, {n}.', '{n} sabe onde é. Será que explica?'],
  close: ['Essa mesa pensa igual!', 'Na mosca! Quase deu medo.', 'Vocês combinaram isso?'],
  far: ['Cada um num planeta diferente.', 'Que dica foi essa?', 'Isso vai dar discussão.'],
  spilled: ['Lá se foi o chope de {n}!', '{n}, mais atenção no copo!', 'Derramou, {n}!'],
  spilledMany: ['Que desperdício de chope!', 'Alguém traz o pano!', 'Assim eu fecho o bar!'],
  clean: ['Ninguém? Vou apertar o ritmo.', 'Mesa afiada, hein?'],
  busy: ['Fala mais alto!', 'Quem tem o botão?', 'O cliente está olhando feio!', 'Escutem a mesa!'],
  walkout: ['Lá se foi um cliente.', 'Assim não pago as contas!', 'Mais um que não volta.'],
  newKeg: ['Outro barril? E o manual mudou!', 'Trocou tudo de novo. Boa sorte!', 'Quem mexia agora lê. Quem lia, mexe.'],
  kegError: ['Que barulho foi esse?', 'O pavio não gostou.', 'Era esse mesmo?', 'Eu ficaria longe.'],
  boom: ['Meu balcão!', 'Acabei de limpar isso!', 'Lá se foi o teto.'],
  disarmed: ['O bar está salvo!', 'Que mãos firmes!', 'Nem suaram.'],
  letter: ['Letra {n}! Corre!', 'Valendo com {n}!', '{n}! Não vale olhar para o lado.'],
  suspicious: ['Tem coisa estranha aí…', 'Isso existe mesmo?', 'Quem vai apertar?'],
  echoes: ['Que falta de imaginação!', 'Combinaram, é?', 'Um copiou do outro.'],
  cry: ['{n} farejou trollagem!', 'Silêncio no tribunal do bar!', 'Ih, {n} não engoliu essa.'],
  guilty: ['Eu sabia! Zero pontos.', 'No meu bar, não!', 'Trollou, dançou!'],
  absolved: ['A mesa perdoou. Desta vez.', 'Passou raspando!', 'Eu teria condenado.'],
  win: ['Uma salva de palmas para {n}!', '{n} manda no bar hoje!', 'Uma rodada para {n}!'],
} as const;
