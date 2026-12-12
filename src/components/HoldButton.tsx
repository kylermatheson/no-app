"use client";

import { useEffect, useRef, useState } from "react";
import { TIMING } from "@/lib/timing";

type Props = {
  disabled: boolean;
  onHoldStart: () => void;
  onHoldCancel: () => void;
  onConfirmed: (center: { x: number; y: number }) => void;
};

/** Press and hold for 1.5 s to log. Works with mouse, touch, and Space/Enter. */
export default function HoldButton({ disabled, onHoldStart, onHoldCancel, onConfirmed }: Props) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function start() {
    if (disabled || timer.current) return;
    setHolding(true);
    onHoldStart();
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(20);
      const r = ref.current?.getBoundingClientRect();
      onConfirmed(
        r
          ? { x: r.left + r.width / 2, y: r.top + r.height / 2 }
          : { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      );
    }, TIMING.HOLD);
  }

  function cancel() {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
    onHoldCancel();
  }

  return (
    <div className="relative flex h-[220px] w-[220px] items-center justify-center">
      <svg className="pointer-events-none absolute inset-0 -rotate-90" viewBox="0 0 220 220" aria-hidden>
        <circle cx="110" cy="110" r="95" fill="none" stroke="#7FB9D4" strokeOpacity="0.2" strokeWidth="2" />
        <circle
          className="hold-ring"
          data-holding={holding}
          cx="110"
          cy="110"
          r="95"
          fill="none"
          stroke="#5BA3C7"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <button
        ref={ref}
        type="button"
        aria-label="Hold to log a No"
        disabled={disabled}
        data-holding={holding}
        className="hold-core flex h-[168px] w-[168px] cursor-pointer items-center justify-center rounded-full bg-accent text-white shadow-[0_10px_40px_-8px_rgba(91,163,199,0.65)] outline-none focus-visible:ring-4 focus-visible:ring-bloom/40 disabled:cursor-default"
        onPointerDown={(e) => {
          e.preventDefault();
          (e.target as Element).setPointerCapture?.(e.pointerId);
          start();
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") cancel();
        }}
        onBlur={cancel}
      >
        <span className="text-[44px] font-bold tracking-[0.12em]">No.</span>
      </button>
    </div>
  );
}
