-- Existing accounts predate email collection, so this remains nullable in SQL.
-- The auth registration API requires and validates email for every new account.
ALTER TABLE `User` ADD COLUMN `email` VARCHAR(191) NULL;
