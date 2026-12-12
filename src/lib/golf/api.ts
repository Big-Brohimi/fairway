import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Board, Hole, HoleScore, Latest, Player } from "@/lib/golf/types";

const TOURNAMENT_ID = "cape-open";
const FIELD_CAP = 40;
const GROUP_START: Record<string, number> = {
  A: 1,
  B: 3,
  C: 5,
  D: 7,
  E: 9,
  F: 11,
  G: 13,
  H: 15,
  I: 17,
};

const scoreInput = z.object({
  playerId: z.string().min(1).max(40),
  hole: z.number().int().min(1).max(18),
  strokes: z.number().int().min(1).max(15).nullable(),
});

const addInput = z.object({
  name: z.string().min(1).max(40),
  handicap: z.number().int().min(0).max(36),
  group: z.string().regex(/^[A-I]$/),
});

const dropInput = z.object({
  playerId: z.string().min(1).max(40),
});

export type MutationResult = { ok: true; board: Board } | { ok: false; error: string };

const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,23}$/u;

function cleanName(input: string): string | null {
  const name = input.replace(/\s+/g, " ").trim();
  if (!NAME.test(name)) return null;
  return name;
}

function parseScores(value: unknown): HoleScore[] {
  let raw = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw) as unknown;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  const scores: HoleScore[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const hole = Number((item as { hole?: unknown }).hole);
    const strokes = Number((item as { strokes?: unknown }).strokes);
    if (!Number.isInteger(hole) || !Number.isInteger(strokes)) continue;
    scores.push({ hole, strokes });
  }
  return scores;
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

async function loadBoard(): Promise<Board> {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();

  const events = await sql<{
    id: string;
    name: string;
    format: string;
    course_id: string;
    course_name: string;
    place: string;
    par: number;
    yards: number;
  }>`
    select t.id, t.name, t.format,
           c.id as course_id, c.name as course_name, c.place, c.par, c.yards
    from tournaments t
    join courses c on c.id = t.course_id
    where t.id = ${TOURNAMENT_ID}
  `;
  const event = events[0];
  if (!event) throw new Error("The tournament card is not ready yet.");

  const holeRows = await sql<{
    number: number;
    name: string;
    par: number;
    yards: number;
    stroke_index: number;
  }>`
    select number, name, par, yards, stroke_index
    from holes
    where course_id = ${event.course_id}
    order by number
  `;

  const playerRows = await sql<{
    id: string;
    display_name: string;
    handicap: number;
    group_label: string;
    start_hole: number;
    tee_order: number;
    scores: unknown;
  }>`
    select
      p.id,
      p.display_name,
      p.handicap,
      p.group_label,
      p.start_hole,
      p.tee_order,
      coalesce(
        json_agg(
          json_build_object('hole', s.hole_number, 'strokes', s.strokes)
          order by s.hole_number
        ) filter (where s.hole_number is not null),
        '[]'::json
      ) as scores
    from players p
    left join scores s on s.player_id = p.id
    where p.tournament_id = ${event.id}
    group by p.id, p.display_name, p.handicap, p.group_label, p.start_hole, p.tee_order
    order by p.group_label, p.tee_order
  `;

  const latestRows = await sql<{
    display_name: string;
    hole_number: number;
    strokes: number;
    at: unknown;
  }>`
    select p.display_name, s.hole_number, s.strokes, s.updated_at as at
    from scores s
    join players p on p.id = s.player_id
    where p.tournament_id = ${event.id}
    order by s.updated_at desc
    limit 16
  `;

  const holes: Hole[] = holeRows.map((row) => ({
    number: Number(row.number),
    name: row.name,
    par: Number(row.par),
    yards: Number(row.yards),
    strokeIndex: Number(row.stroke_index),
  }));

  const players: Player[] = playerRows.map((row) => ({
    id: row.id,
    name: row.display_name,
    handicap: Number(row.handicap),
    group: row.group_label,
    startHole: Number(row.start_hole),
    teeOrder: Number(row.tee_order),
    scores: parseScores(row.scores),
  }));

  const latest: Latest[] = [];
  const seen = new Set<string>();
  for (const row of latestRows) {
    if (seen.has(row.display_name)) continue;
    seen.add(row.display_name);
    latest.push({
      name: row.display_name,
      hole: Number(row.hole_number),
      strokes: Number(row.strokes),
      at: toIso(row.at),
    });
    if (latest.length === 3) break;
  }

  return {
    tournament: { id: event.id, name: event.name, format: event.format },
    course: {
      id: event.course_id,
      name: event.course_name,
      place: event.place,
      par: Number(event.par),
      yards: Number(event.yards),
    },
    holes,
    players,
    latest,
  };
}

