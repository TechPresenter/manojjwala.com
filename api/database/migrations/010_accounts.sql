-- What each person chose for their own admin: colours, start screen, sections of the dashboard.
ALTER TABLE users ADD COLUMN prefs JSON NULL AFTER avatar;
-- Codes for signing in by email. Only a mix of the code and a key that stays in the browser is kept.
CREATE TABLE login_codes (
  id CHAR(64) PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  code_hash CHAR(64) NOT NULL,
  tries TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  KEY idx_login_codes_user (user_id),
  CONSTRAINT fk_login_codes_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
