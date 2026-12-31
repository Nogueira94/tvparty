import { useEffect } from 'react';
import { getSocket, connectSocket } from '../socket.ts';
import { useRoomStore } from '../stores/room.store.ts';
import { clearSession, readSession, saveSession } from '../session.ts';
import type { GameStatePayload, GamePhaseResultsPayload, GameOverPayload, RoomPhase } from '@tv-party-games/shared';

function setPhase(phase: RoomPhase): void {
  useRoomStore.setState((s) => (s.room && s.room.phase !== phase ? { room: { ...s.room, phase } } : {}));
}

export function useSocketSetup(): void {
  useEffect(() => {
    const socket = getSocket();

    if (readSession()) useRoomStore.setState({ restoring: true });

    socket.on('connect', () => {
      useRoomStore.getState().setConnectionStatus('connected');
      const session = readSession();
      if (!session) return;
      socket.emit('room:reconnect', session, (res) => {
        useRoomStore.setState({ restoring: false });
        if (res.ok) return;
        clearSession();
        useRoomStore.getState().reset();
        useRoomStore.getState().setError(res.error ?? 'Esta sala já fechou.');
      });
    });
    socket.on('disconnect', () => useRoomStore.getState().setConnectionStatus('disconnected'));
    socket.on('connect_error', () => useRoomStore.getState().setConnectionStatus('error'));

    socket.on('room:sync', (payload) => {
      useRoomStore.getState().setRoom(payload.room);
      useRoomStore.getState().setMyPlayerId(payload.myPlayerId);
      useRoomStore.getState().setAvailableGames(payload.availableGames);
      useRoomStore.setState({ lanIp: payload.lanIp, restoring: false, error: null });
      // Coming back to a seat, the secret is the one this tab already has
      saveSession({ code: payload.room.code, playerId: payload.myPlayerId, secret: payload.secret ?? readSession()?.secret ?? '' });
    });

    socket.on('room:phase-changed', (payload) => {
      useRoomStore.getState().setRoom(payload.room);
      // Clear stale game state when returning to lobby/library (e.g. after cancel)
      if (payload.phase === 'library' || payload.phase === 'waiting') {
        useRoomStore.setState({
          gameState: null,
          phaseResults: null,
          gameOver: null,
          countdown: null,
          privateState: null,
          drawing: null,
          gallery: [],
          galleryOpen: false,
        });
      }
    });

    socket.on('room:player-joined', (payload) => {
      useRoomStore.setState((state) => {
        if (!state.room) return {};
        const exists = state.room.players.some((p) => p.id === payload.player.id);
        if (exists) return {};
        return { room: { ...state.room, players: [...state.room.players, payload.player] } };
      });
    });

    socket.on('room:player-disconnected', (payload) => {
      useRoomStore.setState((state) => {
        if (!state.room) return {};
        return {
          room: {
            ...state.room,
            players: state.room.players.map((p) =>
              p.id === payload.playerId ? { ...p, connected: false } : p
            ),
          },
        };
      });
    });

    socket.on('room:player-reconnected', (payload) => {
      useRoomStore.setState((state) => {
        if (!state.room) return {};
        const exists = state.room.players.some((p) => p.id === payload.player.id);
        if (!exists) {
          return { room: { ...state.room, players: [...state.room.players, payload.player] } };
        }
        return {
          room: {
            ...state.room,
            players: state.room.players.map((p) =>
              p.id === payload.player.id ? payload.player : p
            ),
          },
        };
      });
    });

    socket.on('room:player-left', ({ playerId }) => {
      useRoomStore.setState((state) => state.room
        ? { room: { ...state.room, players: state.room.players.filter((p) => p.id !== playerId) } }
        : {});
    });

    socket.on('room:host-status', ({ connected }) => {
      useRoomStore.setState((state) => state.room ? { room: { ...state.room, hostConnected: connected } } : {});
    });

    socket.on('room:closed', () => {
      clearSession();
      useRoomStore.getState().reset();
      useRoomStore.getState().setError('A TV fechou a sala. Até a próxima!');
    });

    socket.on('game:countdown', (payload) => {
      setPhase('countdown');
      useRoomStore.setState({ gameState: null, privateState: null, phaseResults: null, gameOver: null, drawing: null, gallery: [], galleryOpen: false });
      useRoomStore.getState().setCountdown(payload.seconds);
    });

    socket.on('game:state', (payload: GameStatePayload) => {
      setPhase('playing');
      useRoomStore.getState().setGameState(payload);
      useRoomStore.getState().setCountdown(null);
      useRoomStore.setState({ phaseResults: null, gameOver: null });
      useRoomStore.setState((s) => s.room ? { room: { ...s.room, round: payload.round, totalRounds: payload.totalRounds } } : {});
    });

    socket.on('game:private', (payload) => {
      useRoomStore.getState().setPrivateState(payload.privateState);
    });

    socket.on('game:draw', (payload) => useRoomStore.getState().addDrawing(payload));
    socket.on('game:gallery', ({ items }) => useRoomStore.setState({ gallery: items }));

    socket.on('game:phase-results', (payload: GamePhaseResultsPayload) => {
      // Games draw their own reveal, so hand them the final state of the round too
      useRoomStore.setState((s) => ({
        phaseResults: payload,
        gameState: {
          tvView: 'reveal', mobileController: 'waiting', timeLeftMs: null,
          totalRounds: s.room?.totalRounds ?? payload.round,
          participants: payload.players.map((p) => p.id),
          ...s.gameState,
          gameId: payload.gameId, round: payload.round, publicState: payload.publicState,
        },
      }));
      useRoomStore.getState().updatePlayers(payload.players);
      setPhase('phase_results');
    });

    socket.on('game:over', (payload: GameOverPayload) => {
      useRoomStore.getState().setGameOver(payload);
      useRoomStore.getState().updatePlayers(payload.players);
      setPhase('game_over');
    });

    socket.on('error', (payload) => {
      useRoomStore.getState().setError(payload.message);
    });

    useRoomStore.getState().setConnectionStatus('connecting');
    connectSocket();

    return () => {
      socket.off('room:player-left');
      socket.off('room:host-status');
      socket.off('room:closed');
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('room:sync');
      socket.off('room:phase-changed');
      socket.off('room:player-joined');
      socket.off('room:player-disconnected');
      socket.off('room:player-reconnected');
      socket.off('game:countdown');
      socket.off('game:state');
      socket.off('game:private');
      socket.off('game:draw');
      socket.off('game:gallery');
      socket.off('game:phase-results');
      socket.off('game:over');
      socket.off('error');
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
