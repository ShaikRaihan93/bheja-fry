-- Sign in with Google and phone OTP: accounts may have no email or no password.
ALTER TABLE users MODIFY email VARCHAR(190) NULL;
ALTER TABLE users MODIFY password_hash VARCHAR(100) NULL;
ALTER TABLE users ADD COLUMN google_sub VARCHAR(64) NULL;
ALTER TABLE users ADD COLUMN phone VARCHAR(20) NULL;
CREATE UNIQUE INDEX uq_users_google ON users (google_sub);
CREATE UNIQUE INDEX uq_users_phone ON users (phone);

CREATE TABLE otp_codes (
    id         BIGINT AUTO_INCREMENT PRIMARY KEY,
    phone      VARCHAR(20)  NOT NULL,
    code_hash  VARCHAR(100) NOT NULL,
    expires_at DATETIME(6)  NOT NULL,
    attempts   INT          NOT NULL,
    used       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at DATETIME(6)  NOT NULL
);
CREATE INDEX ix_otp_phone ON otp_codes (phone, created_at);
