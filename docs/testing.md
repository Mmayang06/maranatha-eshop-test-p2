# Panduan Testing

Dokumen ini merangkum daftar test yang ada di repo, cara menjalankannya, pola penulisan test baru, daftar kode error API, dan solusi untuk masalah yang sering muncul.

## Peta Test

| File | Apa yang Diuji | Jenis | Kebutuhan |
|---|---|---|---|
| `apps/api/tests/unit/auth.test.ts` | `adminToken`, `adminPasswordMatches` (termasuk beda panjang string) | Unit | Tanpa DB & jaringan |
| `apps/api/tests/unit/createOrderSchema.test.ts` | Validasi `createOrderSchema` dari `shared` (email, qty max 99, alamat min 10 karakter, strip field harga) | Unit | Tanpa DB & jaringan |
| `apps/api/tests/unit/env.test.ts` | `envFromProcess` untuk env lengkap dan error saat env wajib kosong | Unit | Tanpa DB & jaringan |
| `apps/api/tests/unit/member-session.test.ts` | `memberToken` dan `memberIdFromCookie` | Unit | Tanpa DB & jaringan |
| `apps/api/tests/unit/order-code.test.ts` | Format kode `ORD-` + 8 karakter tanpa `I/O/0/1` | Unit | Tanpa DB & jaringan |
| `apps/api/tests/unit/s3.test.ts` | `createS3Presigner`: tolak content-type non-gambar dan bentuk key `products/<uuid>-<nama>` | Unit | Tanpa DB & jaringan |
| `apps/api/tests/db.test.ts` | Skema tabel, data seed (8 produk + member demo), idempotensi seed, keunikan `orders.code` | Integration | `mysql-test` (`:3308`) |
| `apps/api/tests/products.test.ts` | `GET /api/products`, `GET /api/products/:id`, `GET /health` | Integration | `mysql-test` (`:3308`) |
| `apps/api/tests/orders.test.ts` | `POST /api/orders` (total dihitung server, snapshot item, retry bentrok kode, member vs guest, batas qty/stok), `GET /api/orders/:code` tanpa PII | Integration | `mysql-test` (`:3308`) |
| `apps/api/tests/member-auth.test.ts` | Register, duplikasi email, login, `/api/auth/me`, logout | Integration | `mysql-test` (`:3308`) |
| `apps/api/tests/admin-auth.test.ts` | Login admin, atribut cookie, guard `/api/admin/*`, logout | Integration | `mysql-test` (`:3308`) |
| `apps/api/tests/admin-orders.test.ts` | List order admin, approve (status `paid` + `paidAt` + stok berkurang), cancel, guard state/stok | Integration | `mysql-test` (`:3308`) |
| `apps/api/tests/admin-products.test.ts` | CRUD produk admin (list, tambah, patch, arsip) dan `POST /api/admin/uploads/presign` | Integration | `mysql-test` (`:3308`) |
| `apps/web/e2e/shop.spec.ts` | SSR produk, cart + reload (`localStorage`), checkout `pending`, admin approve ke `paid`, register/login/logout member | E2E | `mysql` (`:3306`), API (`:8787`), Web (`:5173`), `.env` |

Helper bersama integration test ada di `apps/api/tests/setup.ts` (`setupTestDb`, `resetToSeed`, `getTestPool`, `teardownTestDb`).

## Cara Menjalankan

### 1. Unit Test (tanpa database)

Bisa dijalankan langsung dari root maupun `apps/api`:

```bash
bun test apps/api/tests/unit
```

Untuk menjalankan satu file saja:

```bash
bun test apps/api/tests/unit/order-code.test.ts
```

### 2. Integration + Unit Test API

Integration test memakai MySQL nyata di port `3308` (`maranatha_test`). `apps/api/tests/setup.ts` memakai `TEST_URL` (`mysql://root:root@localhost:3308/maranatha_test`), selaras dengan `DATABASE_URL_TEST` di `.env.example`.

```bash
# Nyalakan container mysql-test
docker compose up -d mysql-test

# Jalankan seluruh suite API dari folder apps/api
cd apps/api && bun test

# Atau filter satu file / nama test
cd apps/api && bun test tests/orders.test.ts
cd apps/api && bun test -t "member session"
```

> Selalu jalankan integration test dari folder `apps/api` karena `runMigrations()` membaca folder `./drizzle` relatif terhadap direktori kerja saat ini.

### 3. Typecheck

```bash
bun run typecheck            # tsc --noEmit untuk apps/api
bun run --filter web check   # svelte-check untuk apps/web
```

### 4. E2E Playwright (`apps/web`)

Pastikan MySQL dev di port `3306` sudah menyala, `.env` sudah ada, dan database sudah dimigrasi serta di-seed:

```bash
docker compose up -d mysql
cp .env.example .env          # lewati jika .env sudah ada
bun run db:migrate && bun run db:seed
```

Setelah itu jalankan Playwright dari `apps/web` (install browser cukup sekali):

```bash
cd apps/web
bunx playwright install chromium
bunx playwright test
```

`apps/web/playwright.config.ts` otomatis menyalakan server API (`:8787`) dan Vite web (`:5173`) lewat `webServer`. Test admin membutuhkan `ADMIN_PASSWORD` di `.env`.

## Cara Menulis Test Baru

### Pola API Test (`buildApp` + `app.request`)

