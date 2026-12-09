"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileAudio } from "lucide-react";
import { formatFileSize } from "@/lib/formatters";
import { convertLocalMp3 } from "@/lib/youtubeBilibiliConvert/localMp3";
import styles from "./YoutubeBilibiliConvertTool.module.css";

export default function LocalMp3Panel({ busy, setBusy }: { busy: boolean; setBusy: (value: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [percent, setPercent] = useState<number>();
  const [result, setResult] = useState<{ url: string; name: string }>();
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  async function convert() {
    if (!file || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    setBusy(true);
    setResult(undefined);
    setPercent(undefined);
    setStatus("正在載入本機轉檔引擎…");
    try {
      const blob = await convertLocalMp3(file, controller.signal, (value) => {
        setStatus("正在轉成 MP3…");
        setPercent(value);
      });
      controller.signal.throwIfAborted();
      const name = (file.name.replace(/\.[^.]+$/, "") || "音訊") + ".mp3";
      const url = URL.createObjectURL(blob);
      setResult({ name, url });
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setStatus("已完成轉檔並開始下載。");
    } catch (error) {
      setStatus(controller.signal.aborted ? "已取消轉檔。" : error instanceof Error ? error.message : "本機轉檔失敗。");
    } finally {
      job.current = null;
      setBusy(false);
    }
  }

  return (
    <>
      <div className={styles.columns}>
        <section className={styles.source}>
          <h3>本機影片或音訊</h3>
          <label className={styles.field}>選擇檔案
            <input type="file" accept="audio/*,video/*,.mkv,.mov,.avi,.m4a,.flac,.opus,.aac,.m4v,.webm"
              disabled={busy} onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setResult(undefined);
                setStatus("");
              }} />
          </label>
          <p className={styles.hint}>{file ? formatFileSize(file.size) : "可選 MP4、MOV、MP3、M4A、WAV 等影音檔。"}</p>
        </section>
        <section className={styles.output}>
          <h3>輸出 MP3</h3>
          <p className={styles.hint}>在這台裝置擷取第一條音軌。檔案只在瀏覽器內處理。</p>
          <div className={styles.actions}>
            <button type="button" className={styles.convert} disabled={!file || busy} onClick={() => void convert()}>
              <FileAudio size={16} /> 轉成 MP3 並下載
            </button>
            {busy && <button type="button" onClick={() => job.current?.abort()}>取消</button>}
          </div>
        </section>
      </div>
      <div className={styles.status}>
        <div><span role="status">{status || (file ? "已選擇檔案" : "請先選擇影片或音訊檔。")}</span>
          {busy && percent !== undefined && <strong>{percent}%</strong>}
        </div>
        {busy && <progress aria-label="本機轉檔進度" max={100} value={percent} />}
        {result && <div className={styles.buttonRow}><a href={result.url} download={result.name}><Download size={15} /> 再次下載 MP3</a></div>}
      </div>
    </>
  );
}
