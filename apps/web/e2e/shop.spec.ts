import { expect, test, type Page } from "@playwright/test";

async function gotoHydrated(page: Page, path: string) {
  await page.goto(path);
  const header = page.locator("header");
  await expect(
    header
      .getByRole("link", { name: "Login" })
      .or(header.getByRole("button", { name: "Logout" })),
  ).toBeVisible();
}

async function createPendingOrder(page: Page): Promise<string> {
  await gotoHydrated(page, "/products");
  await page.locator('a[href^="/products/"]').first().click();
  await page.getByRole("button", { name: "Tambah ke Cart" }).click();
  await expect(page.getByTestId("cart-badge")).toHaveText("1");
  await page.getByRole("link", { name: /Cart/ }).click();
  await page.getByRole("link", { name: "Lanjut ke Checkout" }).click();

  await page.getByLabel("Nama").fill("Pembeli E2E");
  await page.getByLabel("Email").fill(`e2e-${Date.now()}@example.com`);
  await page.getByLabel("Telepon").fill("081234567890");
  await page.getByLabel("Alamat Pengiriman").fill(
    "Jl. Contoh nomor 10, Bandung",
  );

  await page.getByRole("button", { name: "Buat Pesanan" }).click();
  await page.waitForURL(/\/order\/ORD-[A-Z0-9]{8}$/);
  return page.url();
}

test("home dan halaman produk menampilkan kartu produk", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Maranatha", exact: true }),
  ).toBeVisible();
  await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();

  await page.goto("/products");
  await expect(
    page.getByRole("heading", { name: "Semua Produk" }),
  ).toBeVisible();
  await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();
});

test("tambah produk ke cart dan jumlah tetap ada setelah reload", async ({
  page,
}) => {
  await gotoHydrated(page, "/products");
  await page.locator('a[href^="/products/"]').first().click();
  await page.getByRole("button", { name: "Tambah ke Cart" }).click();

  await expect(page.getByTestId("cart-badge")).toHaveText("1");
  await page.getByRole("link", { name: /Cart/ }).click();
  await expect(page.locator('input[type="number"]').first()).toHaveValue("1");

  await page.reload();
  await expect(page.locator('input[type="number"]').first()).toHaveValue("1");
});

test("checkout membuat order pending dengan instruksi transfer", async ({
  page,
}) => {
  await createPendingOrder(page);

  await expect(
    page.getByText("Menunggu Pembayaran", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Instruksi Pembayaran" }),
  ).toBeVisible();
  await expect(page.getByText(/Transfer/)).toBeVisible();
});

test("admin approve order lalu halaman order menunjukkan paid", async ({
  page,
}) => {
  const orderUrl = await createPendingOrder(page);
  const orderCode = new URL(orderUrl).pathname.split("/").pop()!;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword) {
    throw new Error("Set ADMIN_PASSWORD dari .env sebelum menjalankan E2E.");
  }

  await gotoHydrated(page, "/admin");
  await page.getByLabel("Password Admin").fill(adminPassword);
  await page.getByRole("button", { name: "Masuk" }).click();

  const orderRow = page.getByText(orderCode).locator("xpath=../../..");
  await orderRow.getByRole("button", { name: "Approve" }).click();
  await expect(orderRow).toBeHidden();

  await page.goto(orderUrl);
  await expect(page.getByText("Sudah Dibayar", { exact: true })).toBeVisible();
  await expect(page.getByText(/Pembayaran diterima/)).toBeVisible();
});

test("register member, login, lalu logout", async ({ page }) => {
  const name = "Member E2E";
  const email = `member-e2e-${Date.now()}@example.com`;
  const password = "PasswordE2E123";

  await gotoHydrated(page, "/register");
  await page.getByLabel("Nama").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password (min. 6 karakter)").fill(password);
  await page.getByRole("button", { name: "Daftar" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Logout" }).click();

  await page.getByRole("link", { name: "Login" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Login" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
});
