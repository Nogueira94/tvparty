import { normalize } from '../text.js';

/** Only what matters: "O Guarda-Chuva", "guarda chuva" and "guardachuvas" are the same answer. */
function bare(text: string): string {
  const words = normalize(text).replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
  if (words.length > 1 && /^(o|a|os|as|um|uma|uns|umas)$/.test(words[0]!)) words.shift();
  return words.map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)).join('');
}

/** How many letters apart, giving up once it is more than `most`. */
function distance(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length]!;
}

/** `answers`: the word first, then other names for it. */
export function judge(text: string, answers: readonly string[]): 'certo' | 'quase' | 'errado' {
  const guess = bare(text);
  if (!guess) return 'errado';
  const wanted = answers.map(bare);
  if (wanted.includes(guess)) return 'certo';
  const near = (w: string) => {
    const most = w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0;
    // Half of "cachorro-quente" is close too
    return distance(guess, w, most) <= most || (guess.length >= 4 && guess.length >= w.length * 0.5 && w.includes(guess));
  };
  return wanted.some(near) ? 'quase' : 'errado';
}
