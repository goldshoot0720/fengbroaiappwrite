import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { convertUrls } from "../../lib/youtubeBilibiliConvert/runConvert.ts";

test("Bilibili MP4 requests video, reports its own strategy and excludes failed files", async (t) => {
  const outputDir = await mkdtemp(join(tmpdir(), "bili-mp4-test-"));
  t.after(() => rm(outputDir, { recursive: true, force: true }));
  const batch = await convertUrls({
    tools: { ytDlp: join(outputDir, "missing-tool"), ffmpeg: process.execPath, installHint: [] },
    urls: ["https://www.bilibili.com/video/BV163nr6BEy2"],
    outputDir, format: "MP4", mp4Quality: "720p",
    onLogLine(line) {
      if (line.startsWith("$ yt-dlp ")) {
        writeFileSync(join(outputDir, "example [test].f30280.m4a"), "unfinished");
        writeFileSync(join(outputDir, "example [test].f30064.mp4"), "unfinished");
      }
    },
  });
  const command = batch.logs.find(line => line.startsWith("$ yt-dlp "));
  const selector = command.match(/--format (\S+)/)[1];
  assert.ok(selector.includes("height<=720"));
  assert.doesNotMatch(selector, /(?:^|\/)bestaudio\b/);
  assert.doesNotMatch(batch.logs.join("\n"), /android|web_safari|YouTube/);
  assert.equal(batch.results[0].ok, false);
  assert.deepEqual(batch.allFiles, []);
});
