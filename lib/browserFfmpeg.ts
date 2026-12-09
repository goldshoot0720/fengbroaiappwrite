import type { FFmpeg } from "@ffmpeg/ffmpeg";

/** Each caller owns its worker and its virtual files. */
export async function loadBrowserFFmpeg(signal?: AbortSignal): Promise<FFmpeg> {
  const base = new URL("/media-codecs/", window.location.origin);
  const entry = new URL("index.js", base).href;
  const api: typeof import("@ffmpeg/ffmpeg") = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ entry);
  signal?.throwIfAborted();
  const worker = new api.FFmpeg();
  const stop = () => worker.terminate();
  signal?.addEventListener("abort", stop, { once: true });
  try {
    await worker.load({ coreURL: new URL("ffmpeg-core.js", base).href });
    return worker;
  } catch (error) {
    stop();
    throw error;
  } finally {
    signal?.removeEventListener("abort", stop);
  }
}
