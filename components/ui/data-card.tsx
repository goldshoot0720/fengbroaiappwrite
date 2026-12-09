"use client";

import { cn } from "@/lib/utils";

interface DataCardProps {
  children: React.ReactNode;
  className?: string;
  highlight?: "expired" | "warning" | "normal";
  id?: string;
  "data-subscription-id"?: string;
}

const highlightStyles = {
  expired:
    "border-destructive/40 bg-[color-mix(in_srgb,var(--destructive)_8%,var(--card))]",
  warning:
    "border-warning/50 bg-[color-mix(in_srgb,var(--warning)_10%,var(--card))]",
  normal: "surface-panel",
};

export function DataCard({
  children,
  className,
  highlight = "normal",
  id,
  "data-subscription-id": dataSubscriptionId,
}: DataCardProps) {
  return (
    <div
      id={id}
      data-subscription-id={dataSubscriptionId}
      className={cn(
        "min-w-0 overflow-hidden rounded-2xl border shadow-[var(--shadow-soft)]",
        highlightStyles[highlight],
        className
      )}
    >
      {children}
    </div>
  );
}

interface DataCardItemProps {
  children: React.ReactNode;
  className?: string;
  highlight?: "expired" | "warning" | "normal";
  onClick?: () => void;
}

export function DataCardItem({
  children,
  className,
  highlight = "normal",
  onClick,
}: DataCardItemProps) {
  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      onClick={onClick}
      className={cn(
        "w-full p-4 text-left transition-colors sm:p-5",
        highlight === "expired" &&
          "bg-destructive/10",
        highlight === "warning" &&
          "bg-warning/10",
        onClick &&
          "cursor-pointer hover:bg-[rgba(255,255,255,0.55)] dark:hover:bg-white/5",
        className
      )}
    >
      {children}
    </Wrapper>
  );
}

interface DataCardListProps {
  children: React.ReactNode;
  className?: string;
  divided?: boolean;
}

export function DataCardList({
  children,
  className,
  divided = true,
}: DataCardListProps) {
  return (
    <div
      className={cn(
        divided && "divide-y divide-[var(--line-soft)]",
        className
      )}
    >
      {children}
    </div>
  );
}
