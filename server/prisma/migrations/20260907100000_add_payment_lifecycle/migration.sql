-- Extend the Registration payment lifecycle to represent the future FastAPI
-- payment service integration.
--
-- Backwards-compatible:
--   * existing PaymentStatus values (not_required, paid) remain valid
--   * the new payment columns are nullable, so existing registrations are
--     unaffected (free rows stay not_required, demo-paid rows stay paid
--     without a paymentOrderId)

-- AlterTable
ALTER TABLE `Registration` ADD COLUMN `paidAt` DATETIME(3) NULL,
    ADD COLUMN `paymentOrderId` VARCHAR(64) NULL,
    ADD COLUMN `paymentUrl` VARCHAR(1024) NULL,
    ADD COLUMN `providerTransactionId` VARCHAR(255) NULL,
    MODIFY `paymentStatus` ENUM('not_required', 'pending', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'not_required';

-- CreateIndex
CREATE UNIQUE INDEX `Registration_paymentOrderId_key` ON `Registration`(`paymentOrderId`);

-- CreateIndex
CREATE INDEX `Registration_providerTransactionId_idx` ON `Registration`(`providerTransactionId`);

-- CreateIndex
CREATE INDEX `Registration_paymentStatus_idx` ON `Registration`(`paymentStatus`);
