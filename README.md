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
- `PAYMENT_WEBHOOK_SECRET` — FastAPI → Express webhook imza yoxlaması üçün
  `HMAC-SHA256` məxfiliyi (istifadə olunur).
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

### Real Epoint checkout (ödənişli qeydiyyat)

Demo ödəniş mexanizmi (`demo_payment_approved` / `demo_payment_declined`)
çıxarılıb. `POST /api/me/registrations` indi ödənişli biletlər üçün real
FastAPI/Epoint axınını işlədir:

1. Express bütün biznes yoxlamalarını (tədbir varlığı, bilet növü aidliyi,
   tutum, duplicate, real qiymət) mövcud transaction-da aparır və qeydiyyatı
   yaradır; `ticketCode` / `qrToken` dəyişmir.
2. **Pulsuz bilet** → `paymentStatus = not_required`, `paymentUrl = null`;
   FastAPI **çağrılmır**, köhnə davranış qorunur.
3. **Ödənişli bilet** → `paymentStatus = pending`, `paidAmount = 0`
   (placeholder). `paid` bu mərhələdə heç vaxt təyin olunmur.
4. Transaction commit olunur (MySQL transaction xarici HTTP sorğusunu heç vaxt
   bükmür), sonra FastAPI-yə `createPayment` çağrılır.
5. `X-Idempotency-Key` = **Registration id** (hər retry eyni açarı işlədir).
6. FastAPI cavabındakı `order_id` və `payment_url` Registration-a yazılır.
7. Cavab `paymentStatus`, `paymentOrderId`, `paymentUrl` ilə qayıdır; frontend
   istifadəçini Epoint-ə yönləndirir.

Order yaradılması ödənişin təsdiqi **deyil** — `paid` yalnız FastAPI
status/webhook/reconciliation-u vasitəsilə təyin edilir (`PaymentStatusService`
məbləği də oradan sinxronlaşdırır). Xam kart məlumatları API-yə göndərilmir.

**FastAPI-yə göndərilən sahələr:**

| Sahə | Dəyər |
| --- | --- |
| `external_event_id` | `Event.id` |
| `external_ticket_id` | `TicketTier.id` |
| `event_name` / `ticket_name` | Express kataloq snapshot-ları |
| `unit_price` | DB-dəki həlledici `TicketTier.price` (klientdən deyil) |
| `currency` | `AZN` |
| `quantity` | `1` |
| `customer_name` | autentifikasiya olunmuş istifadəçinin adı |
| `customer_email` | qeydiyyat emaili |
| `customer_reference` | `Registration.id` |

**Ödəniş xidməti uğursuzluq davranışı:** FastAPI ödəniş yarada bilmirsə
(timeout/şəbəkə/config/422/502 və ya `payment_url` boşdursa):

- yeni yaradılmış `pending` qeydiyyat və onun `ticketHolder`/bildirişi
  best-effort silinir — istifadəçi ödənilə bilməyən "normal görünüşlü"
  qeydiyyatla qalmır;
- `503` (server-side, təkrarlana bilən) xəta qaytarılır;
- `paymentStatus = failed` heç vaxt təyin **olunmur** — `failed` ödənişin
  özünün müvəffəqiyyətsizliyidir, "backendlər FastAPI-yə çata bilmədi"
  mənasına gəlmir;
- FastAPI stack trace-ləri, API açarları və ya Epoint hesab məlumatları
  xaricə sızmır.

**İdempotency:** eyni Registration id eyni `X-Idempotency-Key` olaraq yenidən
istifadə olunur. FastAPI eyni açar üçün mövcud orderi qaytarırsa, o order bu
Registration-a aid kimi saxlanılır və təkrar Epoint sessiyası yaradılmır.

### PaymentStatusService (ödəniş vəziyyəti sinxronizasiyası)

`server/src/services/payment-status.service.ts` — FastAPI ödəniş vəziyyətini
Express `Registration` obyektinə sinxronizasiya edir:

