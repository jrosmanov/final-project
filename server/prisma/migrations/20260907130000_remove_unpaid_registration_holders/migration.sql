-- Registration-created ticket holders were historically inserted before
-- payment confirmation. Remove those stale holders so unpaid registrations do
-- not remain visible to organisers or consume ticket allocations.
DELETE ticketHolder
FROM `TicketHolder` AS ticketHolder
INNER JOIN `Registration` AS registration
  ON registration.`ticketCode` = ticketHolder.`ticketId`
WHERE registration.`paymentStatus` IN ('pending', 'failed', 'refunded');
