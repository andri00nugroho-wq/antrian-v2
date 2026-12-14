# Sistem Antrian REI (Kiosk + TV Display + Monitor-CS + CRM IONBIT)

Aplikasi sistem antrian multi-cabang untuk **Raja Emas Indonesia (REI)** dengan **Kiosk Cabang**, **Live Tracking (`/t/[token]`)**, **Penilaian Layanan (`/r/[token]`)**, **TV Display Realtime**, **Dashboard Loket**, **Admin Cabang**, **Superadmin**, serta integrasi **Monitor-CS v1.4**, **CRM IONBIT**, **Direktori Karyawan REI**, dan **WhatsApp**.

---

## Desain Arsitektur Sistem

```mermaid
flowchart LR
    subgraph Clients["Pengguna & Perangkat Cabang"]
        K["Kiosk Cabang (/kiosk)"]
        TV["TV Display (/tv)"]
        LK["Dashboard Loket (/loket)"]
        ADM["Admin Cabang (/admin)"]
        SA["Superadmin (/superadmin)"]
        TRK["Live Tracking (/t/*, /r/*)"]
        WDG["Embed Widget (widgets/)"]
    end

    subgraph Edge["Reverse Proxy"]
        CAD["Pingap 0.16.1 (HTTP, zstd/gzip/brotli, security headers)"]
    end

    subgraph App["Layanan Aplikasi"]
        FE["Frontend: Next.js 16 + React 19 (3 Replika)"]
        BE["Backend API: FastAPI + WebSocket Hub + gTTS"]
        WK["Background Worker (python -m app.worker)"]
    end

    subgraph Data["Penyimpanan & Antrian Job"]
        PG["PostgreSQL 17 (pg_trgm, BRIN, Partial Index)"]
        RD["Redis 7 (Pub/Sub WS, Streams, Cache, Rate Limit)"]
    end

    subgraph External["Layanan Eksternal"]
        MCS["Monitor-CS API v1.4 (Counters, Events, Calls, Staff Verify)"]
        CRM["CRM IONBIT API v1 (Customers & Customer Services)"]
        REI["REI Branch & Employee API"]
        WA["WhatsApp Gateway (Dial.id WABA / Tiket-Workers) + Shortener"]
    end

    K & TV & LK & ADM & SA & TRK & WDG --> CAD
    CAD -->|"/api/* & /ws/*"| BE
    CAD -->|"Halaman UI"| FE
    FE -->|"SSR / Rewrites"| BE
    BE <--> PG
    BE <--> RD
    WK <--> PG
    WK <--> RD
    BE <-->|"POST /calls, /start, DELETE, /staff/verify & Webhook"| MCS
    WK <-->|"GET /counters (60s) & GET /events (2.5s)"| MCS
    WK <-->|"Customer Sync (3m) & Staff Sync (30m)"| CRM
    BE & WK -->|"Daftar Cabang & Karyawan"| REI
    WK -->|"Notifikasi & Survei WA"| WA
```

### Penjelasan Alur Utama
1. **Reverse Proxy (`pingap/`)**: Pingap 0.16.1 menangani routing `/api/*`, `/ws/*`, dan `/`, kompresi (`gzip`/`brotli`/`zstd`), security headers, serta load-balancing `round_robin` ke replika frontend.
2. **Backend API (`backend/app/main.py`)**: FastAPI async dengan rate limiting berbasis Redis, autentikasi JWT (HS256) + Argon2, `pg_advisory_xact_lock` untuk penomoran tiket harian per cabang/layanan, WebSocket hub realtime, dan sintesis suara TV (`gTTS`).
3. **Background Worker (`backend/app/worker.py`)**: Memproses job asinkron (Redis Streams dengan fallback PostgreSQL) untuk pengiriman pesan WhatsApp, pengingat antrian mendekat (*2-ahead*), survei kepuasan, penutupan otomatis akhir hari (`day.close`), sinkronisasi Monitor-CS, sinkronisasi `crm_customers`, direktori staf, dan harga LM REI.
4. **PostgreSQL 17 & Redis 7**: PostgreSQL menyimpan seluruh data relasional dengan optimasi index `pg_trgm` GIN (pencarian nomor HP/nama cepat di Kiosk & Superadmin), partial index antrian aktif (`waiting`/`called`/`serving`), dan index `BRIN` pada tabel historis/log. Redis dipakai untuk pub/sub WebSocket, cache display TV, idempotensi Kiosk, rate limiter, dan job stream.

