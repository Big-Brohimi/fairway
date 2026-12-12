import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Board, Mode, RankedRow } from "@/lib/golf/types";
import {
  currentHole,
  formatAgo,
  formatPosition,
  formatThru,
  formatToPar,
  holeByNumber,
  scoreTone,
  shotPhrase,
} from "@/lib/golf/scoring";
import { cn } from "@/lib/cn";

type Props = {
  board: Board;
  ranked: RankedRow[];
  mode: Mode;
  onMode: (mode: Mode) => void;
  onOpen: (playerId: string) => void;
  onAdd: () => void;
};

export function Leaderboard({ board, ranked, mode, onMode, onOpen, onAdd }: Props) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? ranked.filter((row) => row.player.name.toLowerCase().includes(needle))
    : ranked;
  const featured = !needle && filtered[0] && !filtered[0].tied ? filtered[0] : null;
  const list = featured ? filtered.filter((row) => row.player.id !== featured.player.id) : filtered;
  const signature = ranked
    .map((row) => `${row.player.id}:${mode === "gross" ? row.grossToPar : row.netToPar}`)
    .join("|");
  const flashed = useFlashed(signature);
  const leader = ranked.find((row) => row.position === 1);
  const leaderScore = leader
    ? formatToPar(mode === "gross" ? leader.grossToPar : leader.netToPar)
    : "even";

  return (
    <section>
      <p className="sr-only" aria-live="polite">
        {leader
          ? `${leader.player.name} leads at ${leaderScore}. ${board.players.length} players on the card.`
          : "No scores yet."}
      </p>
      <label className="relative block">
        <span className="sr-only">Find a golfer</span>
        <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find a golfer"
          autoComplete="off"
          className="h-12 w-full rounded-full border border-line bg-surface pr-12 pl-11 text-base text-fg placeholder:text-muted"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
            className="absolute top-1/2 right-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </label>
      <div className="mt-3 grid grid-cols-2 gap-1 rounded-full bg-surface p-1" role="group" aria-label="Scoring">
        <ModeButton active={mode === "gross"} onClick={() => onMode("gross")}>
          Gross
        </ModeButton>
        <ModeButton active={mode === "net"} onClick={() => onMode("net")}>
          Net
        </ModeButton>
      </div>
      {mode === "net" ? (
        <p className="mt-2 text-sm text-muted">Net takes a stroke on the hardest holes first.</p>
      ) : null}

      {featured ? (
        <LeaderCard
          row={featured}
          mode={mode}
          flashed={flashed.has(featured.player.id)}
          onOpen={onOpen}
        />
      ) : null}

      {board.latest.length > 0 && !needle ? (
        <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface px-4">
          {board.latest.map((shot) => {
            const hole = holeByNumber(board.holes, shot.hole);
            const phrase = hole ? shotPhrase(hole.par, shot.strokes) : String(shot.strokes);
            const line = phrase.startsWith("+")
              ? `${shot.name} posted ${phrase} on ${shot.hole}`
              : `${shot.name} made ${phrase} on ${shot.hole}`;
            return (
              <li key={`${shot.name}-${shot.hole}-${shot.at}`} className="flex items-baseline justify-between gap-3 py-2">
                <p className="min-w-0 truncate text-sm">
                  <span className="text-fg">{line}</span>
                </p>
                <Ago iso={shot.at} />
              </li>
            );
          })}
        </ul>
      ) : null}

      {list.length === 0 ? (
        <p className="mt-8 text-center text-sm text-muted">No golfer matches that.</p>
      ) : (
        <ol className="mt-4">
          {list.map((row) => (
            <li key={row.player.id}>
              <Row
                row={row}
                mode={mode}
                flashed={flashed.has(row.player.id)}
                onOpen={onOpen}
              />
            </li>
          ))}
        </ol>
      )}

      <button
        type="button"
        onClick={onAdd}
        className="mt-4 h-11 text-sm font-medium text-brass"
      >
        Add a golfer
      </button>
    </section>
  );
}

