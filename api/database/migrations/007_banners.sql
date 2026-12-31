-- Banners: a second, coloured line of the headline, three more layouts, and the part of a picture that has to stay in view.
ALTER TABLE banners ADD COLUMN title_accent VARCHAR(255) NULL AFTER title;
ALTER TABLE banners ADD COLUMN focus VARCHAR(20) NOT NULL DEFAULT 'center' AFTER image_alt;
ALTER TABLE banners MODIFY layout ENUM('left','center','right','frame','cover','orbit') NOT NULL DEFAULT 'left';
