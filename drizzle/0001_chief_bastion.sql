CREATE TABLE `game_auth_links` (
	`social_id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `game_auth_links_player_idx` ON `game_auth_links` (`player_id`);--> statement-breakpoint
CREATE TABLE `game_cas_check` (
	`id` integer PRIMARY KEY NOT NULL,
	`value` integer NOT NULL,
	CONSTRAINT "game_cas_check_value" CHECK("game_cas_check"."value" = 1)
);
--> statement-breakpoint
CREATE TABLE `game_events` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`start` integer NOT NULL,
	`end` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `game_events_time_idx` ON `game_events` (`start`,`end`);--> statement-breakpoint
CREATE TABLE `game_players` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`referral` text,
	`weekly_xp` integer DEFAULT 0 NOT NULL,
	`xp_week` text,
	`seen` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `game_players_referral_idx` ON `game_players` (`referral`);--> statement-breakpoint
CREATE INDEX `game_players_ranking_idx` ON `game_players` (`xp_week`,`weekly_xp`);--> statement-breakpoint
CREATE INDEX `game_players_seen_idx` ON `game_players` (`seen`);--> statement-breakpoint
CREATE TABLE `game_round_members` (
	`round_id` text NOT NULL,
	`player_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_round_members_pair_idx` ON `game_round_members` (`round_id`,`player_id`);--> statement-breakpoint
CREATE INDEX `game_round_members_player_idx` ON `game_round_members` (`player_id`,`round_id`);--> statement-breakpoint
CREATE TABLE `game_rounds` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`status` text NOT NULL,
	`mode` text NOT NULL,
	`price` integer NOT NULL,
	`starts` integer NOT NULL,
	`created` integer NOT NULL,
	`ended` integer
);
--> statement-breakpoint
CREATE INDEX `game_rounds_match_idx` ON `game_rounds` (`status`,`mode`,`price`,`starts`);--> statement-breakpoint
CREATE INDEX `game_rounds_created_idx` ON `game_rounds` (`created`);--> statement-breakpoint
CREATE TABLE `game_wallet_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `game_wallet_audit_at_idx` ON `game_wallet_audit` (`at`);