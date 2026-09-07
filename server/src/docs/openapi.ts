/**
 * OpenAPI 3.0 description of the TƏMAS API.
 *
 * Served as JSON at /api/docs.json and rendered by Swagger UI at /api/docs.
 */

const bearer = [{ bearerAuth: [] }]

/** Shorthand for a JSON request body. */
function body(schema: Record<string, unknown>, required = true) {
  return {
    required,
    content: { 'application/json': { schema } },
  }
}

/** Shorthand for a JSON response. */
function json(description: string, schema?: Record<string, unknown>) {
  return {
    description,
    ...(schema ? { content: { 'application/json': { schema } } } : {}),
  }
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })
const arrayOf = (name: string) => ({ type: 'array', items: ref(name) })

const pathId = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string' },
}

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'TƏMAS API',
    version: '1.0.0',
    description:
      'Tədbir qeydiyyatı, stend idarəetməsi və bilet əməliyyatları üçün API.\n\n' +
      '**Autentifikasiya:** əvvəlcə uyğun login endpointini çağırın, ' +
      'qaytarılan `token` dəyərini yuxarıdakı **Authorize** düyməsinə yapışdırın.\n\n' +
      'Dörd hesab tipi var: `user`, `company`, `supporter`, `super-admin`.',
  },
  servers: [
    { url: '/', description: 'Cari server' },
    { url: 'http://localhost:4000', description: 'Lokal inkişaf' },
  ],
  tags: [
    { name: 'Health', description: 'Servis vəziyyəti' },
    { name: 'Auth', description: 'Giriş, qeydiyyat və sessiya' },
    { name: 'Public', description: 'Açıq kataloq — token tələb olunmur' },
    { name: 'Me', description: 'İştirakçı kabineti (user tokeni)' },
    {
      name: 'Company',
      description: 'Təşkilatçı paneli (company/supporter tokeni)',
    },
    {
      name: 'Super Admin',
      description: 'Platforma nəzarəti (super-admin tokeni)',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: { type: 'string', example: 'Giriş tələb olunur' },
          details: { type: 'array', items: { type: 'object' } },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          token: { type: 'string', description: 'JWT (default 7 gün)' },
          account: { type: 'object' },
        },
      },
      Credentials: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string', example: 'superadmin' },
          password: { type: 'string', format: 'password' },
        },
      },
      RegisterInput: {
        type: 'object',
        required: [
          'nameSurname',
          'username',
          'password',
          'age',
          'role',
          'bio',
          'linkedin',
        ],
        properties: {
          nameSurname: { type: 'string', minLength: 3 },
          username: {
            type: 'string',
            pattern: '^[a-zA-Z0-9._]{3,24}$',
          },
          password: {
            type: 'string',
            minLength: 8,
            description: 'Ən azı bir hərf və bir rəqəm',
          },
          age: { type: 'integer', minimum: 16, maximum: 100 },
          role: { type: 'string', example: 'Developer' },
          bio: { type: 'string', minLength: 20 },
          company: { type: 'string' },
          location: { type: 'string' },
          linkedin: { type: 'string', format: 'uri' },
          github: { type: 'string' },
          instagram: { type: 'string' },
          facebook: { type: 'string' },
        },
      },
      PublicEvent: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Slug' },
          eventId: { type: 'string' },
          title: { type: 'string' },
          category: { type: 'string' },
          status: { type: 'string', enum: ['active', 'upcoming', 'past'] },
          pricing: { type: 'string', enum: ['free', 'paid'] },
          price: { type: 'number' },
          dateLabel: { type: 'string' },
          timeLabel: { type: 'string' },
          venue: { type: 'string' },
          location: { type: 'string' },
          organizer: { type: 'string' },
          banner: { type: 'string' },
          shortDescription: { type: 'string' },
          description: { type: 'array', items: { type: 'string' } },
          capacity: { type: 'integer' },
          registered: { type: 'integer' },
          agenda: { type: 'array', items: { type: 'object' } },
          speakers: { type: 'array', items: { type: 'object' } },
        },
      },
      CompanyEvent: {
        type: 'object',
        required: ['title', 'date', 'capacity'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string', minLength: 3 },
          subtitle: { type: 'string' },
          date: { type: 'string', example: '2026-05-14' },
          endDate: { type: 'string' },
          startTime: { type: 'string', example: '10:00' },
          endTime: { type: 'string', example: '18:00' },
          venue: { type: 'string' },
          hall: { type: 'string' },
          zone: { type: 'string' },
          price: { type: 'string', example: 'Ödənişsiz' },
          capacity: { type: 'integer', minimum: 1 },
          status: { type: 'string', enum: ['draft', 'scheduled', 'live'] },
          description: { type: 'string' },
          bannerDataUrl: { type: 'string' },
          categories: { type: 'array', items: { type: 'string' } },
          agenda: { type: 'array', items: { type: 'object' } },
          speakers: { type: 'array', items: { type: 'object' } },
          registered: { type: 'integer', readOnly: true },
        },
      },
      Application: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          userId: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string' },
          company: { type: 'string' },
          role: { type: 'string' },
          event: { type: 'string' },
          eventId: { type: 'string' },
          status: {
            type: 'string',
            enum: ['pending', 'approved', 'declined', 'completed'],
          },
          registrationType: { type: 'string', enum: ['guest', 'participant'] },
          paymentStatus: {
            type: 'string',
            enum: ['not_required', 'pending', 'paid', 'failed', 'refunded'],
          },
          ticketId: { type: 'string' },
          checkedIn: { type: 'boolean' },
        },
      },
      MyRegistration: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          eventId: { type: 'string' },
          registrationType: { type: 'string', enum: ['guest', 'participant'] },
          status: { type: 'string' },
          ticketActive: { type: 'boolean' },
          ticketCode: { type: 'string' },
          qrToken: { type: 'string', minLength: 32, maxLength: 64 },
          ticketHolderName: { type: 'string' },
          ticketTypeId: { type: 'string', nullable: true },
          ticketTypeName: { type: 'string' },
          ticketPrice: { type: 'number', minimum: 0 },
          paymentStatus: {
            type: 'string',
            enum: ['not_required', 'pending', 'paid', 'failed', 'refunded'],
          },
          paymentOrderId: { type: 'string', nullable: true },
          paymentUrl: { type: 'string', nullable: true },
          checkedIn: { type: 'boolean' },
          email: { type: 'string', format: 'email' },
        },
      },
      Notification: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          kind: { type: 'string', enum: ['event', 'meeting'] },
          title: { type: 'string' },
          message: { type: 'string' },
          read: { type: 'boolean' },
          createdAt: { type: 'string' },
        },
      },
      PersonalStand: {
        type: 'object',
        properties: {
          standNumber: { type: 'string' },
          hall: { type: 'string' },
          location: { type: 'string' },
          eventName: { type: 'string' },
          companyName: { type: 'string' },
          category: { type: 'string' },
          bio: { type: 'string' },
          products: { type: 'array', items: { type: 'string' } },
          contacts: {
            type: 'object',
            properties: {
              website: { type: 'string' },
              linkedin: { type: 'string' },
              email: { type: 'string' },
              phone: { type: 'string' },
            },
          },
        },
      },
      DirectoryStand: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          standId: { type: 'string' },
          eventId: { type: 'string' },
          company: { type: 'string' },
          category: { type: 'string' },
          hall: { type: 'string' },
          description: { type: 'string' },
          products: { type: 'array', items: { type: 'string' } },
          representative: { type: 'object' },
        },
      },
      UserProfile: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          username: { type: 'string' },
          role: { type: 'string' },
          age: { type: 'integer' },
          company: { type: 'string' },
          location: { type: 'string' },
          bio: { type: 'string' },
          socials: { type: 'object' },
          events: { type: 'array', items: { type: 'object' } },
          activeStand: { type: 'object', nullable: true },
        },
      },
      ManagedCompany: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          contactEmail: { type: 'string' },
          industry: { type: 'string' },
          plan: { type: 'string', enum: ['Free', 'Pro', 'Enterprise'] },
          username: { type: 'string' },
          password: {
            type: 'string',
            description: 'Yalnız yaradıldıqdan/sıfırlandıqdan sonra dolu olur',
          },
          status: { type: 'string', enum: ['active', 'suspended'] },
          permissions: ref('CompanyPermissions'),
        },
      },
      CompanyPermissions: {
        type: 'object',
        required: [
          'allowPaidTickets',
          'maxEventCount',
          'maxStandsPerEvent',
          'allowStandMeetings',
          'allowGuestNetworking',
          'commissionRate',
        ],
        properties: {
          allowPaidTickets: { type: 'boolean' },
          maxEventCount: {
            type: 'integer',
            nullable: true,
            description: 'null = limitsiz',
          },
          maxStandsPerEvent: { type: 'integer' },
          allowStandMeetings: { type: 'boolean' },
          allowGuestNetworking: { type: 'boolean' },
          commissionRate: { type: 'number', minimum: 0, maximum: 100 },
        },
      },
      Supporter: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string' },
          token: { type: 'string' },
          password: { type: 'string' },
          status: { type: 'string', enum: ['active', 'unused'] },
          lastActive: { type: 'string' },
        },
      },
      TicketTier: {
        type: 'object',
        required: ['eventId', 'name', 'price', 'allocation'],
        properties: {
          id: { type: 'string' },
          eventId: { type: 'string' },
          name: { type: 'string' },
          price: { type: 'number', minimum: 0 },
          allocation: { type: 'integer', minimum: 0 },
          privileges: { type: 'array', items: { type: 'string' } },
          active: { type: 'boolean' },
          issued: { type: 'integer', minimum: 0 },
          remaining: { type: 'integer', minimum: 0, nullable: true },
          soldOut: { type: 'boolean' },
        },
      },
      TicketHolder: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          eventId: { type: 'string' },
          tierId: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string' },
          ticketId: { type: 'string' },
          deliveryStatus: { type: 'string', enum: ['pending', 'sent'] },
        },
      },
      Hall: {
        type: 'object',
        required: ['eventId', 'name', 'zone'],
        properties: {
          id: { type: 'string' },
          eventId: { type: 'string' },
          name: { type: 'string' },
          zone: { type: 'string' },
          location: { type: 'string' },
        },
      },
      Stand: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          eventId: { type: 'string' },
          hallId: { type: 'string' },
          number: { type: 'string' },
          participantId: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['empty', 'assigned', 'published'] },
        },
      },
      CompanyProfile: {
        type: 'object',
        required: ['organization', 'email'],
        properties: {
          organization: { type: 'string' },
          legalName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string' },
          website: { type: 'string' },
          address: { type: 'string' },
          description: { type: 'string' },
          logoDataUrl: { type: 'string' },
        },
      },
      AuditEntry: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          action: { type: 'string' },
          actor: { type: 'string' },
          target: { type: 'string' },
          level: { type: 'string' },
          time: { type: 'string' },
        },
      },
      PlatformSettings: {
        type: 'object',
        properties: {
          allowGuestNetworking: { type: 'boolean' },
          modules: {
            type: 'object',
            properties: {
              qrScanner: { type: 'boolean' },
              pdfBuilder: { type: 'boolean' },
              notifications: { type: 'boolean' },
            },
          },
        },
      },
      Ok: {
        type: 'object',
        properties: { ok: { type: 'boolean', example: true } },
      },
    },
    responses: {
      Unauthorized: json('Token yoxdur və ya etibarsızdır', ref('Error')),
      Forbidden: json('İcazə yoxdur', ref('Error')),
      NotFound: json('Tapılmadı', ref('Error')),
      BadRequest: json('Yanlış məlumat', ref('Error')),
    },
  },
  paths: {
    // -----------------------------------------------------------------------
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Servis və baza vəziyyəti',
        security: [],
        responses: {
          200: json('İşləkdir'),
          503: json('Baza əlçatan deyil'),
        },
      },
    },

    // -------------------------------- Auth ---------------------------------
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'İstifadəçi qeydiyyatı',
        security: [],
        requestBody: body(ref('RegisterInput')),
        responses: {
          201: json('Hesab yaradıldı', ref('AuthResponse')),
          400: { $ref: '#/components/responses/BadRequest' },
          409: json('İstifadəçi adı məşğuldur', ref('Error')),
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'İstifadəçi girişi',
        security: [],
        requestBody: body(ref('Credentials')),
        responses: {
          200: json('Uğurlu giriş', ref('AuthResponse')),
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/company/login': {
      post: {
        tags: ['Auth'],
        summary: 'Təşkilatçı (admin) girişi',
        security: [],
        requestBody: body(ref('Credentials')),
        responses: {
          200: json('Uğurlu giriş', ref('AuthResponse')),
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/supporter/login': {
      post: {
        tags: ['Auth'],
        summary: 'Dəstəkçi girişi',
        security: [],
        requestBody: body({
          type: 'object',
          required: ['id', 'password'],
          properties: {
            id: { type: 'string', description: 'Dəstəkçi ID və ya token' },
            password: { type: 'string', format: 'password' },
          },
        }),
        responses: {
          200: json('Uğurlu giriş', ref('AuthResponse')),
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/super-admin/login': {
      post: {
        tags: ['Auth'],
        summary: 'Super admin girişi',
        security: [],
        requestBody: body(ref('Credentials')),
        responses: {
          200: json('Uğurlu giriş', ref('AuthResponse')),
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Cari sessiya məlumatı',
        security: bearer,
        responses: {
          200: json('Hesab'),
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/change-password': {
      post: {
        tags: ['Auth'],
        summary: 'Şifrəni dəyiş (istifadəçi)',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['currentPassword', 'newPassword'],
          properties: {
            currentPassword: { type: 'string' },
            newPassword: { type: 'string', minLength: 8 },
          },
        }),
        responses: {
          200: json('Dəyişdirildi', ref('Ok')),
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },

    // ------------------------------- Public --------------------------------
    '/api/events': {
      get: {
        tags: ['Public'],
        summary: 'Tədbir kataloqu',
        description:
          'Status, tarix və yayım vəziyyətindən asılı olmayaraq bütün tədbirləri qaytarır.',
        security: [],
        responses: { 200: json('Tədbirlər', arrayOf('PublicEvent')) },
      },
    },
    '/api/events/{id}': {
      get: {
        tags: ['Public'],
        summary: 'Tədbir detalları (slug və ya id)',
        description:
          'Mövcud tədbiri statusundan, tarixindən və yayım vəziyyətindən asılı olmayaraq qaytarır.',
        security: [],
        parameters: [pathId],
        responses: {
          200: json('Tədbir', ref('PublicEvent')),
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/events/{id}/ticket-types': {
      get: {
        tags: ['Public'],
        summary: 'Tədbirin aktiv bilet növləri (slug və ya id)',
        security: [],
        parameters: [pathId],
        responses: {
          200: json('Bilet növləri', arrayOf('TicketTier')),
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/events/{id}/stands': {
      get: {
        tags: ['Me'],
        summary: 'Tədbirin yayımlanmış stendləri',
        security: bearer,
        parameters: [pathId],
        responses: {
          200: json('Stendlər', arrayOf('DirectoryStand')),
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/stands': {
      get: {
        tags: ['Me'],
        summary: 'Bütün yayımlanmış stendlər',
        security: bearer,
        parameters: [
          {
            name: 'eventId',
            in: 'query',
            required: false,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: json('Stendlər', arrayOf('DirectoryStand')),
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/users/{id}': {
      get: {
        tags: ['Public'],
        summary: 'İctimai istifadəçi profili (id və ya username)',
        security: [],
        parameters: [pathId],
        responses: {
          200: json('Profil', ref('UserProfile')),
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/settings': {
      get: {
        tags: ['Public'],
        summary: 'Platforma modulları',
        security: [],
        responses: { 200: json('Parametrlər', ref('PlatformSettings')) },
      },
    },
    '/api/contact': {
      post: {
        tags: ['Public'],
        summary: 'Əlaqə mesajı göndər',
        security: [],
        requestBody: body({
          type: 'object',
          required: ['name', 'email', 'message'],
          properties: {
            name: { type: 'string', minLength: 2 },
            email: { type: 'string', format: 'email' },
            company: { type: 'string' },
            message: { type: 'string', minLength: 10 },
          },
        }),
        responses: { 201: json('Qeyd edildi', ref('Ok')) },
      },
    },

    // --------------------------------- Me ----------------------------------
    '/api/me/profile': {
      get: {
        tags: ['Me'],
        summary: 'Öz profilim',
        security: bearer,
        responses: { 200: json('Profil', ref('UserProfile')) },
      },
      put: {
        tags: ['Me'],
        summary: 'Profili yenilə',
        security: bearer,
        requestBody: body(ref('UserProfile')),
        responses: { 200: json('Yeniləndi', ref('UserProfile')) },
      },
    },
    '/api/me/registrations': {
      get: {
        tags: ['Me'],
        summary: 'Qeydiyyatlarım',
        security: bearer,
        responses: { 200: json('Qeydiyyatlar', arrayOf('MyRegistration')) },
      },
      post: {
        tags: ['Me'],
        summary: 'Tədbirə qeydiyyat',
        description:
          'Server bilet növünün tədbirə aidliyini, aktivliyini, tutumunu və real qiymətini yoxlayır. Pulsuz biletlər birbaşa təsdiqlənir; ödənişli biletlər üçün FastAPI vasitəsilə real Epoint ödəniş sessiyası yaradılır və cavabda `paymentUrl` qaytarılır. Ödəniş hələ təsdiqlənməyib — `paymentStatus = pending`. Xam kart məlumatları API-yə göndərilmir.',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['eventId', 'ticketTypeId', 'registrationType', 'email'],
          properties: {
            eventId: { type: 'string' },
            ticketTypeId: { type: 'string' },
            registrationType: {
              type: 'string',
              enum: ['guest', 'participant'],
            },
            email: { type: 'string', format: 'email', maxLength: 191 },
            company: { type: 'string' },
            jobRole: { type: 'string' },
          },
        }),
        responses: {
          201: json('Qeydiyyat yaradıldı', ref('MyRegistration')),
          400: json('Yer qalmayıb', ref('Error')),
          409: json('Artıq qeydiyyatdan keçmisiniz', ref('Error')),
          503: json('Ödəniş xidməti əlçatan deyil', ref('Error')),
        },
      },
    },
    '/api/me/registrations/{id}': {
      delete: {
        tags: ['Me'],
        summary: 'Qeydiyyatı ləğv et',
        security: bearer,
        parameters: [pathId],
        responses: { 200: json('Ləğv edildi', ref('Ok')) },
      },
    },
    '/api/me/registrations/{id}/payment-status': {
      get: {
        tags: ['Me'],
        summary: 'Ödəniş vəziyyəti',
        description:
          'Mövcud istifadəçinin bir qeydiyyatının həlledici ödəniş vəziyyətini qaytarır. FastAPI-dən oxuyub sinxronlaşdırır; təkrarlanan sorğular (polling) üçün təhlükəsizdir. Başqa istifadəçinin qeydiyyatı 404 qaytarır.',
        security: bearer,
        parameters: [pathId],
        responses: {
          200: json('Ödəniş vəziyyəti', {
            type: 'object',
            required: ['registrationId', 'paymentStatus'],
            properties: {
              registrationId: { type: 'string' },
              registrationStatus: {
                type: 'string',
                enum: ['pending', 'approved', 'declined', 'completed'],
              },
              registrationType: {
                type: 'string',
                enum: ['guest', 'participant'],
              },
              paymentStatus: {
                type: 'string',
                enum: ['not_required', 'pending', 'paid', 'failed', 'refunded'],
              },
              paidAmount: { type: 'number', minimum: 0 },
              paymentOrderId: { type: 'string', nullable: true },
              paidAt: { type: 'string', format: 'date-time', nullable: true },
              updated: { type: 'boolean' },
              notApplicable: { type: 'boolean' },
            },
          }),
          404: json('Qeydiyyat tapılmadı', ref('Error')),
          503: json('Ödəniş xidməti əlçatan deyil', ref('Error')),
        },
      },
    },
    '/api/me/events': {
      get: {
        tags: ['Me'],
        summary: 'Qeydiyyatlarım + tədbir detalları',
        security: bearer,
        responses: { 200: json('Siyahı') },
      },
    },
    '/api/me/approved-events': {
      get: {
        tags: ['Me'],
        summary: 'Stend girişinə icazə verilən təsdiqlənmiş tədbirlər',
        security: bearer,
        responses: {
          200: json('Təsdiqlənmiş tədbirlər', arrayOf('PublicEvent')),
        },
      },
    },
    '/api/me/notifications': {
      get: {
        tags: ['Me'],
        summary: 'Bildirişlər',
        security: bearer,
        responses: { 200: json('Bildirişlər', arrayOf('Notification')) },
      },
    },
    '/api/me/notifications/read-all': {
      post: {
        tags: ['Me'],
        summary: 'Hamısını oxunmuş işarələ',
        security: bearer,
        responses: { 200: json('OK', ref('Ok')) },
      },
    },
    '/api/me/meetings': {
      post: {
        tags: ['Me'],
        summary: 'Stend görüşü sorğusu göndər',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['company', 'standId', 'proposedTime', 'location'],
          properties: {
            company: { type: 'string' },
            standId: { type: 'string' },
            hall: { type: 'string' },
            proposedTime: { type: 'string' },
            location: { type: 'string', enum: ['my-stand', 'their-stand'] },
          },
        }),
        responses: { 201: json('Göndərildi', ref('Notification')) },
      },
    },
    '/api/me/meetings/{id}': {
      patch: {
        tags: ['Me'],
        summary: 'Görüş sorğusuna cavab',
        security: bearer,
        parameters: [pathId],
        requestBody: body({
          type: 'object',
          required: ['status'],
          properties: {
            status: { type: 'string', enum: ['accepted', 'declined'] },
          },
        }),
        responses: {
          200: json('Cavablandırıldı', ref('Notification')),
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/me/stand': {
      get: {
        tags: ['Me'],
        summary: 'Şəxsi stend profilim',
        security: bearer,
        responses: { 200: json('Stend', ref('PersonalStand')) },
      },
      put: {
        tags: ['Me'],
        summary: 'Şəxsi stendi yenilə',
        security: bearer,
        requestBody: body(ref('PersonalStand')),
        responses: { 200: json('Yeniləndi', ref('PersonalStand')) },
      },
    },
    '/api/me/directory': {
      get: {
        tags: ['Me'],
        summary: 'İştirakçı kataloqu',
        security: bearer,
        parameters: [
          {
            name: 'eventId',
            in: 'query',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: { 200: json('İştirakçılar', arrayOf('UserProfile')) },
      },
    },

    // ------------------------------- Company -------------------------------
    '/api/company/overview': {
      get: {
        tags: ['Company'],
        summary: 'Panelin bütün datası (tək sorğu)',
        security: bearer,
        responses: {
          200: json('Panel datası'),
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/company/event-options': {
      get: {
        tags: ['Company'],
        summary: 'Cari şirkətin tədbir seçimləri',
        description:
          'Bearer tokenindən müəyyən edilən şirkətə aid tədbirlərin yalnız id və title sahələrini qaytarır.',
        security: bearer,
        responses: {
          200: json('Tədbir seçimləri', {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'title'],
              properties: {
                id: { type: 'string' },
                title: { type: 'string' },
              },
            },
          }),
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/company/events': {
      get: {
        tags: ['Company'],
        summary: 'Tədbirlərim',
        security: bearer,
        responses: { 200: json('Tədbirlər', arrayOf('CompanyEvent')) },
      },
      post: {
        tags: ['Company'],
        summary: 'Tədbir yarat',
        description:
          'Plan limiti və ödənişli bilet icazəsi serverdə yoxlanılır.',
        security: bearer,
        requestBody: body(ref('CompanyEvent')),
        responses: {
          201: json('Yaradıldı', ref('CompanyEvent')),
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/company/events/{id}': {
      get: {
        tags: ['Company'],
        summary: 'Tədbir detalları (draft daxil, slug və ya id)',
        security: bearer,
        parameters: [pathId],
        responses: {
          200: json('Tədbir', ref('CompanyEvent')),
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Company'],
        summary: 'Tədbiri yenilə',
        security: bearer,
        parameters: [pathId],
        requestBody: body(ref('CompanyEvent')),
        responses: {
          200: json('Yeniləndi', ref('CompanyEvent')),
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Company'],
        summary: 'Tədbiri sil',
        security: bearer,
        parameters: [pathId],
        responses: { 200: json('Silindi', ref('Ok')) },
      },
    },
    '/api/company/applications': {
      get: {
        tags: ['Company'],
        summary: 'Müraciətlər',
        security: bearer,
        responses: { 200: json('Müraciətlər', arrayOf('Application')) },
      },
    },
    '/api/company/applications/{id}': {
      patch: {
        tags: ['Company'],
        summary: 'Müraciəti təsdiqlə / rədd et',
        security: bearer,
        parameters: [pathId],
        requestBody: body({
          type: 'object',
          required: ['status'],
          properties: {
            status: { type: 'string', enum: ['approved', 'declined'] },
          },
        }),
        responses: { 200: json('Yeniləndi', ref('Application')) },
      },
    },
    '/api/company/check-in': {
      post: {
        tags: ['Company'],
        summary: 'QR / əl ilə check-in',
        description: 'Dəstəkçi tokeni ilə də çağırıla bilər.',
        security: bearer,
        requestBody: body({
          oneOf: [
            {
              type: 'object',
              required: ['qrToken'],
              properties: {
                qrToken: { type: 'string', minLength: 1, maxLength: 512 },
              },
              additionalProperties: false,
            },
            {
              type: 'object',
              required: ['registrationId'],
              properties: { registrationId: { type: 'string' } },
              additionalProperties: false,
            },
          ],
        }),
        responses: {
          200: json('Nəticə', {
            type: 'object',
            properties: {
              result: {
                type: 'string',
                enum: ['success'],
              },
              attendee: ref('Application'),
            },
          }),
          404: json('QR qeydiyyatı tapılmadı', ref('Error')),
          409: json('İstifadəçi artıq check-in olunub', ref('Error')),
        },
      },
    },
    '/api/company/supporters': {
      get: {
        tags: ['Company'],
        summary: 'Dəstəkçilər',
        security: bearer,
        responses: { 200: json('Dəstəkçilər', arrayOf('Supporter')) },
      },
      post: {
        tags: ['Company'],
        summary: 'Dəstəkçi hesabı yarat',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['name', 'email'],
          properties: {
            name: { type: 'string', minLength: 2 },
            email: { type: 'string', format: 'email' },
          },
        }),
        responses: { 201: json('Yaradıldı', ref('Supporter')) },
      },
    },
    '/api/company/supporters/{id}': {
      delete: {
        tags: ['Company'],
        summary: 'Dəstəkçini sil',
        security: bearer,
        parameters: [pathId],
        responses: { 200: json('Silindi', ref('Ok')) },
      },
    },
    '/api/company/ticket-tiers': {
      post: {
        tags: ['Company'],
        summary: 'Bilet tipi yarat',
        security: bearer,
        requestBody: body(ref('TicketTier')),
        responses: {
          201: json('Yaradıldı', ref('TicketTier')),
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/company/ticket-tiers/{id}': {
      put: {
        tags: ['Company'],
        summary: 'Bilet tipini yenilə',
        security: bearer,
        parameters: [pathId],
        requestBody: body(ref('TicketTier')),
        responses: { 200: json('Yeniləndi', ref('TicketTier')) },
      },
    },
    '/api/company/ticket-holders': {
      post: {
        tags: ['Company'],
        summary: 'Bilet ixrac et',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['eventId', 'tierId', 'name', 'email'],
          properties: {
            eventId: { type: 'string' },
            tierId: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
          },
        }),
        responses: {
          201: json('Yaradıldı', ref('TicketHolder')),
          400: json('Kvota dolub', ref('Error')),
        },
      },
    },
    '/api/company/ticket-holders/{id}/deliver': {
      patch: {
        tags: ['Company'],
        summary: 'Bileti göndərilmiş kimi işarələ',
        security: bearer,
        parameters: [pathId],
        responses: { 200: json('Yeniləndi', ref('TicketHolder')) },
      },
    },
    '/api/company/halls': {
      post: {
        tags: ['Company'],
        summary: 'Zal yarat',
        security: bearer,
        requestBody: body(ref('Hall')),
        responses: { 201: json('Yaradıldı', ref('Hall')) },
      },
    },
    '/api/company/halls/{id}': {
      put: {
        tags: ['Company'],
        summary: 'Zalı yenilə',
        security: bearer,
        parameters: [pathId],
        requestBody: body(ref('Hall')),
        responses: { 200: json('Yeniləndi', ref('Hall')) },
      },
    },
    '/api/company/stands': {
      post: {
        tags: ['Company'],
        summary: 'Stend yarat',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['eventId', 'hallId', 'number'],
          properties: {
            eventId: { type: 'string' },
            hallId: { type: 'string' },
            number: { type: 'string' },
          },
        }),
        responses: {
          201: json('Yaradıldı', ref('Stand')),
          403: json('Stend limiti aşılıb', ref('Error')),
          409: json('Bu nömrə mövcuddur', ref('Error')),
        },
      },
    },
    '/api/company/stands/{id}/assign': {
      patch: {
        tags: ['Company'],
        summary: 'Stendə iştirakçı təyin et',
        security: bearer,
        parameters: [pathId],
        requestBody: body({
          type: 'object',
          required: ['participantId'],
          properties: {
            participantId: {
              type: 'string',
              nullable: true,
              description: 'null = təyinatı ləğv et',
            },
          },
        }),
        responses: { 200: json('Yeniləndi', ref('Stand')) },
      },
    },
    '/api/company/stands/publish': {
      post: {
        tags: ['Company'],
        summary: 'Stend planını yadda saxla və yayımla',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['eventId', 'assignments'],
          properties: {
            eventId: { type: 'string' },
            assignments: {
              type: 'array',
              items: {
                type: 'object',
                required: ['standId', 'participantId'],
                properties: {
                  standId: { type: 'string' },
                  participantId: { type: 'string', nullable: true },
                },
              },
            },
          },
        }),
        responses: {
          200: json('Yayımlandı', {
            type: 'object',
            properties: { published: { type: 'integer' } },
          }),
        },
      },
    },
    '/api/company/participants': {
      get: {
        tags: ['Company'],
        summary: 'Təsdiqlənmiş iştirakçılar (stend təyinatı üçün)',
        security: bearer,
        parameters: [
          {
            name: 'eventId',
            in: 'query',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: { 200: json('İştirakçılar', arrayOf('Application')) },
      },
    },
    '/api/company/profile': {
      put: {
        tags: ['Company'],
        summary: 'Şirkət profilini yenilə',
        security: bearer,
        requestBody: body(ref('CompanyProfile')),
        responses: { 200: json('Yeniləndi', ref('CompanyProfile')) },
      },
    },
    '/api/company/analytics': {
      get: {
        tags: ['Company'],
        summary: 'Analitika və gəlir',
        security: bearer,
        responses: { 200: json('Statistika') },
      },
    },

    // ----------------------------- Super Admin -----------------------------
    '/api/super-admin/companies': {
      get: {
        tags: ['Super Admin'],
        summary: 'Təşkilatçı hesabları',
        security: bearer,
        responses: { 200: json('Şirkətlər', arrayOf('ManagedCompany')) },
      },
      post: {
        tags: ['Super Admin'],
        summary: 'Təşkilatçı hesabı yarat',
        description:
          'Login ID və şifrə verilmədikdə avtomatik yaradılır və cavabda bir dəfə qaytarılır.',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['name', 'contactEmail'],
          properties: {
            name: { type: 'string', minLength: 2 },
            contactEmail: { type: 'string', format: 'email' },
            industry: { type: 'string' },
            logoDataUrl: { type: 'string' },
            plan: { type: 'string', enum: ['Free', 'Pro', 'Enterprise'] },
            username: { type: 'string' },
            password: { type: 'string' },
          },
        }),
        responses: {
          201: json('Yaradıldı', ref('ManagedCompany')),
          409: json('Login ID məşğuldur', ref('Error')),
        },
      },
    },
    '/api/super-admin/companies/{id}': {
      patch: {
        tags: ['Super Admin'],
        summary: 'Şirkət məlumatlarını yenilə',
        security: bearer,
        parameters: [pathId],
        requestBody: body(ref('ManagedCompany')),
        responses: { 200: json('Yeniləndi', ref('ManagedCompany')) },
      },
      delete: {
        tags: ['Super Admin'],
        summary: 'Şirkəti sil',
        security: bearer,
        parameters: [pathId],
        responses: { 200: json('Silindi', ref('Ok')) },
      },
    },
    '/api/super-admin/companies/{id}/reset-password': {
      post: {
        tags: ['Super Admin'],
        summary: 'Şifrəni sıfırla',
        security: bearer,
        parameters: [pathId],
        responses: {
          200: json('Yeni şifrə', {
            type: 'object',
            properties: {
              password: { type: 'string' },
              company: ref('ManagedCompany'),
            },
          }),
        },
      },
    },
    '/api/super-admin/companies/{id}/status': {
      patch: {
        tags: ['Super Admin'],
        summary: 'Hesabı dayandır / aktivləşdir',
        security: bearer,
        parameters: [pathId],
        responses: { 200: json('Yeniləndi', ref('ManagedCompany')) },
      },
    },
    '/api/super-admin/companies/{id}/permissions': {
      put: {
        tags: ['Super Admin'],
        summary: 'İcazə və komissiyanı yenilə',
        security: bearer,
        parameters: [pathId],
        requestBody: body(ref('CompanyPermissions')),
        responses: { 200: json('Yeniləndi', ref('ManagedCompany')) },
      },
    },
    '/api/super-admin/events': {
      get: {
        tags: ['Super Admin'],
        summary: 'Bütün tədbirlər',
        security: bearer,
        responses: { 200: json('Tədbirlər', arrayOf('CompanyEvent')) },
      },
    },
    '/api/super-admin/events/{id}': {
      get: {
        tags: ['Super Admin'],
        summary: 'İstənilən tədbirin detalları (draft daxil, slug və ya id)',
        security: bearer,
        parameters: [pathId],
        responses: {
          200: json('Tədbir', ref('CompanyEvent')),
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/super-admin/participants': {
      get: {
        tags: ['Super Admin'],
        summary: 'Bütün qeydiyyatlar',
        security: bearer,
        responses: { 200: json('Qeydiyyatlar', arrayOf('Application')) },
      },
    },
    '/api/super-admin/users': {
      get: {
        tags: ['Super Admin'],
        summary: 'Bütün istifadəçilər',
        security: bearer,
        responses: { 200: json('İstifadəçilər', arrayOf('UserProfile')) },
      },
    },
    '/api/super-admin/users/{id}': {
      delete: {
        tags: ['Super Admin'],
        summary: 'İstifadəçini sil',
        security: bearer,
        parameters: [pathId],
        responses: { 200: json('Silindi', ref('Ok')) },
      },
    },
    '/api/super-admin/tickets': {
      get: {
        tags: ['Super Admin'],
        summary: 'Bütün biletlər',
        security: bearer,
        responses: { 200: json('Biletlər', arrayOf('TicketHolder')) },
      },
    },
    '/api/super-admin/stands': {
      get: {
        tags: ['Super Admin'],
        summary: 'Bütün stendlər',
        security: bearer,
        responses: { 200: json('Stendlər', arrayOf('Stand')) },
      },
    },
    '/api/super-admin/supporters': {
      get: {
        tags: ['Super Admin'],
        summary: 'Bütün dəstəkçilər',
        security: bearer,
        responses: { 200: json('Dəstəkçilər', arrayOf('Supporter')) },
      },
    },
    '/api/super-admin/financials': {
      get: {
        tags: ['Super Admin'],
        summary: 'Gəlir və komissiya hesabatı',
        security: bearer,
        responses: { 200: json('Maliyyə') },
      },
    },
    '/api/super-admin/stats': {
      get: {
        tags: ['Super Admin'],
        summary: 'Platforma statistikası',
        security: bearer,
        responses: { 200: json('Statistika') },
      },
    },
    '/api/super-admin/audit': {
      get: {
        tags: ['Super Admin'],
        summary: 'Audit jurnalı',
        security: bearer,
        responses: { 200: json('Qeydlər', arrayOf('AuditEntry')) },
      },
      post: {
        tags: ['Super Admin'],
        summary: 'Audit qeydi əlavə et',
        security: bearer,
        requestBody: body({
          type: 'object',
          required: ['action'],
          properties: {
            action: { type: 'string' },
            actor: { type: 'string' },
            target: { type: 'string' },
            level: { type: 'string' },
          },
        }),
        responses: { 201: json('Yaradıldı', ref('AuditEntry')) },
      },
    },
    '/api/super-admin/settings': {
      put: {
        tags: ['Super Admin'],
        summary: 'Platforma modullarını yenilə',
        security: bearer,
        requestBody: body(ref('PlatformSettings')),
        responses: { 200: json('Yeniləndi', ref('PlatformSettings')) },
      },
    },
  },
} as const
