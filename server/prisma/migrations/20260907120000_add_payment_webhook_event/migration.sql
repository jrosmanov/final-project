-- Durable idempotency ledger for the FastAPI -> Express payment webhook.
--
-- A single `event_id` is claimed exactly once via the unique constraint; a
-- duplicate delivery hits the unique index and is answered as a duplicate
-- without re-applying any state transition.

-- CreateTable
CREATE TABLE `PaymentWebhookEvent` (
    `id` VARCHAR(191) NOT NULL,
    `eventId` VARCHAR(64) NOT NULL,
    `orderId` VARCHAR(64) NOT NULL,
    `eventType` VARCHAR(64) NOT NULL DEFAULT 'payment.status_changed',
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `processedAt` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `PaymentWebhookEvent_eventId_key` ON `PaymentWebhookEvent`(`eventId`);