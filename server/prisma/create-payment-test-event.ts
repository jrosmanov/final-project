import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

/**
 * Local Epoint payment-flow test data.
 *
 * Creates (idempotently) one visible paid event with one paid ticket tier,
 * backed by a minimal organizer company, plus a single test user so the
 * frontend flow can be exercised end-to-end. No registration / order /
 * payment records are created here — the real registration flow does that.
 */
const prisma = new PrismaClient()

const TEST_PASSWORD = 'Demo123!'

const data = {
  companyUsername: 'epoint.test',
  eventSlug: 'epoint-payment-test',
  tierId: 'tier-epoint-paid',
  tierName: 'Test Paid Ticket',
  tierPrice: 1,
  tierAllocation: 20,
}

function dateFromToday(days: number) {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

async function main() {
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10)

  // Minimal organizer/company so the event has a valid tenant.
  const company = await prisma.company.upsert({
    where: { username: data.companyUsername },
    update: {
      name: 'Epoint Test Organizer',
      contactEmail: 'payments@epoint-test.az',
      allowPaidTickets: true,
      status: 'active',
    },
    create: {
      username: data.companyUsername,
      name: 'Epoint Test Organizer',
      legalName: 'Epoint Test Organizer MMC',
      contactEmail: 'payments@epoint-test.az',
      phone: '+994 55 000 00 00',
      website: 'https://example.com/epoint-test',
      logoDataUrl: '',
      address: 'Nizami küçəsi 10, Bakı',
      description:
        'Epoint ödəniş axınının lokal testi üçün minimal təşkilatçı hesabı.',
      industry: 'Test',
      plan: 'Free',
      passwordHash,
      passwordPlain: TEST_PASSWORD,
      allowPaidTickets: true,
    },
  })

  const event = await prisma.event.upsert({
    where: { slug: data.eventSlug },
    update: {
      companyId: company.id,
      status: 'live',
      title: 'Epoint Payment Test Event',
      priceAmount: data.tierPrice,
    },
    create: {
      slug: data.eventSlug,
      companyId: company.id,
      title: 'Epoint Payment Test Event',
      subtitle: 'Real Epoint ödəniş axınının yoxlanması üçün test tədbiri',
      status: 'live',
      date: dateFromToday(7),
      endDate: dateFromToday(8),
      startTime: '10:00',
      endTime: '18:00',
      venue: 'Bakı Konqres Mərkəzi',
      location: 'Bakı, Azərbaycan',
      hall: 'Zal A',
      zone: 'Test',
      mapUrl: 'https://maps.google.com/?q=Baku+Convention+Center',
      price: '₼1',
      priceAmount: data.tierPrice,
      capacity: 100,
      categories: ['Test', 'Texnologiya'],
      description:
        'Epoint ilə real ödəniş axınını yoxlamaq üçün yaradılmış tək test tədbiri.\nQeydiyyat normal axınla gedir və ödəniş Epoint-də tamamlanır.',
      shortDescription:
        'Epoint ödəniş axını üçün test tədbiri (‹₼1› bilet).',
      bannerDataUrl:
        'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1600&q=80',
      bannerAlt: 'Epoint Payment Test Event',
      organizerDetail: 'Epoint Test Organizer tərəfindən təşkil olunur',
    },
  })

  const tier = await prisma.ticketTier.upsert({
    where: { id: data.tierId },
    update: {
      eventId: event.id,
      name: data.tierName,
      price: data.tierPrice,
      allocation: data.tierAllocation,
      active: true,
    },
    create: {
      id: data.tierId,
      eventId: event.id,
      name: data.tierName,
      price: data.tierPrice,
      allocation: data.tierAllocation,
      privileges: ['Bütün sessiyalar', 'Test ödənişi'],
      active: true,
    },
  })

  // A single user so the frontend can log in and start the paid flow.
  const user = await prisma.user.upsert({
    where: { username: 'epoint.test' },
    update: { name: 'Epoint Test User' },
    create: {
      name: 'Epoint Test User',
      username: 'epoint.test',
      passwordHash,
      age: 30,
      role: 'Developer',
      bio: 'Epoint ödəniş axınını test edən istifadəçi.',
      location: 'Bakı, Azərbaycan',
      portalRole: 'guest',
    },
  })

  console.log('Created / upserted Epoint payment test data:')
  console.log(`  event     id=${event.id} slug=${event.slug} title="${event.title}"`)
  console.log(`  tier      id=${tier.id} name="${tier.name}" price=${tier.price} allocation=${tier.allocation} active=${tier.active}`)
  console.log(`  company   id=${company.id} username=${company.username}`)
  console.log(`  user      id=${user.id} username=${user.username}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())