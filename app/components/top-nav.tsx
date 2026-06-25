import Link from 'next/link';

export default function TopNav() {
  return (
    <div className="mb-6 rounded-3xl border border-slate-800 bg-slate-900/90 px-6 py-4 shadow-2xl shadow-slate-950/20 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-400">Study Agent</p>
          <p className="text-xs text-slate-500">Chat and dashboard for concept progress</p>
        </div>
        <nav className="flex gap-3">
          <Link
            href="/"
            className="rounded-full border border-slate-800 bg-slate-800 px-4 py-2 text-sm text-slate-200 transition hover:border-slate-700 hover:bg-slate-700"
          >
            Chat
          </Link>
          <Link
            href="/dashboard"
            className="rounded-full border border-slate-800 bg-slate-800 px-4 py-2 text-sm text-slate-200 transition hover:border-slate-700 hover:bg-slate-700"
          >
            Dashboard
          </Link>
        </nav>
      </div>
    </div>
  );
}
