# TƏMAS — Quraşdırma və Render deploy təlimatı

Bu layihə iki hissədən ibarətdir:

| Hissə          | Yer         | Texnologiya                          |
| -------------- | ----------- | ------------------------------------ |
| Frontend (SPA) | layihə kökü | React 19 + Vite + TypeScript         |
| Backend (API)  | `server/`   | Node + Express + Prisma + MySQL      |

Bütün simulyasiya məlumatları silinib. Tədbirlər, stendlər, biletlər,
iştirakçılar və bildirişlər indi bazadan gəlir.

---

## 1. Rollar və marşrutlar

| Rol                            | Giriş                         | Panel                                     |
| ------------------------------ | ----------------------------- | ----------------------------------------- |
| İstifadəçi (qonaq / iştirakçı) | `/login`, `/register`         | `/dashboard`, ictimai profil `/users/:id` |
| Admin (təşkilatçı şirkət)      | `/company/login`              | `/company`                                |
| Dəstəkçi (qapı/QR)             | `/supporter/login`            | `/supporter/dashboard`                    |
| Super Admin                    | `/super-admin` (giriş ekranı) | `/super-admin`                            |

Hesab yaratma zənciri belədir:

1. **Super admin** seed skripti tərəfindən yaradılır; təqdimat üçün demo hesablar
   və əlaqəli tədbir məlumatları da əlavə olunur.
2. Super admin `/super-admin/companies` bölməsindən **təşkilatçı (admin)**
   hesabları yaradır. Login ID və şifrə ekranda bir dəfə göstərilir.
3. Təşkilatçı öz panelindən **dəstəkçi** hesabları yaradır.
4. **İstifadəçilər** özləri `/register` vasitəsilə qeydiyyatdan keçir.

---

## 2. Lokal işə salma

### 2.1 MySQL

Lokal MySQL qurun və boş baza yaradın:

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS temas;"
```

### 2.2 Backend

```bash
cd server
cp .env.example .env        # DATABASE_URL, JWT_SECRET, JWT_REFRESH_SECRET və SUPER_ADMIN_* dəyərlərini doldurun
npm install
npx prisma db push          # sxemi bazaya tətbiq edir
npm run seed                # super admin və əlaqəli demo məlumatları yaradır
npm run dev                 # http://localhost:4000
```

Bazanı tamamilə təmizləmək (super admin xaric hər şeyi silmək) üçün:

```bash
RESET_DATA=true npm run seed
```

### 2.3 Frontend

```bash
cd ..
cp .env.example .env        # VITE_API_BASE_URL=http://localhost:4000
npm install
npm run dev                 # http://localhost:5173
```

---

## 3. Render deploy

Layihədə hazır `render.yaml` var. Render → **New → Blueprint** seçib reponu
qoşun. Blueprint iki servis yaradır:

- `temas-api` — backend (Node)
- `temas-web` — frontend (statik sayt)

### 3.1 Deploy-dan əvvəl mütləq təyin edin

Render panelində `temas-api` servisində bu dəyərləri özünüz yazın:

- `SUPER_ADMIN_PASSWORD` — güclü şifrə seçin (blueprint-də `sync: false` olaraq
  qeyd olunub, yəni Render onu sizdən soruşacaq).
- `DATABASE_URL` — ayrıca əlçatan MySQL serverinin connection string-i
  (`mysql://USER:PASSWORD@HOST:3306/temas`). `localhost` Render daxilində sizin
  lokal kompüterinizi göstərmir.

İstəsəniz `SUPER_ADMIN_USERNAME` dəyərini də dəyişin (default: `superadmin`).

Qalan dəyişənlər avtomatik doldurulur:

- `JWT_SECRET` — Render təsadüfi yaradır
- `JWT_REFRESH_SECRET` — access token secret-indən ayrı, Render tərəfindən yaradılır
- `CORS_ORIGIN` — frontend servisinin ünvanından
- `VITE_API_BASE_URL` — backend servisinin ünvanından

### 3.2 Build zamanı nə baş verir

`temas-api` build əmri:

```
npm install && npm run build && npx prisma db push --accept-data-loss && npm run seed:prod
```

Yəni hər deploy-da sxem bazaya tətbiq olunur, super admin yenilənir və demo
məlumatları təzələnir. Seed skripti real istifadəçi məlumatlarını silmir; yalnız
`demo-` prefiksli öz qeydlərini yenidən qurur (`RESET_DATA=true` isə bütün
qeyri-super-admin məlumatlarını silir).

### 3.3 Deploy-dan sonra

1. `https://temas-api.onrender.com/api/health` ünvanını yoxlayın — `{"status":"ok"}`
   qaytarmalıdır.
2. `https://temas-web.onrender.com/super-admin` ünvanına gedin və seed-də
   təyin etdiyiniz məlumatlarla daxil olun.
3. İlk təşkilatçı hesabını yaradın.

> **Qeyd (Render free plan):** pulsuz web servis 15 dəqiqə passivlikdən sonra
> yuxuya gedir (ilk sorğu
> ~30 saniyə gecikir). Real istifadə üçün ödənişli plana keçin.

---

## 4. Alternativ: tək servis kimi deploy

İstəsəniz frontend və backend-i eyni servisdə saxlaya bilərsiniz. Backend
`dist/` qovluğunu tapdıqda onu avtomatik statik olaraq verir:

```bash
npm run build                       # kökdə → dist/
cd server && npm run build && npm start
```

Bu halda frontend-də `VITE_API_BASE_URL` boş qalmalıdır (eyni origin).
Fərqli yerdədirsə, `CLIENT_DIST` dəyişəni ilə yolu göstərin.

---

## 5. Swagger / API sənədləri

