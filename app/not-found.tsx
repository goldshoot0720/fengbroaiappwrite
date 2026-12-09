import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[var(--console-deck)] p-7 text-[var(--console-deck-text)] sm:p-12">
        <p className="font-mono text-sm text-[var(--console-signal)]">HTTP 404</p>
        <h1 className="mt-2 text-3xl font-semibold">找不到這個頁面</h1>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-[var(--console-signal)] px-5 font-semibold text-[var(--console-signal-ink)] focus-visible:outline-2 focus-visible:outline-offset-4">
          返回鋒兄首頁
        </Link>
      </div>
    </main>
  );
}