---

## Tech Stack

- **Backend**: FastAPI (Python 3.12+), SQLAlchemy Async, Alembic, PostgreSQL 17, Redis 7, WebSocket realtime, gTTS (pengumuman suara TV), Argon2 & JWT (PyJWT).
- **Worker**: Background worker (`python -m app.worker` dari image `antrian-backend:local`) untuk pemrosesan job antrian & WhatsApp, pengingat antrian mendekat, sinkronisasi **Monitor-CS** (`GET /counters` tiap 60 detik & polling `GET /events` tiap 2,5 detik bila aktif), sinkronisasi **Customer CRM IONBIT** (tiap 3 menit), sinkronisasi **Direktori Staf**, serta harga LM REI.
- **Frontend**: Next.js 16 (App Router, `output: "standalone"`, `compress: true`), React 19, TypeScript, Tailwind CSS 4, Font Awesome, Open Sans + Nunito.
- **Widgets**: Vite + React (`widgets/`) untuk embed widget ringkasan antrian.
- **Reverse Proxy**: Pingap `0.16.1` (`pingap/*.toml`, compression & security headers).
- **Orkestrasi**: Docker Compose (`compose.yaml`).

---

## Halaman & Route Utama

| Route | Akses | Fungsi |
|---|---|---|
| `/` | Publik / Login | Portal login terpadu: tab **Username & PIN** (Monitor-CS) dan tab **Superadmin (Email)** |
| `/kiosk` | **Wajib Login** (terkunci cabang) | Kiosk pengambilan nomor antrian di cabang (`/kiosk?branch={KODE}`), auto-fill HP dari riwayat tiket & `crm_customers`, cetak tiket/QR WA |
| `/tv` | **Wajib Login** (terkunci cabang) | Layar TV ruang tunggu (antrian aktif, audio TTS, video informasi cabang, harga emas per karat & grafik LM REI) |
| `/loket` | **Wajib Login** (terkunci cabang) | Dashboard petugas loket (panggil, panggil ulang, mulai layanan, lewati, **Jeda/Lanjutkan**, status CS Monitor & XRF) |
| `/t/[token]` | Publik (domain `TRACKING_HOSTS`) | Live tracking status antrian realtime untuk pelanggan (tetap aktif 5 menit setelah selesai/batal/terlewat) |
| `/r/[token]` | Publik (domain `TRACKING_HOSTS`) | Halaman penilaian layanan (rating bintang 1–5) setelah selesai |
| `/antrian/[token]` | Publik (domain `TRACKING_HOSTS`) | Halaman status tiket antrian realtime |
| `/admin` | **Wajib Login** (Admin Cabang) | Panel admin cabang (`/admin`, `/tiket`, `/layanan`, `/loket`, `/staf`, `/pelanggan`, `/harga`, `/pengaturan`) |
| `/superadmin` | **Wajib Login** (Superadmin) | Panel superadmin (`/superadmin`, `/harga`, `/cabang`, `/layanan`, `/pengguna`, `/antrian`, `/aktivitas`, `/webhooks`, `/pelanggan`, `/crm-customers`, `/api`, `/pengaturan`) |

---

## Fitur & Integrasi Utama

