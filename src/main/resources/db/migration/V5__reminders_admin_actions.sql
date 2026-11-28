-- Reminder preferences (used by the Android app's local notifications), account disabling, and an admin audit log.
ALTER TABLE users ADD COLUMN disabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN disabled_reason VARCHAR(200) NULL;
ALTER TABLE users ADD COLUMN reminder_daily BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN reminder_time VARCHAR(5) NOT NULL DEFAULT '09:00';
ALTER TABLE users ADD COLUMN reminder_streak BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN reminder_weekly BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN quiet_start VARCHAR(5) NOT NULL DEFAULT '22:00';
ALTER TABLE users ADD COLUMN quiet_end VARCHAR(5) NOT NULL DEFAULT '08:00';

CREATE TABLE admin_actions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    admin_id BIGINT NULL,
    admin_name VARCHAR(80) NULL,
    target_user_id BIGINT NULL,
    target_name VARCHAR(80) NULL,
    action VARCHAR(40) NOT NULL,
    details VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL
);
CREATE INDEX ix_admin_actions_created ON admin_actions (created_at);
