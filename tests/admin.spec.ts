import { expect, test } from "@playwright/test";
import { addBook, noSidewaysScroll, signIn } from "./helpers";

test("signs in, stays out when signed out", async ({ page, request }) => {
  await page.goto("/quan-tri");
  await expect(page).toHaveURL(/dang-nhap/);
  await page.getByLabel("Tên đăng nhập").fill("admin");
  await page.getByLabel("Mật khẩu").fill("sai");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByText("Tên đăng nhập hoặc mật khẩu không đúng.")).toBeVisible();

  await signIn(page);
  await page.route("**/api/auth/logout", (route) => route.abort(), { times: 1 });
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page.getByText("Chưa đăng xuất được.")).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/dang-nhap/);
  await page.goto("/quan-tri/sach/moi");
  await expect(page).toHaveURL(/dang-nhap/);
  expect((await request.get("/api/admin/books")).status()).toBe(401);
});

test("a book's life: draft, cover, publish, sold, deleted", async ({ page }) => {
  const title = `Sách thử ${Date.now()}`;
  await signIn(page);
  await page.goto("/quan-tri/sach/moi");
  await page.getByLabel("Tên sách").fill(title);
  await page.getByLabel("Giá (₫)").fill("10.5");
  await page.getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByLabel("Giá (₫)")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Giá (₫)").fill("50.000");
  await page.getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("Đã lưu.")).toBeVisible();

  await page.getByRole("button", { name: "Đăng bán" }).click();
  await expect(page.getByText("Cần có tác giả để đăng bán.")).toBeVisible();
  await expect(page.getByText("Cần chọn thể loại để đăng bán.")).toBeVisible();

  const upload = page.getByLabel("Chọn ảnh");
  await upload.setInputFiles({ name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture") });
  await expect(page.locator("#file-error")).toContainText("JPEG hoặc PNG");
  await upload.setInputFiles({ name: "big.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(page.locator("#file-error")).toContainText("10 MB");
  await upload.setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: await page.screenshot() });
  await expect(page.getByText("Đã lưu ảnh bìa.")).toBeVisible();
  const cover = page.getByAltText(`Bìa sách ${title}`);
  await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);

  await page.getByLabel("Tác giả").fill("Không rõ");
  await page.getByLabel("Thể loại").selectOption({ label: "Thiếu nhi" });
  await page.getByRole("button", { name: "Đăng bán" }).click();
  await expect(page.getByText('Đã chuyển sang "Đang bán".')).toBeVisible();
  const address = await page.getByRole("link", { name: "Xem trang sách" }).getAttribute("href");

  await page.setViewportSize({ width: 360, height: 800 });
  await noSidewaysScroll(page);
  await page.goto(`/quan-tri?q=${encodeURIComponent(title)}&status=AVAILABLE`);
  await noSidewaysScroll(page);
  await page.getByRole("button", { name: `Đánh dấu đã bán: ${title}` }).click();
  await expect(page.getByText("Không có cuốn nào phù hợp.")).toBeVisible();

  await page.goto(`/quan-tri?q=${encodeURIComponent(title)}`);
  await page.getByRole("link", { name: title }).click();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  let question = "";
  page.once("dialog", (dialog) => { question = dialog.message(); dialog.accept(); });
  await page.getByRole("button", { name: "Xóa vĩnh viễn" }).click();
  await expect(page).toHaveURL(/\/quan-tri$/);
  expect(question).toContain(title);
  expect(question).toContain("không thể hoàn tác");
  expect((await page.goto(address!))?.status()).toBe(404);
});

test("the later of two tabs is told to reload", async ({ page, context }) => {
  await signIn(page);
  await addBook(page, { title: "Hai thẻ trình duyệt", publish: false });
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByLabel("Tác giả").fill("Người khác");
  await other.getByRole("button", { name: "Lưu" }).click();
  await expect(other.getByText("Đã lưu.")).toBeVisible();
  await page.getByRole("button", { name: "Lưu" }).click();
  await expect(page.getByText("Vui lòng tải lại trang.")).toBeVisible();
});