- `refreshPaymentStatus(registrationId)` — Registration-ı yükləyir,
  `paymentOrderId` yoxdursa (pulsuz/keçmiş demo-paid) FastAPI-yə **zəng
  etmədən** dəyişməz qaytarır (`notApplicable`); varsa
  `paymentServiceClient.getOrderStatus(orderId)` ilə sorğu edir və nəticəni
  tətbiq edir.
- `applyPaymentStatus(registrationId, incoming)` — **yalnız bir paylaşılan
  transition funksiyası**. Həm polling, həm də webhook buradan keçir ki, iki
  yol heç vaxt fərqli qaydalar işlədə bilməsin.
- `mapProviderStatus(status)` — FastAPI statuslarını Express enum-a çevirir:
  `PAID → paid`, `FAILED → failed`, `REFUNDED → refunded`, `PENDING → pending`.
- `isAllowedTransition(current, target)` — icazəli keçidləri yoxlayır.

Xam FastAPI cavabı Express biznes modeli kimi açılmır — yalnız xəritələnmiş
vəziyyət qaytarılır.

**İcazəli ödəniş vəziyyəti keçidləri:**

| Cari        | İcazəli hədəflər       |
| ----------- | ---------------------- |
| `not_required` | `pending`           |
| `pending`   | `pending` · `paid` · `failed` · `refunded` |
| `paid`      | `paid` · `refunded`    |
| `failed`    | `failed` · `paid`      |
| `refunded`  | `refunded` (terminal)  |

**Kritik qayda:** ödənilmiş (`paid`) Registration heç vaxt `pending` və ya
`failed` vəziyyətinə endirilmir. Köhnə/stale provider cavabı məlum uğurlu
ödənişi üstün yazmır — daha güclü yeni vəziyyət qorunur. `refunded` terminaldır.

**`paidAt`:** yalnız `pending/failed → paid` keçidində təyin edilir; artıq
`paid` olan qeyddə mövcud `paidAt` qorunur. **`paidAmount`:** `paid` olarkən
FastAPI-nin həlledici məbləği (`amount`) ilə yenilənir. Məbləğ `Number(...)`
ilə təhlükəsiz çevrilir — sətir birləşməsi/floating-point səhvləri
qarşısı alınır.

**Konkurrens:** updateMany optimistik şərti yeniləmədir
(`where: { id, paymentStatus: current }`). İki paralel zəng eyni son vəziyyətə
(güclü/ən son icazəli vəziyyətə) qovuşur.

### FastAPI → Express webhook

- **Endpoint:** `POST /api/payments/webhook`
- **Auth:** yalnız HMAC imzası. `Authorization: Bearer`/JWT **istifadə
  olunmur** — bu server-to-server endpointdir.
- **İmza başlığı:** `X-Payment-Webhook-Signature: <64 xarakterlik hex>`
- **Alqoritm:** `HMAC-SHA256(PAYMENT_WEBHOOK_SECRET, xam request body)`
  - İmza **xam baytlar** üzərində hesablanır (`express.raw` vasitəsilə) —
    yenidən serializasiya edilmiş JSON üzərində deyil.
  - `req.body` Buffer olaraq alınır; route `/api/payments/webhook`
    app-level `express.json()`-dan **əvvəl** mount olunur, digər marşrutlar
    dəyişmir.
  - Müqayisə `crypto.timingSafeEqual` ilə aparılır; malformed imza xaricə
    atılmır, sadəcə `401` qaytarılır.
- **Xəta davranışları:**
  - Əskik/yanlış/malformed imza → `401 Unauthorized` (nə State transition,
    nə də başqa emal).
  - `PAYMENT_WEBHOOK_SECRET` konfiqurasiya olunmayıbsa → `500`; unsigned
    webhooklar qəbul **olunmur**.
  - Malformed JSON → `400`; keçərsiz payload (Zod) → `400`.
  - Bilinməyən `order_id` → `200 { unknownOrder: true }` — Registration
    **yaradılmır** (FastAPI TƏMAS qeydlərinin sahibi deyil).

**Webhook payload kontraktı:**

