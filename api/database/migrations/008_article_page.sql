-- Key points and own questions for articles and news.
ALTER TABLE articles ADD COLUMN points TEXT NULL AFTER content, ADD COLUMN faqs JSON NULL AFTER points;
ALTER TABLE news ADD COLUMN points TEXT NULL AFTER content, ADD COLUMN faqs JSON NULL AFTER points;
