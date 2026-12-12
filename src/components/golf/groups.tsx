import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { Board, Hole, Player } from "@/lib/golf/types";
import {
  currentHole,
  formatToPar,
  holeByNumber,
  modeHole,
  resultLabel,
  scoreTone,
  standing,
} from "@/lib/golf/scoring";
import { cn } from "@/lib/cn";

type Entry = { playerId: string; strokes: number };

type Props = {
  board: Board;
  posting: boolean;
  onPost: (hole: number, entries: Entry[]) => void;
  focusGroup: string | null;
};

export function Groups({ board, posting, onPost, focusGroup }: Props) {
  const groups = buildGroups(board);
  const live = new Map(groups.map((group) => [group.hole.number, group.label]));
  const [open, setOpen] = useState<string | null>(focusGroup ?? groups[0]?.label ?? null);

  function jump(hole: number) {
    const group = groups.find((item) => item.hole.number === hole);
    if (!group) return;
    setOpen(group.label);
    document.getElementById(`group-${group.label}`)?.scrollIntoView({ block: "start" });
  }

  return (
    <section>
      <p className="text-xs tracking-widest text-muted uppercase">On the course</p>
      <div className="mt-2 grid grid-cols-6 gap-1.5">
        {board.holes.map((hole) => {
          const label = live.get(hole.number);
          const busy = label !== undefined;
          return (
            <button
              key={hole.number}
              type="button"
              aria-pressed={busy}
              aria-label={busy ? `Hole ${hole.number}, group ${label}` : `Hole ${hole.number}, clear`}
              onClick={() => jump(hole.number)}
              className={cn(
                "h-11 rounded-md text-sm font-semibold tabular-nums transition-transform duration-150 active:scale-[0.96]",
                busy ? "bg-brass text-brass-ink" : "bg-surface text-muted",
              )}
            >
              {hole.number}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-sm text-muted">Brass holes have a foursome on them. Tap one to score it.</p>
      <div className="mt-4 flex flex-col gap-3">
        {groups.map((group) => (
          <article
            key={group.label}
            id={`group-${group.label}`}
            className="scroll-mt-28 overflow-hidden rounded-2xl border border-line bg-surface"
          >
            <button
              type="button"
              aria-expanded={open === group.label}
              onClick={() => setOpen((current) => (current === group.label ? null : group.label))}
              className="flex w-full items-center gap-3 px-4 py-3 text-left"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-raised font-display text-2xl text-brass tabular-nums">
                {group.hole.number}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Group {group.label}</span>
                <span className="block truncate text-sm text-muted">
                  {group.members.map((member) => member.player.name).join(" · ")}
                </span>
                <span className="block text-sm text-muted">
                  {group.hole.name} · par {group.hole.par}
                </span>
              </span>
              <span className="flex flex-col items-end gap-2">
                <span className={cn("font-display text-2xl leading-none tabular-nums", scoreTone(group.best))}>
                  {formatToPar(group.best)}
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 text-muted transition-transform duration-200",
                    open === group.label && "rotate-180",
                  )}
                />
              </span>
            </button>
            {open === group.label ? (
              <ScoreForm
                key={`${group.label}-${group.hole.number}`}
                hole={group.hole}
                players={group.scoring}
                ahead={group.ahead}
                behind={group.behind}
                posting={posting}
                onPost={onPost}
              />
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}

function ScoreForm({
  hole,
  players,
  ahead,
  behind,
  posting,
  onPost,
}: {
  hole: Hole;
  players: Player[];
  ahead: string[];
  behind: string[];
  posting: boolean;
  onPost: (hole: number, entries: Entry[]) => void;
}) {
  const [draft, setDraft] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const player of players) initial[player.id] = hole.par;
    return initial;
  });

  if (players.length === 0) {
    return (
      <p className="border-t border-line px-4 py-4 text-sm text-muted">This group is in the clubhouse.</p>
    );
  }

  return (
    <div className="border-t border-line px-4 py-4">
      {behind.length > 0 ? (
        <p className="mb-3 text-sm text-muted">Still back: {behind.join(", ")}</p>
      ) : null}
      {ahead.length > 0 ? (
        <p className="mb-3 text-sm text-muted">Already through: {ahead.join(", ")}</p>
      ) : null}
      <div className="flex flex-col gap-4">
        {players.map((player) => {
          const strokes = draft[player.id] ?? hole.par;
          return (
            <div key={player.id}>
              <p className="font-medium">{player.name}</p>
              <div className="mt-2 flex items-center gap-2">
                <Stepper
                  label={`Lower ${player.name}'s score`}
                  disabled={posting || strokes <= 1}
                  onClick={() =>
                    setDraft((current) => ({ ...current, [player.id]: Math.max(1, strokes - 1) }))
                  }
                >
                  −
                </Stepper>
                <div className="min-w-0 flex-1 text-center">
                  <p className={cn("font-display text-3xl leading-none tabular-nums", scoreTone(strokes - hole.par))}>
                    {strokes}
                  </p>
                  <p className="mt-1 text-xs text-muted">{resultLabel(hole.par, strokes)}</p>
                </div>
                <Stepper
                  label={`Raise ${player.name}'s score`}
                  disabled={posting || strokes >= 15}
                  onClick={() =>
                    setDraft((current) => ({ ...current, [player.id]: Math.min(15, strokes + 1) }))
                  }
                >
                  +
                </Stepper>
              </div>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        disabled={posting}
        onClick={() =>
          onPost(
            hole.number,
            players.map((player) => ({ playerId: player.id, strokes: draft[player.id] ?? hole.par })),
          )
        }
        className="mt-5 h-12 w-full rounded-full bg-brass text-sm font-semibold text-brass-ink transition-transform duration-150 active:scale-[0.96] disabled:opacity-40"
      >
        {posting ? "Posting…" : `Post hole ${hole.number}`}
      </button>
    </div>
  );
}

function Stepper({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-bg text-xl text-fg transition-transform duration-150 active:scale-[0.96] disabled:opacity-40"
    >
      {children}
    </button>
  );
}

type GroupCard = {
  label: string;
  hole: Hole;
  members: { player: Player; toPar: number | null }[];
  scoring: Player[];
  ahead: string[];
  behind: string[];
  best: number | null;
};

function buildGroups(board: Board): GroupCard[] {
  const buckets = new Map<string, Player[]>();
  for (const player of board.players) {
    const list = buckets.get(player.group) ?? [];
    list.push(player);
    buckets.set(player.group, list);
  }
  const cards: GroupCard[] = [];
  for (const [label, players] of buckets) {
    const ordered = [...players].sort((a, b) => a.teeOrder - b.teeOrder);
    const holeNumber = modeHole(ordered);
    const hole = holeByNumber(board.holes, holeNumber);
    if (!hole) continue;
    const members = ordered.map((player) => ({
      player,
      toPar: standing(player, board.holes).grossToPar,
    }));
    members.sort((a, b) => (a.toPar ?? 99) - (b.toPar ?? 99) || a.player.name.localeCompare(b.player.name));
    const scoring = ordered.filter((player) => currentHole(player) === holeNumber);
    const ahead: string[] = [];
    const behind: string[] = [];
    for (const player of ordered) {
      if (currentHole(player) === holeNumber) continue;
      const passed = player.scores.some((score) => score.hole === holeNumber);
      if (passed || currentHole(player) === null) ahead.push(player.name);
      else behind.push(player.name);
    }
    cards.push({
      label,
      hole,
      members,
      scoring,
      ahead,
      behind,
      best: members[0]?.toPar ?? null,
    });
  }
  cards.sort((a, b) => a.hole.number - b.hole.number || a.label.localeCompare(b.label));
  return cards;
}