export const boardKey = ["board"] as const;

export const getBoard = createServerFn({ method: "GET" }).handler(async () => loadBoard());

export const saveScore = createServerFn({ method: "POST" })
  .validator(scoreInput)
  .handler(async ({ data }): Promise<MutationResult> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const found = await sql<{ id: string }>`
      select id from players
      where id = ${data.playerId} and tournament_id = ${TOURNAMENT_ID}
    `;
    if (!found[0]) return { ok: false, error: "That golfer is not on this card." };

    if (data.strokes === null) {
      await sql`
        delete from scores
        where player_id = ${data.playerId} and hole_number = ${data.hole}
      `;
    } else {
      await sql`
        insert into scores (player_id, hole_number, strokes, updated_at)
        values (${data.playerId}, ${data.hole}, ${data.strokes}, now())
        on conflict (player_id, hole_number)
        do update set strokes = excluded.strokes, updated_at = now()
      `;
    }
    return { ok: true, board: await loadBoard() };
  });

export const addPlayer = createServerFn({ method: "POST" })
  .validator(addInput)
  .handler(async ({ data }): Promise<MutationResult> => {
    const name = cleanName(data.name);
    if (!name) {
      return { ok: false, error: "Use a short name — letters, numbers, and spaces." };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const counts = await sql<{ n: number }>`
      select count(*) as n from players where tournament_id = ${TOURNAMENT_ID}
    `;
    if (Number(counts[0]?.n ?? 0) >= FIELD_CAP) {
      return { ok: false, error: "The field is full." };
    }
    const dupes = await sql<{ id: string }>`
      select id from players
      where tournament_id = ${TOURNAMENT_ID} and lower(display_name) = lower(${name})
    `;
    if (dupes[0]) return { ok: false, error: "That name is already on the card." };

    const starters = await sql<{ start_hole: number }>`
      select start_hole from players
      where tournament_id = ${TOURNAMENT_ID} and group_label = ${data.group}
      order by tee_order
      limit 1
    `;
    const orders = await sql<{ n: number }>`
      select coalesce(max(tee_order), 0) + 1 as n
      from players
      where tournament_id = ${TOURNAMENT_ID} and group_label = ${data.group}
    `;
    const id = `p-${crypto.randomUUID().slice(0, 8)}`;
    const startHole = Number(starters[0]?.start_hole ?? GROUP_START[data.group] ?? 1);
    const teeOrder = Number(orders[0]?.n ?? 1);
    await sql`
      insert into players (
        id, tournament_id, display_name, handicap, group_label, start_hole, tee_order
      )
      values (
        ${id}, ${TOURNAMENT_ID}, ${name}, ${data.handicap}, ${data.group}, ${startHole}, ${teeOrder}
      )
    `;
    return { ok: true, board: await loadBoard() };
  });

export const dropPlayer = createServerFn({ method: "POST" })
  .validator(dropInput)
  .handler(async ({ data }): Promise<MutationResult> => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const removed = await sql<{ id: string }>`
      delete from players
      where id = ${data.playerId} and tournament_id = ${TOURNAMENT_ID}
      returning id
    `;
    if (!removed[0]) return { ok: false, error: "That golfer is already off the card." };
    return { ok: true, board: await loadBoard() };
  });
