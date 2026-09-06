import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { env } from '../src/config/env'
import { registrationQrToken } from '../src/utils/id.util'

const prisma = new PrismaClient()
const DEMO_PASSWORD = 'Demo123!'
const companyIds = ['demo-company-tech', 'demo-company-business']
const userIds = [
  'demo-user-leyla',
  'demo-user-orxan',
  'demo-user-nigar',
  'demo-user-elvin',
  'demo-user-aydan',
]

function dateFromToday(days: number) {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

async function resetData() {
  await prisma.notification.deleteMany()
  await prisma.meetingRequest.deleteMany()
  await prisma.personalStand.deleteMany()
  await prisma.stand.deleteMany()
  await prisma.exhibitionHall.deleteMany()
  await prisma.ticketHolder.deleteMany()
  await prisma.ticketTier.deleteMany()
  await prisma.registration.deleteMany()
  await prisma.agendaSlot.deleteMany()
  await prisma.speaker.deleteMany()
  await prisma.event.deleteMany()
  await prisma.supporter.deleteMany()
  await prisma.company.deleteMany()
  await prisma.user.deleteMany()
  await prisma.contactMessage.deleteMany()
  await prisma.auditLog.deleteMany()
}

/** Only refresh records owned by this seed; real user data remains untouched. */
async function clearDemoData() {
  await prisma.notification.deleteMany({
    where: { id: { startsWith: 'demo-' } },
  })
  await prisma.meetingRequest.deleteMany({
    where: { id: { startsWith: 'demo-' } },
  })
  await prisma.company.deleteMany({ where: { id: { in: companyIds } } })
  await prisma.user.deleteMany({ where: { id: { in: userIds } } })
  await prisma.contactMessage.deleteMany({
    where: { id: { startsWith: 'demo-' } },
  })
  await prisma.auditLog.deleteMany({ where: { id: { startsWith: 'demo-' } } })
}

async function seedDemoData(passwordHash: string) {
  await clearDemoData()

  await prisma.company.createMany({
    data: [
      {
        id: 'demo-company-tech',
        name: 'Caspian Event Solutions',
        legalName: 'Caspian Event Solutions MMC',
        contactEmail: 'events@caspian-demo.az',
        phone: '+994 12 555 20 26',
        website: 'https://example.com/caspian-events',
        logoDataUrl: '',
        address: 'Neftçilər prospekti 153, Bakı',
        description:
          'Texnologiya, innovasiya və biznes tədbirlərinin təşkilatçısı.',
        industry: 'Tədbir və texnologiya',
        plan: 'Enterprise',
        username: 'caspian.admin',
        passwordHash,
        passwordPlain: DEMO_PASSWORD,
        maxEventCount: null,
        maxStandsPerEvent: 120,
        commissionRate: 1.5,
      },
      {
        id: 'demo-company-business',
        name: 'Baku Business Hub',
        legalName: 'Baku Business Hub MMC',
        contactEmail: 'hello@bbh-demo.az',
        phone: '+994 50 555 11 22',
        website: 'https://example.com/business-hub',
        logoDataUrl: '',
        address: 'Xocalı prospekti 37, Bakı',
        description:
          'Sahibkarları, investorları və yaradıcı komandaları birləşdirən platforma.',
        industry: 'Biznes və maliyyə',
        plan: 'Pro',
        username: 'business.admin',
        passwordHash,
        passwordPlain: DEMO_PASSWORD,
        maxEventCount: 12,
        maxStandsPerEvent: 60,
        commissionRate: 3,
      },
    ],
  })

  await prisma.user.createMany({
    data: [
      {
        id: 'demo-user-leyla',
        name: 'Leyla Məmmədova',
        username: 'leyla.mammadova',
        passwordHash,
        age: 29,
        role: 'Product Manager',
        bio: 'Rəqəmsal məhsullar, icma quruculuğu və innovasiya proqramları üzərində işləyirəm.',
        company: 'NovaTech',
        location: 'Bakı, Azərbaycan',
        linkedin: 'https://linkedin.com/in/leyla-demo',
        portalRole: 'participant',
      },
      {
        id: 'demo-user-orxan',
        name: 'Orxan Əliyev',
        username: 'orxan.aliyev',
        passwordHash,
        age: 33,
        role: 'Backend Developer',
        bio: 'Bulud sistemləri və yüksək yüklü platformalar üzrə proqramçı.',
        company: 'CloudGate',
        location: 'Bakı, Azərbaycan',
        github: 'https://github.com/orxan-demo',
        portalRole: 'participant',
      },
      {
        id: 'demo-user-nigar',
        name: 'Nigar Hüseynli',
        username: 'nigar.huseynli',
        passwordHash,
        age: 27,
        role: 'UX Designer',
        bio: 'İnsan mərkəzli məhsul təcrübələri və xidmət dizaynı ilə məşğulam.',
        company: 'PixelCraft',
        location: 'Sumqayıt, Azərbaycan',
        instagram: 'https://instagram.com/nigar.demo',
        portalRole: 'participant',
      },
      {
        id: 'demo-user-elvin',
        name: 'Elvin Qasımov',
        username: 'elvin.qasimov',
        passwordHash,
        age: 36,
        role: 'Startup Founder',
        bio: 'Fintech və B2B SaaS məhsullarına fokuslanan sahibkar.',
        company: 'PayFlow',
        location: 'Bakı, Azərbaycan',
        linkedin: 'https://linkedin.com/in/elvin-demo',
        portalRole: 'participant',
      },
      {
        id: 'demo-user-aydan',
        name: 'Aydan Rzayeva',
        username: 'aydan.rzayeva',
        passwordHash,
        age: 24,
        role: 'Marketing Specialist',
        bio: 'Texnologiya brendləri üçün kontent və kommunikasiya strategiyaları qururam.',
        company: 'Freelance',
        location: 'Gəncə, Azərbaycan',
        portalRole: 'guest',
      },
    ],
  })

  await prisma.event.createMany({
    data: [
      {
        id: 'demo-event-tech-summit',
        slug: 'baku-tech-summit',
        companyId: 'demo-company-tech',
        title: 'Baku Tech Summit 2026',
        subtitle: 'Texnologiyanın gələcəyini birlikdə quraq',
        status: 'live',
        date: dateFromToday(-1),
        endDate: dateFromToday(1),
        startTime: '09:00',
        endTime: '18:00',
        venue: 'Bakı Konqres Mərkəzi',
        location: 'Bakı, Azərbaycan',
        hall: 'Zal A',
        zone: 'Texnologiya',
        mapUrl: 'https://maps.google.com/?q=Baku+Convention+Center',
        mapNote: 'Əsas girişdən sonra sağ tərəfdə qeydiyyat masası yerləşir.',
        price: '₼49',
        priceAmount: 49,
        capacity: 850,
        categories: ['Texnologiya', 'Startup', 'Süni intellekt'],
        description:
          'Regionun aparıcı texnologiya liderləri bir araya gəlir.\nSüni intellekt, bulud texnologiyaları və məhsul inkişafı üzrə praktiki sessiyalara qoşulun.',
        shortDescription:
          'AI, məhsul və innovasiya liderlərini birləşdirən üç günlük texnologiya sammiti.',
        bannerDataUrl:
          'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1600&q=80',
        bannerAlt: 'Baku Tech Summit səhnəsi',
        organizerDetail: 'Caspian Event Solutions tərəfindən təşkil olunur',
        standAssignments: [{ id: 'Zal A', hall: 'Zal A', count: 5 }],
      },
      {
        id: 'demo-event-startup-forum',
        slug: 'startup-investor-forum',
        companyId: 'demo-company-business',
        title: 'Startup & Investor Forum',
        subtitle: 'İdeyadan investisiyaya gedən yol',
        status: 'scheduled',
        date: dateFromToday(18),
        endDate: dateFromToday(18),
        startTime: '10:00',
        endTime: '17:30',
        venue: 'JW Marriott Absheron',
        location: 'Bakı, Azərbaycan',
        hall: 'Caspian Ballroom',
        zone: 'Maliyyə & B2B',
        mapNote: 'Qeydiyyat tədbirdən 45 dəqiqə əvvəl açılır.',
        price: 'Ödənişsiz',
        priceAmount: 0,
        capacity: 420,
        categories: ['Startup', 'Maliyyə & B2B'],
        description:
          'Perspektivli startaplarla yerli və beynəlxalq investorların görüş platforması.\nPitch sessiyaları, mentor görüşləri və networking imkanları.',
        shortDescription:
          'Startaplar, investorlar və ekosistem liderləri üçün bir günlük forum.',
        bannerDataUrl:
          'https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1600&q=80',
        bannerAlt: 'Startup komandalarının görüşü',
        organizerDetail: 'Baku Business Hub təqdim edir',
        standAssignments: [
          { id: 'Caspian Ballroom', hall: 'Caspian Ballroom', count: 2 },
        ],
      },
      {
        id: 'demo-event-creative',
        slug: 'creative-industries-expo',
        companyId: 'demo-company-tech',
        title: 'Creative Industries Expo',
        subtitle: 'Dizayn, media və texnologiyanın kəsişməsi',
        status: 'scheduled',
        date: dateFromToday(42),
        endDate: dateFromToday(43),
        startTime: '10:30',
        endTime: '19:00',
        venue: 'Bakı Ekspo Mərkəzi',
        location: 'Bakı, Azərbaycan',
        hall: 'Zal B',
        zone: 'Reklam',
        mapNote: 'Pulsuz avtobus 28 May metrosundan hər saat hərəkət edəcək.',
        price: '₼25',
        priceAmount: 25,
        capacity: 600,
        categories: ['Dizayn', 'Reklam', 'Texnologiya'],
        description:
          'Dizaynerlər, yaradıcı studiyalar və texnologiya komandaları üçün sərgi və konfrans.\nYeni iş birlikləri və canlı workshop-lar sizi gözləyir.',
        shortDescription:
          'Yaradıcı sənayelər üçün sərgi, workshop və networking proqramı.',
        bannerDataUrl:
          'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1600&q=80',
        bannerAlt: 'Yaradıcı sənayelər sərgisi',
        organizerDetail: 'Caspian Event Solutions tərəfindən təşkil olunur',
        standAssignments: [{ id: 'Zal B', hall: 'Zal B', count: 2 }],
      },
    ],
  })

  await prisma.agendaSlot.createMany({
    data: [
      {
        id: 'demo-agenda-1',
        eventId: 'demo-event-tech-summit',
        time: '09:30',
        title: 'Açılış və texnologiya trendləri',
        speaker: 'Rauf Məlikov',
        description: '2026-cı ilin əsas texnologiya istiqamətləri.',
        position: 0,
      },
      {
        id: 'demo-agenda-2',
        eventId: 'demo-event-tech-summit',
        time: '11:00',
        title: 'Məhsul komandalarında AI',
        speaker: 'Leyla Məmmədova',
        description: 'AI alətlərinin məhsul prosesinə praktik inteqrasiyası.',
        position: 1,
      },
      {
        id: 'demo-agenda-3',
        eventId: 'demo-event-tech-summit',
        time: '14:30',
        title: 'Cloud-native arxitektura',
        speaker: 'Orxan Əliyev',
        description: 'Etibarlı və miqyaslanan sistemlərin qurulması.',
        position: 2,
      },
      {
        id: 'demo-agenda-4',
        eventId: 'demo-event-startup-forum',
        time: '10:30',
        title: 'İnvestorun axtardığı göstəricilər',
        speaker: 'Elvin Qasımov',
        description: 'Seed mərhələsində düzgün metriklərin seçilməsi.',
        position: 0,
      },
      {
        id: 'demo-agenda-5',
        eventId: 'demo-event-startup-forum',
        time: '14:00',
        title: 'Demo pitch sessiyası',
        speaker: 'Sevinc Babayeva',
        description: 'Seçilmiş startapların canlı təqdimatları.',
        position: 1,
      },
      {
        id: 'demo-agenda-6',
        eventId: 'demo-event-creative',
        time: '12:00',
        title: 'Dizaynda yeni davranışlar',
        speaker: 'Nigar Hüseynli',
        description: 'İstifadəçi gözləntilərini formalaşdıran tendensiyalar.',
        position: 0,
      },
    ],
  })

  await prisma.speaker.createMany({
    data: [
      {
        id: 'demo-speaker-1',
        eventId: 'demo-event-tech-summit',
        name: 'Rauf Məlikov',
        role: 'AI Strategy Lead',
        avatarUrl: 'https://i.pravatar.cc/300?img=12',
        position: 0,
      },
      {
        id: 'demo-speaker-2',
        eventId: 'demo-event-tech-summit',
        name: 'Leyla Məmmədova',
        role: 'Product Manager, NovaTech',
        avatarUrl: 'https://i.pravatar.cc/300?img=47',
        position: 1,
      },
      {
        id: 'demo-speaker-3',
        eventId: 'demo-event-tech-summit',
        name: 'Orxan Əliyev',
        role: 'Backend Developer, CloudGate',
        avatarUrl: 'https://i.pravatar.cc/300?img=11',
        position: 2,
      },
      {
        id: 'demo-speaker-4',
        eventId: 'demo-event-startup-forum',
        name: 'Elvin Qasımov',
        role: 'Founder, PayFlow',
        avatarUrl: 'https://i.pravatar.cc/300?img=14',
        position: 0,
      },
      {
        id: 'demo-speaker-5',
        eventId: 'demo-event-startup-forum',
        name: 'Sevinc Babayeva',
        role: 'Venture Partner',
        avatarUrl: 'https://i.pravatar.cc/300?img=45',
        position: 1,
      },
      {
        id: 'demo-speaker-6',
        eventId: 'demo-event-creative',
        name: 'Nigar Hüseynli',
        role: 'UX Designer, PixelCraft',
        avatarUrl: 'https://i.pravatar.cc/300?img=32',
        position: 0,
      },
    ],
  })

  await prisma.registration.createMany({
    data: [
      {
        id: 'demo-reg-1',
        eventId: 'demo-event-tech-summit',
        userId: 'demo-user-leyla',
        registrationType: 'participant',
        status: 'approved',
        ticketCode: 'TEMAS-TECH-1001',
        qrToken: registrationQrToken(),
        email: 'leyla@example.com',
        companyName: 'NovaTech',
        jobRole: 'Product Manager',
        checkedIn: true,
        checkedInAt: new Date(),
      },
      {
        id: 'demo-reg-2',
        eventId: 'demo-event-tech-summit',
        userId: 'demo-user-orxan',
        registrationType: 'participant',
        status: 'approved',
        ticketCode: 'TEMAS-TECH-1002',
        qrToken: registrationQrToken(),
        email: 'orxan@example.com',
        companyName: 'CloudGate',
        jobRole: 'Backend Developer',
      },
      {
        id: 'demo-reg-3',
        eventId: 'demo-event-tech-summit',
        userId: 'demo-user-nigar',
        registrationType: 'guest',
        status: 'pending',
        ticketCode: 'TEMAS-TECH-1003',
        qrToken: registrationQrToken(),
        email: 'nigar@example.com',
        companyName: 'PixelCraft',
        jobRole: 'UX Designer',
      },
      {
        id: 'demo-reg-4',
        eventId: 'demo-event-startup-forum',
        userId: 'demo-user-elvin',
        registrationType: 'participant',
        status: 'approved',
        ticketCode: 'TEMAS-START-2001',
        qrToken: registrationQrToken(),
        email: 'elvin@example.com',
        companyName: 'PayFlow',
        jobRole: 'Founder',
      },
      {
        id: 'demo-reg-5',
        eventId: 'demo-event-startup-forum',
        userId: 'demo-user-aydan',
        registrationType: 'guest',
        status: 'approved',
        ticketCode: 'TEMAS-START-2002',
        qrToken: registrationQrToken(),
        email: 'aydan@example.com',
        companyName: 'Freelance',
        jobRole: 'Marketing Specialist',
      },
      {
        id: 'demo-reg-6',
        eventId: 'demo-event-creative',
        userId: 'demo-user-nigar',
        registrationType: 'participant',
        status: 'approved',
        ticketCode: 'TEMAS-CREATIVE-3001',
        qrToken: registrationQrToken(),
        email: 'nigar@example.com',
        companyName: 'PixelCraft',
        jobRole: 'UX Designer',
      },
      {
        id: 'demo-reg-7',
        eventId: 'demo-event-creative',
        userId: 'demo-user-leyla',
        registrationType: 'guest',
        status: 'pending',
        ticketCode: 'TEMAS-CREATIVE-3002',
        qrToken: registrationQrToken(),
        email: 'leyla@example.com',
        companyName: 'NovaTech',
        jobRole: 'Product Manager',
      },
    ],
  })

  await prisma.ticketTier.createMany({
    data: [
      {
        id: 'demo-tier-tech-standard',
        eventId: 'demo-event-tech-summit',
        name: 'Standard',
        price: 49,
        allocation: 650,
        privileges: ['Bütün sessiyalar', 'Sərgi zonası', 'Coffee break'],
      },
      {
        id: 'demo-tier-tech-vip',
        eventId: 'demo-event-tech-summit',
        name: 'VIP',
        price: 129,
        allocation: 200,
        privileges: ['VIP lounge', 'Spikerlərlə görüş', 'Nahar'],
      },
      {
        id: 'demo-tier-forum-free',
        eventId: 'demo-event-startup-forum',
        name: 'Forum Pass',
        price: 0,
        allocation: 420,
        privileges: ['Pitch sessiyaları', 'Networking zonası'],
      },
      {
        id: 'demo-tier-creative',
        eventId: 'demo-event-creative',
        name: 'Expo Pass',
        price: 25,
        allocation: 600,
        privileges: ['Sərgi', 'Workshop-lar'],
      },
    ],
  })

  await prisma.ticketHolder.createMany({
    data: [
      {
        id: 'demo-holder-1',
        eventId: 'demo-event-tech-summit',
        tierId: 'demo-tier-tech-vip',
        name: 'Leyla Məmmədova',
        email: 'leyla@example.com',
        ticketId: 'VIP-2026-001',
        deliveryStatus: 'sent',
      },
      {
        id: 'demo-holder-2',
        eventId: 'demo-event-tech-summit',
        tierId: 'demo-tier-tech-standard',
        name: 'Orxan Əliyev',
        email: 'orxan@example.com',
        ticketId: 'STD-2026-014',
        deliveryStatus: 'sent',
      },
      {
        id: 'demo-holder-3',
        eventId: 'demo-event-startup-forum',
        tierId: 'demo-tier-forum-free',
        name: 'Aydan Rzayeva',
        email: 'aydan@example.com',
        ticketId: 'FORUM-2026-041',
        deliveryStatus: 'pending',
      },
    ],
  })

  await prisma.exhibitionHall.createMany({
    data: [
      {
        id: 'demo-hall-tech-a',
        eventId: 'demo-event-tech-summit',
        name: 'Zal A',
        zone: 'Texnologiya',
        location: '1-ci mərtəbə',
      },
      {
        id: 'demo-hall-tech-b',
        eventId: 'demo-event-tech-summit',
        name: 'Zal B',
        zone: 'Maliyyə & B2B',
        location: '1-ci mərtəbə',
      },
      {
        id: 'demo-hall-forum',
        eventId: 'demo-event-startup-forum',
        name: 'Caspian Ballroom',
        zone: 'Startup',
        location: '2-ci mərtəbə',
      },
    ],
  })

  await prisma.stand.createMany({
    data: [
      {
        id: 'demo-stand-a01',
        eventId: 'demo-event-tech-summit',
        hallId: 'demo-hall-tech-a',
        number: 'A01',
        participantId: 'demo-user-leyla',
        status: 'published',
      },
      {
        id: 'demo-stand-a02',
        eventId: 'demo-event-tech-summit',
        hallId: 'demo-hall-tech-a',
        number: 'A02',
        participantId: 'demo-user-orxan',
        status: 'published',
      },
      {
        id: 'demo-stand-a03',
        eventId: 'demo-event-tech-summit',
        hallId: 'demo-hall-tech-a',
        number: 'A03',
        participantId: 'demo-user-nigar',
        status: 'published',
      },
      {
        id: 'demo-stand-b01',
        eventId: 'demo-event-tech-summit',
        hallId: 'demo-hall-tech-b',
        number: 'B01',
        participantId: 'demo-user-elvin',
        status: 'published',
      },
      {
        id: 'demo-stand-b02',
        eventId: 'demo-event-tech-summit',
        hallId: 'demo-hall-tech-b',
        number: 'B02',
        status: 'empty',
      },
      {
        id: 'demo-stand-f01',
        eventId: 'demo-event-startup-forum',
        hallId: 'demo-hall-forum',
        number: 'F01',
        participantId: 'demo-user-elvin',
        status: 'published',
      },
    ],
  })

  await prisma.personalStand.createMany({
    data: [
      {
        id: 'demo-profile-leyla',
        userId: 'demo-user-leyla',
        standNumber: 'A01',
        hall: 'Zal A',
        location: '1-ci mərtəbə',
        eventName: 'Baku Tech Summit 2026',
        companyName: 'NovaTech',
        category: 'Texnologiya',
        bio: 'AI əsaslı məhsul analitikası və komanda əməkdaşlığı həlləri.',
        products: ['Nova Insights', 'Team Pulse'],
        website: 'https://example.com/novatech',
        email: 'leyla@example.com',
        phone: '+994 50 111 22 33',
      },
      {
        id: 'demo-profile-orxan',
        userId: 'demo-user-orxan',
        standNumber: 'A02',
        hall: 'Zal A',
        location: '1-ci mərtəbə',
        eventName: 'Baku Tech Summit 2026',
        companyName: 'CloudGate',
        category: 'Texnologiya',
        bio: 'Bizneslər üçün təhlükəsiz cloud və DevOps platforması.',
        products: ['CloudGate Platform', 'Managed DevOps'],
        website: 'https://example.com/cloudgate',
        email: 'orxan@example.com',
        phone: '+994 55 222 33 44',
      },
      {
        id: 'demo-profile-nigar',
        userId: 'demo-user-nigar',
        standNumber: 'A03',
        hall: 'Zal A',
        location: '1-ci mərtəbə',
        eventName: 'Baku Tech Summit 2026',
        companyName: 'PixelCraft',
        category: 'Reklam',
        bio: 'Məhsul dizaynı, UX araşdırması və brend sistemləri.',
        products: ['UX Audit', 'Design System'],
        website: 'https://example.com/pixelcraft',
        email: 'nigar@example.com',
        phone: '+994 70 333 44 55',
      },
      {
        id: 'demo-profile-elvin',
        userId: 'demo-user-elvin',
        standNumber: 'B01',
        hall: 'Zal B',
        location: '1-ci mərtəbə',
        eventName: 'Baku Tech Summit 2026',
        companyName: 'PayFlow',
        category: 'Maliyyə & B2B',
        bio: 'Kiçik bizneslər üçün ödəniş və hesablaşma platforması.',
        products: ['PayFlow Checkout', 'Business Wallet'],
        website: 'https://example.com/payflow',
        email: 'elvin@example.com',
        phone: '+994 51 444 55 66',
      },
    ],
  })

  await prisma.supporter.createMany({
    data: [
      {
        id: 'demo-supporter-1',
        companyId: 'demo-company-tech',
        name: 'Murad Kərimov',
        email: 'murad.support@example.com',
        token: 'demo-support-tech-001',
        passwordHash,
        passwordPlain: DEMO_PASSWORD,
        status: 'active',
        lastActiveAt: new Date(),
      },
      {
        id: 'demo-supporter-2',
        companyId: 'demo-company-business',
        name: 'Zəhra İsmayılova',
        email: 'zehra.support@example.com',
        token: 'demo-support-forum-001',
        passwordHash,
        passwordPlain: DEMO_PASSWORD,
        status: 'unused',
      },
    ],
  })

  await prisma.meetingRequest.create({
    data: {
      id: 'demo-meeting-1',
      fromUserId: 'demo-user-leyla',
      toUserId: 'demo-user-elvin',
      company: 'PayFlow',
      standId: 'B01',
      hall: 'Zal B',
      proposedTime: '15:30',
      location: 'their_stand',
      status: 'pending',
    },
  })

  await prisma.notification.createMany({
    data: [
      {
        id: 'demo-notification-1',
        userId: 'demo-user-leyla',
        kind: 'event',
        title: 'Tədbir başlayıb',
        message: 'Baku Tech Summit proqramı və stend zonası artıq aktivdir.',
        eventName: 'Baku Tech Summit 2026',
      },
      {
        id: 'demo-notification-2',
        userId: 'demo-user-elvin',
        kind: 'meeting',
        title: 'Yeni görüş sorğusu',
        message: 'Leyla Məmmədova sizinlə görüşmək istəyir.',
        eventName: 'Baku Tech Summit 2026',
        meetingRequestId: 'demo-meeting-1',
        direction: 'incoming',
      },
      {
        id: 'demo-notification-3',
        userId: 'demo-user-leyla',
        kind: 'meeting',
        title: 'Görüş sorğusu göndərildi',
        message: 'PayFlow komandası ilə görüş sorğunuz göndərildi.',
        eventName: 'Baku Tech Summit 2026',
        meetingRequestId: 'demo-meeting-1',
        direction: 'outgoing',
        read: true,
      },
      {
        id: 'demo-notification-4',
        userId: 'demo-user-nigar',
        kind: 'event',
        title: 'Müraciət gözləmədədir',
        message: 'Təşkilatçı müraciətinizi nəzərdən keçirir.',
        eventName: 'Baku Tech Summit 2026',
      },
    ],
  })

  await prisma.auditLog.createMany({
    data: [
      {
        id: 'demo-audit-1',
        action: 'Demo tədbirlər yaradıldı',
        actor: 'Seed sistemi',
        target: '3 tədbir',
        level: 'Məzmun',
      },
      {
        id: 'demo-audit-2',
        action: 'Təşkilatçı hesabı aktivləşdirildi',
        actor: 'Super Admin',
        target: 'Caspian Event Solutions',
        level: 'Giriş',
      },
      {
        id: 'demo-audit-3',
        action: 'Stend xəritəsi yayımlandı',
        actor: 'Caspian Event Solutions',
        target: 'Baku Tech Summit 2026',
        level: 'Əməliyyat',
      },
    ],
  })

  await prisma.contactMessage.create({
    data: {
      id: 'demo-contact-1',
      name: 'Samir Həsənov',
      email: 'samir@example.com',
      company: 'Green Future',
      message:
        'Növbəti tədbirdə tərəfdaşlıq imkanları haqqında məlumat almaq istəyirik.',
    },
  })
}

async function main() {
  if (process.env.RESET_DATA === 'true') await resetData()

  const username = env.superAdmin.username.toLowerCase()
  const [adminHash, demoHash] = await Promise.all([
    bcrypt.hash(env.superAdmin.password, 10),
    bcrypt.hash(DEMO_PASSWORD, 10),
  ])
  const admin = await prisma.superAdmin.upsert({
    where: { username },
    update: {
      passwordHash: adminHash,
      name: env.superAdmin.name,
      email: env.superAdmin.email,
    },
    create: {
      username,
      passwordHash: adminHash,
      name: env.superAdmin.name,
      email: env.superAdmin.email,
    },
  })
  await prisma.superAdmin.deleteMany({ where: { id: { not: admin.id } } })
  await prisma.platformSettings.upsert({
    where: { id: 'singleton' },
    update: {},
    create: { id: 'singleton' },
  })
  await seedDemoData(demoHash)

  const counts = {
    superAdmins: await prisma.superAdmin.count(),
    companies: await prisma.company.count(),
    users: await prisma.user.count(),
    events: await prisma.event.count(),
    agenda: await prisma.agendaSlot.count(),
    speakers: await prisma.speaker.count(),
    registrations: await prisma.registration.count(),
    ticketTiers: await prisma.ticketTier.count(),
    ticketHolders: await prisma.ticketHolder.count(),
    halls: await prisma.exhibitionHall.count(),
    stands: await prisma.stand.count(),
    personalStands: await prisma.personalStand.count(),
    supporters: await prisma.supporter.count(),
    meetings: await prisma.meetingRequest.count(),
    notifications: await prisma.notification.count(),
    auditLogs: await prisma.auditLog.count(),
    contactMessages: await prisma.contactMessage.count(),
  }
  console.log('Seed complete:', counts)
  console.log(`Super admin login: ${username}`)
  console.log(`Demo user: leyla.mammadova / ${DEMO_PASSWORD}`)
  console.log(`Demo company: caspian.admin / ${DEMO_PASSWORD}`)
  console.log(`Demo supporter: murad.support@example.com / ${DEMO_PASSWORD}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
