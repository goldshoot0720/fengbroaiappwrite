const { test, expect } = require("@playwright/test");
const { readFile } = require("node:fs/promises");
const JSZip = require("jszip");

test.use({ serviceWorkers: "block" });

test("each drive layout downloads the original ZIP from Appwrite", async ({ page, context }) => {
  const storage = "https://storage.example.test/v1";
  const file = storage + "/storage/buckets/demo/files/archive";
  const query = "?project=demo";
  const name = "example.zip";
  const zip = new JSZip();
  zip.file("example.txt", "Document download test");
  const bytes = await zip.generateAsync({ type: "nodebuffer" });

  await page.addInitScript((endpoint) => {
    localStorage.setItem("fengbro:last-module", "documents");
    localStorage.setItem("appwrite_custom_config_saved", "true");
    localStorage.setItem("NEXT_PUBLIC_APPWRITE_ENDPOINT", endpoint);
    localStorage.setItem("NEXT_PUBLIC_APPWRITE_PROJECT_ID", "demo");
    localStorage.setItem("APPWRITE_DATABASE_ID", "demo");
    localStorage.setItem("APPWRITE_BUCKET_ID", "demo");
    localStorage.setItem("APPWRITE_API_KEY", "fixture-only");
  }, storage);
  await page.route("**/api/**", (route) => {
    const documents = [{ $id: "archive", name, file: file + "/view" + query, filetype: "zip" }];
    return route.fulfill({
      json: new URL(route.request().url()).pathname === "/api/commondocument" ? documents : [],
    });
  });
  await context.route(storage + "/**", (route) => {
    if (route.request().url() === file + "/download" + query) {
      return route.fulfill({
        contentType: "application/zip",
        headers: { "Content-Disposition": `attachment; filename="${name}"` },
        body: bytes,
      });
    }
    return route.fulfill({ contentType: "text/plain", body: bytes });
  });

  await page.goto("/");
  for (const layout of ["Google 雲端硬碟版型", "MEGA 版型", "Dropbox 版型"]) {
    await page.getByTitle(layout, { exact: true }).click();
    const link = page.getByRole("link", { name: "下載", exact: true }).filter({ visible: true });
    await expect(link).toHaveAttribute("href", file + "/download" + query);
    const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
    expect(download.suggestedFilename()).toBe(name);
    expect(await readFile(await download.path())).toEqual(bytes);
  }
});
