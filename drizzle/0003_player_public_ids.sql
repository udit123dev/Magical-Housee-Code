CREATE TABLE `game_player_public_ids` (
	`player_id` text PRIMARY KEY NOT NULL,
	`public_id` text NOT NULL,
	`join_day` text NOT NULL,
	`serial` integer NOT NULL,
	`joined_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_player_public_id_idx` ON `game_player_public_ids` (`public_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `game_player_join_serial_idx` ON `game_player_public_ids` (`join_day`,`serial`);
--> statement-breakpoint
WITH candidates AS (
 SELECT p.id,p.rowid AS insertion_order,
  COALESCE(NULLIF(json_extract(p.data,'$.joinedAt'),0),
    (SELECT MIN(CAST(json_extract(entry.value,'$.at') AS INTEGER))
      FROM json_each(p.data,'$.coinHistory') entry
      WHERE json_extract(entry.value,'$.reason')='Welcome bonus'),
    CAST(strftime('%s','2026-11-13 18:30:00') AS INTEGER)*1000) AS joined_at
 FROM game_players p
 WHERE NOT EXISTS(SELECT 1 FROM game_player_public_ids existing WHERE existing.player_id=p.id)
), dated AS (
 SELECT id,insertion_order,joined_at,strftime('%d%m%Y',joined_at/1000,'unixepoch','+5 hours','+30 minutes') AS join_day
 FROM candidates
), numbered AS (
 SELECT d.*,
  COALESCE((SELECT MAX(existing.serial) FROM game_player_public_ids existing WHERE existing.join_day=d.join_day),0)
  + ROW_NUMBER() OVER(PARTITION BY d.join_day ORDER BY d.joined_at,d.insertion_order,d.id) AS serial
 FROM dated d
)
INSERT OR IGNORE INTO game_player_public_ids(player_id,public_id,join_day,serial,joined_at)
SELECT id,join_day||printf('%04d',serial),join_day,serial,joined_at FROM numbered
;
