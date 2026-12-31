-- SEO section: site audit, places in Google, indexing, backlinks, speed tests, IndexNow log.
CREATE TABLE seo_audits (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  status ENUM('running','done','stopped') NOT NULL DEFAULT 'running',
  origin ENUM('screen','cron') NOT NULL DEFAULT 'screen',
  max_pages SMALLINT UNSIGNED NOT NULL DEFAULT 300,
  pages SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  score TINYINT UNSIGNED NULL,
  technology TINYINT UNSIGNED NULL,
  content TINYINT UNSIGNED NULL,
  important INT UNSIGNED NOT NULL DEFAULT 0,
  medium INT UNSIGNED NOT NULL DEFAULT 0,
  small INT UNSIGNED NOT NULL DEFAULT 0,
  searchable SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  hidden SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  note VARCHAR(255) NULL,
  started_at DATETIME NOT NULL,
  touched_at DATETIME NOT NULL,
  finished_at DATETIME NULL,
  KEY idx_seo_audits_status (status, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_audit_pages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  audit_id INT UNSIGNED NOT NULL,
  hash CHAR(32) NOT NULL,
  path VARCHAR(700) NOT NULL,
  state ENUM('waiting','done') NOT NULL DEFAULT 'waiting',
  depth TINYINT UNSIGNED NULL,
  found_on VARCHAR(700) NULL,
  in_sitemap TINYINT(1) NOT NULL DEFAULT 0,
  status SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  location VARCHAR(700) NULL,
  ms INT UNSIGNED NOT NULL DEFAULT 0,
  bytes INT UNSIGNED NOT NULL DEFAULT 0,
  title VARCHAR(500) NULL,
  description VARCHAR(1000) NULL,
  h1 VARCHAR(500) NULL,
  h1_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  words INT UNSIGNED NOT NULL DEFAULT 0,
  noindex TINYINT(1) NOT NULL DEFAULT 0,
  canonical VARCHAR(700) NULL,
  links_in SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  details MEDIUMTEXT NULL,
  UNIQUE KEY uq_seo_audit_page (audit_id, hash),
  KEY idx_seo_audit_state (audit_id, state, id),
  CONSTRAINT fk_seo_pages_audit FOREIGN KEY (audit_id) REFERENCES seo_audits (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_audit_problems (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  audit_id INT UNSIGNED NOT NULL,
  code VARCHAR(40) NOT NULL,
  severity ENUM('important','medium','small') NOT NULL,
  path VARCHAR(700) NOT NULL,
  detail VARCHAR(1000) NULL,
  KEY idx_seo_problems (audit_id, code),
  CONSTRAINT fk_seo_problems_audit FOREIGN KEY (audit_id) REFERENCES seo_audits (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_words (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  word VARCHAR(190) NOT NULL UNIQUE,
  page VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_places (
  word_id INT UNSIGNED NOT NULL,
  day DATE NOT NULL,
  position DECIMAL(6,1) NOT NULL,
  clicks INT UNSIGNED NOT NULL DEFAULT 0,
  impressions INT UNSIGNED NOT NULL DEFAULT 0,
  page VARCHAR(700) NULL,
  PRIMARY KEY (word_id, day),
  CONSTRAINT fk_seo_places_word FOREIGN KEY (word_id) REFERENCES seo_words (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_index (
  hash CHAR(32) PRIMARY KEY,
  path VARCHAR(700) NOT NULL,
  verdict VARCHAR(20) NOT NULL DEFAULT '',
  reason VARCHAR(190) NOT NULL DEFAULT '',
  crawled_at DATETIME NULL,
  google_canonical VARCHAR(700) NULL,
  error VARCHAR(255) NULL,
  checked_at DATETIME NOT NULL,
  KEY idx_seo_index_checked (checked_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_backlinks (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  hash CHAR(32) NOT NULL UNIQUE,
  source VARCHAR(1000) NOT NULL,
  host VARCHAR(190) NOT NULL,
  target VARCHAR(700) NULL,
  anchor VARCHAR(500) NULL,
  origin ENUM('google','bing','own') NOT NULL DEFAULT 'google',
  state ENUM('new','ok','nofollow','gone','unreachable') NOT NULL DEFAULT 'new',
  note VARCHAR(190) NULL,
  google_seen DATE NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  checked_at DATETIME NULL,
  KEY idx_seo_backlinks_host (host),
  KEY idx_seo_backlinks_state (state, checked_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_link_counts (
  kind ENUM('site','page') NOT NULL,
  name VARCHAR(500) NOT NULL,
  hash CHAR(32) NOT NULL,
  links INT UNSIGNED NOT NULL DEFAULT 0,
  others INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (kind, hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_speed (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  hash CHAR(32) NOT NULL,
  path VARCHAR(700) NOT NULL,
  device ENUM('mobile','desktop') NOT NULL,
  score TINYINT UNSIGNED NULL,
  numbers TEXT NULL,
  field TEXT NULL,
  advice TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_seo_speed (hash, device, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_indexnow (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  path VARCHAR(700) NOT NULL,
  state ENUM('waiting','sent','failed','skipped') NOT NULL DEFAULT 'waiting',
  tries TINYINT UNSIGNED NOT NULL DEFAULT 0,
  answer VARCHAR(190) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at DATETIME NULL,
  KEY idx_seo_indexnow (state, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE seo_cache (
  name VARCHAR(120) PRIMARY KEY,
  value MEDIUMTEXT NOT NULL,
  until DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE not_found ADD COLUMN ignored TINYINT(1) NOT NULL DEFAULT 0;
