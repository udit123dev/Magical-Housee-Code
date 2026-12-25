ALTER TABLE `game_players` ADD `name_key` text;--> statement-breakpoint
CREATE INDEX `game_players_name_idx` ON `game_players` (`name_key`);