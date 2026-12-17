const { test, expect } = require("@playwright/test");
const path = require("node:path");

const script = path.resolve(__dirname, "../apps/FengbroAppwrite/Android/src/main/assets/export.js");

for (const attached of [true, false]) {
  test(`Android exports a CSV exactly once with a ${attached ? "visible" : "detached"} link`, async ({ page }) => {
    await page.route("https://app.example.test/", route =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }));
    await page.goto("https://app.example.test/");
    // WebView can invoke onPageFinished more than once for one document.
    await page.addScriptTag({ path: script });
    await page.addScriptTag({ path: script });
    const csv = "\uFEFF名稱,價格\n街口支付,30";
    await page.evaluate(({ attached, csv }) => {
      const channel = new MessageChannel();
      window.exportsReceived = [];
      channel.port1.onmessage = event => window.exportsReceived.push(JSON.parse(event.data));
      window.dispatchEvent(new MessageEvent("message", {
        data: "fengbro-export", ports: [channel.port2],
      }));
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
      link.download = "訂閱.csv";
      if (attached) document.body.append(link);
      link.click();
      URL.revokeObjectURL(link.href);
    }, { attached, csv });
    await expect.poll(() => page.evaluate(() => window.exportsReceived)).toEqual([{
      name: "訂閱.csv", type: expect.stringMatching(/^text\/csv(;|$)/), data: Buffer.from(csv).toString("base64"),
    }]);
  });
}
