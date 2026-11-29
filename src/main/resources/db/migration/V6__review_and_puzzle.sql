-- Spaced repetition for the English games (Leitner boxes) and the shared daily puzzle.
CREATE TABLE review_items (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT       NOT NULL,
    game_id     VARCHAR(40)  NOT NULL,
    item_key    VARCHAR(200) NOT NULL,
    box         INT          NOT NULL,
    due_date    DATE         NULL,
    lapses      INT          NOT NULL DEFAULT 0,
    updated_at  DATETIME(6)  NOT NULL,
    CONSTRAINT uq_review UNIQUE (user_id, game_id, item_key),
    CONSTRAINT fk_review_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX ix_review_due ON review_items (user_id, due_date);

ALTER TABLE play_sessions ADD COLUMN puzzle_date DATE NULL;

CREATE TABLE puzzle_results (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT      NOT NULL,
    puzzle_date DATE        NOT NULL,
    game_id     VARCHAR(40) NOT NULL,
    score       INT         NOT NULL,
    accuracy    DOUBLE      NOT NULL,
    duration_ms BIGINT      NOT NULL,
    created_at  DATETIME(6) NOT NULL,
    CONSTRAINT uq_puzzle UNIQUE (user_id, puzzle_date),
    CONSTRAINT fk_puzzle_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX ix_puzzle_day ON puzzle_results (puzzle_date, score);
