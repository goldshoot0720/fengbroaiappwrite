"use client";

import { type ReactNode, useId, useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";
import { RecentSearchInput } from "@/components/ui/recent-search-input";
import { WorkspaceModuleIntro } from "@/components/ui/workspace-module-intro";
import { cn } from "@/lib/utils";

type Tone = "neutral" | "blue" | "amber" | "green" | "red";

export interface WorkbenchSummaryItem {
  label: string;
  value: string | number;
  detail?: string;
  tone?: Tone;
}

export interface WorkbenchSuggestionItem {
  title: string;
  body: string;
  tone?: Tone;
}

export interface WorkbenchModeItem {
  key: string;
  label: string;
  count?: number;
}

interface FriendlyAiCrudShellProps {
  title: string;
  description: string;
  searchPlaceholder: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onClearSearch?: () => void;
  intro?: ReactNode;
  workspaceCountText?: string;
  workspaceDescription?: string;
  workspaceStatusText?: string;
  searchExtras?: ReactNode;
  toolbar?: ReactNode;
  modeItems?: WorkbenchModeItem[];
  activeMode?: string;
  onModeChange?: (mode: string) => void;
  suggestions?: WorkbenchSuggestionItem[];
  summaries?: WorkbenchSummaryItem[];
  /** A stable key used to isolate recent-search history per module (e.g. "food", "music"). Defaults to the `title` prop. */
  recentSearchKey?: string;
  /** Historical localStorage keys to merge into `recentSearchKey` once. */
  legacyRecentSearchKeys?: readonly string[];
  /** Keep a visible recent-search row below the search controls. */
  showRecentSearches?: boolean;
  /** Skip rendering the built-in search input (module renders its own search bar elsewhere, e.g. beside its filter chips). */
  hideSearch?: boolean;
  /** Start with the AI 建議 panel expanded (defaults to collapsed). */
  defaultSuggestionsOpen?: boolean;
  /** "compact" tightens outer padding, gaps and chip sizing for data-dense modules. Defaults to "cozy" (unchanged). */
  density?: "cozy" | "compact";
  /**
   * Optional panel rendered beside the AI 建議 panel on the same row (e.g. a
   * module's VoiceCommandBar). When omitted the AI 建議 panel keeps its
   * existing full-width position below the search/summary area.
   */
  voicePanel?: ReactNode;
}

const toneStyles: Record<Tone, string> = {
  neutral: "border-[var(--line-soft)] bg-[var(--panel-soft)] text-[var(--foreground)]",
  blue: "border-info/30 bg-info/10 text-info",
  amber: "border-warning/30 bg-warning/10 text-warning-foreground dark:text-warning",
  green: "border-success/30 bg-success/10 text-success",
  red: "border-destructive/30 bg-destructive/10 text-destructive",
};

const suggestionToneStyles: Record<Tone, string> = {
  neutral: "border-border bg-muted",
  blue: "border-info/30 bg-info/10",
  amber: "border-warning/30 bg-warning/10",
  green: "border-success/30 bg-success/10",
  red: "border-destructive/30 bg-destructive/10",
};

export function FriendlyAiCrudShell({
  title,
  description,
  searchPlaceholder,
  searchQuery,
  onSearchChange,
  onClearSearch,
  intro,
  workspaceCountText,
  workspaceDescription,
  workspaceStatusText,
  searchExtras,
  toolbar,
  modeItems = [],
  activeMode,
  onModeChange,
  suggestions = [],
  summaries = [],
  recentSearchKey,
  legacyRecentSearchKeys,
  showRecentSearches = true,
  hideSearch = false,
  defaultSuggestionsOpen = false,
  density = "cozy",
  voicePanel,
}: FriendlyAiCrudShellProps) {
  const storageKey = recentSearchKey || title;
  const suggestionsContentId = useId();
  const [suggestionsOpen, setSuggestionsOpen] = useState(defaultSuggestionsOpen);
  const toggleSuggestionsLabel = suggestionsOpen ? "收起 AI 建議" : "展開 AI 建議";
  const compact = density === "compact";
  const summaryOnly = hideSearch && !searchExtras && modeItems.length === 0;

  return (
    <section
      data-slot="module-workbench"
      className={cn(
        "surface-panel overflow-hidden rounded-2xl",
        compact ? "p-3 sm:p-3.5 md:p-4" : "p-3 sm:p-4 md:p-5 xl:p-6"
      )}
    >
      <div className={cn("flex flex-col", compact ? "gap-3" : "gap-4 md:gap-5")}>
        <div className={cn("workspace-heading flex flex-col", summaryOnly ? "lg:flex-row lg:items-center" : "xl:flex-row xl:items-start xl:justify-between", compact ? "gap-3" : "gap-4")}>
          <div className="min-w-0 flex-1">
            {intro ?? (
              <WorkspaceModuleIntro
                title={title}
                countText={workspaceCountText}
                description={workspaceDescription || description}
                statusText={workspaceStatusText}
              />
            )}
          </div>
          {toolbar ? (
            <div className={cn("flex min-w-0 flex-wrap items-center gap-2", summaryOnly ? "lg:max-w-[62%]" : "xl:max-w-[55%] xl:justify-end")}>
              {toolbar}
            </div>
          ) : null}
        </div>

        <div
          className={cn(
            "flex flex-col",
            compact ? "gap-2.5" : "gap-4",
            summaryOnly && "lg:flex-row lg:items-center lg:has-[[aria-expanded=true]]:flex-col lg:has-[[aria-expanded=true]]:items-stretch"
          )}
        >
          <div
            className={cn(
              "min-w-0",
              summaryOnly ? "lg:flex-1" : "rounded-lg border border-border bg-muted",
              !summaryOnly && (compact ? "p-2.5 sm:p-3" : "p-3 sm:p-4")
            )}
          >
            {/* ── Search input with recent searches ── */}
            {!hideSearch ? (
              <RecentSearchInput
                value={searchQuery}
                onChange={onSearchChange}
                onClearSearch={onClearSearch}
                placeholder={searchPlaceholder}
                storageKey={storageKey}
                legacyStorageKeys={legacyRecentSearchKeys}
                showRecentSearches={showRecentSearches}
              />
            ) : null}
            {searchExtras ? <div className={cn(!hideSearch && (compact ? "mt-2" : "mt-3"))}>{searchExtras}</div> : null}
            {modeItems.length > 0 ? (
              <div className={cn("flex flex-wrap gap-2", !hideSearch && (compact ? "mt-2.5" : "mt-4"))}>
                {modeItems.map((mode) => {
                  const selected = mode.key === activeMode;
                  return (
                    <button
                      key={mode.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onModeChange?.(mode.key)}
                      className={cn(
                        "inline-flex items-center gap-2 rounded-md border text-sm font-medium transition-colors",
                        compact ? "px-2.5 py-1" : "px-3 py-1.5",
                        selected
                          ? "border-foreground bg-foreground text-background"
                          : "border-[var(--line-soft)] bg-[var(--panel-soft)] text-[var(--muted-foreground)] hover:border-accent hover:bg-accent/10 hover:text-foreground"
                      )}
                    >
                      <span>{mode.label}</span>
                      {typeof mode.count === "number" ? (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-xs",
                            selected
                              ? "bg-background/20 text-background"
                              : "bg-muted text-muted-foreground"
                          )}
                        >
                          {mode.count}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
            {summaryOnly ? (
              <dl className="grid grid-cols-6 gap-y-3 sm:grid-cols-5 sm:divide-x sm:divide-border">
                {summaries.map((item) => (
                  <div key={item.label} className="col-span-2 min-w-0 px-2 max-sm:nth-[-n+2]:col-span-3 sm:col-span-1 sm:first:pl-0 xl:px-4">
                    <dt className="text-sm text-muted-foreground">{item.label}</dt>
                    <dd className={cn("break-words text-lg font-semibold tabular-nums xl:text-xl",
                      item.tone === "green" && "text-success", item.tone === "amber" && "text-[var(--accent-strong)]")}>
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : summaries.length > 0 ? (
              <div className={cn("flex flex-wrap", (!hideSearch || modeItems.length > 0) ? (compact ? "mt-2.5 gap-2" : "mt-4 gap-3") : (compact ? "gap-2" : "gap-3"))}>
                {summaries.map((item) => (
                  <div
                    key={item.label}
                    className={cn(
                      "w-fit rounded-2xl border shadow-sm",
                      compact ? "px-3 py-2" : "px-4 py-3",
                      toneStyles[item.tone || "neutral"]
                    )}
                  >
                    <div className="text-xs font-semibold opacity-80">{item.label}</div>
                    <div className={cn("font-black leading-none", compact ? "mt-1 text-lg" : "mt-1.5 text-2xl")}>{item.value}</div>
                    {item.detail ? <div className="mt-1 text-xs opacity-80">{item.detail}</div> : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className={cn("grid min-w-0 items-start gap-2.5", voicePanel && "min-[380px]:grid-cols-2 max-xl:has-[[aria-expanded=true]]:grid-cols-1")}>
            {voicePanel ? (
              <div className="min-w-0">{voicePanel}</div>
            ) : null}
            <div className="flex min-w-0 flex-col rounded-lg border border-input bg-card text-foreground">
              <button
                type="button"
                onClick={() => setSuggestionsOpen((open) => !open)}
                className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 text-left hover:bg-muted"
                aria-expanded={suggestionsOpen}
                aria-controls={suggestionsContentId}
                aria-label={toggleSuggestionsLabel}
                title={toggleSuggestionsLabel}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Sparkles className="h-4 w-4 text-[var(--accent-strong)]" />
                  AI 建議
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-muted-foreground motion-safe:transition-transform",
                    suggestionsOpen && "rotate-180"
                  )}
                />
              </button>
              {suggestionsOpen ? (
                <div id={suggestionsContentId} className={cn(compact ? "px-2.5 pb-2.5 sm:px-3 sm:pb-3" : "px-3 pb-3 sm:px-4 sm:pb-4")}>
                  {suggestions.length > 0 ? (
                    <div className={cn("grid gap-3", voicePanel ? "lg:grid-cols-1 xl:grid-cols-1" : "sm:grid-cols-2 xl:grid-cols-3")}>
                      {suggestions.map((item) => (
                        <div
                          key={item.title}
                          className={cn(
                            "rounded-2xl border px-4 py-3",
                            suggestionToneStyles[item.tone || "neutral"]
                          )}
                        >
                          <div className="text-sm font-semibold">{item.title}</div>
                          <div className="mt-1 text-sm leading-6 text-muted-foreground">{item.body}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-border bg-muted px-4 py-3 text-sm leading-6 text-muted-foreground">
                      資料一進來，這裡就會開始提示異常、重複與下一步整理方向。
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
