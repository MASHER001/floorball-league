-- Run this once in phpMyAdmin (floorball_league database)

CREATE TABLE IF NOT EXISTS settings (
  setting_key VARCHAR(50) PRIMARY KEY,
  setting_value TEXT
);

CREATE TABLE IF NOT EXISTS officials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL
);

ALTER TABLE teams
  ADD COLUMN coach VARCHAR(255) NOT NULL,
  ADD COLUMN founded_year VARCHAR(20) NOT NULL,
  ADD COLUMN logo_data LONGTEXT NULL,
  ADD COLUMN roster_pdf_data LONGTEXT NULL,
  ADD COLUMN roster_pdf_name VARCHAR(255) NULL;

ALTER TABLE teams
  MODIFY created_by INT NOT NULL DEFAULT 1;

ALTER TABLE players
  ADD COLUMN full_name VARCHAR(255) NOT NULL,
  ADD COLUMN age INT NULL,
  ADD COLUMN jersey_number VARCHAR(50) NOT NULL,
  ADD COLUMN goals INT NOT NULL DEFAULT 0;

ALTER TABLE players
  MODIFY date_of_birth DATE NULL,
  MODIFY height_cm DECIMAL(5,2) NULL;

ALTER TABLE matches
  ADD COLUMN status VARCHAR(50) NOT NULL DEFAULT 'Scheduled',
  ADD COLUMN match_datetime DATETIME NULL,
  ADD COLUMN location VARCHAR(255) NULL,
  ADD COLUMN official_ids JSON NULL;