```json
{
  "event_id": "unique-event-id",
  "event_type": "payment.status_changed",
  "order_id": "fastapi-order-id",
  "payment_id": "fastapi-payment-id",
  "status": "PAID",
  "amount": "50.00",
  "provider_transaction_id": "..."
}
```

- `status` — FastAPI `PaymentStatus` enum dəyəridir (`PENDING` / `PAID` /
  `FAILED` / `REFUNDED`); Express üçün eyni `mapProviderStatus` qaydası
  işləyir.
- `event_id` — unikal idempotency açarı.

**Webhook idempotency:** `PaymentWebhookEvent` cədvəli hər `event_id`-ni
yalnız bir dəfə "sahiblənir" (`eventId UNIQUE`). Eyni `event_id` təkrar
göndərilsə `200 { duplicate: true }` qaytarılır və **heç bir** təkrar
state transition baş vermir. Açardan istifadə: `order_id` →
`Registration.paymentOrderId` ilə tapılır.

**Business axını:** `route (xam body + imza yoxlaması) → controller (Zod
validasiyası) → PaymentWebhookService → PaymentStatusService.applyPaymentStatus → Registration`.

**Polling vs webhook:** hər iki mexanizm eyni `applyPaymentStatus` funksiyasını
işlədir, ona görə stale/ardıcıllıq pozulmuş hadisələr (məs. `paid`-dan sonra
`FAILED`) heç vaxt qiyməti endirə bilməz.

### Frontend Epoint axını və nəticə səhifəsi

Frontend yalnız Express ilə əlaqə saxlayır — FastAPI-yə **birbaşa** giriş yoxdur:

```text
Frontend ──► POST /api/me/registrations ──► Express ──► FastAPI ──► Epoint
Frontend ◄── paymentUrl ◄────────────────── Express
Frontend ──► GET /api/me/registrations/:id/payment-status (polling) ──► Express
```

**Ödənişli qeydiyyat:** istifadəçi qeydiyyatı tamamlayanda cavabdakı
`paymentUrl` dəyərinə `window.location.assign` ilə yönləndirilir (URL backend
tərəfindən verilir, heç vaxt ön yüzdə qurulmur). `paymentUrl` yoxdursa bu
xəta kimi göstərilir — uğur kimi qəbul edilmir. **Pulsuz qeydiyyat** heç bir
yönləndirmə etmir və əvvəlki kimi təsdiq ekranına davam edir.

**Nəticə səhifəsi** `GET /payment-result` (və legacy uyğunluq üçün
`/dashboard/payment/result`): `order_id` (və ya `order`) parametri yalnız
qeydiyyatı **tapmaq** üçün istifadə olunur. URL-dəki `status` parametri heç
vaxt etibarlı hesab **olunmur** — həlledici vəziyyət həmişə backend-dən oxunur.

**Polling:** səhifə Express `payment-status` endpoint-inə ~2 saniyəlik interval
ilə sorğu edir; maksimum ~60 saniyə. `paid` / `failed` / `refunded` terminal
vəziyyətlərində polling **dərhal** dayanır. `pending` zamanı davam edir; ~60
saniyə sonra hələ də `pending`-dədirsə "Payment status is still being
confirmed. You can check your registration later." mesajı göstərilir — `failed`
kimi **göstərilmir**. Polling zamanı timeout/şəbəkə xətası da `failed` hesab
edilmir.

**Nəticə ekranları:** qonaq ödənişli → uğur + QR/bilet; iştirakçı ödənişli →
"Payment succeeded, but the registration still needs organizer approval."
(QR təsdiqdən əvvəl göstərilmir); `failed` → uğursuzluq; `refunded` →
geriyə qaytarılmış; `not_required` → "Bu qeydiyyat üçün ödəniş tələb
olunmur." (pulsuz qeydiyyatlar üçün).