Backend işə düşdükdən sonra interaktiv sənədlər bu ünvanlardadır:

| Ünvan            | Təyinat                                               |
| ---------------- | ----------------------------------------------------- |
| `/api/docs`      | Swagger UI (brauzerdə açılır, sorğu göndərmək olar)   |
| `/api/docs.json` | Xam OpenAPI 3.0 sənədi (Postman/Insomnia idxalı üçün) |

Lokal: <http://localhost:4000/api/docs>
Render: `https://temas-api.onrender.com/api/docs`

**Qorunan endpointləri Swagger-dən sınamaq:**

1. `POST /api/auth/super-admin/login` (və ya digər login) endpointini açın →
   **Try it out** → məlumatları yazıb **Execute**.
2. Cavabdakı `token` dəyərini kopyalayın.
3. Yuxarıdakı yaşıl **Authorize** düyməsinə basıb tokeni yapışdırın.
4. Bundan sonra bütün sorğular avtomatik `Authorization: Bearer <token>`
   başlığı ilə gedir.

Sənəd `server/src/openapi.ts` faylında saxlanılır — yeni endpoint əlavə
etdikdə oranı da yeniləyin.

## 6. API xülasəsi

| Metod      | Yol                                                                                | Təyinat                           |
| ---------- | ---------------------------------------------------------------------------------- | --------------------------------- |
| POST       | `/api/auth/register`                                                               | İstifadəçi qeydiyyatı             |
| POST       | `/api/auth/login`                                                                  | İstifadəçi girişi                 |
| POST       | `/api/auth/company/login`                                                          | Təşkilatçı girişi                 |
| POST       | `/api/auth/supporter/login`                                                        | Dəstəkçi girişi                   |
| POST       | `/api/auth/super-admin/login`                                                      | Super admin girişi                |
| GET        | `/api/auth/me`                                                                     | Cari sessiya                      |
| GET        | `/api/events`, `/api/events/:id`                                                   | İctimai tədbir kataloqu           |
| GET        | `/api/events/:id/stands`                                                           | Tədbirin yayımlanmış stendləri    |
| GET        | `/api/users/:id`                                                                   | İctimai iştirakçı profili         |
| GET/POST   | `/api/me/registrations`                                                            | Öz qeydiyyatları                  |
| GET/POST   | `/api/me/notifications`                                                            | Bildirişlər                       |
| POST/PATCH | `/api/me/meetings`                                                                 | Görüş sorğuları                   |
| GET/PUT    | `/api/me/stand`                                                                    | Şəxsi stend profili               |
| GET        | `/api/company/overview`                                                            | Təşkilatçı panelinin bütün datası |
| CRUD       | `/api/company/events`                                                              | Tədbir idarəetməsi                |
| PATCH      | `/api/company/applications/:id`                                                    | Müraciət təsdiqi/rəddi            |
| POST       | `/api/company/check-in`                                                            | QR / əl ilə check-in              |
| CRUD       | `/api/company/{supporters,ticket-tiers,ticket-holders,halls,stands}`               | Əməliyyat resursları              |
| CRUD       | `/api/super-admin/companies`                                                       | Təşkilatçı hesabları              |
| PUT        | `/api/super-admin/companies/:id/permissions`                                       | İcazə və komissiya                |
| GET        | `/api/super-admin/{events,users,tickets,stands,supporters,financials,stats,audit}` | Platforma nəzarəti                |

Bütün qorunan endpointlər `Authorization: Bearer <token>` başlığı tələb edir.

---

## 7. Backend arxitekturası

API qatlara bölünüb; hər qatın bir məsuliyyəti var:

| Qat        | Qovluq             | Məsuliyyət                                    |
| ---------- | ------------------ | --------------------------------------------- |
| Route      | `src/routes/`      | Yalnız HTTP metodu + yol + middleware         |
| Controller | `src/controllers/` | `req`/`res`, validasiya çağırışı, status kodu |
| Service    | `src/services/`    | Biznes qaydaları, icazə yoxlaması, Prisma     |
| Validator  | `src/validators/`  | Zod sxemləri (giriş məlumatı)                 |
| DTO        | `src/dto/`         | Baza modelini API cavabına çevirmə            |
| Middleware | `src/middlewares/` | auth, xəta, validasiya                        |

Qaydalar:

- Controller birbaşa `prisma` çağırmır — yalnız service-ə müraciət edir.
- Service `req`/`res` görmür, ona görə test etmək və təkrar istifadə asandır.
- Bütün xətalar `HttpError` kimi atılır və `error.middleware.ts` onları
  vahid JSON formatına çevirir.
- `app.ts` tətbiqi yığır, `server.ts` isə onu dinləməyə qoyur — beləliklə
  tətbiqi port açmadan test etmək mümkündür.

## 8. Təhlükəsizlik qeydləri

- Şifrələr bcrypt ilə hash olunur; JWT 7 gün etibarlıdır.
- Təşkilatçı icazələri (maksimum tədbir sayı, ödənişli bilet hüququ, stend
  limiti, komissiya) **serverdə** yoxlanılır — brauzerdən keçmək mümkün deyil.
- Dayandırılmış (`suspended`) şirkət hesabları API-yə giriş edə bilmir.
- Dəstəkçi tokeni yalnız check-in endpointinə icazə verir, redaktə edə bilməz.
- `Company.passwordPlain` və `Supporter.passwordPlain` sahələri yalnız ona görə
  saxlanılır ki, super admin/təşkilatçı yeni yaradılmış hesabın məlumatlarını
  bir dəfə köçürə bilsin. **Produksiyada bunu silib əvəzinə e-poçtla birdəfəlik
  link göndərmək daha təhlükəsizdir.**
