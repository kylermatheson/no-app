import Link from "next/link";

export default function PageHeader({ title }: { title: string }) {
  return (
    <header className="flex items-center gap-2 pb-6">
      <Link href="/" aria-label="Back" className="-ml-2 rounded-full p-2 text-ink/40 transition hover:text-ink/70">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </Link>
      <h1 className="text-2xl font-bold">{title}</h1>
    </header>
  );
}
