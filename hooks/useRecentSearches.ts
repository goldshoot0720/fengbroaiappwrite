"use client";

import { useCallback, useEffect, useState } from "react";

const MAX_RECENT_SEARCHES = 37;
const NO_LEGACY_STORAGE_KEYS: readonly string[] = [];
const RECENT_SEARCHES_UPDATED_EVENT = "fengbro:recent-searches-updated";

/**
 * Hook to manage recent searches using localStorage.
 * Each module gets its own isolated storage key.
 *
 * @param storageKey – unique key per module (e.g. "food", "music").
 *                     The actual localStorage key is `recentSearches_${storageKey}`.
 */
export function useRecentSearches(storageKey: string, legacyStorageKeys = NO_LEGACY_STORAGE_KEYS) {
  const fullKey = `recentSearches_${storageKey}`;

  const [items, setItems] = useState<string[]>([]);

  // Hydrate from localStorage on mount (runs only client-side)
  useEffect(() => {
    try {
      const parseItems = (raw: string | null) => {
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed)
          ? (parsed as unknown[]).filter((v): v is string => typeof v === "string")
          : [];
      };
      const currentItems = parseItems(window.localStorage.getItem(fullKey));
      const legacyItems = legacyStorageKeys.flatMap((key) => parseItems(window.localStorage.getItem(key)));
      const mergedItems = [...currentItems, ...legacyItems.filter((item) => !currentItems.includes(item))]
        .slice(0, MAX_RECENT_SEARCHES);

      setItems(mergedItems);

      if (legacyItems.length > 0) {
        window.localStorage.setItem(fullKey, JSON.stringify(mergedItems));
        legacyStorageKeys.forEach((key) => window.localStorage.removeItem(key));
      }
    } catch {
      // corrupted – ignore
    }
  }, [fullKey, legacyStorageKeys]);

  // Keep duplicate search controls in the same module (for example, a compact
  // history strip and the primary search field) in sync without a page reload.
  useEffect(() => {
    const handleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string; items?: string[] }>).detail;
      if (detail?.key === fullKey && Array.isArray(detail.items)) {
        setItems(detail.items);
      }
    };

    window.addEventListener(RECENT_SEARCHES_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(RECENT_SEARCHES_UPDATED_EVENT, handleUpdate);
  }, [fullKey]);

  // Persist whenever items change (skip initial mount with empty array guard)
  const persist = useCallback(
    (next: string[]) => {
      try {
        window.localStorage.setItem(fullKey, JSON.stringify(next));
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent(RECENT_SEARCHES_UPDATED_EVENT, { detail: { key: fullKey, items: next } }),
          );
        }, 0);
      } catch {
        // storage full – silently ignore
      }
    },
    [fullKey],
  );

  /**
   * Add a search term to the top of the list.
   * Duplicates are moved to the top instead of inserted twice.
   * Empty / whitespace-only strings are ignored.
   */
  const addSearches = useCallback(
    (terms: string[]) => {
      const recent = new Set(terms.map((term) => term.trim()).filter(Boolean));
      if (!recent.size) return;

      setItems((prev) => {
        const next = [...recent, ...prev.filter((term) => !recent.has(term))].slice(
          0,
          MAX_RECENT_SEARCHES,
        );
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const addSearch = useCallback((term: string) => addSearches([term]), [addSearches]);

  /** Remove a single entry by value. */
  const removeSearch = useCallback(
    (term: string) => {
      setItems((prev) => {
        const next = prev.filter((t) => t !== term);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  /** Clear every entry. */
  const clearAll = useCallback(() => {
    setItems([]);
    persist([]);
  }, [persist]);

  return { items, addSearch, addSearches, removeSearch, clearAll } as const;
}
