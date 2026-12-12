import { useState } from "react";
import { Sheet } from "@/components/golf/sheet";
import { cn } from "@/lib/cn";

const GROUPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const;

type Props = {
  open: boolean;
  pending: boolean;
  onClose: () => void;
  onAdd: (input: { name: string; handicap: number; group: string }) => void;
};

export function AddSheet({ open, pending, onClose, onAdd }: Props) {
  const [name, setName] = useState("");
  const [handicap, setHandicap] = useState(10);
  const [group, setGroup] = useState<string>("A");

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Add a golfer"
      description="They join a foursome with no score yet. Use a first name or nickname."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onAdd({ name, handicap, group });
        }}
      >
        <label className="block text-sm text-muted" htmlFor="golfer-name">
          Name on the card
        </label>
        <input
          id="golfer-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={24}
          autoComplete="off"
          className="mt-2 h-12 w-full rounded-xl border border-line bg-bg px-4 text-base text-fg"
        />
        <p className="mt-4 text-sm text-muted">Handicap</p>
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            aria-label="Lower handicap"
            disabled={handicap <= 0}
            onClick={() => setHandicap((value) => Math.max(0, value - 1))}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-line text-xl disabled:opacity-40"
          >
            −
          </button>
          <p className="min-w-0 flex-1 text-center font-display text-4xl tabular-nums">{handicap}</p>
          <button
            type="button"
            aria-label="Raise handicap"
            disabled={handicap >= 36}
            onClick={() => setHandicap((value) => Math.min(36, value + 1))}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-line text-xl disabled:opacity-40"
          >
            +
          </button>
        </div>
        <p className="mt-4 text-sm text-muted">Group</p>
        <div className="mt-2 grid grid-cols-9 gap-1">
          {GROUPS.map((label) => (
            <button
              key={label}
              type="button"
              aria-pressed={group === label}
              onClick={() => setGroup(label)}
              className={cn(
                "h-11 rounded-md text-sm font-semibold",
                group === label ? "bg-brass text-brass-ink" : "bg-bg text-muted",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="submit"
          disabled={pending || name.trim().length === 0}
          className="mt-6 h-12 w-full rounded-full bg-brass text-sm font-semibold text-brass-ink transition-transform duration-150 active:scale-[0.96] disabled:opacity-40"
        >
          {pending ? "Adding…" : "Add to the field"}
        </button>
      </form>
    </Sheet>
  );
}
