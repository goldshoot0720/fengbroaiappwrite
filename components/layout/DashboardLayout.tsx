"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  LayoutGrid,
  Search,
} from "lucide-react";
import { ActiveModule } from "@/components/ui/module-title";
import ModulePicker from "./ModulePicker";
import { BirthdayEasterEgg } from "@/components/ui/birthday-easter-egg";
import {
  DensityToggleCompact,
  ThemeToggleCompact,
} from "@/components/ui/theme-toggle";
import EnhancedScrollNavigation from "@/components/ui/enhanced-scroll-navigation";
import { getLastSubmenu, rememberLastSubmenu } from "@/lib/menuSubmenuHistory";
import { ABOUT_SUBPAGES } from "@/lib/aboutSubpages";
import { MenuItem } from "@/types";

// These panels are available throughout the console, but they are not part of
// the navigation shell's critical path. Keep them in their own browser-only
// chunks so the first route can paint and hydrate without loading media queues
// or voice CRUD dependencies up front.
const GlobalVoiceCommandPanel = dynamic(
  () =>
    import("@/components/ui/global-voice-command-panel").then(
      (module) => module.GlobalVoiceCommandPanel
    ),
  { ssr: false, loading: () => null }
);
const MusicQueuePanel = dynamic(
  () =>
    import("@/components/ui/music-queue-panel").then(
      (module) => module.MusicQueuePanel
    ),
  { ssr: false, loading: () => null }
);
const PodcastQueuePanel = dynamic(
  () =>
    import("@/components/ui/podcast-queue-panel").then(
      (module) => module.PodcastQueuePanel
    ),
  { ssr: false, loading: () => null }
);
const VideoQueuePanel = dynamic(
  () =>
    import("@/components/ui/video-queue-panel").then(
      (module) => module.VideoQueuePanel
    ),
  { ssr: false, loading: () => null }
);

interface DashboardLayoutProps {
  children: React.ReactNode;
  currentModule: string;
  onModuleChange: (moduleId: string) => void;
  menuItems: MenuItem[];
}

/** Primary bottom-tab destinations on phone (thumb zone). */
const MOBILE_PRIMARY_TAB_IDS = [
  "home",
  "subscription",
  "food",
] as const;

/** Derive active parent from leaf module id + menu tree */
function findActiveParent(
  items: MenuItem[],
  leafId: string
): MenuItem | undefined {
  for (const item of items) {
    if (item.children?.length) {
      if (item.children.some((c) => c.id === leafId)) return item;
      const deeper = findActiveParent(item.children, leafId);
      if (deeper) return item;
    }
  }
  return undefined;
}

