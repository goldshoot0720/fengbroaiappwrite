import type { FFFSType } from "@ffmpeg/ffmpeg";
import { loadBrowserFFmpeg } from "@/lib/browserFfmpeg";

export async function convertLocalMp3(file: File, signal: AbortSignal, onProgress: (percent: number) => void) {
  if (!file.size) throw new Error("檔案是空的，請重新選擇。");
  const worker = await loadBrowserFFmpeg(signal);
  const stop = () => worker.terminate();
  signal.addEventListener("abort", stop, { once: true });
  let missingAudio = false;
  try {
    signal.throwIfAborted();
    worker.on("progress", ({ progress }) => {
      if (Number.isFinite(progress)) onProgress(Math.min(99, Math.max(0, Math.round(progress * 100))));
    });
    worker.on("log", ({ message }) => {
      if (/matches no streams|does not contain any stream/i.test(message)) missingAudio = true;
    });
    // WORKERFS reads slices of the selected File without copying the whole video into WASM memory.
    await worker.createDir("/input");
    const name = "source" + (file.name.match(/\.[a-z0-9]{1,10}$/i)?.[0] ?? "");
    const mounted = await worker.mount("WORKERFS" as FFFSType, { blobs: [{ name, data: file }] }, "/input");
    if (!mounted) throw new Error("無法讀取這個本機檔案。");
    onProgress(0);
    const code = await worker.exec(["-i", "/input/" + name, "-map", "0:a:0", "-vn", "-ac", "2", "-c:a", "libmp3lame", "-q:a", "2", "output.mp3"]);
    if (code !== 0) throw new Error(missingAudio ? "這個檔案沒有音軌。" : "無法解碼這個檔案，請確認影音格式與檔案內容。");
    const bytes = await worker.readFile("output.mp3");
    if (typeof bytes === "string" || !bytes.length) throw new Error("沒有產生 MP3 音訊。");
    return new Blob([new Uint8Array(bytes)], { type: "audio/mpeg" });
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
