# TƏMAS — Tədbir idarəetmə platforması

Tədbirlərin onlayn qeydiyyatı, stend/zal idarəetməsi, bilet ixracı və
networking üçün tam yığın (full-stack) tətbiq.

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Motion
- **Backend:** Node, Express, Prisma, PostgreSQL, JWT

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

Backend işlədikdə Swagger UI: <http://localhost:4000/api/docs>
Xam OpenAPI sənədi: `/api/docs.json`

## Rollar

| Rol                | Marşrut                                           |
| ------------------ | ------------------------------------------------- |
| İstifadəçi         | `/login`, `/register`, `/dashboard`, `/users/:id` |
| Admin (təşkilatçı) | `/company/login`, `/company`                      |
| Dəstəkçi           | `/supporter/login`                                |
| Super Admin        | `/super-admin`                                    |

Yeganə hazır hesab **super admin**-dir və `server/.env` faylındakı
`SUPER_ADMIN_*` dəyərlərindən yaradılır. Təşkilatçı hesablarını super admin,
dəstəkçiləri isə təşkilatçı yaradır.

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
