# Dokumentasi API — Task Management System

**Base URL (lokal):** `http://localhost:3000`

Seluruh endpoint selain autentikasi publik memerlukan cookie sesi (`httpOnly`) hasil login melalui Better Auth. Semua body request non-upload berformat `application/json`.

## Konvensi Error Response

| Status | Arti | Contoh Response |
| :--- | :--- | :--- |
| `400` | Input / JSON tidak valid atau aturan bisnis ditolak | `{ "error": "Validasi gagal", "details": [{ "field": "name", "message": "Nama minimal 3 karakter" }] }` |
| `401` | Belum login / sesi tidak valid | `{ "error": "Belum login" }` |
| `403` | Role / hak akses tidak mencukupi | `{ "error": "Hanya owner atau admin yang boleh melakukan ini" }` |
| `404` | Resource tidak ditemukan atau user bukan anggota project | `{ "error": "Project tidak ditemukan" }` |
| `409` | Konflik data (duplikat anggota, race condition status, atau user masih punya data) | `{ "error": "User sudah menjadi anggota project" }` |
| `413` | Ukuran file melebihi batas 2 MB | `{ "error": "Ukuran file maksimal 2 MB" }` |
| `415` | Tipe/isi file tidak sesuai PDF/PNG/JPG/DOCX | `{ "error": "Tipe file tidak diizinkan. Hanya PDF, PNG, JPG, atau DOCX" }` |
| `422` | Pelanggaran aturan domain (assignee bukan anggota / transisi status melompat) | `{ "error": "Assignee harus anggota dari project ini" }` |

---

## 1. Authentication (`/api/auth/*`)

Dikelola oleh **Better Auth** pada `app/api/auth/[...all]/route.ts`.

