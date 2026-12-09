import { parseTimedScript } from "./subtitle";

const endpoint = "https://api.assemblyai.com/v2";
type Language = "chinese" | "english" | "auto";

export async function assemblyAiSubtitles(
  audio: Blob,
  apiKey: string,
  language: Language,
  signal: AbortSignal,
  onStatus: (status: string) => void,
) {
  const key = apiKey.trim();
  if (!key) throw new Error("請輸入 AssemblyAI API 金鑰。");

  async function request(path: string, init?: RequestInit) {
    const response = await fetch(endpoint + path, {
      ...init,
      signal,
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      headers: { Authorization: key, ...init?.headers },
    });
    if (!response.ok) {
      if ([401, 403].includes(response.status)) throw new Error("AssemblyAI 拒絕此金鑰，請確認金鑰與帳戶權限。");
      if (response.status === 429) throw new Error("AssemblyAI 已達用量或請求限制，請稍後再試。");
      throw new Error(`AssemblyAI 請求失敗（HTTP ${response.status}）。`);
    }
    return response;
  }

  onStatus("正在將音訊上傳至 AssemblyAI…");
  const uploaded = await request("/upload", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: audio,
  });
  const upload = await uploaded.json();
  if (!upload.upload_url) throw new Error("AssemblyAI 未回傳音訊位置。");
  const submitted = await request("/transcript", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      audio_url: upload.upload_url,
      speech_models: ["universal-2"],
      ...(language === "auto" ? { language_detection: true } : { language_code: language === "chinese" ? "zh" : "en" }),
    }),
  });
  let job = await submitted.json();
  if (!job.id) throw new Error("AssemblyAI 未回傳辨識作業編號。");
  const path = "/transcript/" + encodeURIComponent(job.id);
  while (job.status === "queued" || job.status === "processing") {
    onStatus(job.status === "queued" ? "AssemblyAI 排隊中…" : "AssemblyAI 正在辨識音訊…");
    await new Promise<void>((resolve, reject) => {
      signal.throwIfAborted();
      const stop = () => {
        clearTimeout(timer);
        reject(signal.reason);
      };
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", stop);
        resolve();
      }, 3000);
      signal.addEventListener("abort", stop, { once: true });
    });
    job = await (await request(path)).json();
  }
  if (job.status !== "completed") throw new Error("AssemblyAI 辨識失敗，請確認音訊含有可辨識的語音。");
  const srt = (await (await request(path + "/srt")).text()).trim();
  const cueCount = parseTimedScript(srt)?.length ?? 0;
  if (!cueCount) throw new Error("這段音訊沒有產生可用字幕。");
  return { srt, cueCount };
}
