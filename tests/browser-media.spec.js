const { test, expect } = require("@playwright/test");
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const path = require("node:path");

function binary(tool) {
  const pkg = require.resolve(`@${tool}-installer/${process.platform}-${process.arch}/package.json`);
  return path.join(path.dirname(pkg), process.platform === "win32" ? tool + ".exe" : tool);
}

function makeMedia(testInfo, name, sourceArgs) {
  const output = testInfo.outputPath(name);
  execFileSync(binary("ffmpeg"), ["-loglevel", "error", ...sourceArgs, "-t", "1", "-y", output]);
  return output;
}

function codecs(file) {
  const result = execFileSync(binary("ffprobe"), ["-v", "error", "-show_entries", "stream=codec_name", "-of", "json", file]);
  return JSON.parse(result).streams.map((stream) => stream.codec_name);
}

async function openModule(page, id) {
  await page.addInitScript((moduleId) => localStorage.setItem("fengbro:last-module", moduleId), id);
  await page.goto("/");
}

const video = ["-f", "lavfi", "-i", "color=c=blue:s=128x72:r=10"];
const audio = ["-f", "lavfi", "-i", "sine=frequency=440"];
test.use({ headless: true, video: "off", launchOptions: { slowMo: 0 } });
test.setTimeout(90000);

test("AssemblyAI preview allows retry with another key and keeps the key on this page only", async ({ page }, testInfo) => {
  const srt = "1\n00:00:00,000 --> 00:00:00,900\nPreview";
  await page.route("https://api.assemblyai.com/v2/**", (route) => {
    const req = route.request();
    if (req.headers().authorization !== "preview-test") return route.fulfill({ status: 401 });
    if (req.url().endsWith("/upload")) return route.fulfill({ json: { upload_url: "https://example.invalid/preview" } });
    if (req.url().endsWith("/transcript")) {
      expect(req.postDataJSON().language_detection).toBe(true);
      return route.fulfill({ json: { id: "preview", status: "completed" } });
    }
    return route.fulfill({ body: srt });
  });
  await openModule(page, "video-merge");
  const provider = page.getByLabel("字幕辨識服務");
  const key = page.getByLabel("AssemblyAI API 金鑰");
  const preview = page.getByRole("button", { name: "先辨識預覽" });
  await provider.selectOption("assemblyai");
  await page.locator('input[accept^="audio/"]').setInputFiles(makeMedia(testInfo, "voice.wav", audio));
  await expect(preview).toBeDisabled();
  await key.fill("invalid-test");
  await preview.click();
  await expect(page.getByRole("status").filter({ hasText: "AssemblyAI 拒絕此金鑰" })).toBeVisible();
  await key.fill("preview-test");
  await page.getByRole("combobox", { name: /^語言/ }).selectOption("auto");
  await preview.click();
  await expect(page.locator("textarea").filter({ visible: true })).toHaveValue(srt);
  await page.reload();
  await provider.selectOption("assemblyai");
  await expect(key).toHaveValue("");
});

test("converts local audio and video to playable MP3 and handles a silent video", async ({ page }, testInfo) => {
  const posts = [];
  await page.route("**/api/youtube-bilibili-convert", (route) => {
    if (route.request().method() === "POST") posts.push(route.request().url());
    return route.fulfill({ json: { available: false } });
  });
  await openModule(page, "youtube-bilibili-convert");
  await page.getByRole("button", { name: "本機檔案" }).click();
  const input = page.getByLabel("選擇檔案", { exact: true });
  const convert = page.getByRole("button", { name: "轉成 MP3 並下載" });
  await expect(convert).toBeDisabled();
  await input.setInputFiles(makeMedia(testInfo, "silent.mp4", [...video, "-c:v", "libx264"]));
  await convert.click();
  await expect(page.getByText("這個檔案沒有音軌。")).toBeVisible({ timeout: 25000 });
  for (const [name, args] of [["錄音.wav", audio], ["影片.mp4", [...video, ...audio, "-c:v", "libx264", "-c:a", "aac"]]]) {
    await input.setInputFiles(makeMedia(testInfo, name, args));
    const [download] = await Promise.all([page.waitForEvent("download"), convert.click()]);
    expect(download.suggestedFilename()).toBe(path.parse(name).name + ".mp3");
    expect(codecs(await download.path())).toEqual(["mp3"]);
    await expect(page.getByRole("link", { name: "再次下載 MP3" })).toBeVisible();
  }
  expect(posts).toEqual([]);
});

test("AssemblyAI can subtitle the final soundtrack, embed it and download SRT", async ({ page }, testInfo) => {
  const srt = "1\n00:00:00,000 --> 00:00:00,800\n測試字幕";
  const requests = [];
  await page.route("https://api.assemblyai.com/v2/**", async (route) => {
    const request = route.request();
    const resource = new URL(request.url()).pathname;
    requests.push([request.method(), resource]);
    expect(request.headers().authorization).toBe("test-credential");
    if (resource.endsWith("/upload")) {
      const audioBytes = request.postDataBuffer();
      expect(audioBytes.length).toBeGreaterThan(500);
      expect(audioBytes.subarray(0, 3).toString()).toBe("ID3");
      return route.fulfill({ json: { upload_url: "https://example.invalid/test-audio" } });
    }
    if (resource.endsWith("/transcript")) {
      expect(request.postDataJSON().language_code).toBe("zh");
      return route.fulfill({ json: { id: "test-job", status: "queued" } });
    }
    if (resource.endsWith("/srt")) return route.fulfill({ contentType: "text/plain", body: srt });
    return route.fulfill({ json: { id: "test-job", status: "completed" } });
  });
  await openModule(page, "video-merge");
  const provider = page.getByLabel("字幕辨識服務");
  await expect(provider).toHaveValue("whisper");
  await provider.selectOption("assemblyai");
  await page.getByLabel("AssemblyAI API 金鑰").fill("test-credential");
  await page.locator('input[accept="video/*"]').setInputFiles(
    makeMedia(testInfo, "clip.mp4", [...video, ...audio, "-c:v", "libx264", "-c:a", "aac"])
  );
  await page.getByLabel("合併時使用 AssemblyAI 自動辨識字幕").check();
  expect(requests).toEqual([]);
  await page.getByRole("button", { name: /合併為 MP4/ }).click();
  const mp4 = page.getByRole("button", { name: "下載 MP4" });
  await expect(mp4).toBeVisible({ timeout: 60000 });
  const [merged] = await Promise.all([page.waitForEvent("download"), mp4.click()]);
  expect(codecs(await merged.path())).toEqual(expect.arrayContaining(["h264", "aac", "mov_text"]));
  const [subtitle] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "下載 SRT" }).last().click()]);
  expect(readFileSync(await subtitle.path(), "utf8").trim()).toBe(srt);
  expect(requests).toEqual([["POST", "/v2/upload"], ["POST", "/v2/transcript"], ["GET", "/v2/transcript/test-job"], ["GET", "/v2/transcript/test-job/srt"]]);
});
