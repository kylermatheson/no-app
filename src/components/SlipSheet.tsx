"use client";

import { useEffect, useState } from "react";
import { TRIGGERS } from "@/lib/timing";
import { logSlip } from "@/lib/data";

type Props = {
  nosBefore: number;
  onDone: () => void;
  onCancel: () => void;
};

export default function SlipSheet({ nosBefore, onDone, onCancel }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  async function confirm() {
    const trigger = selected === "Other" ? custom.trim() || "Other" : selected;
    setSaving(true);
    setError(null);
    try {
      await logSlip(nosBefore, trigger);
      onDone();
    } catch {
      setError("That didn't save. Check your connection and try again.");
      setSaving(false);
    }
  }

  const chips = [...TRIGGERS, "Other"];

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby="slip-title">
      <button type="button" aria-label="Close" className="fade-in absolute inset-0 bg-ink/30" onClick={onCancel} />
      <div className="sheet relative w-full max-w-md rounded-t-3xl bg-white px-7 pb-[max(2rem,env(safe-area-inset-bottom))] pt-8 shadow-2xl sm:rounded-3xl">
        <h2 id="slip-title" className="text-center text-2xl font-bold">
          A slip is a data point.
        </h2>
        <p className="mt-2 text-center text-ink/55">Not a reset. You pick up right where you are.</p>

        <div className="mt-7 rounded-2xl bg-mist px-6 py-6 text-center">
          <p className="text-sm text-ink/50">Earlier today you said No</p>
          <p className="my-1 text-7xl font-bold leading-none">{nosBefore}</p>
          <p className="text-sm text-ink/50">{nosBefore === 1 ? "time" : "times"}. Those still count.</p>
        </div>

        <fieldset className="mt-7">
          <legend className="text-sm text-ink/55">What was going on? (optional)</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((t) => {
              const on = selected === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSelected(on ? null : t)}
                  className={`rounded-full border px-4 py-2 text-sm transition ${
                    on ? "border-accent bg-bloom/10 text-bloom" : "border-ink/15 text-ink/55 hover:border-ink/30"
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
          {selected === "Other" && (
            <input
              autoFocus
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={60}
              placeholder="In a few words"
              className="mt-3 w-full rounded-xl border border-ink/15 px-4 py-3 text-base outline-none placeholder:text-ink/30 focus:border-accent"
            />
          )}
        </fieldset>

        {error && <p className="mt-4 text-center text-sm text-red-700">{error}</p>}

        <div className="mt-8 flex flex-col gap-2">
          <button
            type="button"
            onClick={confirm}
            disabled={saving}
            className="rounded-2xl bg-accent py-4 text-base font-bold text-white transition hover:bg-bloom disabled:opacity-60"
          >
            {saving ? "Saving…" : "Log it and keep going"}
          </button>
          <button type="button" onClick={onCancel} className="py-3 text-sm text-ink/45 hover:text-ink/70">
            Never mind, I didn&apos;t slip
          </button>
        </div>
      </div>
    </div>
  );
}
