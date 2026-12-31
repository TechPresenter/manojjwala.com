-- Section library, banners, announcements, email templates, email flows and editable limits. Only adds; nothing is removed.
ALTER TABLE pages ADD COLUMN kind ENUM('page','section','template') NOT NULL DEFAULT 'page' AFTER slug, ADD KEY idx_pages_kind (kind, status);
CREATE TABLE banners (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  place ENUM('slider','home') NOT NULL DEFAULT 'slider',
  kicker VARCHAR(160) NULL,
  title VARCHAR(255) NULL,
  text VARCHAR(600) NULL,
  image VARCHAR(255) NULL,
  image_mobile VARCHAR(255) NULL,
  image_alt VARCHAR(255) NULL,
  buttons JSON NULL,
  layout ENUM('left','center','right') NOT NULL DEFAULT 'left',
  tone ENUM('navy','black','light') NOT NULL DEFAULT 'navy',
  shade TINYINT UNSIGNED NOT NULL DEFAULT 70,
  height ENUM('md','lg','full') NOT NULL DEFAULT 'md',
  effect ENUM('none','rise','fade','zoom','wipe') NOT NULL DEFAULT 'rise',
  zoom TINYINT(1) NOT NULL DEFAULT 0,
  sort INT NOT NULL DEFAULT 0,
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE announcements (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  text VARCHAR(300) NOT NULL,
  link_label VARCHAR(80) NULL,
  link_url VARCHAR(500) NULL,
  icon VARCHAR(40) NULL,
  color ENUM('flame','navy','gold','cream','green','red') NOT NULL DEFAULT 'flame',
  show_on VARCHAR(500) NOT NULL DEFAULT '*',
  closable TINYINT(1) NOT NULL DEFAULT 1,
  countdown TINYINT(1) NOT NULL DEFAULT 0,
  sort INT NOT NULL DEFAULT 0,
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  starts_at DATETIME NULL,
  ends_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE email_templates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  k VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  preheader VARCHAR(255) NULL,
  blocks LONGTEXT NOT NULL,
  design JSON NULL,
  enabled TINYINT(1) NOT NULL DEFAULT 1,
  is_own TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE email_flows (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  trigger_key VARCHAR(40) NOT NULL,
  options JSON NULL,
  steps LONGTEXT NOT NULL,
  status ENUM('paused','active') NOT NULL DEFAULT 'paused',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  KEY idx_flow_trigger (trigger_key, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE email_runs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  flow_id INT UNSIGNED NOT NULL,
  email VARCHAR(190) NOT NULL,
  name VARCHAR(120) NULL,
  subject_key VARCHAR(80) NOT NULL,
  step_id VARCHAR(40) NULL,
  next_at DATETIME NULL,
  status ENUM('waiting','done','stopped') NOT NULL DEFAULT 'waiting',
  note VARCHAR(190) NULL,
  sent INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_run (flow_id, email, subject_key),
  KEY idx_run_due (status, next_at),
  CONSTRAINT fk_run_flow FOREIGN KEY (flow_id) REFERENCES email_flows(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE email_log (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  to_email VARCHAR(190) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  template VARCHAR(60) NULL,
  flow_id INT UNSIGNED NULL,
  status ENUM('sent','failed','stored') NOT NULL,
  error VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_elog_created (created_at),
  KEY idx_elog_flow (flow_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE email_stops (
  email VARCHAR(190) PRIMARY KEY,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE rate_refusals (
  name VARCHAR(40) NOT NULL,
  day DATE NOT NULL,
  hits INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (name, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO email_flows (name,trigger_key,options,steps) VALUES ('Welcome to the newsletter','subscriber','{}','[{"id": "wel1", "type": "email", "template": "welcome", "subject": ""}]'),
('Reminder for unpaid orders','order_placed','{}','[{"id": "rem1", "type": "wait", "amount": 45, "unit": "minutes", "at": ""}, {"id": "rem2", "type": "if", "ask": "paid", "value": 0, "yes": [], "no": [{"id": "rem3", "type": "email", "template": "payment_reminder", "subject": ""}]}]'),
('Asking for a review','order_finished','{}','[{"id": "rev1", "type": "wait", "amount": 7, "unit": "days", "at": "10:00"}, {"id": "rev2", "type": "if", "ask": "reviewed", "value": 0, "yes": [], "no": [{"id": "rev3", "type": "email", "template": "review_request", "subject": ""}]}]');
ALTER TABLE campaigns ADD COLUMN preheader VARCHAR(255) NULL AFTER subject, ADD COLUMN blocks LONGTEXT NULL AFTER content, ADD COLUMN design JSON NULL AFTER blocks, MODIFY content LONGTEXT NULL;
UPDATE roles SET permissions=JSON_MERGE_PRESERVE(permissions,'["banners.view","banners.edit","banners.publish","banners.delete","announcements.view","announcements.edit","announcements.publish","announcements.delete","emails.view","emails.edit"]') WHERE slug='editor' AND is_system=1 AND permissions NOT LIKE '%banners.view%';
