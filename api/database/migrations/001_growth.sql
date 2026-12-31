-- Formats, attribution, goals, short links, reviews and blocked addresses. Only adds; nothing is removed.
ALTER TABLE books ADD COLUMN has_print TINYINT(1) NOT NULL DEFAULT 1 AFTER low_stock, ADD COLUMN ebook_sale_price DECIMAL(10,2) NULL AFTER ebook_price;
ALTER TABLE coupons ADD COLUMN applies_to ENUM('all','print','ebook') NOT NULL DEFAULT 'all' AFTER value;
ALTER TABLE orders ADD COLUMN source VARCHAR(120) NULL AFTER coupon_code, ADD COLUMN campaign VARCHAR(120) NULL AFTER source, ADD COLUMN reminded_at DATETIME NULL, ADD COLUMN review_asked_at DATETIME NULL, ADD KEY idx_ord_created (created_at), ADD KEY idx_ord_campaign (campaign);
ALTER TABLE donations ADD COLUMN source VARCHAR(120) NULL AFTER reference, ADD COLUMN campaign VARCHAR(120) NULL AFTER source;
ALTER TABLE analytics_events ADD COLUMN utm_medium VARCHAR(120) NULL AFTER utm_source, ADD COLUMN utm_campaign VARCHAR(120) NULL AFTER utm_medium, ADD COLUMN label VARCHAR(190) NULL AFTER title, ADD COLUMN value DECIMAL(10,2) NULL AFTER label, ADD COLUMN country CHAR(2) NULL AFTER os, ADD KEY idx_ae_visitor (visitor, id);
CREATE TABLE short_links (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(190) NOT NULL,
  code VARCHAR(60) NOT NULL UNIQUE,
  to_url VARCHAR(500) NOT NULL,
  utm_source VARCHAR(120) NULL,
  utm_medium VARCHAR(120) NULL,
  utm_campaign VARCHAR(120) NULL,
  clicks INT UNSIGNED NOT NULL DEFAULT 0,
  last_click_at DATETIME NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE book_reviews (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  book_id INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NULL,
  rating TINYINT UNSIGNED NOT NULL,
  body TEXT NULL,
  reply TEXT NULL,
  verified TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_br_book (book_id, status),
  CONSTRAINT fk_br_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE blocked_ips (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ip VARCHAR(45) NOT NULL UNIQUE,
  reason VARCHAR(190) NULL,
  hits INT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME NULL,
  created_by VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
