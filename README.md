# TrainSmart — Panduan Latihan Gym & Pencatat Hipertrofi

Monorepo aplikasi web kebugaran berbasis riset hipertrofi (**Next.js** + **Laravel Sanctum** + **Docusaurus**) untuk membantu member menyusun jadwal latihan mingguan, mempelajari teknik gerakan, mencatat beban & RIR (*Reps In Reserve*), berkolaborasi dengan Personal Trainer, dan membaca fakta gym berbasis penelitian.

---

## Arsitektur Monorepo

```text
my-monorepo/
├── frontend/     # Next.js 16 (App Router, React 19, Tailwind CSS v4, @dnd-kit)
├── backend/      # Laravel 13 + Sanctum REST API (PHP 8.3+, MySQL / PostgreSQL)
├── docs/         # Dokumentasi proyek (Docusaurus)
├── package.json  # Turborepo workspace scripts
└── LLM_CONTEXT.md
```

---

## Fitur Utama

1. **Katalog Split Latihan & Anatomi Otot (`/splits`, `/onboarding`)**
   - 18 program split untuk frekuensi 2–6 hari/minggu, dikelompokkan berdasarkan tingkat rekomendasi (`recommended`, `alternative`, `not_recommended`) lengkap dengan pro/kontra dan estimasi frekuensi otot mingguan.
   - Diagram anatomi otot interaktif (depan & belakang) per sesi latihan.
   - *Schedule Builder* 7 hari dengan *drag-and-drop* (`@dnd-kit`), penempatan otomatis (*Gunakan Rekomendasi*), dan peringatan advisori berbasis wilayah otot (*muscle region*).

2. **Eksekusi Latihan Harian & Evaluasi Mingguan (`/training`, `/session/[id]`, `/evaluation`)**
   - Pelacakan set, beban (kg), repetisi, **RIR**, **RPE**, dan catatan latihan.
   - *Reschedule* sesi harian dan *override* jadwal oleh Personal Trainer.
   - Evaluasi mingguan otomatis (tingkat kepatuhan, total volume/tonase, rata-rata RIR, dan saran progres).

3. **Perpustakaan Gerakan & Gerakan Custom (`/exercises`, `/my-exercises`)**
   - 53+ gerakan terkurasi dengan instruksi langkah demi langkah, kesalahan umum, dan galeri gambar.
   - Member & trainer dapat mengajukan gerakan custom (memerlukan ACC Admin sebelum tampil di perpustakaan publik).

4. **Fakta Gym Berbasis Riset (`/facts`, `/facts/[slug]`, `/facts/submit`, `/facts/my`)**
   - Feed artikel riset yang dapat dibaca publik (*guest read-only*), difilter berdasarkan kategori (`training`, `nutrition`, `recovery`, `myth`) dan tingkat bukti (`strong`, `moderate`, `limited`).
   - Kiriman komunitas wajib menyertakan minimal 1 sumber ilmiah (URL/DOI valid), maksimal 3 pengajuan/hari, dan melalui antrean moderasi Admin.
   - Voting (*Membantu / Kurang Tepat*), kritik ilmiah publik (1 per pengguna per fakta), pelaporan konten, dan *auto-flagging* otomatis untuk tinjauan ulang Admin.

5. **Manajemen Peran & Profil (`/profile`, `/trainer`, `/client/trainer`, `/admin`)**
   - 3 peran: **Member (`client`)**, **Personal Trainer (`trainer`)**, dan **Admin (`admin`)**.
   - Halaman `/profile` untuk melihat detail akun, memperbarui kontak/spesialisasi/kata sandi, atau menghapus akun dengan konfirmasi kata sandi.
   - Panel Admin (`/admin`) dengan 4 tab: Pengguna, Perpustakaan Gerakan, Program Split, dan **Moderasi Fakta**.

---

## Prasyarat

- **PHP** `^8.3` & **Composer**
- **Node.js** `>= 20` & **npm**
- **Database:** MySQL lokal (atau PostgreSQL / Neon)

---

## Cara Menjalankan di Lokal

### 1. Setup Backend (`backend/`)

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
```

Sesuaikan koneksi database di `backend/.env`, lalu jalankan migrasi, seeder, dan symbolic link storage:

```bash
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link
php artisan serve
```

Backend API akan berjalan di `http://127.0.0.1:8000`.

### 2. Setup Frontend (`frontend/`)

Dari root monorepo:

```bash
npm install
```

Buat `frontend/.env.local` jika perlu mengarahkan ke URL backend khusus (default: `http://127.0.0.1:8000/api`):

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api
```

Jalankan server development dari root monorepo:

```bash
npm run dev:frontend
```

Atau jalankan semua workspace lewat Turborepo:

```bash
npm run dev
```

Frontend akan berjalan di `http://localhost:3000`.

---

## Akun Demo (Hasil `DatabaseSeeder`)

Semua akun demo menggunakan kata sandi **`password123`**:

| Peran | Email | Keterangan |
|---|---|---|
| **Admin** | `admin@trainsmart.com` | Head Admin & Moderator |
| **Trainer** | `arnold@trainsmart.com` | Coach Arnold (Hypertrophy & Chest Specialist) |
| **Trainer** | `chris@trainsmart.com` | Coach Chris (Strength & Classic Physique Coach) |
| **Member** | `budi@trainsmart.com` | Budi GymBro (terhubung ke Coach Arnold) |
| **Member** | `sarah@trainsmart.com` | Sarah Fit |

---

## Pengujian & Verifikasi

- **Backend (PHPUnit):**
  ```bash
  cd backend
  php artisan test
  ```
- **Frontend (TypeScript, ESLint, Production Build):**
  ```bash
  ./frontend/node_modules/.bin/tsc --noEmit -p frontend/tsconfig.json
  npm run lint --workspace=frontend
  npm run build:frontend
  ```

---

## Catatan Deployment ke Cloud (Neon PostgreSQL)

Backend TrainSmart menggunakan Eloquent ORM dan query standar ANSI SQL sehingga kompatibel dengan **Neon PostgreSQL**. Untuk deployment produksi:

1. Pastikan ekstensi PHP `pdo_pgsql` aktif di server/container backend.
2. Gunakan URL **Direct Connection** (tanpa `-pooler`) saat menjalankan `php artisan migrate --force`, dan URL **Pooled Connection** (`-pooler`) untuk trafik aplikasi sehari-hari:

```dotenv
DB_CONNECTION=pgsql
DB_HOST=ep-namaproyek-pooler.ap-southeast-1.aws.neon.tech
DB_PORT=5432
DB_DATABASE=neondb
DB_USERNAME=username_neon
DB_PASSWORD=password_neon
DB_SSLMODE=require
```

3. Jalankan migrasi dan seeder pada database baru:
   ```bash
   php artisan migrate --force
   php artisan db:seed --force
   ```

> **Catatan Konten Riset:** Sumber ilmiah pada data seed awal di `backend/database/seeders/FactSeeder.php` ditandai dengan komentar `// TODO` untuk verifikasi ulang detail DOI/sitasi sebelum dipublikasikan secara luas.
