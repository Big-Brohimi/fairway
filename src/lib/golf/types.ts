export type Hole = {
  number: number;
  name: string;
  par: number;
  yards: number;
  strokeIndex: number;
};

export type HoleScore = {
  hole: number;
  strokes: number;
};

export type Player = {
  id: string;
  name: string;
  handicap: number;
  group: string;
  startHole: number;
  teeOrder: number;
  scores: HoleScore[];
};

export type Latest = {
  name: string;
  hole: number;
  strokes: number;
  at: string;
};

export type Board = {
  tournament: { id: string; name: string; format: string };
  course: { id: string; name: string; place: string; par: number; yards: number };
  holes: Hole[];
  players: Player[];
  latest: Latest[];
};

export type Mode = "gross" | "net";

export type Standing = {
  thru: number;
  gross: number;
  net: number;
  grossToPar: number | null;
  netToPar: number | null;
  finished: boolean;
};

export type RankedRow = Standing & {
  player: Player;
  position: number | null;
  tied: boolean;
};
