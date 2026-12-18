const { test, expect } = require("@playwright/test");
const path = require("node:path");
const JSZip = require("jszip");

const script = path.resolve(__dirname, "../apps/FengbroAppwrite/Android/src/main/assets/export.js");

async function checkExport(page, attached, { name, type, bytes }) {
  await page.route("https://app.example.test/", route =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }));
  await page.goto("https://app.example.test/");
  // WebView can invoke onPageFinished more than once for one document.
  await page.addScriptTag({ path: script });
  await page.addScriptTag({ path: script });

  const browserDownloads = [];
  page.on("download", download => browserDownloads.push(download.suggestedFilename()));
  await page.evaluate(({ attached, name, type, bytes }) => {
    const channel = new MessageChannel();
    window.exportsReceived = [];
    channel.port1.onmessage = event => window.exportsReceived.push(JSON.parse(event.data));
    window.dispatchEvent(new MessageEvent("message", {
      data: "fengbro-export", ports: [channel.port2],
    }));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type }));
    link.download = name;
    if (attached) document.body.append(link);
    link.click();
    URL.revokeObjectURL(link.href);
  }, { attached, name, type, bytes: Array.from(bytes) });
  await page.waitForFunction(() => window.exportsReceived.length > 0, null, { timeout: 5000 });
  // Keep listening after the first export for a duplicate message or a browser download.
  await page.waitForTimeout(300);

  // Browsers can normalize MIME parameters such as the CSV charset.
  const [mime] = type.split(";");
  expect(await page.evaluate(() => window.exportsReceived)).toEqual([{
    name, type: expect.stringMatching(new RegExp(`^${mime}(;|$)`)),
    data: bytes.toString("base64"),
  }]);
  expect(browserDownloads).toEqual([]);
}

for (const attached of [true, false]) {
  const link = attached ? "an attached link" : "a detached link";
  test(`Android exports a CSV exactly once with ${link}`, async ({ page }) => {
    await checkExport(page, attached, {
      name: "訂閱.csv", type: "text/csv;charset=utf-8;",
      bytes: Buffer.from("\uFEFF名稱,價格\n街口支付,30"),
    });
  });

  test(`Android exports a ZIP exactly once with ${link}`, async ({ page }) => {
    const zip = new JSZip();
    zip.file("document.csv", "\uFEFF名稱,檔案\n附件,測試.bin");
    zip.file("測試.bin", Buffer.from([0, 1, 127, 128, 254, 255]));
    await checkExport(page, attached, {
      name: "文件備份.zip", type: "application/zip",
      bytes: await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }),
    });
  });
}
