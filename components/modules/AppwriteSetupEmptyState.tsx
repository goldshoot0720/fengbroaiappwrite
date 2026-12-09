import { Button } from "@/components/ui/button";
import { Database } from "lucide-react";

export default function AppwriteSetupEmptyState({ onNavigate }: { onNavigate: () => void }) {
  return (
    <div className="surface-panel grid gap-4 rounded-2xl p-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-7">
      <span className="grid size-12 place-items-center rounded-lg bg-[var(--console-deck)] text-[var(--console-signal)]"><Database size={23} aria-hidden /></span>
      <div className="min-w-0">
        <h2 className="text-2xl font-semibold text-foreground">尚未設定 Appwrite</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          請先在設定中連接 Appwrite 資料庫，即可查看和管理資料。若要使用媒體功能，請一併設定儲存空間。
        </p>
      </div>
      <Button onClick={onNavigate} className="min-h-11 justify-self-start">前往鋒兄設定</Button>
    </div>
  );
}
