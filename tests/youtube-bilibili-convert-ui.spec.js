const { test, expect } = require("@playwright/test");

const api = "/api/youtube-bilibili-convert";
const sample = "https://www.bilibili.com/video/BV1Cq4M6PExt";

test.use({ headless: true, video: "off", launchOptions: { slowMo: 0 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("fengbro:last-module", "youtube-bilibili-convert"));
  await page.route("**" + api, (route) => route.fulfill({
    json: { available: true, ytDlp: "yt-dlp", ffmpeg: "ffmpeg", installHint: [] },
  }));
});

for (const [device, width] of [["desktop", 1440], ["mobile", 390]]) {
  test(device + " remembers URLs and restores them to the chosen field", async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const summary = page.getByRole("button", { name: /最近瀏覽紀錄/ });
    const input = page.getByRole("textbox", { name: "影片網址", exact: true });
    await input.fill(sample + "?vd_source=tracking");
    await input.press("Tab");
    await page.reload();
    await summary.click();
    const openVideo = page.getByRole("link", { name: "開啟原影片：" + sample, exact: true });
    await expect(openVideo).toHaveAttribute("href", sample);
    await page.getByRole("button", { name: "3 組" }).click();
    await page.getByLabel("填入位置").selectOption("2");
    await page.getByRole("button", { name: "填入網址 3：" + sample, exact: true }).click();
    await expect(page.getByRole("textbox", { name: "影片網址 3", exact: true })).toHaveValue(sample);
    await expect(openVideo).toHaveCount(1);
    await page.getByRole("button", { name: "清除網址", exact: true }).click();
    await expect(openVideo).toBeVisible();
    await summary.click();
    await expect(summary).toHaveAttribute("aria-expanded", "false");
    const clearHistory = page.getByRole("button", { name: "清空瀏覽紀錄" });
    await clearHistory.click();
    await expect(clearHistory).toBeDisabled();
    await page.reload();
    await summary.click();
    await expect(page.getByText("目前沒有瀏覽紀錄。")).toBeVisible();
    await expect(openVideo).toHaveCount(0);
    const bounds = await page.locator("section[aria-labelledby='ytbili-heading']").boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
  });
}

test("reports source and file progress while logs are collapsed", async ({ page }) => {
  await page.addInitScript((endpoint) => {
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = (resource, init) => {
      if (resource !== endpoint || init?.method !== "POST") return fetchOriginal(resource, init);
      const stream = new ReadableStream({
        start(controller) {
          window.sendConvertEvent = (event) => {
            controller.enqueue(new TextEncoder().encode(JSON.stringify(event) + "\n"));
            if (event.type === "done" || event.type === "error") controller.close();
          };
        },
      });
      return Promise.resolve(new Response(stream, { headers: { "Content-Type": "application/x-ndjson" } }));
    };
  }, api);
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "記錄", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("textbox", { name: "影片網址", exact: true }).fill(sample);
  await page.getByRole("button", { name: "轉成 MP3", exact: true }).click();
  const bar = page.getByRole("progressbar", { name: "下載進度" });
  await expect(bar).toBeVisible();
  await expect(bar).not.toHaveAttribute("value", /.+/);
  const send = (event) => page.evaluate((value) => window.sendConvertEvent(value), event);
  await send({ type: "status", message: "正在下載來源串流", percent: 37.5 });
  await expect(bar).toHaveAttribute("value", "37.5");
  await send({ type: "log", line: "source transfer in progress" });
  await toggle.focus();
  await toggle.press("Enter");
  await expect(page.locator("#ytbili-log")).toContainText("source transfer in progress");
  await toggle.press("Space");
  await expect(page.locator("#ytbili-log")).toBeHidden();
  await send({ type: "status", message: "打包輸出檔…" });
  await expect(bar).not.toHaveAttribute("value", /.+/);
  await send({ type: "file_start", filename: "test.mp3", size: 4, success: 1, total: 1 });
  await send({ type: "file_chunk", data: "YWI=" });
  await expect(bar).toHaveAttribute("value", "50");
  const download = page.waitForEvent("download");
  await send({ type: "file_chunk", data: "Y2Q=" });
  await send({ type: "file_end" });
  expect((await download).suggestedFilename()).toBe("test.mp3");
  await send({ type: "done" });
  await expect(bar).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});
