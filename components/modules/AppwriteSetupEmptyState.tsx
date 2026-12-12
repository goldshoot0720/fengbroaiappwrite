"use client";

import { useContext, useState } from "react";
import { Clapperboard, FileMusic, Film, Images, Newspaper, Settings, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActiveModule } from "@/components/ui/module-title";
import { OverviewBanner, OverviewHeader, ShortcutList, type Shortcut } from "./HomeOverview";
import styles from "./HomeOverview.module.css";

const filters = ["全部", "生活資訊", "影音工具"] as const;
type Category = typeof filters[number];

const tools: (Shortcut & { category: Exclude<Category, "全部"> })[] = [
  { moduleId: "fengbro-news", label: "焦點新聞", description: "搜尋各站新聞標題", icon: Newspaper, color: "jade", category: "生活資訊" },
  { moduleId: "landtop", label: "手機比價", description: "通路報價與價格走勢", icon: Smartphone, color: "sky", category: "生活資訊" },
  { moduleId: "image-format-convert", label: "圖片轉檔", description: "PNG 與 JPEG 互轉", icon: Images, color: "gold", category: "影音工具" },
  { moduleId: "image-voice-video", label: "圖片配音", description: "合成有聲影片", icon: Clapperboard, color: "plum", category: "影音工具" },
  { moduleId: "video-merge", label: "影片合併", description: "排列片段並合成影片", icon: Film, color: "rose", category: "影音工具" },
  { moduleId: "youtube-bilibili-convert", label: "影音轉檔", description: "轉成 MP3 或 MP4", icon: FileMusic, color: "jade", category: "影音工具" },
];

export default function AppwriteSetupEmptyState({ onNavigate }: { onNavigate: (id: string) => void }) {
  const item = useContext(ActiveModule);
  const [filter, setFilter] = useState<Category>("全部");
  const title = !item || item.id === "home" ? "今日總覽" : `鋒兄${item.label.replace(/^鋒兄/, "")}`;
  const visibleTools = tools.filter((tool) => filter === "全部" || tool.category === filter);

  return (
    <div className={styles.overview}>
      <OverviewHeader title={title} />
      <OverviewBanner>
        <h2>尚未設定 Appwrite</h2>
        <p>連接資料庫後，即可管理訂閱、庫存與帳戶。<br />儲存影音檔案時，請一併設定儲存空間。</p>
        <Button type="button" onClick={() => onNavigate("settings")}>
          <Settings aria-hidden />前往鋒兄設定
        </Button>
      </OverviewBanner>
      <ShortcutList title="快速工具" items={visibleTools} onNavigate={onNavigate}>
        <div role="group" aria-label="工具分類" className={styles.filters}>
          {filters.map((category) => (
            <button key={category} type="button" aria-pressed={filter === category} onClick={() => setFilter(category)}>
              {category}
            </button>
          ))}
        </div>
      </ShortcutList>
    </div>
  );
}