export default function DashboardLayout({
  children,
  currentModule,
  onModuleChange,
  menuItems,
}: DashboardLayoutProps) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [searchShortcut, setSearchShortcut] = useState("Ctrl K");
  const aboutPage = ABOUT_SUBPAGES.find((page) => page.id === currentModule);
  const activeId = aboutPage ? "about" : currentModule;
  const group = findActiveParent(menuItems, activeId);
  const activeItem = findMenuItem(menuItems, activeId);
  const activeLabel = aboutPage?.title ?? activeItem?.label ?? "控制台";
  const isHome = currentModule === "home" || currentModule === "dashboard";

  useEffect(() => {
    document.title = isHome ? "鋒兄AI Appwrite" : `${activeLabel} · 鋒兄AI Appwrite`;
    // Track every entry point, including home shortcuts and in-module links.
    if (group) rememberLastSubmenu(group.id, activeId);
  }, [activeId, activeLabel, group, isHome]);

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setSearchShortcut("⌘ K");
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.shiftKey) return;
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return;
      if (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest("input, textarea, select"))) return;
      event.preventDefault();
      setIsPickerOpen(true);
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function selectGroup(item: MenuItem) {
    if (item.id === group?.id && !aboutPage) return;
    const last = getLastSubmenu(item.id);
    const target = item.children?.find((child) => child.id === last) ?? item.children?.[0] ?? item;
    onModuleChange(target.id);
  }

  const openPicker = () => setIsPickerOpen(true);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header id="desktop-top-nav" className="workspace-nav sticky top-0 z-[var(--z-sticky)]">
        <div className="workspace-bar">
          <button type="button" aria-label="首頁" className="workspace-brand" onClick={() => onModuleChange("home")}>
            <svg viewBox="0 0 40 36" width="38" height="34" fill="currentColor" aria-hidden>
              <circle cx="30" cy="7" r="5" />
              <path d="M0 30 16 4l5 8-11 18H0Zm15 0 10-16 10 16H15Z" />
            </svg>
            <span>Feng Bro AI</span>
          </button>
          <nav aria-label="主要導覽" className="hidden items-center gap-1 md:flex">
            {menuItems.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={group?.id === item.id ? "true" : undefined}
                className="workspace-group"
                onClick={() => selectGroup(item)}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </nav>
          <div className="workspace-tools">
            <button
              type="button"
              onClick={openPicker}
              aria-label="搜尋模組"
              aria-expanded={isPickerOpen}
              aria-haspopup="dialog"
              aria-controls="module-picker"
              aria-keyshortcuts="Control+K Meta+K"
              title="搜尋模組（Ctrl K 或 ⌘ K）"
              className="workspace-search"
            >
              <Search size={18} aria-hidden />
              <span className="hidden lg:inline">搜尋模組</span>
              <kbd className="hidden xl:inline-flex" aria-hidden>{searchShortcut}</kbd>
            </button>
            {currentModule !== "subscription" && (
              <div className="size-11">
                <GlobalVoiceCommandPanel currentModule={currentModule} menuItems={menuItems} onNavigate={onModuleChange} docked />
              </div>
            )}
            <div role="group" aria-label="顯示設定" className="workspace-display">
              <ThemeToggleCompact />
              <div className="hidden md:block"><DensityToggleCompact /></div>
            </div>
          </div>
        </div>
        {group?.children && group.children.length > 1 && (
          <ModuleTabs key={group.id} items={group.children} activeId={activeId} onNavigate={onModuleChange} />
        )}
      </header>

      {isPickerOpen && (
        <ModulePicker
          menuItems={menuItems}
          currentModule={activeId}
          onClose={() => setIsPickerOpen(false)}
          onNavigate={(id) => {
            setIsPickerOpen(false);
            onModuleChange(id);
          }}
        />
      )}

      <main id="workspace-main" data-module={currentModule} className="workspace-main">
        {isHome && (
          <>
            <SleepWarningBanner />
            <div className="relative overflow-hidden rounded-2xl empty:hidden">
              <BirthdayEasterEgg inline />
            </div>
          </>
        )}
        <ActiveModule value={activeItem}>
          <div className="workspace-content min-w-0">{children}</div>
        </ActiveModule>
      </main>

      <nav aria-label="手機快捷選單" className="workspace-dock md:hidden">
        {MOBILE_PRIMARY_TAB_IDS.map((id) => {
          const item = findMenuItem(menuItems, id);
          return item && (
            <button key={id} type="button" onClick={() => onModuleChange(id)} aria-current={activeId === id ? "page" : undefined}>
              {item.icon}
              {item.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={openPicker}
          aria-expanded={isPickerOpen}
          aria-haspopup="dialog"
          aria-controls="module-picker"
          aria-label="更多模組"
          data-active={isPickerOpen || !MOBILE_PRIMARY_TAB_IDS.some((id) => id === activeId)}
        >
          <LayoutGrid size={18} aria-hidden />
          更多
        </button>
      </nav>

      <DeferredMediaQueues />
      <div className="pointer-events-none fixed bottom-[calc(5.75rem+env(safe-area-inset-bottom))] right-2 z-[var(--z-voice)] flex flex-col items-end gap-2 md:bottom-5 md:right-3">
        <EnhancedScrollNavigation showThreshold={200} showProgress quickNavItems={[]} docked />
      </div>
    </div>
  );
}

/** The same horizontal list serves mouse, keyboard and touch at every width. */
function ModuleTabs({ items, activeId, onNavigate }: {
  items: MenuItem[];
  activeId: string;
  onNavigate: (id: string) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useLayoutEffect(() => {
    const list = viewport.current!;
    function measure() {
      const start = list.scrollLeft <= 1;
      const end = list.scrollLeft + list.clientWidth >= list.scrollWidth - 1;
      setEdges((prev) => prev.start === start && prev.end === end ? prev : { start, end });
    }
    function revealSelection() {
      // Move only the tab strip, never the page underneath the sticky header.
      const current = list.querySelector<HTMLElement>('[aria-current="page"]');
      if (current) {
        const tab = current.getBoundingClientRect();
        const frame = list.getBoundingClientRect();
        if (tab.left < frame.left || tab.right > frame.right) {
          list.scrollLeft += tab.left - frame.left - (frame.width - tab.width) / 2;
        }
      }
      measure();
    }
    const resize = new ResizeObserver(revealSelection);
    resize.observe(list);
    resize.observe(list.firstElementChild!);
    list.addEventListener("scroll", measure, { passive: true });
    revealSelection();
    return () => {
      resize.disconnect();
      list.removeEventListener("scroll", measure);
    };
  }, [activeId]);

  function scroll(direction: number) {
    const list = viewport.current!;
    list.scrollBy({ left: direction * list.clientWidth * 0.75, behavior: "auto" });
  }

  const overflow = !edges.start || !edges.end;
  return (
    <nav aria-label="子導覽" className="workspace-tabs">
      <div className="workspace-tab-row">
        {overflow && (
          <button type="button" disabled={edges.start} aria-label="向左捲動子選單" onClick={() => scroll(-1)}>
            <ChevronLeft size={18} aria-hidden />
          </button>
        )}
        <div className="workspace-tab-scroll no-scrollbar" ref={viewport}>
          <div className="flex w-max">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={activeId === item.id ? "page" : undefined}
                onClick={() => onNavigate(item.id)}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>
        {overflow && (
          <button type="button" disabled={edges.end} aria-label="向右捲動子選單" onClick={() => scroll(1)}>
            <ChevronRight size={18} aria-hidden />
          </button>
        )}
      </div>
    </nav>
  );
}

function DeferredMediaQueues() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const enable = () => {
      if (!cancelled) setReady(true);
    };
    const idle = window.requestIdleCallback;
    if (typeof idle === "function") {
      const id = idle(enable, { timeout: 1500 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(enable, 1);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  if (!ready) return null;
  return (
    <>
      <MusicQueuePanel />
      <PodcastQueuePanel />
      <VideoQueuePanel />
    </>
  );
}

function getTaipeiHour() {
  const hourPart = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Taipei",
  })
    .formatToParts(new Date())
    .find((part) => part.type === "hour");

  return Number(hourPart?.value ?? new Date().getHours());
}

function findMenuItem(items: MenuItem[], targetId: string): MenuItem | undefined {
  for (const item of items) {
    if (item.id === targetId) return item;
    const child = item.children?.length ? findMenuItem(item.children, targetId) : undefined;
    if (child) return child;
  }
  return undefined;
}

function getSleepWarning() {
  const hour = getTaipeiHour();
  if (hour >= 0 && hour <= 2) {
    return {
      label: "\u8acb\u5165\u7761",
      range: "00:00 - 02:59",
      className:
        "border-amber-300 bg-amber-50 text-amber-900 shadow-[var(--shadow-soft)]",
      iconClassName: "bg-amber-100 text-amber-700",
    };
  }

  if (hour >= 3 && hour <= 6) {
    return {
      label: "\u8acb\u5165\u7761",
      range: "03:00 - 06:59",
      className:
        "border-red-300 bg-red-50 text-red-900 shadow-[var(--shadow-soft)]",
      iconClassName: "bg-red-100 text-red-700",
    };
  }

  return null;
}

function SleepWarningBanner() {
  const [warning, setWarning] = useState<ReturnType<typeof getSleepWarning>>(null);

  useEffect(() => {
    const updateWarning = () => setWarning(getSleepWarning());
    updateWarning();
    const timer = window.setInterval(updateWarning, 60 * 1000);
    document.addEventListener("visibilitychange", updateWarning);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateWarning);
    };
  }, []);

  if (!warning) return null;

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 md:rounded-[18px] ${warning.className}`}
    >
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${warning.iconClassName}`}
      >
        <AlertTriangle size={20} />
      </span>
      <div className="min-w-0">
        <p className="text-base font-semibold leading-6">{warning.label}</p>
        <p className="text-xs leading-5 opacity-80">{warning.range}</p>
      </div>
    </div>
  );
}
