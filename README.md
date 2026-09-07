# TƏMAS — Tədbir idarəetmə platforması

Tədbirlərin onlayn qeydiyyatı, stend/zal idarəetməsi, bilet ixracı və
networking üçün tam yığın (full-stack) tətbiq.

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Motion
- **Backend:** Node, Express, Prisma, MySQL, JWT

## Sürətli başlanğıc

```bash
# Backend
cd server && cp .env.example .env && npm install
npx prisma db push && npm run seed && npm run dev

# Frontend (ayrı terminal)
cp .env.example .env && npm install && npm run dev
```

Ətraflı quraşdırma, rollar və Render deploy təlimatı üçün
[`DEPLOYMENT.md`](./DEPLOYMENT.md) faylına baxın.

## API sənədləri

Swagger-i açmaq üçün backend-i ayrıca terminalda başladın:

```bash
cd server
npm run dev
```

Sonra brauzerdə bu ünvana keçin:

- Swagger UI: <http://localhost:4000/api/docs>
- Xam OpenAPI sənədi: <http://localhost:4000/api/docs.json>

`PORT` mühit dəyişəni fərqli port təyin edirsə, URL-də `4000` əvəzinə həmin
portdan istifadə edin.

## Rollar

| Rol                | Marşrut                                           |
| ------------------ | ------------------------------------------------- |
| İstifadəçi         | `/login`, `/register`, `/dashboard`, `/users/:id` |
| Admin (təşkilatçı) | `/company/login`, `/company`                      |
| Dəstəkçi           | `/supporter/login`                                |
| Super Admin        | `/super-admin`                                    |

### Super Admin giriş məlumatları

Lokal mühitdə `npm run seed` əmrindən sonra standart giriş məlumatları:

- URL: <http://localhost:5173/super-admin>
- İstifadəçi adı: `superadmin`
- Şifrə: `ChangeMe#2026`

Bu dəyərlər backend-in `.env` faylındakı `SUPER_ADMIN_USERNAME` və
`SUPER_ADMIN_PASSWORD` dəyişənləri ilə əvəz edilə bilər. Production mühitində
standart şifrədən istifadə etməyin.

Seed super-adminlə yanaşı saytın boş açılmaması üçün əlaqəli demo tədbirlər,
istifadəçilər, şirkətlər, biletlər və stendlər yaradır. Demo girişlər seed əmri
bitdikdən sonra terminalda göstərilir.

### Şirkət demo giriş məlumatları

`npm run seed` əmrindən sonra şirkət panelinə aşağıdakı demo hesablarla daxil
olmaq mümkündür:

- URL: <http://localhost:5173/company/login>
- Caspian Event Solutions — istifadəçi adı: `caspian.admin`, şifrə: `Demo123!`
- Baku Business Hub — istifadəçi adı: `business.admin`, şifrə: `Demo123!`

Bu hesablar yalnız lokal/demo mühit üçündür. Production mühitində demo şifrədən
istifadə etməyin.

## Frontend əmrləri

```bash
npm run dev          # inkişaf serveri
npm run build        # tip yoxlaması + produksiya build
npm run lint         # ESLint + Oxlint
npm run format       # Prettier
npm run check        # bütün yoxlamalar
```

## Backend əmrləri

```bash
cd server
npm run dev          # tsx watch
npm run build        # prisma generate + tsc
npm start            # produksiya
npm run seed         # super admin hesabını yaradır
npx prisma db push   # sxemi bazaya tətbiq edir
npx prisma studio    # baza brauzeri
```

`RESET_DATA=true npm run seed` — super admin xaric bütün məlumatları silir.

## Ödəniş inteqrasiyası (Epoint / FastAPI)

Express `PaymentServiceClient` vasitəsilə ayrıca **FastAPI** mikroservisi ilə HTTP
üçün əlaqə saxlayır (`server/src/services/payment-client.service.ts`):

```text
Express (main backend)  ──HTTP──▶  FastAPI payment service  ──▶  Epoint
```

- `PAYMENT_SERVICE_URL` — FastAPI-nin base URL (default `http://localhost:8000`).
- `PAYMENT_SERVICE_API_KEY` — servislərarası auth (`Authorization: Bearer <key>`).
- `PAYMENT_WEBHOOK_SECRET` — gələcək webhook imza yoxlaması üçün (hələ istifadə olunmur).
- `PAYMENT_POLL_INTERVAL_MS` / `PAYMENT_POLL_TIMEOUT_MS` — gələcək polling üçün.

Mövcud əməliyyatlar:

| Metod | HTTP | İstifadə |
| --- | --- | --- |
| `createPayment(input, idempotencyKey)` | `POST /api/payments` | Epoint ödəniş sessiyası yaradır; `X-Idempotency-Key` = Registration id |
| `getOrderStatus(orderId)` | `GET /api/payments/{order_id}/status` | Ödəniş vəziyyətini oxuyur/reconcile edir |

Klient `unit_price` göndərir, **məbləği özü hesablamır** — həlledici məbləğ
(`unit_price × quantity`) FastAPI tərəfində hesablanır. Hər sorğunun timeout-u
var (default 10 saniyə, `AbortController`). Xəta sinifləri: `PaymentServiceError`
əsas sinfindən `ConfigError`, `UnavailableError` (şəbəkə/timeout/5xx/503/401),
`RequestError` (400/422), `NotFoundError` (404), `ProviderError` (Epoint 502).
**FastAPI 502 ödənişin FAILED olması demək deyil.**

Bu klient hələ registration axınına qoşulmayıb — yalnız kommunikasiya qatıdır.

## Struktur

```text
src/                  Frontend
├── services/api.ts   Tipli API klienti (bütün endpointlər)
├── context/          Auth + portal provider-ləri (hamısı API əsaslı)
├── data/             Yalnız tip tərifləri (mock data silinib)
├── components/       UI komponentləri
└── pages/            Marşrut səhifələri

server/src/           Backend — qatlı REST API
├── server.ts         Bootstrap (listen, graceful shutdown)
├── app.ts            Express tətbiqinin yığılması
├── config/           Mühit dəyişənləri
├── lib/              Prisma klienti, HttpError, asyncHandler
├── middlewares/      auth, error, validate
├── routes/           Yalnız yol + middleware təyinatı
├── controllers/      req/res idarəsi, validasiya çağırışı
├── services/         Biznes məntiqi + baza əməliyyatları
├── validators/       Zod sxemləri
├── dto/              Baza modeli → API cavabı çevirmələri
└── docs/openapi.ts   Swagger sənədi
```

Sorğu axını: `route → middleware → controller → service → prisma`,
cavab isə `service → dto → controller`.