Test API memanggil route secara in-process lewat `buildApp({ pool, env })` tanpa membuka port jaringan. Untuk endpoint terproteksi, cookie dipalsukan memakai `adminToken` / `memberToken` dari `src/lib/` daripada login ulang di setiap test. Panggil `resetToSeed()` pada test yang sensitif terhadap jumlah/isi data awal.

Contoh pola dari `apps/api/tests/admin-auth.test.ts`:

```ts
import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { setupTestDb, getTestPool, teardownTestDb } from "./setup";
import { buildApp } from "../src/app";
import { adminToken, ADMIN_COOKIE } from "../src/lib/auth";
import type { Env } from "../src/env";

let pool: ReturnType<typeof getTestPool>;

beforeAll(async () => {
  await setupTestDb();
  pool = getTestPool();
});

afterAll(async () => {
  await teardownTestDb();
});

const env: Env = {
  adminPassword: "secret-admin",
  adminSessionSecret: "test-secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

describe("contoh endpoint admin", () => {
  test("menolak request tanpa cookie", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/me");
    expect(res.status).toBe(401);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("UNAUTHORIZED");
  });

  test("menerima cookie admin yang valid", async () => {
    const app = buildApp({ pool, env });
    const res = await app.request("/api/admin/me", {
      headers: { cookie: `${ADMIN_COOKIE}=${adminToken(env.adminSessionSecret)}` },
    });
    expect(res.status).toBe(200);
  });
});
```

Catatan untuk query SQL mentah di test (`pool.query`): `mysql2/promise` mewajibkan tipe baris meng-extend `RowDataPacket`, misalnya `pool.query<(RowDataPacket & { id: number })[]>(...)`, agar `bun run typecheck` lolos.

### Pola Playwright (`apps/web/e2e/`)

Test E2E berinteraksi lewat label, role, atau `data-testid` di UI tanpa mengakses state internal SvelteKit. Gunakan helper `gotoHydrated` dari `apps/web/e2e/shop.spec.ts` saat halaman membutuhkan interaksi client-side setelah SSR terhidrasi:

```ts
import { expect, test } from "@playwright/test";

test("halaman produk tampil", async ({ page }) => {
  await page.goto("/products");
  await expect(page.getByRole("heading", { name: "Semua Produk" })).toBeVisible();
  await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();
});
```

## Konvensi Penamaan & Struktur

- `apps/api/tests/unit/*.test.ts` — unit test murni; dilarang menyentuh DB, jaringan, atau mengimpor `src/index.ts`.
- `apps/api/tests/*.test.ts` — integration test API dengan `mysql-test` (`:3308`).
- `apps/web/e2e/*.spec.ts` — E2E test Playwright.

## Kontrak Error API

Semua response error API memakai JSON `{ error: "KODE" }` dengan kode huruf kapital. Test harus melakukan assertion persis terhadap `body.error`:

| Kode Error | HTTP Status | Kapan Terjadi |
|---|---|---|
| `VALIDATION` | `400` | Input body tidak lolos validasi zod atau field wajib kurang |
| `PRODUCT_UNAVAILABLE` | `400` | Produk tidak ditemukan atau sedang nonaktif (`isActive = false`) saat checkout |
| `INVALID_CONTENT_TYPE` | `400` | Tipe file upload bukan `image/jpeg`, `image/png`, atau `image/webp` |
| `UNAUTHORIZED` | `401` | Cookie sesi admin/member tidak ada atau tidak valid |
| `WRONG_PASSWORD` | `401` | Password login admin salah |
| `WRONG_CREDENTIALS` | `401` | Email atau password login member salah |
| `NOT_FOUND` | `404` | Produk atau order dengan id/kode terkait tidak ditemukan |
| `EMAIL_TAKEN` | `409` | Email sudah terdaftar saat register member |
| `OUT_OF_STOCK` | `409` | Stok tidak cukup saat checkout (menyertakan `items: [{ productId, available }]`) atau saat admin approve |
| `INVALID_STATE` | `409` | Approve/cancel order yang statusnya bukan `pending` |
| `INTERNAL` | `500` | Kegagalan internal saat membuat order (mis. melebihi batas retry kode order) |

## Pemecahan Masalah Umum

- **`ER_ACCESS_DENIED` atau koneksi ditolak ke `:3308`**: pastikan container `mysql-test` sudah jalan (`docker compose up -d mysql-test`) dan tunggu beberapa detik sampai healthcheck MySQL selesai.
- **Migrasi tidak ditemukan (`ENOENT: ./drizzle/...`)**: penyebabnya `bun test` dijalankan dari root repo (`bun run test`). Pindah ke direktori API dulu (`cd apps/api && bun test`).
- **Port `3308` atau `3306` bentrok**: ada instance MySQL lain (lokal atau container proyek lain) yang sudah memakai port tersebut. Hentikan service MySQL yang bentrok sebelum menyalakan container Compose.
- **Test integration flaky atau jumlah produk tidak sesuai**: kemungkinan ada test lain yang menambah/menghapus data tanpa reset. Panggil `await resetToSeed()` di awal test yang bergantung pada kondisi seed awal, dan jangan jalankan dua proses `bun test` secara bersamaan terhadap `mysql-test` yang sama.
- **Playwright gagal di halaman `/admin`**: cek apakah file `.env` sudah ada di root dan `ADMIN_PASSWORD` terisi, lalu pastikan `bun run db:migrate && bun run db:seed` sudah dijalankan ke database `:3306`.
