import { useEffect } from 'react';
import { useRoomStore } from '../stores/room.store.ts';
import type { RoomStore } from '../stores/room.store.ts';
import { playAir, playSong, sfx } from '../audio/sound.ts';
import { themeFor } from '../theme/games.ts';
import type { QuizPublicState } from '../types/quiz.ts';
import type { PerfilPublicState } from '../types/perfil.ts';
import type { MegaSenhaPublicState } from '../types/mega-senha.ts';
import type { DetetivePublicState } from '../types/detetive.ts';
import type { GuardanapoPublicState } from '../types/guardanapo.ts';
import type { SaideiraPublicState } from '../types/saideira.ts';
import type { ChopePublicState } from '../types/sai-um-chope.ts';
import type { TaQuentePublicState } from '../types/ta-quente.ts';
import { REVEAL } from '../games/ta-quente/reveal.ts';
import type { TresPistasPublicState } from '../types/tres-pistas.ts';
import { TEAMS } from '../types/tres-pistas.ts';
import type { AldeiaPublicState } from '../types/aldeia-dorme.ts';
import { hourOf, narrate } from '../games/aldeia-dorme/narration.ts';
import { cue, LINES, pick } from './caneco.ts';

const nameOf = (s: RoomStore, id: string | null | undefined) => s.room?.players.find((p) => p.id === id)?.name ?? '';
const withName = (lines: readonly string[], n: string) => pick(lines).replace('{n}', n);

/** Turns what happened in the game into music, sound effects and Caneco's reactions. */
export function useDirector(): void {
  useEffect(() => {
    score(useRoomStore.getState());
    const stop = useRoomStore.subscribe((s, prev) => { score(s); react(s, prev); });
    return () => { stop(); playAir(null); };
  }, []);
}

function score(s: RoomStore): void {
  const village = s.gameState?.gameId === 'aldeia-dorme' && s.room?.phase === 'playing' && !s.gameOver ? (s.gameState.publicState as AldeiaPublicState) : null;
  playAir(village && hourOf(village));
  if (s.gameOver) return playSong('lobby', 0.8);
  // Clues are spoken: keep the music out of the way
  if (s.gameState?.gameId === 'tres-pistas' && s.room?.phase === 'playing') {
    return playSong('show', (s.gameState.publicState as TresPistasPublicState).subPhase === 'valendo' ? 0.4 : 0.8);
  }
  // Clues get argued about, and orders get shouted
  if (s.room?.phase === 'playing' && (s.gameState?.gameId === 'ta-quente' || s.gameState?.gameId === 'sai-um-chope')) return playSong(themeFor(s.gameState.gameId).song, 0.55);
  // By day people need to hear each other
  switch (village && hourOf(village)) {
    case 'noite': return playSong('night', 0.9);
    case 'dia': return playSong('day', 0.6);
    case 'tarde': return playSong('mystery', 0.5);
  }
  switch (s.room?.phase) {
    case 'countdown': return playSong(null);
    case 'playing': return playSong(themeFor(s.gameState?.gameId).song, 0.85);
    case 'phase_results': return playSong(themeFor(s.gameState?.gameId).song, 0.4);
    default: return playSong('lobby');
  }
}

function sideWon(s: RoomStore): string | null {
  const over = s.gameOver;
  if (over?.gameId === 'sai-um-chope') {
    const pub = over.publicState as ChopePublicState, [a, b] = pub.bars;
    if (b) return a!.score === b.score ? 'Empate! Os dois bares ficam abertos.' : `O bar do ${TEAMS[a!.score > b.score ? 0 : 1].name} bombou!`;
    const before = over.record?.previous ?? 0;
    return before && a!.score > before ? 'Novo recorde da noite! Vocês estão contratados.' : `${a!.served} clientes servidos. Bom trabalho, equipe!`;
  }
  if (over && ['tres-pistas', 'guardanapo', 'saideira', 'ta-quente'].includes(over.gameId)) {
    const { teams } = over.publicState as Pick<TresPistasPublicState, 'teams'>;
    if (!teams) {
      const champs = over.players.filter((p) => p.score === over.players[0]!.score);
      return champs.length === 1 ? null : champs.length === 2 ? `${champs[0]!.name} e ${champs[1]!.name} dividem a taça!` : 'Empate no topo! Haja taça.';
    }
    const [a, b] = teams;
    return a.score === b.score ? 'Empate! Ninguém paga a conta sozinho.' : `Uma rodada para o ${TEAMS[a.score > b.score ? 0 : 1].name}!`;
  }
  if (over?.gameId === 'aldeia-dorme') {
    return { aldeia: 'A aldeia pode dormir em paz.', lobos: 'Auuuu! Que noite!', bobo: 'Enganou todo mundo. Que bobo?' }[(over.publicState as AldeiaPublicState).winner ?? 'aldeia'];
  }
  return null;
}

