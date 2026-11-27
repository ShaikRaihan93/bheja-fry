CREATE TABLE users (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    email           VARCHAR(190) NOT NULL,
    name            VARCHAR(80)  NOT NULL,
    password_hash   VARCHAR(100) NOT NULL,
    goals           VARCHAR(100) NULL,
    adhd_mode       BOOLEAN      NOT NULL DEFAULT FALSE,
    premium_until   DATETIME(6)  NULL,
    stripe_customer_id VARCHAR(80) NULL,
    created_at      DATETIME(6)  NOT NULL,
    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE TABLE game_progress (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT      NOT NULL,
    game_id     VARCHAR(40) NOT NULL,
    level       INT         NOT NULL,
    best_score  INT         NULL,
    plays       INT         NOT NULL,
    last_played_at DATETIME(6) NULL,
    CONSTRAINT uq_progress UNIQUE (user_id, game_id),
    CONSTRAINT fk_progress_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE play_sessions (
    id          VARCHAR(36) PRIMARY KEY,
    user_id     BIGINT      NOT NULL,
    game_id     VARCHAR(40) NOT NULL,
    level       INT         NOT NULL,
    seed        BIGINT      NOT NULL,
    started_at  DATETIME(6) NOT NULL,
    finished_at DATETIME(6) NULL,
    play_date   DATE        NULL,
    score       INT         NULL,
    accuracy    DOUBLE      NULL,
    duration_ms BIGINT      NULL,
    stats_json  TEXT        NULL,
    CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX ix_sessions_user_finished ON play_sessions (user_id, finished_at);
CREATE INDEX ix_sessions_user_date ON play_sessions (user_id, play_date);

CREATE TABLE daily_picks (
    id        BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id   BIGINT       NOT NULL,
    pick_date DATE         NOT NULL,
    game_ids  VARCHAR(200) NOT NULL,
    CONSTRAINT uq_daily UNIQUE (user_id, pick_date),
    CONSTRAINT fk_daily_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE subscriptions (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id       BIGINT       NOT NULL,
    provider      VARCHAR(20)  NOT NULL,
    external_id   VARCHAR(512) NOT NULL,
    plan          VARCHAR(20)  NOT NULL,
    status        VARCHAR(30)  NOT NULL,
    current_period_end DATETIME(6) NULL,
    created_at    DATETIME(6)  NOT NULL,
    updated_at    DATETIME(6)  NOT NULL,
    CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX ix_sub_external ON subscriptions (provider, external_id);

CREATE TABLE journal_entries (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT      NOT NULL,
    kind       VARCHAR(40) NOT NULL,
    data_json  TEXT        NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_journal_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX ix_journal_user_kind ON journal_entries (user_id, kind, created_at);
