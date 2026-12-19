# Task Management System

Aplikasi web fullstack untuk manajemen proyek dan tugas tim (*Team Project & Task Management*) yang dibangun dalam satu codebase **Next.js (App Router) + TypeScript** dengan database **PostgreSQL**, **Prisma ORM**, dan **Better Auth**.

---

## Daftar Isi

1. [Fitur Utama](#fitur-utama)
2. [Tech Stack](#tech-stack)
3. [Panduan Instalasi & Setup](#panduan-instalasi--setup)
4. [Akun Demo (Hasil Seeder)](#akun-demo-hasil-seeder)
5. [Arsitektur & Alur Sistem](#arsitektur--alur-sistem)
6. [Entity Relationship Diagram (ERD)](#entity-relationship-diagram-erd)
7. [Ringkasan Endpoint API](#ringkasan-endpoint-api)
8. [Struktur Direktori](#struktur-direktori)

---

## Fitur Utama

- **Authentication**: Login & register konvensional (email + password di-hash menggunakan **Argon2** via `@node-rs/argon2`) serta **OAuth GitHub** melalui Better Auth dengan penyimpanan sesi cookie `httpOnly`.
- **Role-Based Access Control (RBAC)**:
  - **Member**: Membuat project, mengelola task pada project yang dimiliki/diikuti, dan hanya bisa melihat project miliknya/yang diikuti.
  - **Admin**: Akses penuh melihat seluruh project & task, mengelola user (pencarian, ubah role, hapus user), serta menghapus project/task/lampiran apa pun.
  - Seluruh pembatasan ditegakkan di sisi server (Proxy, Server Components, dan Route Handlers).
- **Manajemen Project & Anggota**: Pembuat project otomatis menjadi `owner` sekaligus anggota. Penambahan anggota berdasarkan email dan penghapusan anggota/project hanya dapat dilakukan oleh `owner` atau `Admin`.
- **Manajemen Task & Workflow Status**:
  - Input wajib `title`, `description`, `assignee` (divalidasi harus anggota project), `dueDate` (tidak boleh sebelum hari ini), `priority` (`LOW`, `MEDIUM`, `HIGH`), serta lampiran opsional.
  - Workflow status strictly sequential: **`TODO` → `IN_PROGRESS` → `DONE`** (tidak boleh melompat langsung `TODO` → `DONE`) dengan proteksi concurrency (`409 Conflict`).
  - Tampilan **Board (Kanban)** dan **Tabel**, dilengkapi pencarian (*debounced*) dan filter berdasarkan status serta assignee.
- **Upload & Download Lampiran Aman**:
  - Validasi server-side meliputi ukuran maksimal **2 MB**, ekstensi, serta verifikasi **magic bytes** isi file (`PDF`, `PNG`, `JPG/JPEG`, `DOCX`).
  - File disimpan di luar folder `public/` (`storage/uploads/`) dengan nama acak UUID dan hanya dapat diunduh melalui endpoint terproteksi oleh anggota project atau Admin.
  - Penghapusan lampiran, task, maupun project otomatis membersihkan file fisik di disk.

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS v4 |
| Database | PostgreSQL |
| ORM | Prisma 6 (`prisma-client`) |
| Authentication | Better Auth (`@node-rs/argon2` + GitHub OAuth) |
| Validation | Zod v4 |

---

## Panduan Instalasi & Setup

### Prasyarat

- **Node.js** v20 atau lebih baru
- **PostgreSQL** (lokal atau Docker)
- **GitHub OAuth App** (opsional jika ingin menguji login GitHub)

### 1. Clone Repository & Install Dependencies

```bash
git clone <url-repository-anda>
cd task-management
npm install
```

### 2. Konfigurasi Environment Variable (`.env`)

Salin file contoh `.env.example` menjadi `.env`:

```bash
cp .env.example .env
```

Kemudian sesuaikan nilainya di `.env`:

```env
DATABASE_URL="postgresql://postgres:PASSWORD_ANDA@localhost:5432/task_management?schema=public"
BETTER_AUTH_SECRET="ganti-dengan-string-acak-minimal-32-karakter"
BETTER_AUTH_URL="http://localhost:3000"
GITHUB_CLIENT_ID="client-id-github-oauth-anda"
GITHUB_CLIENT_SECRET="client-secret-github-oauth-anda"
```

> **Setup GitHub OAuth App:**
> 1. Buka **GitHub → Settings → Developer settings → OAuth Apps → New OAuth App**.
> 2. Isi **Homepage URL**: `http://localhost:3000`
> 3. Isi **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
> 4. Salin `Client ID` dan `Client Secret` ke `.env`.

### 3. Jalankan Migration & Generate Prisma Client

Pastikan server PostgreSQL sudah berjalan, lalu jalankan:

```bash
npx prisma migrate dev
npx prisma generate
```

### 4. Jalankan Seeder

```bash
npx prisma db seed
```

Seeder bersifat *idempotent* (`upsert`), sehingga aman dijalankan berulang kali. Data awal yang dibuat:
- **3 user** (1 Admin, 2 Member)
- **2 project** (*Website Redesign* milik Member Satu bersama Member Dua; *Mobile App Launch* milik Member Dua saja untuk demo isolasi akses)
- **8 task** yang tersebar di seluruh status (`TODO`, `IN_PROGRESS`, `DONE`)

### 5. Jalankan Aplikasi

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

---

## Akun Demo (Hasil Seeder)

| Role | Nama | Email | Password | Akses Project Awal |
| :--- | :--- | :--- | :--- | :--- |
| **ADMIN** | Admin Demo | `admin@example.com` | `Admin123!` | Semua project + halaman `/admin/users` |
| **MEMBER** | Member Satu | `member1@example.com` | `Member123!` | Owner *Website Redesign* (tidak bisa melihat *Mobile App Launch*) |
| **MEMBER** | Member Dua | `member2@example.com` | `Member123!` | Anggota *Website Redesign* & Owner *Mobile App Launch* |

---

## Arsitektur & Alur Sistem

### Arsitektur Aplikasi

```mermaid
flowchart LR
  Browser["Browser (Client UI)"] --> Proxy["Next.js Proxy (proxy.ts)"]
  Proxy -->|"Belum login"| Login["Redirect /login"]
  Proxy -->|"Ada session cookie"| Pages["Server Components (/dashboard, /projects/[id], /admin/users)"]
  Browser -->|"fetch / FormData"| API["Route Handlers (/api/*)"]
  Pages -->|"Verifikasi sesi & role"| Auth["Better Auth + lib/page-auth.ts"]
  API -->|"Validasi Zod + RBAC"| Access["lib/access.ts + lib/validators.ts"]
  Access --> Prisma["Prisma Client (lib/prisma.ts)"]
  Auth --> Prisma
  Prisma --> DB[("PostgreSQL")]
  API -->|"Upload / Download / Cleanup"| Storage["Local Storage (storage/uploads)"]
```

### Penjelasan Alur Utama

1. **Autentikasi & Keamanan Sesi**
   - Better Auth menangani endpoint `/api/auth/[...all]` untuk register, login email/password, OAuth GitHub, logout, dan verifikasi sesi.
   - Password di-hash menggunakan **Argon2** (`@node-rs/argon2`) baik saat registrasi maupun seeding.
   - Session token disimpan pada cookie **`httpOnly`** dan terhubung ke tabel `sessions`.
   - Pada konfigurasi `user.additionalFields.role`, properti `input: false` mencegah pengguna menyuntikkan `role: "ADMIN"` saat registrasi publik—semua akun baru otomatis menjadi `MEMBER`.

2. **Otorisasi Berlapis (Defense in Depth)**
   - **Lapisan 1 — `proxy.ts`**: Memeriksa keberadaan cookie sesi untuk rute `/dashboard/:path*`, `/projects/:path*`, dan `/admin/:path*`, lalu mengarahkan ke `/login` jika belum ada sesi.
   - **Lapisan 2 — Server Components (`lib/page-auth.ts`)**: Memvalidasi sesi penuh ke database (`requirePageUser`, `requirePageAdmin`, dan `getProjectAccess`) sebelum merender halaman. Non-admin yang membuka `/admin/users` otomatis dialihkan ke `/dashboard`; non-anggota yang membuka `/projects/:id` menerima `404`.
   - **Lapisan 3 — Route Handlers (`lib/access.ts`)**: Setiap endpoint memanggil `requireUser()`, `requireAdmin()`, `getProjectAccess()`, `requireProjectManager()`, atau `getTaskWithAccess()`. Akses ke resource yang bukan miliknya mengembalikan **`404 Not Found`** (bukan `403`) agar keberadaan ID project/task/lampiran tidak bocor ke pihak luar.

3. **Logika Bisnis Project, Task, & Status Workflow**
   - **Project & Anggota**: Pembuatan project otomatis memasukkan pembuat sebagai `ownerId` dan baris `project_members`. Saat anggota dikeluarkan melalui `DELETE /api/projects/:id/members/:userId`, Prisma menjalankan transaksi (`$transaction`) untuk mengosongkan `assigneeId` pada task miliknya di project tersebut sekaligus menghapus keanggotaannya. Owner tidak dapat dikeluarkan dari project miliknya sendiri.
   - **Task & Workflow Status**:
     - Validasi input memakai Zod (`lib/validators.ts`), memastikan `dueDate >= startOfToday()` dan `assigneeId` terdaftar pada `project_members` project terkait (`assertAssigneeIsMember`).
     - Perubahan status dipisah ke endpoint khusus `PATCH /api/tasks/:id/status` yang memeriksa transisi berurutan (`TODO -> IN_PROGRESS`, `IN_PROGRESS -> DONE`).
     - Query update memakai kondisi atomik `updateMany({ where: { id, status: task.status }, data: { status } })` untuk mencegah *race condition* jika dua request datang bersamaan (`409 Conflict`).

4. **Upload, Validasi, & Download Lampiran**
   - File divalidasi di server (`lib/storage.ts`): cek `content-length`, `file.size <= 2 MB`, ekstensi yang diizinkan (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.docx`), serta pencocokan **magic bytes** di awal buffer agar file palsu yang sekadar diganti ekstensinya tetap ditolak (`415 Unsupported Media Type`).
   - File disimpan di `storage/uploads/` (di luar `public/` dan diabaikan oleh `.gitignore`) dengan nama `randomUUID() + ext` untuk mencegah *path traversal* dan konflik nama file.
   - Jika insert ke database gagal setelah file ditulis, file di disk langsung dihapus agar tidak meninggalkan *orphan file*.
   - Download melalui `GET /api/attachments/:id` memeriksa keanggotaan project terlebih dahulu dan mengirimkan header `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, serta `Cache-Control: private, no-store`.
   - Saat attachment, task, atau project dihapus, daftar `storedName` diambil lebih dahulu agar seluruh file fisik ikut terhapus dari disk.

5. **Perlindungan Data pada Manajemen User (Admin)**
   - Admin tidak dapat mengubah role atau menghapus akunnya sendiri (`400 Bad Request`) agar sistem selalu memiliki minimal satu Admin.
   - User yang masih memiliki project, task yang dibuat, atau lampiran tidak dapat dihapus (`409 Conflict` dengan rincian jumlah data terkait), selaras dengan constraint `onDelete: Restrict` di skema database.

---

## Entity Relationship Diagram (ERD)

```mermaid
erDiagram
  users {
    string id PK
    string name
    string email UK
    boolean emailVerified
    string image
    enum role "MEMBER | ADMIN"
    datetime createdAt
    datetime updatedAt
  }

  sessions {
    string id PK
    datetime expiresAt
    string token UK
    string ipAddress
    string userAgent
    string userId FK
    datetime createdAt
    datetime updatedAt
  }

  accounts {
    string id PK
    string accountId
    string providerId
    string userId FK
    string password
    string accessToken
    string refreshToken
    datetime createdAt
    datetime updatedAt
  }

  verifications {
    string id PK
    string identifier
    string value
    datetime expiresAt
    datetime createdAt
    datetime updatedAt
  }

  projects {
    string id PK
    string name
    string description
    string ownerId FK
    datetime createdAt
    datetime updatedAt
  }

  project_members {
    string id PK
    string projectId FK
    string userId FK
    datetime joinedAt
  }

  tasks {
    string id PK
    string projectId FK
    string title
    string description
    enum status "TODO | IN_PROGRESS | DONE"
    enum priority "LOW | MEDIUM | HIGH"
    datetime dueDate
    string assigneeId FK "nullable"
    string createdById FK
    datetime createdAt
    datetime updatedAt
  }

  attachments {
    string id PK
    string taskId FK
    string fileName
    string storedName UK
    string mimeType
    int size
    string uploadedById FK
    datetime createdAt
  }

  users ||--o{ sessions : "memiliki"
  users ||--o{ accounts : "memiliki"
  users ||--o{ projects : "memiliki (owner)"
  users ||--o{ project_members : "bergabung"
  projects ||--o{ project_members : "beranggotakan"
  projects ||--o{ tasks : "berisi"
  users ||--o{ tasks : "ditugaskan (assignee)"
  users ||--o{ tasks : "membuat (createdBy)"
  tasks ||--o{ attachments : "memiliki"
  users ||--o{ attachments : "mengunggah"
```

### Constraint & Index Penting

- **Unique Constraints**: `users.email`, `sessions.token`, `attachments.storedName`, dan komposit `(projectId, userId)` pada `project_members`.
- **Index**:
  - `projects(ownerId)` untuk daftar project milik user.
  - `project_members(userId)` untuk pengecekan keanggotaan user.
  - `tasks(projectId, status)`, `tasks(assigneeId)`, `tasks(dueDate)` untuk query board, filter status/assignee, dan pengurutan tenggat.
  - `attachments(taskId)`, `sessions(userId)`, `accounts(userId)`, `verifications(identifier)`.
- **Kebijakan `onDelete`**:
  - `Cascade`: menghapus project ikut menghapus anggota, task, dan lampirannya; menghapus task ikut menghapus lampirannya; menghapus user ikut menghapus session, account, dan keanggotaannya.
  - `SetNull`: jika user assignee dihapus atau dikeluarkan, `tasks.assigneeId` menjadi `NULL`.
  - `Restrict`: mencegah penghapusan user yang masih menjadi owner project, pembuat task, atau pengunggah lampiran.

---

## Ringkasan Endpoint API

Dokumentasi lengkap request/response dan contoh payload tersedia di **[`docs/API.md`](./docs/API.md)**, serta koleksi siap impor untuk Postman di **[`docs/postman_collection.json`](./docs/postman_collection.json)**.

| Kategori | Method | Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `GET/POST` | `/api/auth/[...all]` | Publik / Auth | Handler Better Auth (sign-up, sign-in, GitHub OAuth, sign-out, session) |
| **Project** | `GET` | `/api/projects` | User login | Daftar project (Admin: semua; Member: milik/diikuti) |
| **Project** | `POST` | `/api/projects` | User login | Buat project baru (pembuat otomatis jadi owner & member) |
| **Project** | `GET` | `/api/projects/:id` | Anggota / Owner / Admin | Detail project beserta daftar anggota dan tingkat akses |
| **Project** | `DELETE` | `/api/projects/:id` | Owner / Admin | Hapus project beserta seluruh task dan file lampirannya |
| **Member** | `POST` | `/api/projects/:id/members` | Owner / Admin | Tambah anggota ke project berdasarkan email |
| **Member** | `DELETE` | `/api/projects/:id/members/:userId` | Owner / Admin | Keluarkan anggota (selain owner) & kosongkan assignee task-nya |
| **Task** | `GET` | `/api/projects/:id/tasks` | Anggota / Owner / Admin | Daftar task dengan filter `?status=`, `?assigneeId=`, `?q=` |
| **Task** | `POST` | `/api/projects/:id/tasks` | Anggota / Owner / Admin | Buat task baru (validasi assignee anggota project & due date) |
| **Task** | `GET` | `/api/tasks/:id` | Anggota / Owner / Admin | Detail task beserta daftar lampirannya |
| **Task** | `PATCH` | `/api/tasks/:id` | Anggota / Owner / Admin | Ubah isi task (judul, deskripsi, assignee, due date, priority) |
| **Task** | `DELETE` | `/api/tasks/:id` | Anggota / Owner / Admin | Hapus task beserta file lampirannya di disk |
| **Status** | `PATCH` | `/api/tasks/:id/status` | Anggota / Owner / Admin | Pindah status berurutan (`TODO` → `IN_PROGRESS` → `DONE`) |
| **Attachment** | `POST` | `/api/tasks/:id/attachments` | Anggota / Owner / Admin | Unggah lampiran (`multipart/form-data`, field `file`, maks 2 MB) |
| **Attachment** | `GET` | `/api/attachments/:id` | Anggota / Owner / Admin | Unduh file lampiran secara aman |
| **Attachment** | `DELETE` | `/api/attachments/:id` | Pengunggah / Owner / Admin | Hapus lampiran dari DB dan disk |
| **Admin** | `GET` | `/api/admin/users` | Admin | Daftar seluruh user dengan pencarian `?q=` |
| **Admin** | `PATCH` | `/api/admin/users/:id` | Admin | Ubah role user (`ADMIN` / `MEMBER`), tidak bisa ubah diri sendiri |
| **Admin** | `DELETE` | `/api/admin/users/:id` | Admin | Hapus user yang tidak memiliki project/task/lampiran |

---

## Struktur Direktori

```text
task-management/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx               # Halaman login (email/password & GitHub OAuth)
│   │   └── register/page.tsx            # Halaman registrasi akun baru
│   ├── admin/
│   │   └── users/
│   │       ├── page.tsx                 # Halaman kelola user (khusus Admin)
│   │       └── users-table.tsx          # Tabel user, pencarian, ubah role, hapus
│   ├── api/
│   │   ├── admin/users/                 # API manajemen user Admin
│   │   ├── attachments/[id]/            # API download & hapus lampiran
│   │   ├── auth/[...all]/               # Better Auth catch-all handler
│   │   ├── projects/                    # API CRUD project, members, & project tasks
│   │   └── tasks/[id]/                  # API detail/edit/hapus task, status, & upload lampiran
│   ├── dashboard/
│   │   ├── page.tsx                     # Halaman dashboard daftar project
│   │   └── project-list.tsx             # Daftar & form pembuatan project
│   ├── projects/[id]/
│   │   ├── page.tsx                     # Halaman detail project (server-guarded)
│   │   ├── project-detail.tsx           # Board/tabel task, filter & pencarian
│   │   ├── member-panel.tsx             # Panel kelola anggota project
│   │   ├── create-task-form.tsx         # Form tambah task + lampiran opsional
│   │   ├── task-detail-modal.tsx        # Modal detail/edit task, status, & lampiran
│   │   └── types.ts                     # Tipe TypeScript & helper tampilan
│   ├── layout.tsx
│   └── page.tsx                         # Redirect otomatis ke /dashboard atau /login
├── components/
│   ├── navbar.tsx                       # Navigasi bersama
│   └── logout-button.tsx                # Tombol logout
├── docs/
│   ├── API.md                           # Dokumentasi detail seluruh endpoint API
│   └── postman_collection.json          # Koleksi Postman siap impor
├── lib/
│   ├── access.ts                        # Helper otorisasi server-side & error handler
│   ├── auth.ts                          # Konfigurasi Better Auth (Argon2 + GitHub)
│   ├── auth-client.ts                   # Better Auth React client
│   ├── page-auth.ts                     # Guard autentikasi & role untuk halaman
│   ├── prisma.ts                        # Singleton Prisma Client
│   ├── storage.ts                       # Validasi magic bytes & operasi disk lampiran
│   └── validators.ts                    # Schema validasi Zod & aturan transisi status
├── prisma/
│   ├── migrations/                      # Migrasi database PostgreSQL
│   ├── schema.prisma                    # Skema relasional Prisma
│   └── seed.ts                          # Seeder data demo
├── proxy.ts                             # Proteksi route awal berbasis cookie sesi
├── prisma.config.ts                     # Konfigurasi Prisma CLI & seeder
└── .env.example                         # Contoh konfigurasi environment variable
```
