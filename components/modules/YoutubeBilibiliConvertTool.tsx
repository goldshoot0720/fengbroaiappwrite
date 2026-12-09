"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  ChevronDown,
  Clock3,
  Download,
  ExternalLink,
  FileUp,
  Loader2,
  Music2,
  Trash2,
  Video,
  Settings2,
  X,
} from "lucide-react";
import { useRecentSearches } from "@/hooks/useRecentSearches";
import { isAllowedMediaUrl, normalizeMediaUrl } from "@/lib/youtubeBilibiliConvert/url";
import styles from "./YoutubeBilibiliConvertTool.module.css";
import LocalMp3Panel from "./LocalMp3Panel";

const SOURCE_URL =
  "https://github.com/huang1988pioneer/YoutubeBilibiliMP4MP3Converter";

const URL_COUNT_OPTIONS = [1, 3, 7] as const;
const FORMAT_OPTIONS = ["MP4", "MP3"] as const;
const QUALITY_OPTIONS = ["1080p", "720p"] as const;

const SETTINGS_KEY = "fengbro.tools.ytbili.settings";
/** Browser-local cookies.txt cache (this device only; never sent except on convert). */
const COOKIES_CACHE_KEY = "fengbro.tools.ytbili.cookies";
/** Cap cache size (~512KB) to match API body limit. */
const MAX_COOKIES_CACHE_CHARS = 512_000;

type ToolsProbe = {
  available: boolean;
  ytDlp: string | null;
  ffmpeg: string | null;
  ffprobe: string | null;
  ytDlpSource?: string | null;
  hasEnvCookies?: boolean;
  installHint: string[];
};

type SavedSettings = {
  urlCount: number;
  format: "MP3" | "MP4";
  /** Current: 1080p | 720p. Legacy "4K" is remapped on load. */
  mp4Quality: "1080p" | "720p" | "4K";
  urls?: string[];
};

type CookiesCache = {
  text: string;
  fileName?: string | null;
  savedAt?: string;
};