1. **Kiosk, Live Tracking & WhatsApp**
   - Pelanggan mengambil nomor antrian di `/kiosk` dengan No. HP/WhatsApp dan nama; nomor HP pelanggan lama maupun baru otomatis terdeteksi dari riwayat `tickets` lokal maupun database `crm_customers` (dipercepat dengan index `pg_trgm`).
   - Mendukung cetak struk thermal, QR WhatsApp cabang, pembatalan mandiri saat menunggu, pengingat antrian mendekat (*2-ahead*), dan penilaian layanan (`/r/[token]`).
   - Domain khusus tracking (`TRACKING_HOSTS`, mis. `livetracking.rajaemas.cloud`) diisolasi di [frontend/proxy.ts](file:///Users/rajaemasindonesia/antrian.rei/frontend/proxy.ts) sehingga hanya melayani rute tracking (`/t/*`, `/r/*`, `/antrian/*`).
   - Link tracking tetap aktif selama **5 menit** setelah antrian selesai/dibatalkan/terlewat sebelum berubah menjadi layar *"Antrian sudah tidak aktif"*.

2. **Integrasi Monitor-CS (`API v1.4`)**
   - **Webhook & Polling**: `POST /api/webhooks/monitor-cs` (`Authorization: Bearer <MONITOR_CS_API_KEY>`, idempoten per `counter.id` & `id` event, mengabaikan `test: true`) serta polling `GET /events` jika `MONITOR_CS_POLL_ENABLED=true` (cocok untuk lingkungan tanpa URL HTTPS publik seperti testing lokal).
   - **Sinkronisasi Counter**: `GET /counters` setiap 1 menit memetakan cabang, counter, dan nama **CS Monitor** di `/loket`, serta menyembunyikan counter yang dihapus tanpa menghilangkan riwayat tiket.
   - **Sinkronisasi Panggilan ke Konsol CS**: `POST /calls` (mengirim nomor tiket & `service_type`), `POST /calls/{id}/start` saat loket menekan **Mulai layanan** (membuka kunci formulir KTP di konsol CS), dan `DELETE /calls/{id}` saat tiket dilewati/dibatalkan.
   - **Login Petugas (`POST /staff/verify`)**: Petugas masuk menggunakan **Username & PIN Monitor-CS** tanpa menyimpan PIN di mesin antrian; akun cabang (`@monitor-cs.local`) otomatis dibuat/disinkronkan saat login berhasil.
   - **Auto-call & Jeda**: `service.started` mengubah tiket `CALLED` → `SERVING` dan menutup tiket `SERVING` lama jika `service.id` berbeda; `service.finished` memanggil nomor berikutnya jika `call_next: true` dan loket tidak sedang **Jeda** (atau menandai counter siap bila antrian sedang kosong).

3. **Integrasi CRM IONBIT (`/api/v1`) & Direktori Staf**
   - **Customer CRM**: sinkronisasi otomatis ke tabel `crm_customers` (backfill bertahap dari ID terbaru + incremental sync tiap **3 menit** tanpa duplikat), ditampilkan read-only di `/superadmin/crm-customers`.
   - **Direktori Staf & Tampilan Panel**:
     - Panel **Admin Cabang** (`/admin/staf`) menampilkan daftar karyawan & staf per cabang **tanpa menampilkan Username**.
     - Panel **Superadmin** (`/superadmin/pengguna`) menampilkan akun **Superadmin** serta akun cabang dari **Monitoring CS** (`@monitor-cs.local`) beserta kolom **Username**.
   - **Daftar Cabang**: menggunakan `REI_BRANCH_API_URL` (`https://rei-api.rajaemas.dev/api/branches.php`) dan sinkronisasi cabang dari Monitor-CS.

4. **Keamanan, Lockout & Performa Database**
   - **Isolasi cabang**: `/kiosk`, `/tv`, dan `/loket` wajib login dan terkunci ke cabang akun masing-masing (`403 Forbidden` jika mencoba mengubah `?branch=` ke cabang lain, kecuali `superadmin`).
   - **Proteksi brute-force login**: menampilkan sisa percobaan sebelum jeda (`5 menit` pada gagal ke-5, `10 menit` pada gagal ke-8) dan blokir permanen pada gagal ke-9 hingga dibuka oleh Superadmin.
   - **Rate limiting & Security Headers**: CSP `'nonce-...'` dinamis tanpa `unsafe-inline`, `default-src 'none'` di API JSON, HSTS, COOP/CORP, HTTP/3, serta kontrol kuota harian External API.
   - **Optimasi PostgreSQL**: migrasi `k50a9b3c7d64` menambahkan index `pg_trgm` GIN pada `crm_customers` & `tickets`, partial index `ix_tickets_active_queue`, dan index `BRIN` pada `tickets`, `activity_logs`, serta `wa_messages`.

---

## Struktur Direktori

```text
.
├── backend/            # FastAPI app, Alembic migrations, worker, dan pytest tests
├── frontend/           # Next.js 16 App Router (kiosk, tv, loket, admin, superadmin, tracking)
├── widgets/            # Vite + React queue summary widget
├── scripts/            # Utilitas operasional (backup database)
├── pingap/             # Konfigurasi reverse proxy Pingap (*.toml)
├── compose.yaml        # Docker Compose (postgres, redis, backend, worker, frontend, proxy)
└── .env.example        # Template environment variables
```

---

## Menjalankan Aplikasi (Docker Compose)

1. Siapkan file `.env` di root proyek dan isi variabel wajib (`POSTGRES_PASSWORD`, `SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SITE_ADDRESS`, `PUBLIC_BASE_URL`, `MONITOR_CS_*`, `IONBIT_API_*` / `CRM_API_*`, `REI_BRANCH_API_*`, serta `DIAL_*` jika menggunakan WhatsApp).

   > **Catatan Testing Lokal Docker:** Kosongkan `NEXT_PUBLIC_TRACKING_BASE_URL` dan `TRACKING_HOSTS` agar akses ke `http://localhost:<HTTP_PORT>` tidak diblokir `404` oleh `frontend/proxy.ts`. Untuk menerima event Monitor-CS di lokal tanpa URL HTTPS publik, aktifkan `MONITOR_CS_POLL_ENABLED=true`.

2. Jalankan seluruh layanan:

   ```bash
   docker compose up -d --build
   ```

3. Cek status health backend:

   ```bash
   curl http://localhost/api/health
   ```
   *(Sesuaikan port dengan `HTTP_PORT` di `.env` jika tidak menggunakan port `80`, misalnya `8085`.)*

4. Opsional — promosikan akun admin awal menjadi `SUPERADMIN`:

   ```bash
   docker compose exec backend python -m app.manage promote-superadmin admin@antrian.dev
   ```

---

## Pengembangan Lokal

### Backend Python

Source backend Python tidak berada di workspace saat ini; source tersebut diarsipkan
secara lokal di luar repository. Virtual environment/cache Python lokal sudah dibersihkan;
file `.env` tetap disimpan.
Dockerfile dan Compose utama masih merujuk source Python, sehingga workspace ini tidak
bisa dipakai untuk build atau deployment production sampai source dipulihkan atau migrasi
backend Rust selesai.

### Pilot Backend Rust (Lokal Saja)

Untuk mencoba Rust saja, jalankan bagian ini. Compose production tidak diubah.
Frontend utama belum diarahkan ke Rust karena API Rust masih terbatas pada endpoint pilot.

Pilot Rust dijalankan terpisah dari Compose utama. Ia memakai database lokal khusus
(`rust_local_postgres_data`), tidak memasang volume atau jaringan layanan production,
dan hanya membuka API pada `127.0.0.1:8002`.

```bash
docker compose -f compose.rust-local.yaml up --build
```

Di terminal lain, periksa health dan endpoint daftar cabang:

```bash
curl http://127.0.0.1:8002/api/health
curl http://127.0.0.1:8002/api/public/branches
```

Pilot Rust mengimplementasikan health check, login/me dasar, daftar cabang, pembuatan
tiket Kiosk (termasuk nomor antrean harian, idempotensi, dan normalisasi nomor HP),
serta pembacaan status/posisi/estimasi tiket dengan aturan kedaluwarsa. Database-nya
terisolasi dan tidak mengimpor data aplikasi. Saat start, Rust menjalankan migrasi
skema dan membuat cabang, layanan, serta counter contoh. Login perlu `ADMIN_EMAIL`,
`ADMIN_PASSWORD`, dan `SECRET_KEY` pada `.env` root.

Port ini masih parsial dan **belum parity dengan backend lama**: pembatalan dan survei
tiket, aksi loket, display/realtime, admin/superadmin, laporan, worker, serta integrasi
WhatsApp, Monitor-CS, CRM, media, dan webhook belum seluruhnya dipindahkan. Karena itu
frontend belum bisa digunakan end-to-end dan backend ini belum siap production.

### Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run typecheck
BACKEND_API_URL=http://127.0.0.1:8002 npm run dev -- --hostname 127.0.0.1
```
Frontend berjalan di `http://127.0.0.1:3000` dan meneruskan request API ke pilot Rust
di port `8002`. Halaman akan terbuka, tetapi fitur yang endpoint Rust-nya belum
dimigrasikan belum dapat digunakan.
*(Catatan: `next start` tidak digunakan karena `next.config.ts` memakai `output: "standalone"`; gunakan `npm run dev` untuk pengembangan lokal.)*
