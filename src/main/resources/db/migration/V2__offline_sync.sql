-- Offline sync: journal entries written offline carry a client id so retries never duplicate them.
ALTER TABLE journal_entries ADD COLUMN client_id VARCHAR(64) NULL;
CREATE UNIQUE INDEX uq_journal_client ON journal_entries (user_id, client_id);
