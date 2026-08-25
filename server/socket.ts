import type { Server } from "socket.io";
import { advanceSelectingGame, callNextNumber, claimGameWinners, getActiveGame, persistSelectedCards, readGameState } from "./db";

type GameState = {
  gameId: string;
  calledNumbers: number[];
  currentBall: number | null;
  status: "waiting" | "active" | "complete";
  playerCount: number;
  prizeAmount: number;
};

function toGameState(row: any): GameState {
  return {
    gameId: String(row.id),
    calledNumbers: row.called_numbers ?? [],
    currentBall: row.current_number ?? null,
    status: row.status === "finished" ? "complete" : row.status === "playing" ? "active" : "waiting",
    playerCount: Number(row.player_count ?? 0),
    prizeAmount: Number(row.prize_pool ?? 0),
  };
}

export function registerGameSockets(io: Server) {
  let activeGameId: string | null = null;
  let tickInProgress = false;

  const broadcastState = async () => {
    if (!activeGameId) return;
    const row = await readGameState(activeGameId);
    if (!row) return;
    io.to(activeGameId).emit("game:state", toGameState(row));
  };

  const timer = setInterval(async () => {
    if (tickInProgress) return;
    tickInProgress = true;
    try {
      const transition = await advanceSelectingGame();
      if (transition?.started && transition.gameId === activeGameId) await broadcastState();
      if (!activeGameId) return;
      const activeState = await readGameState(activeGameId);
      if (activeState?.status !== "playing") return;
      const nextNumber = await callNextNumber(activeGameId);
      if (nextNumber !== null) {
        await claimGameWinners(activeGameId);
        await broadcastState();
      }
    } catch (error) {
      console.error("Unable to advance bingo game", error);
    } finally {
      tickInProgress = false;
    }
  }, 2000);

  io.on("connection", (socket) => {
    socket.on(
      "game:join",
      async ({
        playerId,
        cardNumbers,
        gameType,
      }: {
        playerId?: string | number;
        cardNumbers?: number[];
        gameType?: "90" | "75";
      }) => {
        try {
          const parsedPlayerId = Number(playerId);
          if (!Number.isSafeInteger(parsedPlayerId) || parsedPlayerId <= 0) {
            socket.emit("game:error", { message: "A valid Telegram player is required." });
            return;
          }
          const cards = Array.isArray(cardNumbers)
            ? [...new Set(cardNumbers.map(Number))].filter((card) => Number.isInteger(card) && card >= 1 && card <= 400).slice(0, 2)
            : [];
          if (!cards.length) {
            socket.emit("game:error", { message: "Select at least one bingo card before joining." });
            return;
          }
          const game = await getActiveGame();
          activeGameId = String(game.id);
          await persistSelectedCards(activeGameId, parsedPlayerId, cards);
          await socket.join(activeGameId);
          socket.data.gameId = activeGameId;
          socket.data.playerId = parsedPlayerId;
          if (!(game.called_numbers ?? []).length) await callNextNumber(activeGameId);
          await broadcastState();
        } catch (error) {
          const joinError = error instanceof Error ? error : new Error(String(error));
          console.error("Unable to join bingo game", { message: joinError.message, stack: joinError.stack, code: (error as { code?: string }).code });
          socket.emit("game:error", { message: `ጨዋታውን መቀላቀል አልተቻለም: ${joinError.message}` });
        }
      },
    );

    const leaveGame = () => {
      const gameId = socket.data.gameId as string | undefined;
      if (gameId) void socket.leave(gameId);
      socket.data.gameId = undefined;
    };

    socket.on("game:leave", leaveGame);
    socket.on("disconnect", leaveGame);
  });

  return () => clearInterval(timer);
}
