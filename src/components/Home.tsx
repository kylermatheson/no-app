"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import HoldButton from "./HoldButton";
import MilestoneOverlay from "./MilestoneOverlay";
import SlipSheet from "./SlipSheet";
import { fetchCounts, logNo, type Counts } from "@/lib/data";
import { isMilestone } from "@/lib/milestones";
import { TIMING, type Phase } from "@/lib/timing";

type Circle = { left: number; top: number; size: number };

function bloomCircle(center: { x: number; y: number }): Circle {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const r = Math.max(
    Math.hypot(center.x, center.y),
    Math.hypot(w - center.x, center.y),
    Math.hypot(center.x, h - center.y),
    Math.hypot(w - center.x, h - center.y),
  );
  return { left: center.x - r, top: center.y - r, size: r * 2 };
}

export default function Home() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [phase, setPhase] = useState<Phase>("IDLE");
  const [circle, setCircle] = useState<Circle>({ left: 0, top: 0, size: 0 });
  const [milestone, setMilestone] = useState(0);
  const [bumpKey, setBumpKey] = useState(0);
  const [slipOpen, setSlipOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const reload = useCallback(() => {
    fetchCounts()
      .then(setCounts)
      .catch(() => setNotice("Couldn't load your counts. Check your connection."));
  }, []);

  useEffect(() => {
    reload();
    const onVisible = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onVisible);
    const t = timers.current;
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      t.forEach(clearTimeout);
    };
  }, [reload]);

  function later(fn: () => void, ms: number) {
    timers.current.push(setTimeout(fn, ms));
  }

  function recede() {
    setPhase("RECEDE");
    later(() => {
      setPhase("IDLE");
      setMilestone(0);
    }, TIMING.RECEDE);
  }

  function confirmed(center: { x: number; y: number }) {
    setCircle(bloomCircle(center));
    setPhase("BLOOM");
    setBumpKey((k) => k + 1);

    const next = {
      today: (counts?.today ?? 0) + 1,
      lifetime: (counts?.lifetime ?? 0) + 1,
    };
    const before = counts;
    setCounts(next);
    logNo().catch(() => {
      setCounts(before);
      setNotice("That No didn't save. Check your connection and hold again.");
    });

    const celebrate = isMilestone(next.lifetime);
    later(() => {
      if (celebrate) {
        setMilestone(next.lifetime);
        setPhase("CELEBRATE");
      } else {
        setPhase("DWELL");
        later(recede, TIMING.DWELL);
      }
    }, TIMING.BLOOM);
  }

  const onBlue = phase === "BLOOM" || phase === "DWELL" || phase === "CELEBRATE";
  const busy = phase !== "IDLE" && phase !== "HOLDING";
  const breath = phase === "HOLDING" ? "Inhale…" : phase === "BLOOM" || phase === "DWELL" ? "Exhale…" : "";

  return (
    <main className="relative flex flex-1 flex-col items-center justify-between px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] select-none">
      <header className="flex w-full max-w-md items-start justify-between">
        <Link href="/history/" aria-label="History" className="rounded-full p-2 text-ink/30 transition hover:text-ink/60">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M4 19V10M10 19V5M16 19v-6M22 19H2" />
          </svg>
        </Link>
        <div className="text-center">
          <p className="text-[11px] uppercase tracking-[0.3em] text-ink/35">Lifetime</p>
          <p className="text-3xl font-bold text-ink/50">{counts ? counts.lifetime.toLocaleString() : "–"}</p>
        </div>
        <Link href="/settings/" aria-label="Settings" className="rounded-full p-2 text-ink/30 transition hover:text-ink/60">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </Link>
      </header>

      <section className="flex flex-col items-center">
        <p
          aria-live="polite"
          className={`breath relative z-20 h-8 text-xl font-bold tracking-[0.15em] ${breath ? "opacity-100" : "opacity-0"} ${onBlue ? "text-white" : "text-ink"}`}
        >
          {breath}
        </p>
        <p className={`relative z-20 mt-4 text-[11px] uppercase tracking-[0.3em] transition-colors duration-300 ${phase === "CELEBRATE" ? "opacity-0" : onBlue ? "text-white/70" : "text-ink/40"}`}>
          Today
        </p>
        <p
          key={bumpKey}
          className={`relative z-20 text-[80px] font-bold leading-[1.05] transition-colors duration-300 ${bumpKey ? "bump" : ""} ${
            phase === "CELEBRATE" ? "opacity-0" : onBlue ? "text-white" : "text-ink"
          }`}
        >
          {counts ? counts.today : "–"}
        </p>
        <div className="mt-4">
          <HoldButton
            disabled={busy || !counts}
            onHoldStart={() => setPhase("HOLDING")}
            onHoldCancel={() => setPhase("IDLE")}
            onConfirmed={confirmed}
          />
        </div>
        <p className="mt-3 text-xs tracking-wider text-ink/30">Press and hold for one breath</p>
      </section>

      <footer className="flex flex-col items-center gap-3">
        {notice && (
          <button type="button" onClick={() => setNotice(null)} className="max-w-xs text-center text-sm text-red-700">
            {notice}
          </button>
        )}
        <button
          type="button"
          disabled={busy || !counts}
          onClick={() => setSlipOpen(true)}
          className="px-5 py-2 text-sm tracking-wide text-ink/40 transition hover:text-ink/70"
        >
          I slipped
        </button>
      </footer>

      <div
        className="bloom"
        data-phase={phase}
        aria-hidden
        style={{ left: circle.left, top: circle.top, width: circle.size, height: circle.size }}
      />

      {phase === "CELEBRATE" && milestone > 0 && <MilestoneOverlay count={milestone} onClose={recede} />}

      {slipOpen && counts && (
        <SlipSheet
          nosBefore={counts.today}
          onCancel={() => setSlipOpen(false)}
          onDone={() => {
            setSlipOpen(false);
            reload();
          }}
        />
      )}
    </main>
  );
}
