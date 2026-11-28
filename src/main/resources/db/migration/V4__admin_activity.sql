-- Admin panel: roles plus last login / last activity per user.
ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'USER';
ALTER TABLE users ADD COLUMN last_login_at DATETIME(6) NULL;
ALTER TABLE users ADD COLUMN last_seen_at DATETIME(6) NULL;
CREATE INDEX ix_users_created ON users (created_at);
CREATE INDEX ix_users_last_seen ON users (last_seen_at);
