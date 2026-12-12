"use client";

import { ModuleTitle } from "@/components/ui/module-title";
import { useEffect, useState } from "react";
import { cn, getCurrentAccountLabel } from "@/lib/utils";

interface SectionHeaderProps {
  title: string;
  titleBadge?: React.ReactNode;
  subtitle?: string;
  action?: React.ReactNode;
  accentColor?: string;
  className?: string;
  showAccountLabel?: boolean;
}

export function SectionHeader({
  title,
  titleBadge,
  subtitle,
  action,
  className,
  showAccountLabel = false,
}: SectionHeaderProps) {
  const [accountLabel, setAccountLabel] = useState("");

  useEffect(() => {
    if (showAccountLabel) {
      setAccountLabel(getCurrentAccountLabel());
    }
  }, [showAccountLabel]);

  return (
    <div
      className={cn(
        "workspace-heading flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <ModuleTitle className="font-display tracking-tight text-foreground">
            {title}
          </ModuleTitle>
          {titleBadge}
        </div>
        {subtitle ? (
          <p className="max-w-3xl text-base leading-7 text-[var(--muted-foreground)] sm:text-lg">
            {subtitle}
          </p>
        ) : null}
        {showAccountLabel && accountLabel ? (
          <p className="text-sm font-medium text-[var(--muted-foreground)]">
            {accountLabel}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

interface SubSectionHeaderProps {
  title: string;
  accentColor?: string;
  className?: string;
}

export function SubSectionHeader({
  title,
  className,
}: SubSectionHeaderProps) {
  return (
    <div className={cn("mb-4 flex items-center border-b border-border pb-3", className)}>
      <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--foreground)]">
        {title}
      </h2>
    </div>
  );
}

interface PageTitleProps {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  className?: string;
  showAccountLabel?: boolean;
}

export function PageTitle({
  title,
  description,
  badge,
  className,
  showAccountLabel = false,
}: PageTitleProps) {
  const [accountLabel, setAccountLabel] = useState("");

  useEffect(() => {
    if (showAccountLabel) {
      setAccountLabel(getCurrentAccountLabel());
    }
  }, [showAccountLabel]);

  return (
    <div className={cn("workspace-heading space-y-2", className)}>
      {badge ? <div className="flex flex-wrap items-center gap-3">{badge}</div> : null}
      <ModuleTitle className="font-display text-3xl font-semibold tracking-tight text-[var(--foreground)] sm:text-4xl">
        {title}
      </ModuleTitle>
      {description ? (
        <p className="max-w-3xl text-base leading-7 text-[var(--muted-foreground)] sm:text-lg">
          {description}
        </p>
      ) : null}
      {showAccountLabel && accountLabel ? (
        <p className="text-sm font-medium text-[var(--muted-foreground)]">
          {accountLabel}
        </p>
      ) : null}
    </div>
  );
}
