-- A QR credential belongs to one event registration, not to the account.
-- Backfill existing registrations with 256 bits of database-generated entropy.
ALTER TABLE `Registration` ADD COLUMN `qrToken` VARCHAR(64) NULL;

UPDATE `Registration`
SET `qrToken` = LOWER(HEX(RANDOM_BYTES(32)))
WHERE `qrToken` IS NULL;

ALTER TABLE `Registration` MODIFY `qrToken` VARCHAR(64) NOT NULL;
CREATE UNIQUE INDEX `Registration_qrToken_key` ON `Registration`(`qrToken`);
