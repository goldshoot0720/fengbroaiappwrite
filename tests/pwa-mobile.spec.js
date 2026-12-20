const { test, expect } = require("@playwright/test");
const { createServer } = require("node:http");
const { readFileSync } = require("node:fs");

test.use({ viewport: { width: 384, height: 832 }, hasTouch: true, isMobile: true });

test("手機切換模組後可返回首頁及前進", async ({ page }) => {
  await page.goto("/");
  const home = page.getByText("今日總覽", { exact: true }).first();
  await expect(home).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(384);
  const shortcut = page.getByRole("button", { name: /訂閱管理.*扣款日|前往鋒兄設定/ }).first();
  await expect(shortcut).toBeVisible({ timeout: 60000 });
  const target = (await shortcut.innerText()).includes("設定") ? "settings" : "subscription";
  await shortcut.tap();
  await expect(home).toBeHidden();
  await page.goBack();
  await expect(home).toBeVisible();
  await page.goForward();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("fengbro:last-module"))).toBe(target);
});

test("啟動遇到空白 503 可重試原網址", async ({ page }) => {
  let unavailable = false;
  const server = createServer((req, res) => {
    if (req.url === "/sw.js" || req.url === "/offline.html") {
      res.setHeader("Content-Type", req.url.endsWith(".js") ? "application/javascript" : "text/html; charset=utf-8");
      res.end(readFileSync("public" + req.url));
    } else {
      res.writeHead(unavailable ? 503 : 200, { "Content-Type": "text/html" });
      res.end(unavailable ? "" : "ready");
    }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/?launch=1`;
    await page.goto(url);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    unavailable = true;
    await page.reload();
    const retry = page.getByRole("button", { name: "重新整理" });
    await expect(retry).toBeVisible();
    unavailable = false;
    await retry.tap();
    await expect(page.locator("body")).toHaveText("ready");
    await expect(page).toHaveURL(url);
  } finally {
    server.close();
    server.closeAllConnections();
  }
});
