"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, ChevronRight, LayoutGrid, type LucideIcon } from "lucide-react";
import { ModuleTitle } from "@/components/ui/module-title";
import styles from "./HomeOverview.module.css";

const dateFormatter = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei", year: "numeric", month: "long", day: "numeric", weekday: "long",
});

export function OverviewHeader({ title, children }: { title: string; children?: ReactNode }) {
  const [date, setDate] = useState("");
  useEffect(() => {
    const update = () => setDate(dateFormatter.format(new Date()));
    update();
    const timer = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return (
    <div className={styles.header}>
      <ModuleTitle>{title}</ModuleTitle>
      <div className={styles.date}><CalendarDays size={17} aria-hidden />{date}</div>
      {children}
    </div>
  );
}

export function OverviewBanner({ children }: { children: ReactNode }) {
  return (
    <section className={styles.banner}>
      <div>{children}</div>
    </section>
  );
}

export type Shortcut = {
  moduleId: string;
  label: string;
  description: string;
  icon: LucideIcon;
  color: "jade" | "gold" | "sky" | "plum" | "rose";
};

export function ShortcutList({ title, items, onNavigate, children }: {
  title: string;
  items: readonly Shortcut[];
  onNavigate: (id: string) => void;
  children?: ReactNode;
}) {
  return (
    <section className={styles.shortcuts} aria-labelledby="shortcut-title">
      <div className={styles.shortcutHeading}>
        <h2 id="shortcut-title"><LayoutGrid size={21} aria-hidden />{title}</h2>
        {children}
      </div>
      <div className={styles.list} data-columns={items.length === 8 ? 4 : 3}>
        {items.map(({ moduleId, label, description, icon: Icon, color }) => (
          <button key={moduleId} type="button" onClick={() => onNavigate(moduleId)}>
            <span className={styles.icon} data-color={color}>
              <Icon size={25} strokeWidth={1.8} aria-hidden />
            </span>
            <span className={styles.copy}>
              <strong>{label}</strong>
              <span>{description}</span>
            </span>
            <ChevronRight size={17} aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}
