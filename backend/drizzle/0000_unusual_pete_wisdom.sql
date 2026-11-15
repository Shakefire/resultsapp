CREATE TABLE `lgas` (
	`code` text NOT NULL,
	`state_code` text NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	PRIMARY KEY(`state_code`, `code`),
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_lgas_state` ON `lgas` (`state_code`);--> statement-breakpoint
CREATE INDEX `idx_lgas_name` ON `lgas` (`state_code`,`name`);--> statement-breakpoint
CREATE TABLE `polling_units` (
	`code` text NOT NULL,
	`state_code` text NOT NULL,
	`lga_code` text NOT NULL,
	`ward_code` text NOT NULL,
	`name` text NOT NULL,
	`delimitation_code` text,
	`location_description` text,
	`latitude` real,
	`longitude` real,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	PRIMARY KEY(`state_code`, `lga_code`, `ward_code`, `code`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `polling_units_delimitation_code_unique` ON `polling_units` (`delimitation_code`);--> statement-breakpoint
CREATE INDEX `idx_pu_geography` ON `polling_units` (`state_code`,`lga_code`,`ward_code`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_pu_delimitation` ON `polling_units` (`delimitation_code`);--> statement-breakpoint
CREATE TABLE `states` (
	`code` text(2) PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `states_name_unique` ON `states` (`name`);--> statement-breakpoint
CREATE TABLE `wards` (
	`code` text NOT NULL,
	`state_code` text NOT NULL,
	`lga_code` text NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	PRIMARY KEY(`state_code`, `lga_code`, `code`)
);
--> statement-breakpoint
CREATE INDEX `idx_wards_state_lga` ON `wards` (`state_code`,`lga_code`);--> statement-breakpoint
CREATE INDEX `idx_wards_name` ON `wards` (`state_code`,`lga_code`,`name`);--> statement-breakpoint
CREATE TABLE `candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`party_id` text NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`running_mate_name` text,
	`ballot_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`party_id`) REFERENCES `parties`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_contest_party_candidate` ON `candidates` (`contest_id`,`party_id`);--> statement-breakpoint
CREATE TABLE `constituencies` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`state_code` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `constituencies_code_unique` ON `constituencies` (`code`);--> statement-breakpoint
CREATE TABLE `contest_parties` (
	`contest_id` text NOT NULL,
	`party_id` text NOT NULL,
	`candidate_id` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	PRIMARY KEY(`contest_id`, `party_id`),
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`party_id`) REFERENCES `parties`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_contest_parties_lookup` ON `contest_parties` (`contest_id`,`is_active`);--> statement-breakpoint
CREATE TABLE `contests` (
	`id` text PRIMARY KEY NOT NULL,
	`election_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`contest_type` text NOT NULL,
	`geographic_scope` text NOT NULL,
	`state_code` text,
	`lga_code` text,
	`ward_code` text,
	`constituency_id` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`election_id`) REFERENCES `elections`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`constituency_id`) REFERENCES `constituencies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `contests_code_unique` ON `contests` (`code`);--> statement-breakpoint
CREATE INDEX `idx_contests_election` ON `contests` (`election_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_contests_scope` ON `contests` (`geographic_scope`,`state_code`);--> statement-breakpoint
CREATE TABLE `elections` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`opens_at` text,
	`closes_at` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `elections_code_unique` ON `elections` (`code`);--> statement-breakpoint
CREATE TABLE `parties` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`registration_code` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	`display_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `parties_code_unique` ON `parties` (`code`);--> statement-breakpoint
CREATE INDEX `idx_parties_active_order` ON `parties` (`is_active`,`display_order`,`code`);--> statement-breakpoint
CREATE TABLE `user_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`election_id` text,
	`state_code` text,
	`lga_code` text,
	`ward_code` text,
	`polling_unit_code` text,
	`is_active` integer DEFAULT 1 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`created_by` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`election_id`) REFERENCES `elections`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_assignments_user_role` ON `user_assignments` (`user_id`,`role`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_assignments_scope` ON `user_assignments` (`role`,`state_code`,`lga_code`,`ward_code`,`polling_unit_code`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`login_id` text NOT NULL,
	`full_name` text NOT NULL,
	`account_status` text DEFAULT 'active' NOT NULL,
	`must_change_password` integer DEFAULT 1 NOT NULL,
	`can_provision_users` integer DEFAULT 0 NOT NULL,
	`provisioned_by` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_login_id_unique` ON `users` (`login_id`);--> statement-breakpoint
CREATE INDEX `idx_users_login_id` ON `users` (`login_id`);--> statement-breakpoint
CREATE INDEX `idx_users_status` ON `users` (`account_status`);--> statement-breakpoint
CREATE TABLE `result_corrections` (
	`id` text PRIMARY KEY NOT NULL,
	`submission_id` text NOT NULL,
	`contest_id` text NOT NULL,
	`super_admin_id` text NOT NULL,
	`previous_revision` integer NOT NULL,
	`new_revision` integer NOT NULL,
	`original_figures_json` text NOT NULL,
	`modified_figures_json` text NOT NULL,
	`diff_summary` text NOT NULL,
	`reason` text NOT NULL,
	`incident_reference` text,
	`corrected_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`super_admin_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_corrections_submission` ON `result_corrections` (`submission_id`);--> statement-breakpoint
CREATE INDEX `idx_corrections_admin` ON `result_corrections` (`super_admin_id`);--> statement-breakpoint
CREATE TABLE `result_submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`contest_id` text NOT NULL,
	`state_code` text NOT NULL,
	`lga_code` text NOT NULL,
	`ward_code` text NOT NULL,
	`polling_unit_code` text NOT NULL,
	`submitted_by` text NOT NULL,
	`confirmation_code` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`is_active` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'submitted' NOT NULL,
	`registered_voters` integer NOT NULL,
	`accredited_voters` integer NOT NULL,
	`ballots_issued` integer,
	`ballots_unused` integer,
	`spoiled_ballots` integer,
	`rejected_ballots` integer NOT NULL,
	`total_valid_votes` integer NOT NULL,
	`total_votes_cast` integer NOT NULL,
	`figures_json` text NOT NULL,
	`server_timestamp` text DEFAULT (datetime('now')) NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `result_submissions_confirmation_code_unique` ON `result_submissions` (`confirmation_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_active_pu_contest_submission` ON `result_submissions` (`contest_id`,`state_code`,`lga_code`,`ward_code`,`polling_unit_code`);--> statement-breakpoint
CREATE INDEX `idx_submissions_contest_status` ON `result_submissions` (`contest_id`,`is_active`,`status`);--> statement-breakpoint
CREATE INDEX `idx_submissions_scope` ON `result_submissions` (`state_code`,`lga_code`,`ward_code`,`polling_unit_code`);--> statement-breakpoint
CREATE INDEX `idx_submissions_submitted_by` ON `result_submissions` (`submitted_by`);--> statement-breakpoint
CREATE TABLE `submission_party_votes` (
	`id` text PRIMARY KEY NOT NULL,
	`submission_id` text NOT NULL,
	`party_id` text NOT NULL,
	`candidate_id` text,
	`vote_count` integer NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`party_id`) REFERENCES `parties`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`candidate_id`) REFERENCES `candidates`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_submission_party` ON `submission_party_votes` (`submission_id`,`party_id`);--> statement-breakpoint
CREATE INDEX `idx_party_votes_sum` ON `submission_party_votes` (`party_id`,`vote_count`);--> statement-breakpoint
CREATE TABLE `evidence_files` (
	`id` text PRIMARY KEY NOT NULL,
	`submission_id` text,
	`object_key` text NOT NULL,
	`evidence_type` text NOT NULL,
	`mime_type` text NOT NULL,
	`file_size_bytes` integer NOT NULL,
	`sha256` text,
	`duration_seconds` integer,
	`verification_status` text DEFAULT 'verified' NOT NULL,
	`latitude` real,
	`longitude` real,
	`accuracy_meters` real,
	`uploaded_by` text NOT NULL,
	`contest_id` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`verified_at` text,
	FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `evidence_files_object_key_unique` ON `evidence_files` (`object_key`);--> statement-breakpoint
CREATE INDEX `idx_evidence_submission` ON `evidence_files` (`submission_id`);--> statement-breakpoint
CREATE INDEX `idx_evidence_uploaded_by` ON `evidence_files` (`uploaded_by`);--> statement-breakpoint
CREATE INDEX `idx_evidence_contest` ON `evidence_files` (`contest_id`);--> statement-breakpoint
CREATE TABLE `evidence_upload_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`object_key` text NOT NULL,
	`purpose` text NOT NULL,
	`content_type` text NOT NULL,
	`max_bytes` integer NOT NULL,
	`is_multipart` integer DEFAULT 0 NOT NULL,
	`upload_id` text,
	`total_parts` integer DEFAULT 0,
	`uploaded_bytes` integer DEFAULT 0,
	`state_code` text NOT NULL,
	`lga_code` text NOT NULL,
	`ward_code` text NOT NULL,
	`polling_unit_code` text NOT NULL,
	`contest_id` text,
	`requested_by` text NOT NULL,
	`status` text DEFAULT 'granted' NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`requested_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `evidence_upload_sessions_object_key_unique` ON `evidence_upload_sessions` (`object_key`);--> statement-breakpoint
CREATE INDEX `idx_sessions_user_status` ON `evidence_upload_sessions` (`requested_by`,`status`,`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_sessions_pu` ON `evidence_upload_sessions` (`state_code`,`lga_code`,`ward_code`,`polling_unit_code`);--> statement-breakpoint
CREATE TABLE `admin_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`recipient_role` text NOT NULL,
	`state_code` text,
	`lga_code` text,
	`ward_code` text,
	`submission_id` text,
	`contest_id` text,
	`notification_type` text DEFAULT 'RESULT_SUBMITTED' NOT NULL,
	`title` text NOT NULL,
	`message` text NOT NULL,
	`payload_json` text NOT NULL,
	`is_read` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_notifications_scope` ON `admin_notifications` (`recipient_role`,`state_code`,`lga_code`,`ward_code`,`is_read`);--> statement-breakpoint
CREATE INDEX `idx_notifications_submission` ON `admin_notifications` (`submission_id`);--> statement-breakpoint
CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`request_id` text,
	`before_json` text,
	`after_json` text,
	`reason` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_audit_entity` ON `audit_events` (`entity_type`,`entity_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_audit_actor` ON `audit_events` (`actor_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_audit_action` ON `audit_events` (`action`,`created_at`);--> statement-breakpoint
CREATE TABLE `idempotency_keys` (
	`actor_id` text NOT NULL,
	`operation` text NOT NULL,
	`idempotency_key` text NOT NULL,
	`request_hash` text NOT NULL,
	`response_status` integer,
	`response_json` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`expires_at` text NOT NULL,
	PRIMARY KEY(`actor_id`, `operation`, `idempotency_key`)
);
--> statement-breakpoint
CREATE INDEX `idx_idempotency_expires` ON `idempotency_keys` (`expires_at`);--> statement-breakpoint
CREATE TABLE `outbox_events` (
	`id` text PRIMARY KEY NOT NULL,
	`event_type` text NOT NULL,
	`aggregate_type` text NOT NULL,
	`aggregate_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`published_at` text,
	`attempts` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_outbox_pending` ON `outbox_events` (`published_at`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_outbox_aggregate` ON `outbox_events` (`aggregate_type`,`aggregate_id`);