function react(s: RoomStore, prev: RoomStore): void {
  const room = s.room;
  if (!room) return;

  // Lobby
  const before = prev.room?.code === room.code ? prev.room.players : null;
  if (before && room.players.length > before.length) {
    const seat = room.players.length - 1;
    const p = room.players[seat]!;
    sfx.join(seat);
    const lobby = room.phase === 'waiting' || room.phase === 'library';
    const min = s.availableGames.find((g) => g.id === room.currentGameId)?.minPlayers ?? 2;
    if (lobby) cue('acenando', room.players.length === min ? pick(LINES.ready) : withName(LINES.joined, p.name));
  } else if (before && room.players.length < before.length) {
    sfx.leave();
  }

  if (s.countdown !== prev.countdown && s.countdown !== null) {
    if (s.countdown > 0) sfx.count(s.countdown); else sfx.go();
  }

  if (s.gameOver && !prev.gameOver) {
    const best = s.gameOver.players[0];
    if (best && best.score > 0) {
      const team = s.gameOver.gameId === 'mega-senha';
      sfx.win();
      cue('comemorando_vitoria', team ? 'O cofre abriu! Trabalho em equipe.' : sideWon(s) ?? withName(LINES.win, best.name), 7000);
    } else {
      sfx.lose();
      cue('triste', 'Hoje não foi o dia. Mais uma?', 7000);
    }
    return;
  }

  const now = s.gameState;
  const was = prev.gameState;
  if (!now || now === was || s.gameOver) return;
  const ended = s.phaseResults !== null && prev.phaseResults === null;
  const fresh = !was || was.gameId !== now.gameId || was.round !== now.round;

  switch (now.gameId) {
    case 'tres-pistas': {
      const a = now.publicState as TresPistasPublicState;
      const b = fresh ? null : (was.publicState as TresPistasPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'times') { sfx.reveal(); cue('apresentando', a.teams ? 'Times sorteados. Sem choro!' : null, 7000); }
        else if (a.subPhase === 'preparar') { sfx.turn(); cue('apontando_fala'); }
        else if (a.subPhase === 'valendo') { sfx.go(); cue('empolgado', 'Valendo!', 2000); }
        else {
          const { right } = a;
          const all = right >= a.goal;
          if (all) sfx.reveal(); else sfx.timeUp();
          if (right) setTimeout(sfx.correct, 500);
          cue(all ? 'comemorando_vitoria' : right ? 'uhul' : 'ops', a.skipped ? 'Faltou gente. Próxima dupla!' : all ? `As ${a.goal}! E sobrou tempo.` : right > 4 ? `${right} palavras! Que dupla!` : right ? pick(LINES.someRight) : pick(LINES.noneRight));
        }
      } else if (a.wordNo !== b.wordNo) {
        // Never say the word: the person in the chair is listening
        if (a.log.length < b.log.length) sfx.back();
        else if (a.log[a.log.length - 1]?.result === 'certo') { sfx.correct(); cue('joinha'); }
        else sfx.miss();
      } else if (a.guesserId !== b.guesserId || a.giverId !== b.giverId) sfx.move();
      break;
    }
    case 'guardanapo': {
      const a = now.publicState as GuardanapoPublicState;
      const b = fresh ? null : (was.publicState as GuardanapoPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'times') { sfx.reveal(); cue('apresentando', 'Times sorteados. Sem choro!', 6000); }
        else if (a.subPhase === 'escolha') { sfx.turn(); cue('apontando_fala', withName(LINES.draws, a.drawerName ?? '')); }
        else if (a.subPhase === 'desenho') { sfx.go(); cue('empolgado', 'Valendo!', 2000); }
        else {
          const right = a.hits.length, all = right > 0 && right === a.guessers;
          if (right) sfx.reveal(); else sfx.timeUp();
          cue(all ? 'comemorando_vitoria' : right ? 'uhul' : 'ops', a.skipped ? 'Faltou gente. Próximo guardanapo!' : all ? pick(LINES.allGuessed) : right ? pick(LINES.someRight) : pick(LINES.badDrawing));
        }
      } else if (a.drawerId !== b.drawerId) { sfx.turn(); cue('apontando_fala', withName(LINES.draws, a.drawerName ?? '')); }
      else if (a.hits.length > b.hits.length) {
        if (b.hits.length) sfx.lockIn(a.hits.length); else sfx.correct();
        cue('uhul', `${nameOf(s, a.hits[a.hits.length - 1]!.id)} acertou!`, 2500);
      } else if (a.mask !== b.mask) { sfx.clue(); cue('explicando', 'Uma letra por conta da casa.', 3000); }
      else if (a.wrong[a.wrong.length - 1]?.n !== b.wrong[b.wrong.length - 1]?.n) sfx.move();
      break;
    }
    case 'ta-quente': {
      const a = now.publicState as TaQuentePublicState;
      const b = fresh ? null : (was.publicState as TaQuentePublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'times') { sfx.reveal(); cue('apresentando', 'Times sorteados. Sem choro!', 6000); }
        else if (a.subPhase === 'dica') { sfx.turn(); cue('apontando_fala', withName(LINES.clue, a.giverName ?? '')); }
        else if (a.subPhase === 'palpite') { sfx.clue(); cue('pensando', 'Hmm… onde fica isso?', 3000); }
        else if (a.skipped) { sfx.timeUp(); cue('com_sono', 'Faltou a dica. Próxima pessoa!'); }
        else {
          const list = a.guesses ?? [], best = Math.max(0, ...list.map((g) => g.points)), average = list.reduce((n, g) => n + g.points, 0) / Math.max(1, list.length);
          sfx.suspense(); cue('surpresa');
          list.slice(0, 10).forEach((_, i) => setTimeout(() => sfx.lockIn(i), REVEAL.guesses + i * 200));
          setTimeout(() => sfx.stamp(), REVEAL.point);
          setTimeout(() => { if (best) sfx.correct(); else sfx.lose(); cue(average >= 200 ? 'uhul' : best ? 'joinha' : 'ops', pick(average >= 200 ? LINES.close : best ? LINES.someRight : LINES.far)); }, REVEAL.points);
        }
      } else if (a.giverId !== b.giverId) { sfx.turn(); cue('apontando_fala', withName(LINES.clue, a.giverName ?? '')); }
      else if (a.doneIds.length > b.doneIds.length) sfx.lockIn(a.doneIds.length);
      break;
    }
    case 'saideira': {
      const a = now.publicState as SaideiraPublicState;
      const b = fresh ? null : (was.publicState as SaideiraPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'times') { sfx.reveal(); cue('apresentando', 'Times sorteados. Sem choro!', 5000); }
        else if (a.subPhase === 'ordem') { sfx.turn(); cue('apontando_fala'); }
        else if (a.subPhase === 'valendo') { sfx.go(); cue('empolgado'); }
        else if (a.subPhase === 'placar') {
          const v = a.verdict!, one = v.losers.length === 1 ? nameOf(s, v.losers[0]) : null;
          if (v.losers.length) { sfx.splat(); setTimeout(sfx.leave, 250); } else sfx.correct();
          if (v.back.length) setTimeout(sfx.reveal, 700);
          cue(v.forgiven ? 'hahaha' : v.losers.length ? 'ops' : 'joinha', v.back.length ? `${nameOf(s, v.back[0])} está de volta!` : v.forgiven ? 'Todo mundo? Essa eu não cobro.' : one ? withName(LINES.spilled, one) : pick(v.losers.length ? LINES.spilledMany : LINES.clean), 3000);
        } else { sfx.win(); cue('comemorando_vitoria', null); }
      } else if (a.doneIds.length > b.doneIds.length) sfx.lockIn(a.doneIds.length);
      else if (a.thrown.length > b.thrown.length) sfx.splat();
      break;
    }
    case 'sai-um-chope': {
      const a = now.publicState as ChopePublicState;
      const b = fresh ? null : (was.publicState as ChopePublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'times') { sfx.reveal(); cue('apresentando', 'Dois bares, uma rua. Boa sorte!', 5000); }
        else if (a.subPhase === 'turno') { if (a.twists.includes('luz')) sfx.powerDown(); else sfx.turn(); cue(a.twists.length ? 'surpresa' : 'explicando', a.twists.length ? null : 'Gritem o pedido, ouçam a mesa!', 4500); }
        else if (a.subPhase === 'valendo') { sfx.whistle(); cue('empolgado', 'Abriu o bar!', 2000); }
        else { sfx.timeUp(); cue(a.closed ? 'triste' : 'comemorando_vitoria', a.closed ? 'Fechamos! Não sobrou um cliente.' : null); }
      } else {
        const last = b.feed[b.feed.length - 1]?.n ?? 0;
        for (const f of a.feed) {
          if (f.n <= last) continue;
          if (f.kind === 'servido') sfx.ding(f.n);
          else if (f.kind === 'brinde') { sfx.clink(); setTimeout(sfx.correct, 200); cue('uhul', 'Saúde!', 2000); }
          else if (f.kind === 'troca') { sfx.whistle(); cue('apontando_fala', 'Trocou! Olhem os botões!', 2500); }
          else if (f.kind === 'errado') sfx.miss();
          else { sfx.slam(); if (f.kind !== 'fechou') cue('ops', a.mode === 'junto' ? pick(LINES.walkout) : null, 2500); }
        }
        if (a.bars.some((x, i) => x.toast && !b.bars[i]?.toast)) { sfx.reveal(); cue('surpresa', a.mode === 'junto' ? 'Todo mundo junto: um, dois, três!' : null, 4000); }
        else if (a.bars.some((x, i) => (x.toast?.readyIds.length ?? 0) > (b.bars[i]?.toast?.readyIds.length ?? 0))) sfx.clink();
        else if (Math.ceil(a.timeLeftMs / 10_000) < Math.ceil(b.timeLeftMs / 10_000) && a.bars.some((x) => x.orders.length > 2)) cue('apontando', a.mode === 'junto' ? pick(LINES.busy) : null, 2500);
      }
      break;
    }
    case 'aldeia-dorme': {
      const a = now.publicState as AldeiaPublicState;
      const b = fresh ? null : (was.publicState as AldeiaPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase || a.news !== null && a.news.cause !== b.news?.cause) {
        const line = narrate(a);
        for (const [name, delay] of line.sounds) setTimeout(sfx[name], delay);
        cue(line.anim); // the text goes in the narrator's box, on the game's screen
      } else if (a.doneIds.length > b.doneIds.length && a.subPhase !== 'papeis') sfx.lockIn(a.doneIds.length);
      break;
    }
    case 'quiz-battle': {
      const a = now.publicState as QuizPublicState;
      const b = fresh ? null : (was.publicState as QuizPublicState);
      if (ended) {
        const right = a.revealData?.answers.filter((x) => x.correct).length ?? 0;
        sfx.reveal();
        if (right === 0) cue('ops', pick(LINES.noneRight));
        else if (right === a.totalPlayers && right > 2) cue('desafiando', pick(LINES.allRight));
        else cue('uhul', pick(LINES.someRight));
      } else if (b && a.answeredCount > b.answeredCount) {
        sfx.lockIn(a.answeredCount);
      } else if (!b) {
        sfx.clue();
        cue('pensando');
      }
      break;
    }
    case 'perfil': {
      const a = now.publicState as PerfilPublicState;
      const b = fresh ? null : (was.publicState as PerfilPublicState);
      if (ended) break;
      if (a.subPhase === 'round_over' && b?.subPhase !== 'round_over') {
        if (a.roundWinnerId) { sfx.correct(); cue('uhul', `${a.roundWinnerName} acertou!`); }
        else { sfx.lose(); cue('triste', pick(LINES.noneRight)); }
      } else if (!b || a.currentClueIndex > b.currentClueIndex) {
        sfx.clue();
        cue(b ? 'apresentando' : 'pensando');
      } else {
        const guesser = Object.keys(a.attempts).find((id) => a.attempts[id]! > (b.attempts[id] ?? 0));
        if (guesser) { sfx.miss(); cue('que', withName(LINES.wrongGuess, nameOf(s, guesser)), 2500); }
      }
      break;
    }
    case 'mega-senha': {
      const a = now.publicState as MegaSenhaPublicState;
      if (ended) {
        if (a.won) { sfx.correct(); cue('comemorando_vitoria', 'Abriram o cofre!'); }
        else if (a.secretCode) { sfx.lose(); cue('triste', 'O cofre ganhou desta vez.'); }
        else { sfx.stamp(); cue('confuso', pick(LINES.capsMiss)); }
      } else if (fresh) {
        sfx.clue();
        cue('explicando', a.currentAttempt === 1 ? 'Combinem antes de enviar: só vale o primeiro palpite.' : null);
      }
      break;
    }
    case 'detetive': {
      const a = now.publicState as DetetivePublicState;
      const b = fresh ? null : (was.publicState as DetetivePublicState);
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'atribuicao') { sfx.suspense(); cue('surpresa', 'Vejam seus papéis. Sem mostrar!'); }
        else if (a.subPhase === 'resposta') sfx.turn();
        else if (a.subPhase === 'acusacao') { sfx.suspense(); cue('pensando', 'Silêncio no bar…'); }
        else if (a.subPhase === 'revelacao') {
          sfx.stamp();
          if (a.detetiveCorrect) setTimeout(sfx.correct, 350); else setTimeout(sfx.lose, 350);
          cue(a.detetiveCorrect ? 'uhul' : 'hahaha', a.detetiveCorrect ? 'Te peguei!' : 'Escapou bonito!');
        }
        else if (!b || b.subPhase === 'atribuicao') cue('desafiando', `${a.detetiveName}, o bar é seu.`);
      }
      if (b && a.qaLog.length > b.qaLog.length) {
        const ans = a.qaLog[a.qaLog.length - 1]?.answer;
        if (ans) sfx.stamp(); else sfx.timeUp();
      } else if (b && a.currentSuspectId && a.currentSuspectId !== b.currentSuspectId) sfx.clue();
      break;
    }
  }
}