function LeaderCard({
  row,
  mode,
  flashed,
  onOpen,
}: {
  row: RankedRow;
  mode: Mode;
  flashed: boolean;
  onOpen: (id: string) => void;
}) {
  const primary = mode === "gross" ? row.grossToPar : row.netToPar;
  const other = mode === "gross" ? row.netToPar : row.grossToPar;
  const otherLabel = mode === "gross" ? "Net" : "Gross";
  return (
    <button
      type="button"
      onClick={() => onOpen(row.player.id)}
      data-flash={flashed ? "true" : "false"}
      className="score-row mt-4 w-full rounded-2xl border border-line border-l-4 border-l-brass bg-raised p-4 text-left"
    >
      <p className="text-xs tracking-widest text-brass uppercase">
        {row.tied ? "Tied lead" : "Leader"}
      </p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-3xl leading-none">{row.player.name}</h2>
          <p className="mt-2 text-sm text-muted">
            Group {row.player.group} · hcp {row.player.handicap} · thru {formatThru(row.thru)}
          </p>
          <p className="mt-1 text-sm text-muted">
            {otherLabel} {formatToPar(other)}
          </p>
        </div>
        <p className={cn("font-display text-5xl leading-tight tabular-nums", scoreTone(primary))}>
          {formatToPar(primary)}
        </p>
      </div>
    </button>
  );
}

function Row({
  row,
  mode,
  flashed,
  onOpen,
}: {
  row: RankedRow;
  mode: Mode;
  flashed: boolean;
  onOpen: (id: string) => void;
}) {
  const primary = mode === "gross" ? row.grossToPar : row.netToPar;
  const holeNumber = currentHole(row.player);
  const where = holeNumber === null ? "In" : `hole ${holeNumber}`;
  return (
    <button
      type="button"
      onClick={() => onOpen(row.player.id)}
      data-flash={flashed ? "true" : "false"}
      className="score-row flex w-full items-center gap-3 border-b border-line py-3 text-left"
    >
      <span className="w-9 shrink-0 text-sm text-muted tabular-nums">
        {formatPosition(row.position, row.tied)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{row.player.name}</span>
        <span className="block text-sm text-muted">
          {row.player.group} · hcp {row.player.handicap} · {where} · thru {formatThru(row.thru)}
        </span>
      </span>
      <span className={cn("font-display text-2xl leading-none tabular-nums", scoreTone(primary))}>
        {formatToPar(primary)}
      </span>
    </button>
  );
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "h-11 rounded-full text-sm font-medium transition-transform duration-150 active:scale-[0.96]",
        active ? "bg-brass text-brass-ink" : "text-muted",
      )}
    >
      {children}
    </button>
  );
}

function Ago({ iso }: { iso: string }) {
  const [label, setLabel] = useState("—");
  useEffect(() => {
    const update = () => setLabel(formatAgo(iso, Date.now()));
    update();
    const id = window.setInterval(update, 15000);
    return () => window.clearInterval(id);
  }, [iso]);
  return <span className="shrink-0 text-sm text-muted tabular-nums">{label}</span>;
}

function useFlashed(signature: string) {
  const prev = useRef<string | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    if (prev.current === null) {
      prev.current = signature;
      return;
    }
    const before = new Map(
      prev.current
        .split("|")
        .filter(Boolean)
        .map((part) => {
          const [id, rest] = part.split(":");
          return [id, rest] as const;
        }),
    );
    const changed: string[] = [];
    for (const part of signature.split("|")) {
      if (!part) continue;
      const [id, rest] = part.split(":");
      if (before.has(id) && before.get(id) !== rest) changed.push(id);
    }
    prev.current = signature;
    if (changed.length === 0) return;
    setIds(changed);
    const timeout = window.setTimeout(() => setIds([]), 1400);
    return () => window.clearTimeout(timeout);
  }, [signature]);
  return useMemo(() => new Set(ids), [ids]);
}
