"use client";

import { useMemo, useState } from "react";
import { milestoneHeadline } from "@/lib/milestones";

type Props = { count: number; onClose: () => void };

const CONFETTI_COLORS = ["#ffffff", "#d7ecf6", "#1a2b33", "#a9d2e6"];

/** Deterministic pseudo-random so the burst looks the same on every render. */
function seeded(i: number) {
  const x = Math.sin(i * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

async function renderCard(count: number, headline: string): Promise<Blob | null> {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#5BA3C7";
  ctx.fillRect(0, 0, size, size);
  for (let r = 3; r >= 1; r--) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2 - 60, 150 + r * 70, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.05 * (4 - r)})`;
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "bold 220px Georgia, serif";
  ctx.fillText(count.toLocaleString(), size / 2, size / 2 + 10);
  ctx.font = "44px Georgia, serif";
  const words = headline.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > size - 200 && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, size / 2, size / 2 + 150 + i * 58));
  ctx.font = "bold 40px Georgia, serif";
  ctx.globalAlpha = 0.75;
  ctx.fillText("No.", size / 2, size - 80);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export default function MilestoneOverlay({ count, onClose }: Props) {
  const headline = milestoneHeadline(count);
  const [note, setNote] = useState<string | null>(null);

  const pieces = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        left: `${seeded(i) * 100}%`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        style: {
          "--drift": `${(seeded(i + 100) - 0.5) * 200}px`,
          "--spin": `${seeded(i + 200) * 900}deg`,
          "--dur": `${2.2 + seeded(i + 300) * 1.6}s`,
          "--delay": `${seeded(i + 400) * 0.5}s`,
        } as React.CSSProperties,
      })),
    [],
  );

  async function share() {
    setNote(null);
    const blob = await renderCard(count, headline);
    if (!blob) return;
    const file = new File([blob], `no-${count}.png`, { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: headline });
        return;
      }
    } catch {
      return; // share sheet dismissed
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
    setNote("Saved as an image.");
  }

  return (
    <div className="fade-in fixed inset-0 z-30 flex flex-col items-center justify-center overflow-hidden px-8 text-center text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {pieces.map((p, i) => (
          <span key={i} className="confetti" style={{ left: p.left, background: p.color, ...p.style }} />
        ))}
      </div>
      <p className="text-sm uppercase tracking-[0.3em] text-white/70">Milestone</p>
      <p className="mt-4 text-[96px] font-bold leading-none">{count.toLocaleString()}</p>
      <h2 className="mt-6 max-w-sm text-3xl leading-snug">{headline}</h2>
      <div className="mt-12 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={share}
          className="rounded-full border border-white/70 px-7 py-3 text-base tracking-wide transition hover:bg-white/10"
        >
          Share this moment
        </button>
        {note && <p className="text-sm text-white/80">{note}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute right-5 top-5 rounded-full p-3 text-white/70 transition hover:text-white"
        style={{ top: "max(1.25rem, env(safe-area-inset-top))" }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
