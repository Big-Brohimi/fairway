-- Fairway: one shared live tournament. Rows are unowned (no accounts).
-- Display names only — no emails or other personal data.

create table if not exists courses (
  id text primary key,
  name text not null,
  place text not null,
  par integer not null,
  yards integer not null
);

create table if not exists holes (
  course_id text not null references courses (id),
  number integer not null,
  name text not null,
  par integer not null,
  yards integer not null,
  stroke_index integer not null,
  primary key (course_id, number)
);

create table if not exists tournaments (
  id text primary key,
  course_id text not null references courses (id),
  name text not null,
  format text not null,
  created_at timestamptz not null default now()
);

create table if not exists players (
  id text primary key,
  tournament_id text not null references tournaments (id),
  display_name text not null,
  handicap integer not null default 0,
  group_label text not null,
  start_hole integer not null,
  tee_order integer not null,
  created_at timestamptz not null default now(),
  constraint players_name_len check (char_length(display_name) between 1 and 24),
  constraint players_handicap_range check (handicap between 0 and 36),
  constraint players_group_label check (group_label ~ '^[A-I]$'),
  constraint players_start_hole check (start_hole between 1 and 18)
);

create unique index if not exists players_tournament_name_idx
  on players (tournament_id, lower(display_name));

create index if not exists players_tournament_idx
  on players (tournament_id, group_label, tee_order);

create table if not exists scores (
  player_id text not null references players (id) on delete cascade,
  hole_number integer not null,
  strokes integer not null,
  updated_at timestamptz not null default now(),
  primary key (player_id, hole_number),
  constraint scores_strokes_range check (strokes between 1 and 15),
  constraint scores_hole_range check (hole_number between 1 and 18)
);

create index if not exists scores_updated_idx on scores (updated_at desc);

insert into courses (id, name, place, par, yards)
values ('cape-fairways', 'Cape Fairways', 'Atlantic coast', 72, 6826)
on conflict (id) do nothing;

insert into tournaments (id, course_id, name, format)
values ('cape-open', 'cape-fairways', 'Cape Open', 'Stroke play · shotgun')
on conflict (id) do nothing;

insert into holes (course_id, number, name, par, yards, stroke_index)
values
  ('cape-fairways', 1, 'First Light', 4, 398, 7),
  ('cape-fairways', 2, 'Trade Wind', 5, 521, 13),
  ('cape-fairways', 3, 'The Chapel', 3, 168, 17),
  ('cape-fairways', 4, 'Long Water', 4, 442, 1),
  ('cape-fairways', 5, 'Palmetto', 4, 375, 11),
  ('cape-fairways', 6, 'Short Iron', 3, 192, 15),
  ('cape-fairways', 7, 'Two Pines', 5, 548, 5),
  ('cape-fairways', 8, 'Dune Line', 4, 410, 3),
  ('cape-fairways', 9, 'Clubhouse', 4, 356, 9),
  ('cape-fairways', 10, 'Ocean Bend', 4, 421, 2),
  ('cape-fairways', 11, 'Saltgrass', 4, 388, 8),
  ('cape-fairways', 12, 'The Punchbowl', 3, 154, 18),
  ('cape-fairways', 13, 'Three Sisters', 5, 532, 6),
  ('cape-fairways', 14, 'Cocoa Reach', 4, 405, 4),
  ('cape-fairways', 15, 'Mangrove', 4, 362, 12),
  ('cape-fairways', 16, 'Redan', 3, 201, 14),
  ('cape-fairways', 17, 'The Launch', 5, 515, 10),
  ('cape-fairways', 18, 'Atlantic', 4, 438, 16)
on conflict (course_id, number) do nothing;

-- 36-player shotgun: nine foursomes already out, each starting on a different tee.
create temporary table roster_seed (
  id text primary key,
  display_name text not null,
  handicap integer not null,
  group_label text not null,
  start_hole integer not null,
  thru integer not null,
  slot integer not null,
  tee_order integer not null
) on commit drop;

