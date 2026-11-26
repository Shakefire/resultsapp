CREATE TABLE `user_credentials` (
	`user_id` text PRIMARY KEY NOT NULL,
	`password_hash` text NOT NULL,
	`password_salt` text NOT NULL,
	`algorithm` text DEFAULT 'PBKDF2-SHA256' NOT NULL,
	`iterations` integer DEFAULT 100000 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `user_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`expires_at` text NOT NULL,
	`is_revoked` integer DEFAULT 0 NOT NULL,
	`user_agent` text,
	`ip_address` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`last_active_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_sessions_token_hash_unique` ON `user_sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `idx_sessions_token_hash` ON `user_sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `idx_sessions_user_revoked` ON `user_sessions` (`user_id`,`is_revoked`);--> statement-breakpoint
CREATE INDEX `idx_sessions_expires` ON `user_sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `rate_limit_coordinators` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`window_start` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `aggregated_results` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`election_id` text NOT NULL,
	`level` text NOT NULL,
	`entity_code` text NOT NULL,
	`entity_name` text NOT NULL,
	`state_code` text,
	`lga_code` text,
	`ward_code` text,
	`registered_voters` integer DEFAULT 0 NOT NULL,
	`accredited_voters` integer DEFAULT 0 NOT NULL,
	`ballots_issued` integer DEFAULT 0 NOT NULL,
	`ballots_unused` integer DEFAULT 0 NOT NULL,
	`spoiled_ballots` integer DEFAULT 0 NOT NULL,
	`rejected_ballots` integer DEFAULT 0 NOT NULL,
	`total_valid_votes` integer DEFAULT 0 NOT NULL,
	`total_votes_cast` integer DEFAULT 0 NOT NULL,
	`total_polling_units` integer DEFAULT 0 NOT NULL,
	`submitted_polling_units` integer DEFAULT 0 NOT NULL,
	`outstanding_polling_units` integer DEFAULT 0 NOT NULL,
	`coverage_percentage` real DEFAULT 0 NOT NULL,
	`party_votes_json` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`recalculated_at` text DEFAULT (datetime('now')) NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`election_id`) REFERENCES `elections`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_agg_contest_level_entity` ON `aggregated_results` (`contest_id`,`level`,`entity_code`);--> statement-breakpoint
CREATE INDEX `idx_agg_contest_level` ON `aggregated_results` (`contest_id`,`level`);--> statement-breakpoint
CREATE INDEX `idx_agg_geo_hierarchy` ON `aggregated_results` (`state_code`,`lga_code`,`ward_code`);--> statement-breakpoint
CREATE TABLE `collation_anomalies` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`submission_id` text,
	`level` text DEFAULT 'station' NOT NULL,
	`state_code` text,
	`lga_code` text,
	`ward_code` text,
	`polling_unit_code` text,
	`anomaly_type` text NOT NULL,
	`severity` text NOT NULL,
	`description` text NOT NULL,
	`details_json` text,
	`is_resolved` integer DEFAULT 0 NOT NULL,
	`resolved_by` text,
	`resolved_at` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`resolved_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_anomalies_contest_resolved` ON `collation_anomalies` (`contest_id`,`is_resolved`);--> statement-breakpoint
CREATE INDEX `idx_anomalies_geo` ON `collation_anomalies` (`state_code`,`lga_code`,`ward_code`);--> statement-breakpoint
CREATE INDEX `idx_anomalies_type_severity` ON `collation_anomalies` (`anomaly_type`,`severity`);--> statement-breakpoint
CREATE TABLE `collation_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`trigger_reason` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 1 NOT NULL,
	`error` text,
	`started_at` text,
	`completed_at` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_jobs_contest_status` ON `collation_jobs` (`contest_id`,`status`);--> statement-breakpoint
CREATE TABLE `published_contests` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`election_id` text NOT NULL,
	`status` text DEFAULT 'published' NOT NULL,
	`published_by` text NOT NULL,
	`published_at` text DEFAULT (datetime('now')) NOT NULL,
	`unpublished_by` text,
	`unpublished_at` text,
	`unpublish_reason` text,
	`has_corrections` integer DEFAULT 0 NOT NULL,
	`correction_count` integer DEFAULT 0 NOT NULL,
	`last_correction_at` text,
	`notes` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`election_id`) REFERENCES `elections`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`published_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`unpublished_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_published_contest` ON `published_contests` (`contest_id`);--> statement-breakpoint
CREATE INDEX `idx_published_contests_status` ON `published_contests` (`status`);--> statement-breakpoint
CREATE INDEX `idx_published_contests_election` ON `published_contests` (`election_id`);--> statement-breakpoint
CREATE TABLE `published_result_history` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`correction_id` text,
	`previous_revision` integer NOT NULL,
	`new_revision` integer NOT NULL,
	`summary_diff` text NOT NULL,
	`reason` text NOT NULL,
	`corrected_by` text NOT NULL,
	`corrected_at` text NOT NULL,
	`snapshot_figures_json` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`correction_id`) REFERENCES `result_corrections`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_pub_history_contest` ON `published_result_history` (`contest_id`);--> statement-breakpoint
CREATE INDEX `idx_pub_history_created` ON `published_result_history` (`created_at`);--> statement-breakpoint
ALTER TABLE `elections` ADD `election_type` text DEFAULT 'general' NOT NULL;