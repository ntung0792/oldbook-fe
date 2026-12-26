import { expect, test } from "@playwright/test";
import { addBook, noSidewaysScroll, signIn } from "./helpers";

test("readers browse, search and open a book", async ({ page, request, context, browser, browserName }) => {
  const stamp = Date.now();
  await signIn(page);
  await addBook(page, { title: `Đất phương Nam ${stamp}`, author: "Đoàn Giỏi", price: "45.000", category: "Thiếu nhi", description: "Hành trình của cậu bé An.\nMiền Tây Nam Bộ." });
  await addBook(page, { title: `Chuyện khác ${stamp}`, price: "120.000" });

  const reader = await (await browser.newContext({ baseURL: "http://localhost:3000", permissions: browserName === "webkit" ? ["clipboard-read"] : ["clipboard-read", "clipboard-write"] })).newPage();
  await reader.goto("/");
  await expect(reader.locator("main li").first()).toContainText(`Chuyện khác ${stamp}`);

  await reader.getByRole("searchbox").fill(`dat phuong ${stamp}`);
  await reader.getByRole("button", { name: "Tìm", exact: true }).click();
  await expect(reader.getByText("1 cuốn đang có")).toBeVisible();
  await reader.getByLabel("Thể loại").selectOption({ label: "Khác" });
  await reader.getByRole("button", { name: "Tìm", exact: true }).click();
  await expect(reader.getByText("Chưa có cuốn nào khớp.")).toBeVisible();
  await reader.getByRole("link", { name: "Xem tất cả" }).click();
  await expect(reader.locator("main li").first()).toBeVisible();

  await reader.goto(`/?q=${stamp}&sort=price-asc`);
  await expect(reader.locator("main li").first()).toContainText("45.000 ₫");
  await reader.setViewportSize({ width: 360, height: 800 });
  await noSidewaysScroll(reader);

  await reader.getByRole("link", { name: /Đất phương Nam/ }).click();
  await expect(reader.getByRole("heading", { level: 1 })).toContainText("Đất phương Nam");
  await noSidewaysScroll(reader);
  await expect(reader.getByRole("link", { name: "Gọi 0900 000 000" })).toHaveAttribute("href", "tel:0900000000");
  await expect(reader.getByRole("link", { name: "Nhắn Zalo" })).toHaveAttribute("href", "https://zalo.me/0900000000");
  await expect(reader.getByRole("link", { name: "Gửi email" })).toHaveAttribute("href", /^mailto:tiem@example.com\?subject=.*OB-/);
  await expect(reader.getByText("ISBN")).toHaveCount(0);
  await reader.getByRole("button", { name: "Chép mã" }).click();
  await expect(reader.getByText("Đã chép mã")).toBeVisible();
  expect(await reader.evaluate(() => navigator.clipboard.readText())).toMatch(/^OB-\d{6}$/);

  // What a search engine receives, without running scripts.
  const address = new URL(reader.url()).pathname;
  const html = await (await request.get(address)).text();
  expect(html).toContain("Hành trình của cậu bé An.");
  expect(html).toMatch(/<title>Đất phương Nam/);
  expect(html).toMatch(/<meta name="description" content="Hành trình/);
  expect(html.replace(/\s/g, " ")).toContain("45.000 ₫");

  // Sold: the shared link still opens, without a way to buy.
  await page.goto(`/quan-tri?q=${encodeURIComponent(`Đất phương Nam ${stamp}`)}`);
  await page.getByRole("button", { name: /Đánh dấu đã bán/ }).click();
  await expect(page.getByRole("button", { name: /Đánh dấu đã bán/ })).toHaveCount(0);
  await reader.reload();
  await expect(reader.getByText("Đã bán", { exact: true })).toBeVisible();
  await expect(reader.getByRole("link", { name: /Gọi/ })).toHaveCount(0);
  await reader.goto(`/?q=dat+phuong+${stamp}`);
  await expect(reader.getByText("0 cuốn đang có")).toBeVisible();
  await context.close();
});

test("hostile text is shown, not run", async ({ page }) => {
  await signIn(page);
  await addBook(page, { title: "<img src=x onerror=alert(1)>", description: "<script>alert(2)</script>" });
  page.on("dialog", () => { throw new Error("script ran"); });
  await page.getByRole("link", { name: "Xem trang sách" }).click();
  await expect(page.getByRole("heading", { name: "<img src=x onerror=alert(1)>" })).toBeVisible();
  await expect(page.getByText("<script>alert(2)</script>")).toBeVisible();
});

test("wrong book addresses return not found", async ({ request }) => {
  for (const path of ["/sach/999999999-khong-co", "/sach/abc", "/sach/12abc"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});
