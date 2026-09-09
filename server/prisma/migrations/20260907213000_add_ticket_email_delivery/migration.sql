-- Store successful Resend deliveries without coupling email availability to
-- the ticket transaction. Stable provider idempotency keys provide a second
-- duplicate-delivery guard.
ALTER TABLE `Registration`
  ADD COLUMN `createdEmailSentAt` DATETIME(3) NULL,
  ADD COLUMN `approvedEmailSentAt` DATETIME(3) NULL,
  ADD COLUMN `createdEmailId` VARCHAR(191) NULL,
  ADD COLUMN `approvedEmailId` VARCHAR(191) NULL;
