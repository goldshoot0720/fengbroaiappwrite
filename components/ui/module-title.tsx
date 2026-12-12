"use client";

import { createContext, useContext, type ComponentPropsWithoutRef } from "react";
import type { MenuItem } from "@/types";
import { cn } from "@/lib/utils";

export const ActiveModule = createContext<MenuItem | undefined>(undefined);

/** Use the navigation icon, including on custom workbenches and setup screens. */
export function ModuleTitle({ children, className, ...props }: ComponentPropsWithoutRef<"h1">) {
  const item = useContext(ActiveModule);
  return (
    <h1 className={cn("module-title", className)} {...props}>
      {item?.icon && <span className="module-title-icon" aria-hidden>{item.icon}</span>}
      <span>{children ?? item?.label}</span>
    </h1>
  );
}
