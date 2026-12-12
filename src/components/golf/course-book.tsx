import type { Board } from "@/lib/golf/types";
import { currentHole, formatYards } from "@/lib/golf/scoring";
import { cn } from "@/lib/cn";

export function CourseBook({ board }: { board: Board }) {
  const live = new Map<number, string>();
  for (const player of board.players) {
    const hole = currentHole(player);
    if (hole !== null && !live.has(hole)) {
      live.set(hole, player.group);
    }
  }
  const front = board.holes.filter((hole) => hole.number <= 9);
  const back = board.holes.filter((hole) => hole.number > 9);

  return (
    <section>
      <p className="text-sm text-muted">
        {board.course.name} · {board.course.place}. Par {board.course.par},{" "}
        {formatYards(board.course.yards)} yards. Nine foursomes are out at once.
      </p>
      <Nine title="Front nine" label="Out" holes={front} live={live} players={board.players} />
      <Nine title="Back nine" label="In" holes={back} live={live} players={board.players} />
      <div className="mt-4 flex items-center justify-between rounded-2xl bg-surface px-4 py-4">
        <span className="font-medium">Total</span>
        <span className="text-sm tabular-nums">
          Par {board.course.par} · {formatYards(board.course.yards)} yds
        </span>
      </div>
    </section>
  );
}

function Nine({
  title,
  label,
  holes,
  live,
  players,
}: {
  title: string;
  label: string;
  holes: Board["holes"];
  live: Map<number, string>;
  players: Board["players"];
}) {
  const par = holes.reduce((sum, hole) => sum + hole.par, 0);
  const yards = holes.reduce((sum, hole) => sum + hole.yards, 0);
  return (
    <div>
      <h2 className="mt-6 text-xs tracking-widest text-brass uppercase">{title}</h2>
      <ul className="mt-1">
        {holes.map((hole) => {
          const group = live.get(hole.number);
          const aces = players
            .filter(
              (player) =>
                hole.par === 3 &&
                player.scores.some((score) => score.hole === hole.number && score.strokes === 1),
            )
            .map((player) => player.name);
          return (
            <li key={hole.number} className="flex items-center gap-3 border-b border-line py-3">
              <span className="w-8 font-display text-xl text-brass tabular-nums">{hole.number}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{hole.name}</span>
                <span className={cn("block text-sm", group ? "text-brass" : "text-muted")}>
                  {group ? `Group ${group} playing` : `Stroke index ${hole.strokeIndex}`}
                  {aces.length > 0 ? ` · Ace ${aces.join(", ")}` : ""}
                </span>
              </span>
              <span className="text-right text-sm tabular-nums">
                <span className="block">Par {hole.par}</span>
                <span className="block text-muted">{hole.yards}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="flex items-center justify-between py-3 text-sm">
        <span className="text-muted">{label}</span>
        <span className="tabular-nums">
          Par {par} · {formatYards(yards)}
        </span>
      </p>
    </div>
  );
}
