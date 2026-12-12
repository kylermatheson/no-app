"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import PageHeader from "./PageHeader";
import { fetchHistory, type DaySummary, type Slip } from "@/lib/data";
import { dayLabel, timeLabel } from "@/lib/dates";

export default function History() {
  const [data, setData] = useState<{ days: DaySummary[]; slips: Slip[] } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchHistory().then(setData).catch(() => setError(true));
  }, []);

  const slipsByDay = new Map<string, Slip[]>();
  data?.slips.forEach((s) => slipsByDay.set(s.local_date, [...(slipsByDay.get(s.local_date) ?? []), s]));
  const total = data?.days.reduce((n, d) => n + d.no_count, 0) ?? 0;

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-6 pb-12 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <PageHeader title="History" />

      {error && <p className="text-ink/55">Couldn&apos;t load your history. Check your connection and try again.</p>}
      {!data && !error && <p className="text-ink/40">Loading…</p>}

      {data && data.days.length === 0 && (
        <div className="mt-16 text-center">
          <p className="text-xl">Nothing here yet.</p>
          <p className="mt-2 text-ink/50">The next time an urge shows up, hold the button. It starts here.</p>
          <Link href="/" className="mt-8 inline-block rounded-full bg-accent px-6 py-3 font-bold text-white">
            Back to the button
          </Link>
        </div>
      )}

      {data && data.days.length > 0 && (
        <>
          <p className="mb-6 text-ink/50">
            {total.toLocaleString()} {total === 1 ? "No" : "Nos"} in the last 90 days.
          </p>
          <ol className="flex flex-col gap-3">
            {data.days.map((d) => {
              const slips = slipsByDay.get(d.local_date) ?? [];
              return (
                <li key={d.local_date} className="rounded-2xl border border-ink/10 px-5 py-4">
                  <div className="flex items-baseline justify-between">
                    <p className="font-bold">{dayLabel(d.local_date)}</p>
                    <p className="text-sm text-ink/50">
                      <span className="text-2xl font-bold text-bloom">{d.no_count}</span> {d.no_count === 1 ? "No" : "Nos"}
                    </p>
                  </div>
                  {slips.length > 0 && (
                    <ul className="mt-3 flex flex-col gap-1.5 border-t border-ink/10 pt-3 text-sm text-ink/55">
                      {slips.map((s) => (
                        <li key={s.id} className="flex items-center justify-between gap-3">
                          <span>
                            Slip at {timeLabel(s.created_at)}
                            <span className="text-ink/35"> · after {s.nos_before} {s.nos_before === 1 ? "No" : "Nos"}</span>
                          </span>
                          {s.trigger && (
                            <span className="shrink-0 rounded-full bg-mist px-2.5 py-0.5 text-xs text-ink/60">{s.trigger}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </main>
  );
}