insert into roster_seed (
  id, display_name, handicap, group_label, start_hole, thru, slot, tee_order
)
values
  ('p01', 'Noor', 2, 'A', 1, 11, 1, 1),
  ('p02', 'Jules', 8, 'A', 1, 11, 2, 2),
  ('p03', 'Sloane', 6, 'A', 1, 11, 3, 3),
  ('p04', 'Rae', 4, 'A', 1, 11, 4, 4),
  ('p05', 'Kit', 10, 'B', 3, 10, 5, 1),
  ('p06', 'Cam', 12, 'B', 3, 10, 6, 2),
  ('p07', 'Marlow', 15, 'B', 3, 10, 7, 3),
  ('p08', 'Ellis', 18, 'B', 3, 10, 8, 4),
  ('p09', 'Priya', 1, 'C', 5, 12, 9, 1),
  ('p10', 'Owen', 7, 'C', 5, 12, 10, 2),
  ('p11', 'Lena', 9, 'C', 5, 12, 11, 3),
  ('p12', 'Hugo', 14, 'C', 5, 12, 12, 4),
  ('p13', 'Amira', 3, 'D', 7, 9, 13, 1),
  ('p14', 'Theo', 5, 'D', 7, 9, 14, 2),
  ('p15', 'Nina', 11, 'D', 7, 9, 15, 3),
  ('p16', 'Wes', 20, 'D', 7, 9, 16, 4),
  ('p17', 'Farah', 0, 'E', 9, 11, 17, 1),
  ('p18', 'Luca', 6, 'E', 9, 11, 18, 2),
  ('p19', 'Hana', 8, 'E', 9, 11, 19, 3),
  ('p20', 'Beau', 16, 'E', 9, 11, 20, 4),
  ('p21', 'Imani', 4, 'F', 11, 8, 21, 1),
  ('p22', 'Nico', 13, 'F', 11, 8, 22, 2),
  ('p23', 'Yara', 2, 'F', 11, 8, 23, 3),
  ('p24', 'Seth', 22, 'F', 11, 8, 24, 4),
  ('p25', 'Leila', 9, 'G', 13, 10, 25, 1),
  ('p26', 'Arlo', 17, 'G', 13, 10, 26, 2),
  ('p27', 'Mina', 5, 'G', 13, 10, 27, 3),
  ('p28', 'Jude', 11, 'G', 13, 10, 28, 4),
  ('p29', 'Sable', 7, 'H', 15, 12, 29, 1),
  ('p30', 'Omar', 3, 'H', 15, 12, 30, 2),
  ('p31', 'Tess', 19, 'H', 15, 12, 31, 3),
  ('p32', 'Rhys', 12, 'H', 15, 12, 32, 4),
  ('p33', 'Anika', 6, 'I', 17, 9, 33, 1),
  ('p34', 'Cole', 14, 'I', 17, 9, 34, 2),
  ('p35', 'Willa', 1, 'I', 17, 9, 35, 3),
  ('p36', 'Ezra', 8, 'I', 17, 9, 36, 4);

insert into players (
  id, tournament_id, display_name, handicap, group_label, start_hole, tee_order
)
select
  r.id, 'cape-open', r.display_name, r.handicap, r.group_label, r.start_hole, r.tee_order
from roster_seed r
where not exists (select 1 from players p where p.id = r.id);

-- Spread scores so the field is mid-round, not a flat card.
-- delta = clamp((((slot * 3 + hole * 5) % 7) - 3) + lean, -2, 3)
insert into scores (player_id, hole_number, strokes, updated_at)
select
  x.id,
  x.hole_number,
  greatest(1, h.par + least(3, greatest(-2,
    (((x.slot * 3 + x.hole_number * 5) % 7) - 3)
    + case
        when x.handicap <= 4 then -1
        when x.handicap >= 16 then 1
        else 0
      end
  ))),
  now() - ((x.thru - x.i) * 3 + x.slot) * interval '1 minute'
from (
  select
    r.id,
    r.handicap,
    r.thru,
    r.slot,
    g.i,
    ((r.start_hole - 1 + g.i) % 18) + 1 as hole_number
  from roster_seed r
  cross join generate_series(0, 17) as g(i)
  where g.i < r.thru
) x
join holes h
  on h.course_id = 'cape-fairways'
 and h.number = x.hole_number
where not exists (
  select 1 from scores s
  where s.player_id = x.id and s.hole_number = x.hole_number
);
