import { expect, type Page } from "@playwright/test";

/** The local-only account of the throw-away backend. */
export async function signIn(page: Page) {
  await page.goto("/quan-tri/dang-nhap");
  await page.getByLabel("Tên đăng nhập").fill("admin");
  await page.getByLabel("Mật khẩu").fill("mat-khau-thu");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("heading", { name: "Tất cả sách" })).toBeVisible();
}

export async function addBook(page: Page, book: { title: string; author?: string; price?: string; category?: string; description?: string; publish?: boolean }) {
  await page.goto("/quan-tri/sach/moi");
  await page.getByLabel("Tên sách").fill(book.title);
  await page.getByLabel("Tác giả").fill(book.author ?? "Không rõ");
  await page.getByLabel("Giá (₫)").fill(book.price ?? "50.000");
  await page.getByLabel("Thể loại").selectOption({ label: book.category ?? "Khác" });
  if (book.description) await page.getByLabel("Mô tả").fill(book.description);
  await page.getByRole("button", { name: book.publish === false ? "Lưu" : "Đăng bán" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Đã/ })).toBeVisible();
}

export async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

/** Tab skips links in WebKit unless the visitor turns a Safari setting on, so these tests need another engine. */
export const TAB_SKIPS_LINKS = "Tab does not reach links in WebKit by default";