| Method | Endpoint | Deskripsi | Body / Query |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/sign-up/email` | Daftar akun baru (role otomatis `MEMBER`) | `{ "name": "Budi", "email": "budi@example.com", "password": "Password123!" }` |
| `POST` | `/api/auth/sign-in/email` | Login dengan email & password (set cookie sesi `httpOnly`) | `{ "email": "admin@example.com", "password": "Admin123!" }` |
| `POST` | `/api/auth/sign-in/social` | Memulai login OAuth GitHub | `{ "provider": "github", "callbackURL": "/dashboard" }` |
| `GET` | `/api/auth/get-session` | Mengambil data user & sesi yang sedang aktif | — |
| `POST` | `/api/auth/sign-out` | Logout & menghapus sesi aktif | — |

---

## 2. Projects (`/api/projects`)

### `GET /api/projects`
Mengambil daftar project.
- **Admin**: melihat seluruh project di sistem.
- **Member**: hanya melihat project yang ia miliki (`ownerId`) atau ikuti (`project_members`).

**Response `200 OK`:**
```json
[
  {
    "id": "seed-project-website",
    "name": "Website Redesign",
    "description": "Perancangan ulang website perusahaan.",
    "createdAt": "2026-12-17T12:00:00.000Z",
    "owner": {
      "id": "user-id",
      "name": "Member Satu",
      "email": "member1@example.com"
    },
    "_count": {
      "tasks": 5,
      "members": 2
    }
  }
]
```

### `POST /api/projects`
Membuat project baru. Pembuat otomatis ditetapkan sebagai `owner` sekaligus ditambahkan ke `project_members`.

**Request Body:**
```json
{
  "name": "Project Baru",
  "description": "Deskripsi opsional (maks 500 karakter)"
}
```
- `name`: wajib, 3–100 karakter.
- `description`: opsional, maks 500 karakter.

**Response `201 Created`:** mengembalikan object project yang baru dibuat.

### `GET /api/projects/:id`
Mengambil detail project, daftar anggota, serta tingkat akses user saat ini (`"admin" | "owner" | "member"`).
- **Akses**: Anggota project, Owner, atau Admin (bukan anggota → `404`).

**Response `200 OK`:**
```json
{
  "id": "seed-project-website",
  "name": "Website Redesign",
  "description": "Perancangan ulang website perusahaan.",
  "createdAt": "2026-12-17T12:00:00.000Z",
  "owner": { "id": "...", "name": "Member Satu", "email": "member1@example.com" },
  "members": [
    {
      "joinedAt": "2026-12-17T12:00:00.000Z",
      "user": { "id": "...", "name": "Member Satu", "email": "member1@example.com" }
    }
  ],
  "access": "owner"
}
```

### `DELETE /api/projects/:id`
Menghapus project beserta seluruh anggota, task, metadata lampiran (cascade), dan file fisik lampiran di disk.
- **Akses**: Hanya Owner project atau Admin (Member biasa → `403`).

**Response `200 OK`:**
```json
{ "message": "Project dihapus" }
```

---

## 3. Project Members (`/api/projects/:id/members`)

### `POST /api/projects/:id/members`
Menambahkan user terdaftar sebagai anggota project berdasarkan email.
- **Akses**: Hanya Owner project atau Admin.

**Request Body:**
```json
{
  "email": "member2@example.com"
}
```

**Response `201 Created`:**
```json
{
  "joinedAt": "2026-12-18T10:00:00.000Z",
  "user": {
    "id": "...",
    "name": "Member Dua",
    "email": "member2@example.com"
  }
}
```
- Email belum terdaftar → `404`
- User sudah menjadi anggota → `409`

### `DELETE /api/projects/:id/members/:userId`
Mengeluarkan anggota dari project. Dalam satu transaksi, task di project tersebut yang sebelumnya di-assign ke `userId` otomatis diubah `assigneeId = null`.
- **Akses**: Hanya Owner project atau Admin.
- Owner tidak dapat dikeluarkan (`400`).

**Response `200 OK`:**
```json
{ "message": "Anggota dikeluarkan" }
```

---

## 4. Tasks (`/api/projects/:id/tasks` & `/api/tasks/:id`)

### `GET /api/projects/:id/tasks`
Mengambil daftar task dalam sebuah project, mendukung pencarian dan filter.
- **Akses**: Anggota project, Owner, atau Admin.
- **Query Parameters (semua opsional)**:
  - `status`: `TODO` | `IN_PROGRESS` | `DONE`
  - `assigneeId`: ID user anggota
  - `q`: kata kunci pencarian (case-insensitive pada `title` dan `description`, maks 100 karakter)

**Contoh:** `GET /api/projects/seed-project-website/tasks?status=TODO&q=wireframe`

**Response `200 OK`:**
```json
[
  {
    "id": "seed-task-1",
    "projectId": "seed-project-website",
    "title": "Susun wireframe halaman utama",
    "description": "Buat wireframe untuk landing page dan halaman produk.",
    "status": "TODO",
    "priority": "HIGH",
    "dueDate": "2026-12-22T17:00:00.000Z",
    "createdAt": "2026-12-17T12:00:00.000Z",
    "updatedAt": "2026-12-17T12:00:00.000Z",
    "assignee": { "id": "...", "name": "Member Dua", "email": "member2@example.com" },
    "createdBy": { "id": "...", "name": "Member Satu" },
    "_count": { "attachments": 0 }
  }
]
```

### `POST /api/projects/:id/tasks`
Membuat task baru (status default `TODO`).
- **Akses**: Anggota project, Owner, atau Admin.

**Request Body:**
```json
{
  "title": "Implementasi autentikasi OAuth",
  "description": "Hubungkan GitHub OAuth menggunakan Better Auth.",
  "assigneeId": "id-anggota-project",
  "dueDate": "2026-12-25T00:00:00.000Z",
  "priority": "HIGH"
}
```
- `title`: wajib, 3–150 karakter.
- `description`: wajib, 1–2000 karakter.
- `assigneeId`: wajib, harus anggota dari project tersebut (`422` jika bukan).
- `dueDate`: wajib, tidak boleh sebelum hari ini (`400` jika sebelum hari ini).
- `priority`: `LOW` | `MEDIUM` | `HIGH`.

**Response `201 Created`:** mengembalikan detail task yang baru dibuat.

### `GET /api/tasks/:id`
Mengambil detail lengkap sebuah task beserta daftar lampirannya (`attachments`).
- **Akses**: Anggota project terkait, Owner, atau Admin.

**Response `200 OK`:** object task + array `attachments`.

### `PATCH /api/tasks/:id`
Mengubah isi task (bukan untuk mengubah status). Minimal satu field harus dikirim.
- **Akses**: Anggota project terkait, Owner, atau Admin.

**Request Body (semua field opsional, minimal 1):**
```json
{
  "title": "Judul baru",
  "description": "Deskripsi diperbarui",
  "assigneeId": "id-anggota-baru",
  "dueDate": "2026-12-28T00:00:00.000Z",
  "priority": "MEDIUM"
}
```
- `dueDate` hanya divalidasi `>= hari ini` jika nilainya diubah dari tanggal sebelumnya.
- `assigneeId` divalidasi harus anggota project jika diubah (`422` jika bukan).

**Response `200 OK`:** mengembalikan field task yang diperbarui.

### `DELETE /api/tasks/:id`
Menghapus task beserta seluruh file lampiran fisiknya di disk.
- **Akses**: Anggota project terkait, Owner, atau Admin.

**Response `200 OK`:**
```json
{ "message": "Task dihapus" }
```

### `PATCH /api/tasks/:id/status`
Memindahkan status task secara berurutan.
- **Akses**: Anggota project terkait, Owner, atau Admin.
- **Aturan Transisi**:
  - `TODO` → `IN_PROGRESS` ✅
  - `IN_PROGRESS` → `DONE` ✅
  - Lompat (`TODO` → `DONE`) atau mundur → **`422 Unprocessable Entity`**
  - Konflik update bersamaan → **`409 Conflict`**

**Request Body:**
```json
{
  "status": "IN_PROGRESS"
}
```

**Response `200 OK`:**
```json
{
  "id": "seed-task-1",
  "status": "IN_PROGRESS",
  "updatedAt": "2026-12-18T11:00:00.000Z"
}
```

---

## 5. Attachments (`/api/tasks/:id/attachments` & `/api/attachments/:id`)

### `POST /api/tasks/:id/attachments`
Mengunggah lampiran pada sebuah task.
- **Akses**: Anggota project terkait, Owner, atau Admin.
- **Content-Type**: `multipart/form-data`
- **Field**: `file`
- **Validasi Server-Side**:
  - Format diizinkan: `PDF`, `PNG`, `JPG/JPEG`, `DOCX` (dicek ekstensi & *magic bytes*, ditolak `415` jika tidak valid).
  - Ukuran maksimal: **2 MB** (ditolak `413` jika melebihi batas).

**Response `201 Created`:**
```json
{
  "id": "cm...",
  "fileName": "spesifikasi.pdf",
  "mimeType": "application/pdf",
  "size": 102400,
  "createdAt": "2026-12-18T11:05:00.000Z"
}
```

### `GET /api/attachments/:id`
Mengunduh file lampiran.
- **Akses**: Hanya anggota project terkait, Owner, atau Admin (user lain → `404`).
- **Response `200 OK`**: stream/binary file dengan header `Content-Disposition: attachment`, `Content-Type`, dan `X-Content-Type-Options: nosniff`.

### `DELETE /api/attachments/:id`
Menghapus metadata lampiran di database sekaligus file fisiknya di disk.
- **Akses**: Pengunggah lampiran, Owner project, atau Admin (member lain → `403`).

**Response `200 OK`:**
```json
{ "message": "Lampiran dihapus" }
```

---

## 6. Admin User Management (`/api/admin/users`)

Seluruh endpoint pada bagian ini **khusus role `ADMIN`** (Member biasa mendapat `403 Forbidden`).

### `GET /api/admin/users`
Mengambil daftar seluruh user di sistem.
- **Query Parameter (opsional)**: `q` — pencarian case-insensitive pada `name` dan `email`.

**Response `200 OK`:**
```json
[
  {
    "id": "...",
    "name": "Admin Demo",
    "email": "admin@example.com",
    "role": "ADMIN",
    "createdAt": "2026-12-17T12:00:00.000Z",
    "_count": {
      "ownedProjects": 0,
      "memberships": 0
    }
  }
]
```

### `PATCH /api/admin/users/:id`
Mengubah role seorang user (`ADMIN` atau `MEMBER`).
- Tidak dapat mengubah role akun sendiri (`400`).

**Request Body:**
```json
{
  "role": "ADMIN"
}
```

**Response `200 OK`:**
```json
{
  "id": "...",
  "name": "Member Dua",
  "email": "member2@example.com",
  "role": "ADMIN"
}
```

### `DELETE /api/admin/users/:id`
Menghapus user dari sistem.
- Tidak dapat menghapus akun sendiri (`400`).
- Ditolak dengan `409 Conflict` jika user masih memiliki project (`ownerId`), task (`createdById`), atau lampiran (`uploadedById`).

**Response `200 OK`:**
```json
{ "message": "User dihapus" }
```
