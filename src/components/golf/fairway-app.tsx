import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AddSheet } from "@/components/golf/add-sheet";
import { CourseBook } from "@/components/golf/course-book";
import { Groups } from "@/components/golf/groups";
import { Leaderboard } from "@/components/golf/leaderboard";
import { PlayerSheet } from "@/components/golf/player-sheet";
import { addPlayer, boardKey, dropPlayer, saveScore } from "@/lib/golf/api";
import { currentHole, rankField, withScore } from "@/lib/golf/scoring";
import type { Board, Mode } from "@/lib/golf/types";
import { cn } from "@/lib/cn";

type Tab = "board" | "score" | "course";

const TABS: { id: Tab; label: string }[] = [
  { id: "board", label: "Board" },
  { id: "score", label: "Score" },
  { id: "course", label: "Course" },
];

export function FairwayApp({ board }: { board: Board }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("board");
  const [mode, setMode] = useState<Mode>("gross");
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  const ranked = useMemo(
    () => rankField(board.players, board.holes, mode),
    [board.players, board.holes, mode],
  );
  const out = board.players.filter((player) => currentHole(player) !== null).length;
  const finished = board.players.length - out;
  const status =
    finished === 0 ? `${out} on the course` : `${out} on the course · ${finished} in`;
  const selected = ranked.find((row) => row.player.id === playerId) ?? null;

  async function postScores(hole: number, entries: { playerId: string; strokes: number | null }[]) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    await queryClient.cancelQueries({ queryKey: boardKey });
    const previous = queryClient.getQueryData<Board>(boardKey);
    if (previous) {
      let next = previous;
      for (const entry of entries) next = withScore(next, entry.playerId, hole, entry.strokes);
      queryClient.setQueryData(boardKey, next);
    }
    try {
      let latest = previous;
      for (const entry of entries) {
        const result = await saveScore({
          data: { playerId: entry.playerId, hole, strokes: entry.strokes },
        });
        if (!result.ok) throw new Error(result.error);
        latest = result.board;
      }
      if (latest) queryClient.setQueryData(boardKey, latest);
    } catch (error) {
      if (previous) queryClient.setQueryData(boardKey, previous);
      toast.error(error instanceof Error && error.message.length < 120 ? error.message : "Couldn't save that score.");
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  async function submitAdd(input: { name: string; handicap: number; group: string }) {
    setPending(true);
    try {
      const result = await addPlayer({ data: input });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      queryClient.setQueryData(boardKey, result.board);
      setAdding(false);
    } catch {
      toast.error("Couldn't add that golfer.");
    } finally {
      setPending(false);
    }
  }

  async function submitDrop(id: string) {
    setPending(true);
    try {
      const result = await dropPlayer({ data: { playerId: id } });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      queryClient.setQueryData(boardKey, result.board);
      setPlayerId(null);
    } catch {
      toast.error("Couldn't remove that golfer.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-20 border-b border-line bg-bg">
        <div className="mx-auto max-w-2xl px-4 pt-6 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-4xl leading-tight">Fairway</p>
              <h1 className="mt-3 text-lg font-medium">{board.tournament.name}</h1>
              <p className="text-sm text-muted">
                {board.course.name} · {status}
              </p>
            </div>
            <p className="mt-1 flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3">
              <span className="live-dot size-2 rounded-full bg-brass" aria-hidden />
              <span className="text-xs tracking-widest text-brass uppercase">Live</span>
            </p>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-1 rounded-full bg-surface p-1" role="tablist" aria-label="Views">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "h-11 rounded-full text-sm font-medium transition-transform duration-150 active:scale-[0.96]",
                  tab === item.id ? "bg-brass text-brass-ink" : "text-muted",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-2xl px-4 pt-4 pb-12">
        {tab === "board" ? (
          <Leaderboard
            board={board}
            ranked={ranked}
            mode={mode}
            onMode={setMode}
            onOpen={setPlayerId}
            onAdd={() => setAdding(true)}
          />
        ) : null}
        {tab === "score" ? (
          <Groups
            board={board}
            posting={pending}
            focusGroup={ranked[0]?.player.group ?? null}
            onPost={(hole, entries) => void postScores(hole, entries)}
          />
        ) : null}
        {tab === "course" ? <CourseBook board={board} /> : null}
      </div>
      {selected ? (
        <PlayerSheet
          key={selected.player.id}
          row={selected}
          holes={board.holes}
          pending={pending}
          onClose={() => setPlayerId(null)}
          onSave={(hole, strokes) => void postScores(hole, [{ playerId: selected.player.id, strokes }])}
          onClear={(hole) => void postScores(hole, [{ playerId: selected.player.id, strokes: null }])}
          onDrop={() => void submitDrop(selected.player.id)}
        />
      ) : null}
      <AddSheet open={adding} pending={pending} onClose={() => setAdding(false)} onAdd={(input) => void submitAdd(input)} />
    </main>
  );
}