**`GET /api/me/registrations/:id/payment-status`** — mövcud istifadəçinin
qeydiyyatının həlledici ödəniş vəziyyətini qaytarır. `PaymentStatusService`
vasitəsilə FastAPI-dən oxuyub sinxronlaşdırır; `registrationId`,
`registrationStatus`, `registrationType`, `paymentStatus`, `paidAmount`,
`paymentOrderId`, `paidAt`, `updated`, `notApplicable` qaytarır. Qeydiyyat
mövcud istifadəçiyə aid deyilsə və ya tapılmırsa → `404`; ödəniş xidməti
əlçatmazdırsa → retryable `503` (`paid`/`failed` heç vaxt yanlış təyin
edilmir). Polling üçün təhlükəsizdir.

### Ödənişli qeydiyyatın həyat dövrü (təsdiq / legv / refund)

Ödəniş uğurlu olduqda ödəniş (`paid`) və qeydiyyat vəziyyəti ayrı-ayrılıqda
idarə olunur:

```text
Paid participant:
  payment (paid) → pending approval → organizer approved → QR/ticket active

Paid guest:
  payment (paid) → automatically approved → QR/ticket active
```

- **İştirakçı + ödənişli:** ödəniş uğurlu olsa belə qeydiyyat `pending`
  qalır; təşkilatçı təsdiqlədikdə `approved` olur və QR/bilet aktivləşir.
  Ödənişin uğuru **iştirakçını avtomatik təsdiqləmir**.
- **Qonaq + ödənişli:** qəbul edilmiş qayda olaraq ödənişdən sonra qeydiyyat
  birbaşa `approved` olur və QR göstərilir.

**Ödənişli iştirakçının rədd edilməsi:**

```text
Organizer declines paid registration
  → registration stays preserved, paymentStatus stays paid (NOT refunded)
  → manual refund in Epoint merchant panel
  → Epoint reports returned/refunded → FastAPI REFUNDED → webhook
  → Express paymentStatus = refunded
```

Rədd edilmiş ödənişli qeydiyyat **silinmir** və dərhal `refunded` işarələnmir —
ödəniş Epoint panelindən əl ilə geri qaytarılana qədər `paid` qalır və audit
üçün qorunur. Final `paid → refunded` keçidi Step 4-ün paylaşılan
`applyPaymentStatus` mühərriki ilə aparılır (duplikasiya yoxdur).

**Qeydiyyatın ləğvi (DELETE `/api/me/registrations/:id`):**

- `not_required` / `pending` / `failed` → mövcud davranış: qeydiyyat silinir,
  refund yoxdur.
- `paid` → qeydiyyat **silinmir**; `declined` vəziyyətinə keçir, ödəniş
  `paid` qalır (manual refund gözlənilir).
- `refunded` → yenidən refund cəhdi **olunmur**; qeyd qorunur.

**Refundlar MVP-də avtomatik deyil** — Epoint merchant panelindən əl ilə
aparılır; API-dən avtomatik refund endpoint-i yoxdur.

**Ticket/QR görünürlüyü:** `failed` və ya `refunded` ödənişli qeydiyyat üçün
aktiv bilet/QR heç vaxt göstərilmir (`ticketActive = false`) və QR scanner
(check-in) bu tokenləri qəbul etmir. `pending` ödəniş də giriş üçün hələ
keçərli deyil.

**Refunddan sonra yenidən qeydiyyat (MVP məhdudiyyəti):** `declined` +
`refunded` qeydiyyat audit üçün qorunur və `(eventId, userId)` unikal
məhdudiyyəti bu sətri eyni tədbir üçün yenidən qeydiyyata mane olur. Refund
tamamlana bilməsi üçün qeydin silinməsi məqsədəuyğun deyil (audit itər), bu
səbəbdən **MVP-də eyni tədbirə təkrar qeydiyyat dəstəklənmir** — qeydiyyat
sistemi yenidən dizayn edilmədən bu məhdudiyyət sənədləşdirilir.

**Növbəti addımlar (bu addımda yoxdur):** FastAPI → Express webhook sender,
ölünmüş/abandoned ödənişin təmizlənməsi, ödəniş retry API, refunddan sonra
yenidən qeydiyyat.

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
