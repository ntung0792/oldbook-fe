import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { addBook, noSidewaysScroll, signIn, TAB_SKIPS_LINKS } from "./helpers";

/** Automated WCAG 2.2 A and AA rules. They find common faults, not every one: keyboard use has its own tests. */
async function check(page: Page, name: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  const found = violations.flatMap((rule) => rule.nodes.map((node) => `${rule.id}: ${node.target.join(" ")}`));
  expect.soft(found, name).toEqual([]);
  await noSidewaysScroll(page);
}

for (const width of [360, 1280]) {
  test(`every page passes the accessibility check at ${width} px`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width, height: 800 });
    const title = `Dễ đọc ${width} ${Date.now()}`;

    await page.goto("/quan-tri/dang-nhap");
    await check(page, "sign in");
    await page.getByLabel("Tên đăng nhập").fill("admin");
    await page.getByLabel("Mật khẩu").fill("sai");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page.getByText("Tên đăng nhập hoặc mật khẩu không đúng.")).toBeVisible();
    await check(page, "sign in refused");
    await signIn(page);
    await check(page, "book list");
    await page.goto("/quan-tri/sach/moi");
    await check(page, "new book");
    await page.getByRole("button", { name: "Đăng bán" }).click();
    await expect(page.locator("[aria-invalid=true]").first()).toBeVisible();
    await check(page, "new book with errors");
    await addBook(page, { title, description: `Cuốn sách ${title}` });
    await page.getByLabel("Chọn ảnh").setInputFiles({ name: "bia.png", mimeType: "image/png", buffer: await page.screenshot() });
    await expect(page.getByAltText(`Bìa sách ${title}`)).toBeVisible();
    await check(page, "edit book");
    await page.waitForTimeout(3000); // the background job that prepares books for the chat runs every second here

    for (const path of ["/", "/?q=zzzzqqqq", "/gioi-thieu", "/quyen-rieng-tu", "/khong-co", "http://localhost:3001/"]) {
      await page.goto(path);
      await check(page, path);
    }
    await page.goto(`/?q=${encodeURIComponent(title)}`);
    await check(page, "search result");
    await page.getByRole("link", { name: new RegExp(title) }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await check(page, "book");

    await page.getByRole("button", { name: "Hỏi trợ lý tìm sách" }).click();
    await check(page, "chat notice");
    await page.getByRole("button", { name: "Tôi đồng ý, bắt đầu" }).click();
    await check(page, "chat start");
    await page.getByLabel("Câu hỏi của bạn").fill(title);
    await page.getByLabel("Câu hỏi của bạn").press("Enter");
    await expect(page.getByRole("dialog").getByRole("link", { name: new RegExp(title) })).toBeVisible();
    await check(page, "chat answer");
    await page.route("**/api/chat", (route) => route.abort());
    await page.getByLabel("Câu hỏi của bạn").fill("còn cuốn nào không");
    await page.getByLabel("Câu hỏi của bạn").press("Enter");
    await expect(page.getByText("Không kết nối được.")).toBeVisible();
    await check(page, "chat failure");

    const book = page.url();
    await page.goto("/quan-tri");
    await page.getByRole("button", { name: `Đánh dấu đã bán: ${title}` }).click();
    await expect(page.getByRole("button", { name: `Đánh dấu đã bán: ${title}` })).toHaveCount(0);
    await page.goto(book);
    await expect(page.getByText("Đã bán", { exact: true })).toBeVisible();
    await check(page, "sold book");
  });
}

test("a reader searches, opens a book and reaches the contact links by keyboard alone", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", TAB_SKIPS_LINKS);
  const title = `Chỉ bàn phím ${Date.now()}`;
  await signIn(page);
  await addBook(page, { title });
  await page.goto("/");
  const tabTo = async (text: string) => {
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => {
        const element = document.activeElement as HTMLInputElement;
        return element.matches("a, button, input") ? `${element.placeholder ?? ""} ${element.textContent}` : "";
      });
      if (focused.includes(text)) return;
    }
    throw new Error(`Tab never reached "${text}"`);
  };
  await tabTo("Tên sách, tác giả hoặc ISBN");
  await page.keyboard.type(title);
  await page.keyboard.press("Enter");
  await expect(page.getByText("1 cuốn đang có")).toBeVisible();
  await tabTo(title);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await tabTo("Gọi 0900 000 000");
  await expect(page.getByRole("link", { name: "Gọi 0900 000 000" })).toBeFocused();
  await tabTo("Chép mã");
  await expect(page.getByRole("button", { name: "Chép mã" })).toBeFocused();
});
