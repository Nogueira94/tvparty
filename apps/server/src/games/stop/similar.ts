import { stopPlain, withoutArticle } from '@tv-party-games/shared';
import type { StopThemeId } from '@tv-party-games/shared';

/*
 * When two people wrote the same thing. Under pressure nobody writes "chuchu" like everybody else, so
 * answers are compared by how they sound in Portuguese and, after that, by how far a finger can slip.
 */

/** "médico" and "médica" are one job; "Mário" and "Maria" are two people. */
const GENDERLESS: ReadonlySet<StopThemeId> = new Set(['jobs', 'animals', 'colors']);
const SMALL = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'as', 'os', 'em', 'no', 'na', 'nas', 'nos', 'um', 'uma', 'com', 'the', 'of', 'and']);

/** How one word sounds, in capitals where one letter of ours stands for two of theirs: X ch, N nh, L lh. */
function sound(word: string, genderless: boolean): string {
  let w = word
    .replace(/ph/g, 'f').replace(/th/g, 't').replace(/[cs]h/g, 'X').replace(/x/g, 'X').replace(/nh/g, 'N').replace(/lh/g, 'L').replace(/ck/g, 'k').replace(/h/g, '')
    .replace(/w/g, 'v').replace(/y/g, 'i')
    .replace(/[qg]u(?=[ei])/g, (m) => (m[0] === 'q' ? 'k' : 'G')).replace(/qu?/g, 'k').replace(/g(?=[ei])/g, 'j').replace(/G/g, 'g')
    .replace(/s?ç/g, 's').replace(/s?c(?=[ei])/g, 's').replace(/c/g, 'k').replace(/z/g, 's')
    .replace(/(.)\1+/g, '$1');
  // Plurals: "limões", "animais", "homens", "flores"
  if (w.length > 3) w = w.replace(/(oe|ae|ao)s$/, 'ao').replace(/([aou])is$/, '$1l').replace(/(..)eis$/, '$1el').replace(/s$/, '');
  w = w.replace(/m$/, 'n').replace(/m(?=[^aeiou])/g, 'n').replace(/l(?![aeiou])/g, 'u').replace(/([rs])e$/, '$1');
  if (genderless && w.length > 3) w = w.replace(/r[ao]$/, 'r').replace(/[ao]$/, '');
  return w.replace(/(.)\1+/g, '$1');
}

/** The whole answer as one sound, without spaces and without the little words in the middle. */
export function soundOf(text: string, theme: StopThemeId): string {
  // "ç" has to be seen before the accents are gone
  const words = withoutArticle(stopPlain(text.toLowerCase().normalize('NFC').replace(/ç/g, 'zzc'))).replace(/zzc/g, 'ç').split(' ');
  const strong = words.filter((w) => !SMALL.has(w));
  return (strong.length ? strong : words).map((w) => sound(w, GENDERLESS.has(theme))).join('');
}

/** Letters missing, too many, changed, or swapped with the one beside them. */
export function slips(a: string, b: string): number {
  let older: number[] = [], last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j]!, older[j - 2]! + 1);
    }
    older = last;
    last = row;
  }
  return last[b.length]!;
}

const VOWEL = /[aeiou]$/;
/** "Bruno" and "Bruna", "Daniel" and "Daniela": the ending is what tells them apart. */
function onlyEnding(a: string, b: string): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (!VOWEL.test(long)) return false;
  return long.length === short.length ? VOWEL.test(short) && long.slice(0, -1) === short.slice(0, -1) : long.slice(0, -1) === short;
}

/** `known`: how the words of the game for this card are written, as `plainKey` leaves them. */
export function sameAnswer(a: string, b: string, theme: StopThemeId, known: ReadonlySet<string>): boolean {
  const x = soundOf(a, theme), y = soundOf(b, theme);
  if (x === y) return true;
  const shorter = Math.min(x.length, y.length), room = shorter >= 9 ? 2 : shorter >= 5 ? 1 : 0;
  if (!room || Math.abs(x.length - y.length) > room || onlyEnding(x, y)) return false;
  return !(known.has(plainKey(a)) && known.has(plainKey(b))) && slips(x, y) <= room;
}

export const plainKey = (text: string): string => withoutArticle(stopPlain(text));
