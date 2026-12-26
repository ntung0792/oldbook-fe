import { expect, test, type Page } from "@playwright/test";
import { addBook, noSidewaysScroll, signIn } from "./helpers";

const open = (page: Page) => page.getByRole("button", { name: "Hỏi trợ lý tìm sách" }).click();
const agree = (page: Page) => page.getByRole("button", { name: "Tôi đồng ý, bắt đầu" }).click();
const box = (page: Page) => page.getByLabel("Câu hỏi của bạn");

async function ask(page: Page, question: string) {
  await box(page).fill(question);
  await box(page).press("Enter");
  await expect(page.getByText("Đang tìm trong kho…")).toHaveCount(0);
}

test("a reader agrees, describes a wish, follows up and opens the book", async ({ page, browser }) => {
  const stamp = Date.now();
  await signIn(page);
  await addBook(page, { title: `Bóng tối ${stamp}`, price: "90.000", description: `Thám tử lần theo vụ án mạng ${stamp}` });
  await addBook(page, { title: `Căn phòng ${stamp}`, price: "40.000", description: `Thám tử già và vụ án cũ ${stamp}` });
  await page.waitForTimeout(3000); // the background job runs every second in this set-up

  const reader = await (await browser.newContext({ baseURL: "http://localhost:3000", viewport: { width: 360, height: 740 } })).newPage();
  const sent: string[] = [];
  reader.on("request", (request) => request.url().endsWith("/api/chat") && sent.push(request.postData() ?? ""));

  await reader.goto("/");
  await reader.getByRole("button", { name: "Hỏi trợ lý tìm sách" }).focus();
  await reader.keyboard.press("Enter");
  await expect(reader.getByText("Bạn sắp trò chuyện với AI")).toBeVisible();
  await expect(reader.getByText("Tin nhắn được gửi tới OpenAI")).toBeVisible();
  await expect(box(reader)).toHaveCount(0);
  expect(sent).toHaveLength(0);
  await reader.getByRole("button", { name: "Tôi đồng ý, bắt đầu" }).focus();
  await reader.keyboard.press("Enter");
  await expect(box(reader)).toBeFocused();

  await ask(reader, `truyện trinh thám ${stamp}`);
  const dialog = reader.getByRole("dialog");
  await expect(dialog.getByRole("link", { name: new RegExp(`Bóng tối ${stamp}`) })).toContainText("90.000 ₫");
  await expect(dialog.getByRole("link", { name: new RegExp(`Căn phòng ${stamp}`) })).toContainText("gần với điều bạn tìm");
  await noSidewaysScroll(reader);

  await ask(reader, "có cuốn nào rẻ hơn 41.000 không");
  expect(JSON.parse(sent[1]).history).toHaveLength(2);
  expect(sent[1]).toContain("90.000");

  await dialog.getByRole("link", { name: new RegExp(`Căn phòng ${stamp}`) }).first().click();
  await expect(reader.getByRole("heading", { level: 1 })).toContainText(`Căn phòng ${stamp}`);

  await reader.reload();
  await open(reader);
  await expect(reader.getByText("Bạn sắp trò chuyện với AI")).toBeVisible();
});

test("no match, off topic, session limit and failure each have a clear message", async ({ page }) => {
  await page.goto("/gioi-thieu");
  await open(page);
  await agree(page);
  await ask(page, "zzzz qqqq");
  await expect(page.getByText("Hiện kho chưa có cuốn nào hợp")).toBeVisible();
  await ask(page, "thời tiết hôm nay thế nào");
  await expect(page.getByText("Mình chỉ giúp tìm sách")).toBeVisible();
  await ask(page, "thời tiết ngày mai");
  await ask(page, "thời tiết ngày kia");
  await ask(page, "thời tiết tuần sau"); // the test backend allows 4 questions per session
  await expect(page.getByText("đã dùng hết số câu hỏi của cuộc trò chuyện này")).toBeVisible();
  await page.route("**/api/chat", (route) => route.abort());
  await ask(page, "còn ai ở đó không");
  await expect(page.getByText("Không kết nối được.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("the chat button is hidden when the chat is unavailable", async ({ page }) => {
  await page.goto("http://localhost:3001/gioi-thieu");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hỏi trợ lý tìm sách" })).toHaveCount(0);
});

test("information pages are linked from every public page and complete", async ({ page }) => {
  for (const from of ["/", "/gioi-thieu", "/quyen-rieng-tu", "/khong-co"]) {
    await page.goto(from);
    const footer = page.getByRole("navigation", { name: "Cuối trang" });
    await expect(footer.getByRole("link", { name: "Giới thiệu và liên hệ" })).toBeVisible();
    await expect(footer.getByRole("link", { name: "Quyền riêng tư" })).toBeVisible();
  }
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/quyen-rieng-tu");
  for (const fact of ["OpenAI", "30 ngày", "không lưu tin nhắn", "Địa chỉ mạng", "24 giờ"]) {
    await expect(page.getByRole("article")).toContainText(fact);
  }
  await noSidewaysScroll(page);
});
