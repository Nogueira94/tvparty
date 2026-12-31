import { useEffect } from 'react';
import { useRoomStore } from '../stores/room.store.ts';
import type { RoomStore } from '../stores/room.store.ts';
import { playAir, playSong, sfx } from '../audio/sound.ts';
import { themeFor } from '../theme/games.ts';
import type { QuizPublicState } from '../types/quiz.ts';
import type { ProfilePublicState } from '../types/profile.ts';
import type { CodeBreakerPublicState } from '../types/code-breaker.ts';
import type { DetectivePublicState } from '../types/detective.ts';
import type { NapkinDrawPublicState } from '../types/napkin-draw.ts';
import type { LastCallPublicState } from '../types/last-call.ts';
import type { OrderUpPublicState } from '../types/order-up.ts';
import type { HotOrColdPublicState } from '../types/hot-or-cold.ts';
import { REVEAL } from '../games/hot-or-cold/reveal.ts';
import { ANSWERS_AT } from '../games/stop/look.tsx';
import type { ThreeCluesPublicState } from '../types/three-clues.ts';
import { bestTeam, teamAt, TEAMS } from '../theme/teams.ts';
import type { TeamScores } from '../theme/teams.ts';
import { MODULE_NAMES } from '@tv-party-games/shared';
import type { PowderKegPublicState, StopPublicState } from '@tv-party-games/shared';
import type { SleepingVillagePublicState } from '../types/sleeping-village.ts';
import { hourOf, narrate } from '../games/sleeping-village/narration.ts';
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
  const village = s.gameState?.gameId === 'sleeping-village' && s.room?.phase === 'playing' && !s.gameOver ? (s.gameState.publicState as SleepingVillagePublicState) : null;
  playAir(village && hourOf(village));
  if (s.gameOver) return playSong('lobby', 0.8);
  // Clues are spoken: keep the music out of the way
  if (s.gameState?.gameId === 'three-clues' && s.room?.phase === 'playing') {
    return playSong('show', (s.gameState.publicState as ThreeCluesPublicState).subPhase === 'live' ? 0.4 : 0.8);
  }
  // Clues get argued about, and orders get shouted
  if (s.room?.phase === 'playing' && (s.gameState?.gameId === 'hot-or-cold' || s.gameState?.gameId === 'order-up' || s.gameState?.gameId === 'powder-keg')) return playSong(themeFor(s.gameState.gameId).song, 0.55);
  // Answers get argued about; writing them is a race
  if (s.gameState?.gameId === 'stop' && s.room?.phase === 'playing') {
    const { subPhase } = s.gameState.publicState as StopPublicState;
    return playSong('scribble', subPhase === 'writing' || subPhase === 'spin' ? 0.8 : 0.4);
  }
  // By day people need to hear each other
  switch (village && hourOf(village)) {
    case 'night': return playSong('night', 0.9);
    case 'day': return playSong('day', 0.6);
    case 'dusk': return playSong('mystery', 0.5);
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
  if (over?.gameId === 'order-up') {
    const pub = over.publicState as OrderUpPublicState, [a, b] = pub.bars;
    if (b) return a!.score === b.score ? 'Empate! Os dois bares ficam abertos.' : `O bar do ${TEAMS[a!.score > b.score ? 0 : 1].name} bombou!`;
    const before = over.record?.previous ?? 0;
    return before && a!.score > before ? 'Novo recorde da noite! Vocês estão contratados.' : `${a!.served} clientes servidos. Bom trabalho, equipe!`;
  }
  if (over && ['three-clues', 'napkin-draw', 'last-call', 'hot-or-cold', 'powder-keg'].includes(over.gameId)) {
    const { teams } = over.publicState as { teams: TeamScores | null };
    if (!teams) {
      const champs = over.players.filter((p) => p.score === over.players[0]!.score);
      return champs.length === 1 ? null : champs.length === 2 ? `${champs[0]!.name} e ${champs[1]!.name} dividem a taça!` : 'Empate no topo! Haja taça.';
    }
    const best = bestTeam(teams);
    return best === null ? 'Empate! Ninguém paga a conta sozinho.' : `Uma rodada para o ${teamAt(best).name}!`;
  }
  if (over?.gameId === 'sleeping-village') {
    return { village: 'A aldeia pode dormir em paz.', wolves: 'Auuuu! Que noite!', fool: 'Enganou todo mundo. Que bobo?' }[(over.publicState as SleepingVillagePublicState).winner ?? 'village'];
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
    if (lobby) cue('waving', room.players.length === min ? pick(LINES.ready) : withName(LINES.joined, p.name));
  } else if (before && room.players.length < before.length) {
    sfx.leave();
  }

  if (s.countdown !== prev.countdown && s.countdown !== null) {
    if (s.countdown > 0) sfx.count(s.countdown); else sfx.go();
  }

  if (s.gameOver && !prev.gameOver) {
    const best = s.gameOver.players[0];
    if (best && best.score > 0) {
      const team = s.gameOver.gameId === 'code-breaker';
      sfx.win();
      cue('victory', team ? 'O cofre abriu! Trabalho em equipe.' : sideWon(s) ?? withName(LINES.win, best.name), 7000);
    } else {
      sfx.lose();
      cue('sad', 'Hoje não foi o dia. Mais uma?', 7000);
    }
    return;
  }

  const now = s.gameState;
  const was = prev.gameState;
  if (!now || now === was || s.gameOver) return;
  const ended = s.phaseResults !== null && prev.phaseResults === null;
  const fresh = !was || was.gameId !== now.gameId || was.round !== now.round;

  switch (now.gameId) {
    case 'three-clues': {
      const a = now.publicState as ThreeCluesPublicState;
      const b = fresh ? null : (was.publicState as ThreeCluesPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'teams') { sfx.reveal(); cue('presenting', a.teams ? 'Times sorteados. Sem choro!' : null, 7000); }
        else if (a.subPhase === 'prepare') { sfx.turn(); cue('pointing_talking'); }
        else if (a.subPhase === 'live') { sfx.go(); cue('excited', 'Valendo!', 2000); }
        else {
          const { right } = a;
          const all = right >= a.goal;
          if (all) sfx.reveal(); else sfx.timeUp();
          if (right) setTimeout(sfx.correct, 500);
          cue(all ? 'victory' : right ? 'woohoo' : 'oops', a.skipped ? 'Faltou gente. Próxima dupla!' : all ? `As ${a.goal}! E sobrou tempo.` : right > 4 ? `${right} palavras! Que dupla!` : right ? pick(LINES.someRight) : pick(LINES.noneRight));
        }
      } else if (a.wordNo !== b.wordNo) {
        // Never say the word: the person in the chair is listening
        if (a.log.length < b.log.length) sfx.back();
        else if (a.log[a.log.length - 1]?.result === 'right') { sfx.correct(); cue('thumbs_up'); }
        else sfx.miss();
      } else if (a.guesserId !== b.guesserId || a.giverId !== b.giverId) sfx.move();
      break;
    }
    case 'napkin-draw': {
      const a = now.publicState as NapkinDrawPublicState;
      const b = fresh ? null : (was.publicState as NapkinDrawPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'teams') { sfx.reveal(); cue('presenting', 'Times sorteados. Sem choro!', 6000); }
        else if (a.subPhase === 'choosing') { sfx.turn(); cue('pointing_talking', withName(LINES.draws, a.drawerName ?? '')); }
        else if (a.subPhase === 'drawing') { sfx.go(); cue('excited', 'Valendo!', 2000); }
        else {
          const right = a.hits.length, all = right > 0 && right === a.guessers;
          if (right) sfx.reveal(); else sfx.timeUp();
          cue(all ? 'victory' : right ? 'woohoo' : 'oops', a.skipped ? 'Faltou gente. Próximo guardanapo!' : all ? pick(LINES.allGuessed) : right ? pick(LINES.someRight) : pick(LINES.badDrawing));
        }
      } else if (a.drawerId !== b.drawerId) { sfx.turn(); cue('pointing_talking', withName(LINES.draws, a.drawerName ?? '')); }
      else if (a.hits.length > b.hits.length) {
        if (b.hits.length) sfx.lockIn(a.hits.length); else sfx.correct();
        cue('woohoo', `${nameOf(s, a.hits[a.hits.length - 1]!.id)} acertou!`, 2500);
      } else if (a.mask !== b.mask) { sfx.clue(); cue('explaining', 'Uma letra por conta da casa.', 3000); }
      else if (a.wrong[a.wrong.length - 1]?.n !== b.wrong[b.wrong.length - 1]?.n) sfx.move();
      break;
    }
    case 'hot-or-cold': {
      const a = now.publicState as HotOrColdPublicState;
      const b = fresh ? null : (was.publicState as HotOrColdPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'teams') { sfx.reveal(); cue('presenting', 'Times sorteados. Sem choro!', 6000); }
        else if (a.subPhase === 'clue') { sfx.turn(); cue('pointing_talking', withName(LINES.clue, a.giverName ?? '')); }
        else if (a.subPhase === 'guess') { sfx.clue(); cue('thinking', 'Hmm… onde fica isso?', 3000); }
        else if (a.skipped) { sfx.timeUp(); cue('sleepy', 'Faltou a dica. Próxima pessoa!'); }
        else {
          const list = a.guesses ?? [], best = Math.max(0, ...list.map((g) => g.points)), average = list.reduce((n, g) => n + g.points, 0) / Math.max(1, list.length);
          sfx.suspense(); cue('surprise');
          list.slice(0, 10).forEach((_, i) => setTimeout(() => sfx.lockIn(i), REVEAL.guesses + i * 200));
          setTimeout(() => sfx.stamp(), REVEAL.point);
          setTimeout(() => { if (best) sfx.correct(); else sfx.lose(); cue(average >= 200 ? 'woohoo' : best ? 'thumbs_up' : 'oops', pick(average >= 200 ? LINES.close : best ? LINES.someRight : LINES.far)); }, REVEAL.points);
        }
      } else if (a.giverId !== b.giverId) { sfx.turn(); cue('pointing_talking', withName(LINES.clue, a.giverName ?? '')); }
      else if (a.doneIds.length > b.doneIds.length) sfx.lockIn(a.doneIds.length);
      break;
    }
    case 'last-call': {
      const a = now.publicState as LastCallPublicState;
      const b = fresh ? null : (was.publicState as LastCallPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'teams') { sfx.reveal(); cue('presenting', 'Times sorteados. Sem choro!', 5000); }
        else if (a.subPhase === 'order') { sfx.turn(); cue('pointing_talking'); }
        else if (a.subPhase === 'live') { sfx.go(); cue('excited'); }
        else if (a.subPhase === 'verdict') {
          const v = a.verdict!, one = v.losers.length === 1 ? nameOf(s, v.losers[0]) : null;
          if (v.losers.length) { sfx.splat(); setTimeout(sfx.leave, 250); } else sfx.correct();
          if (v.back.length) setTimeout(sfx.reveal, 700);
          cue(v.forgiven ? 'laughing' : v.losers.length ? 'oops' : 'thumbs_up', v.back.length ? `${nameOf(s, v.back[0])} está de volta!` : v.forgiven ? 'Todo mundo? Essa eu não cobro.' : one ? withName(LINES.spilled, one) : pick(v.losers.length ? LINES.spilledMany : LINES.clean), 3000);
        } else { sfx.win(); cue('victory', null); }
      } else if (a.doneIds.length > b.doneIds.length) sfx.lockIn(a.doneIds.length);
      else if (a.thrown.length > b.thrown.length) sfx.splat();
      break;
    }
    case 'order-up': {
      const a = now.publicState as OrderUpPublicState;
      const b = fresh ? null : (was.publicState as OrderUpPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'teams') { sfx.reveal(); cue('presenting', 'Dois bares, uma rua. Boa sorte!', 5000); }
        else if (a.subPhase === 'shift') { if (a.twists.includes('blackout')) sfx.powerDown(); else sfx.turn(); cue(a.twists.length ? 'surprise' : 'explaining', a.twists.length ? null : 'Gritem o pedido, ouçam a mesa!', 4500); }
        else if (a.subPhase === 'live') { sfx.whistle(); cue('excited', 'Abriu o bar!', 2000); }
        else { sfx.timeUp(); cue(a.closed ? 'sad' : 'victory', a.closed ? 'Fechamos! Não sobrou um cliente.' : null); }
      } else {
        const last = b.feed[b.feed.length - 1]?.n ?? 0;
        for (const f of a.feed) {
          if (f.n <= last) continue;
          if (f.kind === 'served') sfx.ding(f.n);
          else if (f.kind === 'toast') { sfx.clink(); setTimeout(sfx.correct, 200); cue('woohoo', 'Saúde!', 2000); }
          else if (f.kind === 'swap') { sfx.whistle(); cue('pointing_talking', 'Trocou! Olhem os botões!', 2500); }
          else if (f.kind === 'wrong') sfx.miss();
          else { sfx.slam(); if (f.kind !== 'closed') cue('oops', a.mode === 'together' ? pick(LINES.walkout) : null, 2500); }
        }
        if (a.bars.some((x, i) => x.toast && !b.bars[i]?.toast)) { sfx.reveal(); cue('surprise', a.mode === 'together' ? 'Todo mundo junto: um, dois, três!' : null, 4000); }
        else if (a.bars.some((x, i) => (x.toast?.readyIds.length ?? 0) > (b.bars[i]?.toast?.readyIds.length ?? 0))) sfx.clink();
        else if (Math.ceil(a.timeLeftMs / 10_000) < Math.ceil(b.timeLeftMs / 10_000) && a.bars.some((x) => x.orders.length > 2)) cue('pointing', a.mode === 'together' ? pick(LINES.busy) : null, 2500);
      }
      break;
    }
    case 'powder-keg': {
      const a = now.publicState as PowderKegPublicState;
      const b = fresh ? null : (was.publicState as PowderKegPublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase && a.subPhase !== 'end') {
        if (a.subPhase === 'teams') { sfx.reveal(); cue('presenting', 'Times sorteados. Sem choro!', 6000); }
        else if (a.subPhase === 'intro') { sfx.turn(); cue('pointing_talking', a.round === 1 ? 'Um barril para cada time. Não fui eu!' : pick(LINES.newKeg), 6000); }
        else { sfx.fuse(); cue('surprise', 'O pavio está aceso!', 2500); }
      }
      const since = b?.news[b.news.length - 1]?.n ?? 0;
      for (const { n, team, kind, module } of a.news) {
        if (n <= since) continue;
        const who = teamAt(team).short;
        if (kind === 'solved') { sfx.ding(a.teams[team]!.done); cue('thumbs_up', `${who}: ${MODULE_NAMES[module!]} fora!`, 2500); }
        else if (kind === 'error') { sfx.wrong(); cue('oops', a.teams[team]!.errors === 2 ? `${who}: última chance!` : pick(LINES.kegError), 3000); }
        else if (kind === 'boom') { sfx.boom(); cue('surprise', pick(LINES.boom), 4500); }
        else setTimeout(sfx.correct, 350);
      }
      if (a.subPhase === 'end' && b?.subPhase === 'live') setTimeout(() => {
        if (a.winner !== null) sfx.whistle(); else sfx.lose();
        cue(a.winner === null ? 'sad' : 'woohoo', a.winner === null ? 'Quem vai pagar essa reforma?' : pick(LINES.disarmed), 5000);
      }, 1200);
      break;
    }
    case 'stop': {
      const a = now.publicState as StopPublicState;
      const b = fresh ? null : (was.publicState as StopPublicState);
      if (ended) { sfx.reveal(); break; }
      const judging = a.trial && a.trial.at !== b?.trial?.at;
      if (a.subPhase !== b?.subPhase || (a.subPhase === 'voting' && judging)) {
        if (a.subPhase === 'spin') { sfx.reel(); cue('thinking', 'Que letra vem aí?', 3000); }
        else if (a.subPhase === 'writing') { sfx.go(); cue('excited', withName(LINES.letter, a.letter ?? ''), 3000); }
        else if (a.subPhase === 'review') {
          // Back from an accusation that came to nothing
          if (b && b.subPhase !== 'writing') { sfx.back(); cue('laughing', 'Era só um susto. Continuem!', 3000); break; }
          const cards = a.cards ?? [], echo = cards.some((c) => c.ids.length > 1);
          sfx.stop(); cue('surprise');
          cards.slice(0, 10).forEach((_, i) => setTimeout(() => sfx.lockIn(i), ANSWERS_AT + i * 90));
          setTimeout(() => {
            // Somebody may have cried TROLLOU in the meantime
            if ((useRoomStore.getState().gameState?.publicState as StopPublicState | undefined)?.subPhase !== 'review') return;
            cue(cards.length ? 'thinking' : 'sad', pick(!cards.length ? LINES.noneRight : echo ? LINES.echoes : LINES.suspicious));
          }, ANSWERS_AT + 900);
        }
        else if (a.subPhase === 'accusing') { sfx.troll(); cue('surprise', withName(LINES.cry, nameOf(s, a.trial?.byId)), 5000); }
        else if (a.subPhase === 'voting') { sfx.suspense(); cue('challenging', 'E aí, mesa? Votem!', 4000); }
        else if (a.subPhase === 'verdict') {
          const guilty = a.cards?.find((c) => c.id === a.trial?.picked[a.trial.at])?.guilty;
          sfx.stamp(); setTimeout(guilty ? sfx.lose : sfx.correct, 300);
          cue(guilty ? 'laughing' : 'thumbs_up', pick(guilty ? LINES.guilty : LINES.absolved), 4000);
        }
      } else if (a.subPhase === 'accusing' && a.trial?.picked.length !== b.trial?.picked.length) sfx.clue();
      else if (a.doneIds.length > b.doneIds.length) sfx.lockIn(a.doneIds.length);
      else if ((a.trial?.votedIds.length ?? 0) > (b.trial?.votedIds.length ?? 0)) sfx.lockIn(a.trial!.votedIds.length);
      break;
    }
    case 'sleeping-village': {
      const a = now.publicState as SleepingVillagePublicState;
      const b = fresh ? null : (was.publicState as SleepingVillagePublicState);
      if (ended) break;
      if (a.subPhase !== b?.subPhase || a.news !== null && a.news.cause !== b.news?.cause) {
        const line = narrate(a);
        for (const [name, delay] of line.sounds) setTimeout(sfx[name], delay);
        cue(line.anim); // the text goes in the narrator's box, on the game's screen
      } else if (a.doneIds.length > b.doneIds.length && a.subPhase !== 'roles') sfx.lockIn(a.doneIds.length);
      break;
    }
    case 'quiz-battle': {
      const a = now.publicState as QuizPublicState;
      const b = fresh ? null : (was.publicState as QuizPublicState);
      if (ended) {
        const right = a.revealData?.answers.filter((x) => x.correct).length ?? 0;
        sfx.reveal();
        if (right === 0) cue('oops', pick(LINES.noneRight));
        else if (right === a.totalPlayers && right > 2) cue('challenging', pick(LINES.allRight));
        else cue('woohoo', pick(LINES.someRight));
      } else if (b && a.answeredCount > b.answeredCount) {
        sfx.lockIn(a.answeredCount);
      } else if (!b) {
        sfx.clue();
        cue('thinking');
      }
      break;
    }
    case 'profile': {
      const a = now.publicState as ProfilePublicState;
      const b = fresh ? null : (was.publicState as ProfilePublicState);
      if (ended) break;
      if (a.subPhase === 'round_over' && b?.subPhase !== 'round_over') {
        if (a.roundWinnerId) { sfx.correct(); cue('woohoo', `${a.roundWinnerName} acertou!`); }
        else { sfx.lose(); cue('sad', pick(LINES.noneRight)); }
      } else if (!b || a.currentClueIndex > b.currentClueIndex) {
        sfx.clue();
        cue(b ? 'presenting' : 'thinking');
      } else {
        const guesser = Object.keys(a.attempts).find((id) => a.attempts[id]! > (b.attempts[id] ?? 0));
        if (guesser) { sfx.miss(); cue('what', withName(LINES.wrongGuess, nameOf(s, guesser)), 2500); }
      }
      break;
    }
    case 'code-breaker': {
      const a = now.publicState as CodeBreakerPublicState;
      if (ended) {
        if (a.won) { sfx.correct(); cue('victory', 'Abriram o cofre!'); }
        else if (a.secretCode) { sfx.lose(); cue('sad', 'O cofre ganhou desta vez.'); }
        else { sfx.stamp(); cue('confused', pick(LINES.capsMiss)); }
      } else if (fresh) {
        sfx.clue();
        cue('explaining', a.currentAttempt === 1 ? 'Combinem antes de enviar: só vale o primeiro palpite.' : null);
      }
      break;
    }
    case 'detective': {
      const a = now.publicState as DetectivePublicState;
      const b = fresh ? null : (was.publicState as DetectivePublicState);
      if (a.subPhase !== b?.subPhase) {
        if (a.subPhase === 'assignment') { sfx.suspense(); cue('surprise', 'Vejam seus papéis. Sem mostrar!'); }
        else if (a.subPhase === 'answer') sfx.turn();
        else if (a.subPhase === 'accusation') { sfx.suspense(); cue('thinking', 'Silêncio no bar…'); }
        else if (a.subPhase === 'reveal') {
          sfx.stamp();
          if (a.detectiveCorrect) setTimeout(sfx.correct, 350); else setTimeout(sfx.lose, 350);
          cue(a.detectiveCorrect ? 'woohoo' : 'laughing', a.detectiveCorrect ? 'Te peguei!' : 'Escapou bonito!');
        }
        else if (!b || b.subPhase === 'assignment') cue('challenging', `${a.detectiveName}, o bar é seu.`);
      }
      if (b && a.qaLog.length > b.qaLog.length) {
        const ans = a.qaLog[a.qaLog.length - 1]?.answer;
        if (ans) sfx.stamp(); else sfx.timeUp();
      } else if (b && a.currentSuspectId && a.currentSuspectId !== b.currentSuspectId) sfx.clue();
      break;
    }
  }
}
