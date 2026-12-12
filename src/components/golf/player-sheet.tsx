import { useEffect, useState } from "react";
import type { Hole, RankedRow } from "@/lib/golf/types";
import {
  formatThru,
  formatToPar,
  resultLabel,
  scoreOn,
  scoreTone,
  strokesReceived,
} from "@/lib/golf/scoring";
import { cn } from "@/lib/cn";
import { Sheet } from "@/components/golf/sheet";

type Props = {
  row: RankedRow;
  holes: Hole[];
  pending: boolean;
  onClose: () => void;
  onSave: (hole: number, strokes: number) => void;
  onClear: (hole: number) => void;
  onDrop: () => void;
};

export function PlayerSheet({ row, holes, pending, onClose, onSave, onClear, onDrop }: Props) {
  const [selected, setSelected] = useState(() => {
    const scored = new Set(row.player.scores.map((score) => score.hole));
    for (let step = 0; step < 18; step += 1) {
      const hole = ((row.player.startHole - 1 + step) % 18) + 1;
      if (!scored.has(hole)) return hole;
    }
    return 1;
  });
  const [confirmDrop, setConfirmDrop] = useState(false);
  const hole = holes.find((item) => item.number === selected) ?? holes[0];
  const existing = hole ? scoreOn(row.player, hole.number) : null;
  const holePar = hole?.par;
  const [strokes, setStrokes] = useState(existing ?? holePar ?? 4);

  useEffect(() => {
    if (holePar === undefined) return;
    setStrokes(existing ?? holePar);
  }, [selected, existing, holePar]);

  if (!hole) return null;
  const dirty = existing === null || strokes !== existing;
  const received = strokesReceived(row.player.handicap, hole.strokeIndex);
  const front = holes.filter((item) => item.number <= 9);
  const back = holes.filter((item) => item.number > 9);

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={row.player.name}
      description={`Group ${row.player.group} · handicap ${row.player.handicap} · thru ${formatThru(row.thru)} · ${formatToPar(row.grossToPar)} gross`}
    >
      <div className="flex items-end justify-between">
        <p className="text-sm text-muted">Gross</p>
        <p className={cn("font-display text-5xl leading-none tabular-nums", scoreTone(row.grossToPar))}>
          {formatToPar(row.grossToPar)}
        </p>
      </div>
      <p className="mt-1 text-right text-sm text-muted">Net {formatToPar(row.netToPar)}</p>

      <p className="mt-5 text-xs tracking-widest text-muted uppercase">Front</p>
      <HoleGrid holes={front} row={row} selected={selected} onSelect={setSelected} />
      <p className="mt-4 text-xs tracking-widest text-muted uppercase">Back</p>
      <HoleGrid holes={back} row={row} selected={selected} onSelect={setSelected} />

      <div className="mt-5 rounded-2xl bg-bg p-4">
        <p className="font-medium">
          {hole.number}. {hole.name}
        </p>
        <p className="mt-1 text-sm text-muted">
          Par {hole.par} · {hole.yards} yards
          {received > 0 ? ` · gets ${received === 1 ? "a stroke" : `${received} strokes`}` : ""}
        </p>
        <div className="mt-4 flex items-center gap-2">
          <RoundButton
            label="Lower score"
            disabled={pending || strokes <= 1}
            onClick={() => setStrokes((value) => Math.max(1, value - 1))}
          >
            −
          </RoundButton>
          <div className="min-w-0 flex-1 text-center">
            <p className={cn("font-display text-4xl leading-none tabular-nums", scoreTone(strokes - hole.par))}>
              {strokes}
            </p>
            <p className="mt-1 text-sm text-muted">{resultLabel(hole.par, strokes)}</p>
          </div>
          <RoundButton
            label="Raise score"
            disabled={pending || strokes >= 15}
            onClick={() => setStrokes((value) => Math.min(15, value + 1))}
          >
            +
          </RoundButton>
        </div>
        <button
          type="button"
          disabled={pending || !dirty}
          onClick={() => onSave(hole.number, strokes)}
          className="mt-4 h-12 w-full rounded-full bg-brass text-sm font-semibold text-brass-ink transition-transform duration-150 active:scale-[0.96] disabled:opacity-40"
        >
          {pending ? "Saving…" : existing === null ? "Post hole" : "Update hole"}
        </button>
        {existing !== null ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => onClear(hole.number)}
            className="mt-2 h-11 w-full text-sm text-muted"
          >
            Clear this hole
          </button>
        ) : null}
      </div>

      <div className="mt-8">
        {confirmDrop ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmDrop(false)}
              className="h-11 flex-1 rounded-full border border-line text-sm"
            >
              Keep
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={onDrop}
              className="h-11 flex-1 rounded-full bg-hot text-sm font-medium text-brass-ink"
            >
              Drop {row.player.name}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDrop(true)}
            className="h-11 text-sm text-muted"
          >
            Remove from the field
          </button>
        )}
      </div>
    </Sheet>
  );
}

function HoleGrid({
  holes,
  row,
  selected,
  onSelect,
}: {
  holes: Hole[];
  row: RankedRow;
  selected: number;
  onSelect: (hole: number) => void;
}) {
  return (
    <div className="mt-2 grid grid-cols-9 gap-1">
      {holes.map((hole) => {
        const strokes = scoreOn(row.player, hole.number);
        const selectedHole = hole.number === selected;
        return (
          <button
            key={hole.number}
            type="button"
            aria-pressed={selectedHole}
            aria-label={`Hole ${hole.number}${strokes === null ? ", no score" : `, ${strokes}`}`}
            onClick={() => onSelect(hole.number)}
            className={cn(
              "flex h-12 flex-col items-center justify-center rounded-md bg-raised tabular-nums",
              selectedHole && "ring-2 ring-brass",
            )}
          >
            <span className="text-xs leading-none text-muted">{hole.number}</span>
            <span
              className={cn(
                "mt-1 text-sm leading-none font-semibold",
                strokes === null ? "text-muted" : scoreTone(strokes - hole.par),
              )}
            >
              {strokes ?? "·"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function RoundButton({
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
      className="flex h-12 w-12 items-center justify-center rounded-full border border-line text-xl transition-transform duration-150 active:scale-[0.96] disabled:opacity-40"
    >
      {children}
    </button>
  );
}