function readCookiesCache(): CookiesCache | null {
  try {
    const raw = localStorage.getItem(COOKIES_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CookiesCache;
    if (typeof parsed?.text !== "string" || parsed.text.trim().length < 20) {
      return null;
    }
    if (parsed.text.length > MAX_COOKIES_CACHE_CHARS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCookiesCache(text: string, fileName: string | null): boolean {
  const trimmed = text.trim();
  if (!trimmed) {
    try {
      localStorage.removeItem(COOKIES_CACHE_KEY);
    } catch {
      /* ignore */
    }
    return true;
  }
  if (trimmed.length > MAX_COOKIES_CACHE_CHARS) return false;
  try {
    const payload: CookiesCache = {
      text: text.endsWith("\n") ? text : `${text}\n`,
      fileName: fileName || null,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(COOKIES_CACHE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

function clearCookiesCache(): void {
  try {
    localStorage.removeItem(COOKIES_CACHE_KEY);
  } catch {
    /* ignore */
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function isHistoryUrl(value: string) {
  if (!/^https?:\/\//i.test(value.trim()) || !isAllowedMediaUrl(value)) return false;
  const url = new URL(value);
  return !url.username && !url.password;
}

export default function YoutubeBilibiliConvertTool() {
  const [sourceMode, setSourceMode] = useState<"url" | "file">("url");
  const [localBusy, setLocalBusy] = useState(false);
  const [urlCount, setUrlCount] = useState<number>(1);
  const [urls, setUrls] = useState<string[]>(() => Array(7).fill(""));
  const [format, setFormat] = useState<"MP3" | "MP4">("MP3");
  const [mp4Quality, setMp4Quality] = useState<"1080p" | "720p">("1080p");
  const [status, setStatus] = useState("準備就緒");
  const [logLines, setLogLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState<number>();
  const [logOpen, setLogOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState(0);
  const { items, addSearches, clearAll, removeSearch } = useRecentSearches("ytbili-urls");
  const history = items.filter(isHistoryUrl);
  const target = Math.min(historyTarget, urlCount - 1);
  const rememberUrls = useCallback((values: string[]) => {
    addSearches(values.filter(isHistoryUrl).map(normalizeMediaUrl));
  }, [addSearches]);
  const [probe, setProbe] = useState<ToolsProbe | null>(null);
  const [probeLoading, setProbeLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  /** Netscape cookies.txt — cached in this browser via localStorage. */
  const [cookiesText, setCookiesText] = useState("");
  const [cookiesFileName, setCookiesFileName] = useState<string | null>(null);
  const [cookiesCachedAt, setCookiesCachedAt] = useState<string | null>(null);
  const [showCookies, setShowCookies] = useState(false);
  const cookiesFileRef = useRef<HTMLInputElement>(null);
  const logPreRef = useRef<HTMLPreElement>(null);

  // Restore settings + cookies cache
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const s = JSON.parse(raw) as SavedSettings;
        if (URL_COUNT_OPTIONS.includes(s.urlCount as 1 | 3 | 7)) {
          setUrlCount(s.urlCount);
        }
        if (s.format === "MP3" || s.format === "MP4") setFormat(s.format);
        if (s.mp4Quality === "1080p" || s.mp4Quality === "720p") {
          setMp4Quality(s.mp4Quality);
        } else if (s.mp4Quality === "4K") {
          // legacy setting → highest ladder step
          setMp4Quality("1080p");
        }
        if (Array.isArray(s.urls) && s.urls.length) {
          setUrls((prev) => {
            const next = [...prev];
            for (let i = 0; i < Math.min(7, s.urls!.length); i++) {
              next[i] = s.urls![i] || "";
            }
            return next;
          });
        }
      }
    } catch {
      /* ignore */
    }

    const cached = readCookiesCache();
    if (cached) {
      setCookiesText(cached.text);
      setCookiesFileName(cached.fileName || "cookies.txt");
      setCookiesCachedAt(cached.savedAt || null);
      setShowCookies(false);
      setStatus(
        `已從本機快取還原 cookies${
          cached.fileName ? `（${cached.fileName}）` : ""
        }`
      );
      setLogLines((prev) => [
        ...prev,
        `cookies 本機快取已還原${
          cached.fileName ? `：${cached.fileName}` : ""
        }（${cached.text.trim().length} 字元，此裝置瀏覽器）`,
      ]);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: SavedSettings = {
        urlCount,
        format,
        mp4Quality,
        urls: urls.slice(0, urlCount),
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }, [format, hydrated, mp4Quality, urlCount, urls]);

  // Persist cookies.txt to browser cache whenever content changes.
  useEffect(() => {
    if (!hydrated) return;
    if (!cookiesText.trim()) {
      clearCookiesCache();
      setCookiesCachedAt(null);
      return;
    }
    const ok = writeCookiesCache(cookiesText, cookiesFileName);
    if (ok) {
      setCookiesCachedAt(new Date().toISOString());
    }
  }, [cookiesFileName, cookiesText, hydrated]);

  const refreshProbe = useCallback(async () => {
    setProbeLoading(true);
    try {
      const res = await fetch("/api/youtube-bilibili-convert", {
        cache: "no-store",
      });
      const data = (await res.json()) as ToolsProbe;
      setProbe(data);
      if (!data.available) {
        setStatus("需要 yt-dlp 和 ffmpeg 才能轉換 MP3 / MP4");
        setLogLines([
          `yt-dlp: ${data.ytDlp || "找不到"}${
            data.ytDlpSource ? ` (${data.ytDlpSource})` : ""
          }`,
          `ffmpeg: ${data.ffmpeg || "找不到"}`,
          `ffprobe: ${data.ffprobe || "找不到"}`,
          ...(data.installHint || []),
        ]);
      } else {
        setStatus("準備就緒");
        setLogLines([
          `yt-dlp: ${data.ytDlp}${
            data.ytDlpSource ? ` (${data.ytDlpSource})` : ""
          }`,
          `ffmpeg: ${data.ffmpeg}`,
          `ffprobe: ${data.ffprobe || "—"}`,
        ]);
      }
    } catch (err) {
      setProbe({
        available: false,
        ytDlp: null,
        ffmpeg: null,
        ffprobe: null,
        ytDlpSource: null,
        installHint: ["無法連線探測 API"],
      });
      setStatus("無法檢查轉檔工具");
      setLogLines([err instanceof Error ? err.message : String(err)]);
    } finally {
      setProbeLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProbe();
  }, [refreshProbe]);

  const visibleUrls = useMemo(
    () => urls.slice(0, urlCount),
    [urlCount, urls]
  );

  const filledCount = useMemo(
    () => visibleUrls.filter((u) => u.trim()).length,
    [visibleUrls]
  );

  const hasYoutubeUrl = useMemo(
    () =>
      visibleUrls.some((u) => {
        const t = u.trim().toLowerCase();
        return (
          t.includes("youtube.com") ||
          t.includes("youtu.be") ||
          t.includes("music.youtube.com")
        );
      }),
    [visibleUrls]
  );

  const hasCookiesReady = Boolean(
    cookiesText.trim() || probe?.hasEnvCookies
  );

  // Auto-open cookies panel when user pastes a YouTube link without cookies.
  useEffect(() => {
    if (hasYoutubeUrl && !hasCookiesReady) {
      setShowCookies(true);
    }
  }, [hasYoutubeUrl, hasCookiesReady]);

  const setUrlAt = useCallback((index: number, value: string) => {
    setUrls((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }, []);

  const clearUrls = useCallback(() => {
    setUrls(Array(7).fill(""));
    setStatus("網址已清除");
  }, []);

  const appendLog = useCallback((lines: string[]) => {
    setLogLines((prev) => {
      const next = [...prev, ...lines];
      return next.length > 800 ? next.slice(-800) : next;
    });
  }, []);

  // Auto-scroll log panel while streaming.
  useEffect(() => {
    const el = logPreRef.current;
    if (!el || !logOpen) return;
    el.scrollTop = el.scrollHeight;
  }, [logLines, logOpen]);

  const runConvert = useCallback(async () => {
    if (busy) return;
    const list = visibleUrls.map((u) => u.trim()).filter(Boolean);
    if (!list.length) {
      setStatus("請至少輸入一個 YouTube 或 Bilibili 網址");
      return;
    }

    rememberUrls(list);
    const youtubeOnly = list.some((u) => {
      const t = u.toLowerCase();
      return (
        t.includes("youtube.com") ||
        t.includes("youtu.be") ||
        t.includes("music.youtube.com")
      );
    });

    // Pre-flight: without cookies, Vercel YouTube always hits "not a bot".
    if (youtubeOnly && !cookiesText.trim() && !probe?.hasEnvCookies) {
      setShowCookies(true);
      setStatus("YouTube 需要 cookies 才能在雲端轉換（尚未提供）");
      appendLog([
        "",
        "—— 已阻止轉換：未提供 YouTube cookies ——",
        "日誌裡的 cookies: 未提供 → 一定會被 YouTube 擋下（Sign in to confirm you're not a bot）。",
        "",
        "請依序操作：",
        "1. 用 Chrome/Edge 登入 https://www.youtube.com",
        "2. 安裝擴充套件「Get cookies.txt LOCALLY」（或同等工具）",
        "3. 在 youtube.com 頁面匯出 Netscape cookies.txt",
        "4. 點「選擇 cookies.txt 檔案」載入（或全選貼到文字框）",
        "5. 再按一次「轉成 MP4/MP3」",
        "",
        "本機開發也可設環境變數 YT_DLP_COOKIES_PATH 指向 cookies 檔路徑。",
        "不想貼 cookies → 請用本機桌面版：",
        SOURCE_URL,
      ]);
      return;
    }

    setPercent(undefined);
    setBusy(true);
    setStatus(`正在轉換 1/${list.length}…（即時日誌）`);
    appendLog([
      "",
      `—— 開始轉換 ${list.length} 個 → ${format}${
        format === "MP4" ? ` ${mp4Quality}` : ""
      } ——`,
      ...list.map((u, i) => `[${i + 1}] ${u}`),
      cookiesText.trim()
        ? `cookies: 本次請求已附帶${
            cookiesFileName ? `（檔案 ${cookiesFileName}）` : "（文字框）"
          }`
        : probe?.hasEnvCookies
          ? "cookies: 使用伺服器環境變數"
          : "cookies: 未提供",
      "（串流模式：日誌會邊轉邊顯示）",
    ]);

    try {
      const res = await fetch("/api/youtube-bilibili-convert", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
        },
        body: JSON.stringify({
          urls: list,
          format,
          mp4Quality,
          stream: true,
          ...(cookiesText.trim() ? { cookies: cookiesText } : {}),
        }),
      });

      // Non-stream error (tool missing, validation…)
      const ct = res.headers.get("Content-Type") || "";
      if (!res.ok && !ct.includes("ndjson")) {
        let message = `轉換失敗（HTTP ${res.status}）`;
        try {
          const data = (await res.json()) as {
            error?: string;
            logs?: string[];
            installHint?: string[];
            validationErrors?: string[];
            needCookies?: boolean;
          };
          if (data.error) message = data.error;
          if (data.logs?.length) appendLog(data.logs);
          if (data.installHint?.length) appendLog(data.installHint);
          if (data.validationErrors?.length) appendLog(data.validationErrors);
          if (data.needCookies) setShowCookies(true);
        } catch {
          if (res.status === 504 || res.status === 502 || res.status === 524) {
            message =
              "伺服器逾時（雲端下載 YouTube 常卡住）。沒有產生檔案可下載。";
          }
        }
        setStatus(`${message}（未產生下載檔）`);
        appendLog(["—— 結束：轉換失敗，沒有檔案可下載 ——"]);
        return;
      }

      if (!res.body) {
        setStatus("伺服器未回傳串流內容");
        appendLog(["—— 結束：沒有可讀取的串流 ——"]);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let carry = "";
      let fileMeta: {
        filename: string;
        mime: string;
        size: number;
        success: number;
        total: number;
      } | null = null;
      const fileParts: Uint8Array[] = [];
      let receivedBytes = 0;
      let receivedFile = false;
      let gotError = false;

      const b64ToBytes = (b64: string): Uint8Array => {
        const bin = atob(b64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        carry += decoder.decode(value, { stream: true });
        const lines = carry.split("\n");
        carry = lines.pop() ?? "";
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          let ev: {
            type?: string;
            line?: string;
            message?: string;
            percent?: number;
            error?: string;
            needCookies?: boolean;
            filename?: string;
            mime?: string;
            size?: number;
            success?: number;
            total?: number;
            data?: string;
          };
          try {
            ev = JSON.parse(line) as typeof ev;
          } catch {
            appendLog([line]);
            continue;
          }

          if (ev.type === "log" && ev.line) {
            appendLog([ev.line]);
          } else if (ev.type === "status" && ev.message) {
            setStatus(ev.message);
            setPercent(ev.percent);
          } else if (ev.type === "file_start") {
            fileMeta = {
              filename: String(ev.filename || "download.bin"),
              mime: String(ev.mime || "application/octet-stream"),
              size: Number(ev.size) || 0,
              success: Number(ev.success) || 0,
              total: Number(ev.total) || list.length,
            };
            setStatus(`接收檔案：${fileMeta.filename}…`);
            receivedBytes = 0;
            setPercent(fileMeta.size > 0 ? 0 : undefined);
            appendLog([
              `打包完成，開始接收 ${fileMeta.filename}（${(
                fileMeta.size /
                1024 /
                1024
              ).toFixed(2)} MB）`,
            ]);
          } else if (ev.type === "file_chunk" && ev.data) {
            const part = b64ToBytes(ev.data);
            fileParts.push(part);
            receivedBytes += part.byteLength;
            if (fileMeta && fileMeta.size > 0) {
              setPercent(Math.min(100, Math.floor(100 * receivedBytes / fileMeta.size)));
            }
          } else if (ev.type === "file_end") {
            if (!fileMeta || !receivedBytes || (fileMeta.size > 0 && receivedBytes !== fileMeta.size)) {
              setStatus("接收檔案不完整，請重試");
              appendLog(["接收檔案不完整，請重試"]);
              gotError = true;
              continue;
            }
            const blob = new Blob(fileParts as BlobPart[], {
              type: fileMeta.mime,
            });
            downloadBlob(blob, fileMeta.filename);
            receivedFile = true;
            const ok = fileMeta.success;
            const total = fileMeta.total;
            setStatus(
              ok === total
                ? `完成，已輸出 ${ok} 個 ${format}（已開始下載 ${fileMeta.filename}）`
                : `完成 ${ok}/${total}，已開始下載 ${fileMeta.filename}`
            );
            appendLog([
              `下載：${fileMeta.filename}（${(blob.size / 1024 / 1024).toFixed(2)} MB）`,
              "若瀏覽器沒跳出檔案，請檢查下載列／是否封鎖彈出下載。",
            ]);
          } else if (ev.type === "error") {
            gotError = true;
            const message = ev.error || "轉換失敗";
            setStatus(`${message}（未產生下載檔）`);
            appendLog([message, "—— 結束：轉換失敗，沒有檔案可下載 ——"]);
            if (ev.needCookies) {
              setShowCookies(true);
              appendLog([
                "→ 請「選擇 cookies.txt 檔案」或貼上 Netscape cookies.txt 後重試。",
              ]);
            }
          } else if (ev.type === "done" && !gotError) {
            appendLog(["—— 串流結束 ——"]);
          }
        }
      }

      if (carry.trim()) {
        try {
          const ev = JSON.parse(carry) as { type?: string; error?: string };
          if (ev.type === "error" && ev.error) {
            gotError = true;
            setStatus(`${ev.error}（未產生下載檔）`);
            appendLog([ev.error]);
          }
        } catch {
          /* ignore trailing garbage */
        }
      }
      if (!receivedFile && !gotError) {
        setStatus("下載中斷，請重試");
        appendLog(["串流已結束，未收到完整檔案"]);
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : "轉換時發生錯誤";
      const message =
        /failed to fetch|networkerror|load failed|aborted/i.test(raw)
          ? "連線中斷或函式逾時（雲端下載 YouTube 常失敗／超時）。沒有產生檔案可下載。"
          : `${raw}（未產生下載檔）`;
      setStatus(message);
      appendLog([message, "—— 結束：沒有檔案可下載 ——"]);
    } finally {
      setBusy(false);
    }
  }, [
    appendLog,
    busy,
    cookiesFileName,
    cookiesText,
    format,
    mp4Quality,
    probe?.hasEnvCookies,
    rememberUrls,
    visibleUrls,
  ]);

  const loadCookiesFromFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      try {
        const text = await file.text();
        const trimmed = text.trim();
        if (trimmed.length < 20) {
          setStatus("cookies 檔案內容太短，請重新匯出 Netscape cookies.txt");
          appendLog([
            `讀取失敗：${file.name} 內容過短（${trimmed.length} 字元）`,
          ]);
          return;
        }
        const looksOk =
          /# Netscape|# HTTP Cookie File/i.test(trimmed) ||
          (/youtube\.com|google\.com/i.test(trimmed) && /\t/.test(trimmed)) ||
          /^\s*[\w.-]+=/.test(trimmed);
        if (!looksOk) {
          setStatus("檔案不像 Netscape cookies.txt，請用擴充套件重新匯出");
          appendLog([
            `讀取失敗：${file.name} 格式不像 cookies.txt`,
            "請用「Get cookies.txt LOCALLY」在 youtube.com 匯出 Netscape 格式。",
          ]);
          return;
        }
        const normalized = text.endsWith("\n") ? text : `${text}\n`;
        if (normalized.length > MAX_COOKIES_CACHE_CHARS) {
          setStatus(
            `cookies 過長（>${MAX_COOKIES_CACHE_CHARS} 字元），無法快取`
          );
          appendLog([
            `讀取失敗：${file.name} 超過快取上限 ${MAX_COOKIES_CACHE_CHARS} 字元`,
          ]);
          return;
        }
        setCookiesText(normalized);
        setCookiesFileName(file.name);
        setShowCookies(true);
        const cached = writeCookiesCache(normalized, file.name);
        if (cached) setCookiesCachedAt(new Date().toISOString());
        setStatus(
          cached
            ? `已載入並快取 cookies：${file.name}`
            : `已載入 cookies：${file.name}（本機快取寫入失敗）`
        );
        appendLog([
          `cookies 已從檔案載入：${file.name}（${trimmed.length} 字元）`,
          cached
            ? "已快取到本機瀏覽器（鋒兄工具 · 此裝置 localStorage），下次開啟可直接用。"
            : "未能寫入本機快取（可能空間不足）；本次仍可用。",
        ]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setStatus(`讀取 cookies 檔失敗：${msg}`);
        appendLog([`讀取 cookies 檔失敗：${msg}`]);
      }
    },
    [appendLog]
  );

  const clearCookies = useCallback(() => {
    setCookiesText("");
    setCookiesFileName(null);
    setCookiesCachedAt(null);
    clearCookiesCache();
    setStatus("已清除 cookies 與本機快取");
    appendLog(["已清除 cookies.txt 本機快取"]);
  }, [appendLog]);

  return (
    <section className={styles.workspace} aria-labelledby="ytbili-heading">
      <header className={styles.header}>
        <AudioLines className={styles.mark} size={34} aria-hidden="true" />
        <div>
          <h2 id="ytbili-heading">YouTube / Bilibili <span>→ MP3 / MP4</span></h2>
          <p>貼上影片網址，或選擇本機影音檔轉成 MP3。</p>
        </div>
        <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className={styles.reference}>
          參考專案 <ExternalLink size={14} />
        </a>
      </header>

      <div className={styles.sourcePicker} role="group" aria-label="轉檔來源">
        <div className={styles.segments}>
          <button type="button" aria-pressed={sourceMode === "url"} disabled={busy || localBusy} onClick={() => setSourceMode("url")}>影片網址</button>
          <button type="button" aria-pressed={sourceMode === "file"} disabled={busy || localBusy} onClick={() => setSourceMode("file")}>本機檔案</button>
        </div>
      </div>
      {sourceMode === "file" && <LocalMp3Panel busy={localBusy} setBusy={setLocalBusy} />}
      <div hidden={sourceMode !== "url"}>
      <div className={styles.engine}>
        <div role="status">
          <strong>{probeLoading ? "檢查轉檔工具中…" : probe?.available ? "轉檔工具就緒" : "轉檔工具未就緒"}</strong>
          <span>yt-dlp + ffmpeg</span>
        </div>
        <button type="button" disabled={busy || probeLoading} onClick={() => void refreshProbe()}>重新檢查</button>
        {!probeLoading && !probe?.available && (
          <div className={styles.engineHelp}>
            {(probe?.installHint || []).map((line) => <p key={line}>{line}</p>)}
            <p>本機可設定 <code>YT_DLP_PATH</code> 或使用桌面版。</p>
          </div>
        )}
      </div>

      <div className={styles.columns}>
        <section className={styles.source} aria-labelledby="ytbili-input-title">
          <div className={styles.sectionHead}>
            <h3 id="ytbili-input-title">影片來源</h3>
            <div className={styles.segments} role="group" aria-label="網址組數">
              {URL_COUNT_OPTIONS.map((n) => (
                <button key={n} type="button" aria-pressed={urlCount === n} disabled={busy} onClick={() => setUrlCount(n)}>{n} 組</button>
              ))}
            </div>
          </div>
          <div className={styles.fields}>
            {visibleUrls.map((url, i) => (
              <label key={i} className={styles.field}>
                {urlCount === 1 ? "影片網址" : "影片網址 " + (i + 1)}
                <input
                  type="url" value={url} disabled={busy} placeholder="貼上 YouTube 或 Bilibili 網址"
                  onChange={(event) => {
                    const value = event.target.value;
                    setUrlAt(i, value);
                    if ((event.nativeEvent as InputEvent).inputType === "insertFromPaste") rememberUrls([value]);
                  }}
                  onFocus={() => setHistoryTarget(i)}
                  onBlur={(event) => rememberUrls([event.currentTarget.value])}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) rememberUrls([event.currentTarget.value]);
                  }}
                />
              </label>
            ))}
          </div>
          <div className={styles.disclosure}>
            <div className={styles.historyHeader}>
              <button type="button" className={styles.disclosureButton} aria-expanded={historyOpen} aria-controls="ytbili-history"
                onClick={() => setHistoryOpen(!historyOpen)}>
                <Clock3 size={16} /> 最近瀏覽紀錄 <span className={styles.count}>{history.length}</span><ChevronDown size={15} />
              </button>
              <button type="button" className={styles.clearHistory} onClick={clearAll} disabled={!history.length}>
                清空瀏覽紀錄
              </button>
            </div>
            <div id="ytbili-history" hidden={!historyOpen}>
              {!history.length ? (
                <p className={styles.hint}>目前沒有瀏覽紀錄。</p>
              ) : (
                <>
                  {urlCount > 1 && (
                    <div className={styles.historyActions}>
                      <label>填入位置
                        <select aria-label="填入位置" disabled={busy} value={target} onChange={(event) => setHistoryTarget(Number(event.target.value))}>
                          {visibleUrls.map((_, i) => <option key={i} value={i}>網址 {i + 1}</option>)}
                        </select>
                      </label>
                    </div>
                  )}
                  <ul className={styles.historyList}>
                    {history.map((url) => (
                      <li key={url}>
                        <button type="button" className={styles.reuse} disabled={busy}
                          title={"填入網址 " + (target + 1) + "：" + url}
                          aria-label={"填入網址 " + (target + 1) + "：" + url}
                          onClick={() => { setUrlAt(target, url); rememberUrls([url]); }}>
                          {url}
                        </button>
                        <a href={url} target="_blank" rel="noopener noreferrer" aria-label={"開啟原影片：" + url} title="開啟原影片"
                          onClick={() => rememberUrls([url])}><ExternalLink size={15} /></a>
                        <button type="button" onClick={() => removeSearch(url)} aria-label={"移除網址：" + url} title="移除網址"><X size={15} /></button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>

          <div className={styles.disclosure}>
            <button type="button" className={styles.disclosureButton} aria-expanded={showCookies} aria-controls="ytbili-cookies"
              onClick={() => setShowCookies(!showCookies)}>
              <Settings2 size={16} /> 登入 cookies
              <span className={styles.meta}>{cookiesText.trim() ? "已載入" : probe?.hasEnvCookies ? "伺服器已設定" : hasYoutubeUrl ? "YouTube 必填" : "選填"}</span>
              <ChevronDown size={15} />
            </button>
            <div id="ytbili-cookies" hidden={!showCookies} className={styles.cookieBody}>
              <p>請載入對應網站的 Netscape cookies.txt。YouTube 雲端轉檔需要登入，Bilibili 依影片與畫質權限而定。</p>
              <p>內容快取於此瀏覽器，按下轉檔時會傳給伺服器。亦可設定 <code>YT_DLP_COOKIES_PATH</code> 或 <code>YT_DLP_COOKIES</code>。</p>
              <input ref={cookiesFileRef} type="file" accept=".txt,text/plain" hidden disabled={busy}
                onChange={(event) => { void loadCookiesFromFile(event.target.files?.[0] ?? null); event.target.value = ""; }} />
              <div className={styles.buttonRow}>
                <button type="button" disabled={busy} onClick={() => cookiesFileRef.current?.click()}><FileUp size={15} /> 選擇 cookies.txt</button>
                <button type="button" disabled={busy || !cookiesText} onClick={clearCookies}>清除 cookies 快取</button>
                <a href="https://github.com/yt-dlp/yt-dlp/wiki/FAQ#how-do-i-pass-cookies-to-yt-dlp" target="_blank" rel="noopener noreferrer">匯出說明</a>
              </div>
              {cookiesFileName && <p>{cookiesFileName}{cookiesCachedAt && " · " + new Date(cookiesCachedAt).toLocaleString()}</p>}
              <textarea aria-label="Netscape cookies.txt 內容" value={cookiesText} disabled={busy} rows={4}
                spellCheck={false} autoComplete="off" placeholder="貼上 Netscape cookies.txt 內容"
                onChange={(event) => { setCookiesText(event.target.value); setCookiesFileName(event.target.value.trim() ? cookiesFileName || "cookies.txt" : null); }} />
            </div>
          </div>
        </section>

        <section className={styles.output} aria-labelledby="ytbili-output-title">
          <h3 id="ytbili-output-title">輸出設定</h3>
          <fieldset>
            <legend>輸出格式</legend>
            <div className={styles.choices}>
              {FORMAT_OPTIONS.map((f) => (
                <button key={f} type="button" aria-pressed={format === f} disabled={busy} onClick={() => setFormat(f)}>
                  {f === "MP3" ? <Music2 size={17} /> : <Video size={17} />}{f}
                </button>
              ))}
            </div>
          </fieldset>
          {format === "MP4" ? (
            <fieldset>
              <legend>優先畫質</legend>
              <div className={styles.choices}>
                {QUALITY_OPTIONS.map((q) => <button key={q} type="button" aria-pressed={mp4Quality === q}
                  disabled={busy} onClick={() => setMp4Quality(q)}>{q}</button>)}
              </div>
            </fieldset>
          ) : <p className={styles.hint}>MP3 使用來源可提供的最高音質。</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.convert} disabled={busy || !probe?.available || filledCount === 0} onClick={() => void runConvert()}>
              {busy ? <Loader2 size={17} className="motion-safe:animate-spin" /> : <Download size={17} />}
              {busy ? "轉換中…" : "轉成 " + format}
            </button>
            <button type="button" disabled={busy || !filledCount} onClick={clearUrls}><Trash2 size={15} /> 清除網址</button>
          </div>
        </section>
      </div>

      <div className={styles.status}>
        <div><span role="status">{status}</span>{busy && percent !== undefined && <strong>{percent}%</strong>}</div>
        {busy && <progress aria-label="下載進度" max={100} value={percent} />}
      </div>
      <section className={styles.log}>
        <div className={styles.logHead}>
          <h3><button type="button" aria-expanded={logOpen} aria-controls="ytbili-log" onClick={() => setLogOpen(!logOpen)}>
            <ChevronDown size={16} /> 記錄
          </button></h3>
          {logOpen && <button type="button" disabled={!logLines.length} onClick={() => setLogLines([])}>清空記錄</button>}
        </div>
        <pre id="ytbili-log" ref={logPreRef} hidden={!logOpen}>
          {logLines.length ? logLines.join("\n") : "尚無轉檔記錄"}
        </pre>
      </section>
      <footer className={styles.footnote}>僅供授權內容與個人備份。來源提供中文字幕時會一併下載。</footer>
      </div>
    </section>
  );
}
