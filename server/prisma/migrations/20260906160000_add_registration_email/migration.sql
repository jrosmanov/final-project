-- Existing installations already have registrations, so introduce the
-- column as nullable. New writes require a validated email at the API layer.
ALTER TABLE `Registration` ADD COLUMN `email` VARCHAR(191) NULL;

-- Preserve the address already associated with issued tickets where possible.
UPDATE `Registration` AS `registration`
LEFT JOIN `TicketHolder` AS `ticket`
  ON `ticket`.`eventId` = `registration`.`eventId`
  AND `ticket`.`ticketId` = `registration`.`ticketCode`
SET `registration`.`email` = NULLIF(TRIM(`ticket`.`email`), '')
WHERE `registration`.`email` IS NULL;
