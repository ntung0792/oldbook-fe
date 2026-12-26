import { expect, test, type Page } from "@playwright/test";

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

for (const width of [360, 1280]) {
  test(`shell fits at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Kho sách" })).toBeVisible();
    await expect(page.getByText("Trang demo")).toBeVisible();
    await noSidewaysScroll(page);
  });
}

test("keyboard reaches the content link and the navigation", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Đến nội dung chính")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Kho sách" })).toBeFocused();
  const outline = await page.locator(":focus").evaluate((e) => getComputedStyle(e).outlineStyle);
  expect(outline).toBe("solid");
});

test("unknown address shows a Vietnamese page", async ({ page }) => {
  const response = await page.goto("/khong-co");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Không tìm thấy trang này" })).toBeVisible();
});

test("backend down shows a Vietnamese error page", async ({ page }) => {
  await page.goto("http://localhost:3001/");
  await expect(page.getByRole("heading", { name: "Trang tạm thời chưa mở được" })).toBeVisible();
});
