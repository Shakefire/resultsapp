-- Migration: 0002_audit_immutability.sql
-- Enforces SQLite engine-level append-only constraints on audit_events

CREATE TRIGGER IF NOT EXISTS prevent_audit_events_update
BEFORE UPDATE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'SECURITY VIOLATION: audit_events records are strictly immutable and cannot be updated.');
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS prevent_audit_events_delete
BEFORE DELETE ON audit_events
BEGIN
  SELECT RAISE(ABORT, 'SECURITY VIOLATION: audit_events records are strictly immutable and cannot be deleted.');
END;
