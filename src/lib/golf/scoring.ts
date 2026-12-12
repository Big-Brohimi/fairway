import type { Board, Hole, Mode, Player, RankedRow, Standing } from "@/lib/golf/types";

export function strokesReceived(handicap: number, strokeIndex: number): number {
  if (handicap <= 0) return 0;
  const base = Math.floor(handicap / 18);
  const extra = handicap % 18;
  return base + (strokeIndex <= extra ? 1 : 0);
}

export function standing(player: Player, holes: Hole[]): Standing {
  const byNumber = new Map(holes.map((hole) => [hole.number, hole]));
  let gross = 0;
  let net = 0;
  let parPlayed = 0;
  for (const score of player.scores) {
    const hole = byNumber.get(score.hole);
    if (!hole) continue;
    gross += score.strokes;
    parPlayed += hole.par;
    net += score.strokes - strokesReceived(player.handicap, hole.strokeIndex);
  }
  const thru = player.scores.length;
  return {
    thru,
    gross,
    net,
    grossToPar: thru > 0 ? gross - parPlayed : null,
    netToPar: thru > 0 ? net - parPlayed : null,
    finished: holes.length > 0 && thru >= holes.length,
  };
}

export function rankField(players: Player[], holes: Hole[], mode: Mode): RankedRow[] {
  const rows: RankedRow[] = players.map((player) => ({
    player,
    ...standing(player, holes),
    position: null,
    tied: false,
  }));
  const playing = rows.filter((row) => row.thru > 0);
  const waiting = rows.filter((row) => row.thru === 0);
  playing.sort((a, b) => {
    const av = mode === "gross" ? a.grossToPar! : a.netToPar!;
    const bv = mode === "gross" ? b.grossToPar! : b.netToPar!;
    if (av !== bv) return av - bv;
    if (a.thru !== b.thru) return b.thru - a.thru;
    return a.player.name.localeCompare(b.player.name);
  });
  let place = 0;
  let lastScore: number | null = null;
  let lastPlace = 0;
  for (const row of playing) {
    place += 1;
    const score = mode === "gross" ? row.grossToPar! : row.netToPar!;
    if (lastScore === null || score !== lastScore) {
      lastPlace = place;
      lastScore = score;
    }
    row.position = lastPlace;
  }
  const ties = new Map<number, number>();
  for (const row of playing) {
    const score = mode === "gross" ? row.grossToPar! : row.netToPar!;
    ties.set(score, (ties.get(score) ?? 0) + 1);
  }
  for (const row of playing) {
    const score = mode === "gross" ? row.grossToPar! : row.netToPar!;
    row.tied = (ties.get(score) ?? 0) > 1;
  }
  waiting.sort((a, b) => {
    if (a.player.group !== b.player.group) return a.player.group.localeCompare(b.player.group);
    return a.player.teeOrder - b.player.teeOrder;
  });
  return [...playing, ...waiting];
}

export function currentHole(player: Player): number | null {
  const scored = new Set(player.scores.map((score) => score.hole));
  for (let step = 0; step < 18; step += 1) {
    const hole = ((player.startHole - 1 + step) % 18) + 1;
    if (!scored.has(hole)) return hole;
  }
  return null;
}

export function modeHole(players: Player[]): number {
  const counts = new Map<number, number>();
  for (const player of players) {
    const hole = currentHole(player) ?? player.startHole;
    counts.set(hole, (counts.get(hole) ?? 0) + 1);
  }
  let best = 1;
  let bestCount = -1;
  for (const [hole, count] of counts) {
    if (count > bestCount || (count === bestCount && hole < best)) {
      best = hole;
      bestCount = count;
    }
  }
  return best;
}

export function formatToPar(value: number | null): string {
  if (value === null) return "—";
  if (value === 0) return "E";
  return value > 0 ? `+${value}` : `−${Math.abs(value)}`;
}

export function formatPosition(position: number | null, tied: boolean): string {
  if (position === null) return "—";
  return tied ? `T${position}` : `${position}`;
}

export function formatThru(thru: number, holeCount = 18): string {
  if (thru <= 0) return "—";
  if (thru >= holeCount) return "F";
  return String(thru);
}

export function formatYards(yards: number): string {
  return yards.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function scoreTone(value: number | null): string {
  if (value === null || value > 0) return "text-muted";
  if (value < 0) return "text-hot";
  return "text-fg";
}

export function resultLabel(par: number, strokes: number): string {
  const delta = strokes - par;
  if (strokes === 1) return "Ace";
  if (delta <= -3) return "Albatross";
  if (delta === -2) return "Eagle";
  if (delta === -1) return "Birdie";
  if (delta === 0) return "Par";
  if (delta === 1) return "Bogey";
  if (delta === 2) return "Double";
  return `+${delta}`;
}

export function shotPhrase(par: number, strokes: number): string {
  const label = resultLabel(par, strokes);
  const article = label === "Ace" || label === "Albatross" || label === "Eagle" ? "an" : "a";
  if (label.startsWith("+")) return label;
  return `${article} ${label.toLowerCase()}`;
}

export function formatAgo(iso: string, now: number): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "just now";
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 20) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return `${hours}h ago`;
}

export function holeByNumber(holes: Hole[], number: number): Hole | undefined {
  return holes.find((hole) => hole.number === number);
}

export function scoreOn(player: Player, hole: number): number | null {
  return player.scores.find((score) => score.hole === hole)?.strokes ?? null;
}

export function withScore(
  board: Board,
  playerId: string,
  hole: number,
  strokes: number | null,
): Board {
  const player = board.players.find((item) => item.id === playerId);
  const holes = holeByNumber(board.holes, hole);
  const nextLatest =
    strokes === null || !player || !holes
      ? board.latest
      : [
          { name: player.name, hole, strokes, at: new Date().toISOString() },
          ...board.latest.filter((item) => !(item.name === player.name && item.hole === hole)),
        ].slice(0, 4);
  return {
    ...board,
    latest: nextLatest,
    players: board.players.map((item) => {
      if (item.id !== playerId) return item;
      const scores = item.scores.filter((score) => score.hole !== hole);
      if (strokes !== null) scores.push({ hole, strokes });
      scores.sort((a, b) => a.hole - b.hole);
      return { ...item, scores };
    }),
  };
}
