-- A time at which an item goes live, separate from the date printed on it. Only adds; nothing is removed.
ALTER TABLE articles ADD COLUMN publish_at DATETIME NULL AFTER published_at;
ALTER TABLE news ADD COLUMN publish_at DATETIME NULL AFTER published_at;
ALTER TABLE media_items ADD COLUMN publish_at DATETIME NULL AFTER published_at;
ALTER TABLE happenings ADD COLUMN publish_at DATETIME NULL AFTER published_at;
ALTER TABLE books ADD COLUMN publish_at DATETIME NULL AFTER published_at;
ALTER TABLE photos ADD COLUMN publish_at DATETIME NULL;
ALTER TABLE timeline ADD COLUMN publish_at DATETIME NULL;
ALTER TABLE testimonials ADD COLUMN publish_at DATETIME NULL;
ALTER TABLE faqs ADD COLUMN publish_at DATETIME NULL;
ALTER TABLE pages ADD COLUMN publish_at DATETIME NULL AFTER published_at, ADD KEY idx_pages_due (publish_at);
UPDATE articles SET publish_at=published_at, updated_at=updated_at WHERE status='published' AND published_at>NOW();
UPDATE news SET publish_at=published_at, updated_at=updated_at WHERE status='published' AND published_at>NOW();
UPDATE media_items SET publish_at=published_at, updated_at=updated_at WHERE status='published' AND published_at>NOW();
UPDATE happenings SET publish_at=published_at, updated_at=updated_at WHERE status='published' AND published_at>NOW();
UPDATE books SET publish_at=published_at, updated_at=updated_at WHERE status='published' AND published_at>NOW();
ALTER TABLE campaigns MODIFY status ENUM('draft','scheduled','sending','sent') NOT NULL DEFAULT 'draft', ADD COLUMN send_at DATETIME NULL AFTER status;
CREATE TABLE previews (
  id CHAR(32) PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  resource VARCHAR(40) NOT NULL,
  entity_id INT UNSIGNED NULL,
  data LONGTEXT NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_prev_age (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
