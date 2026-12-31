-- An order sent twice, because the answer to the first got lost, must stay one order.
ALTER TABLE orders ADD COLUMN attempt CHAR(36) NULL, ADD UNIQUE KEY orders_attempt (attempt);
-- Where the facts in an article come from.
ALTER TABLE articles ADD COLUMN sources JSON NULL AFTER faqs;
ALTER TABLE news ADD COLUMN sources JSON NULL AFTER faqs;
-- Websites that were installed anew got their roles after migration 004 had already looked for them.
UPDATE roles SET permissions=JSON_MERGE_PRESERVE(permissions,'["banners.view","banners.edit","banners.publish","banners.delete","announcements.view","announcements.edit","announcements.publish","announcements.delete","emails.view","emails.edit"]') WHERE slug='editor' AND is_system=1 AND permissions NOT LIKE '%banners.view%';
