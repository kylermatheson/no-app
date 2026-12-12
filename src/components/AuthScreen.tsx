"use client";

import { useState, type FormEvent } from "react";
import { appUrl, supabase } from "@/lib/supabase";

type Mode = "signin" | "signup";

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const auth = supabase().auth;
      if (mode === "signup") {
        const { data, error } = await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: appUrl() },
        });
        if (error) throw error;
        if (!data.session) setSentTo(email);
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function guest() {
    setError(null);
    setBusy(true);
    const { error } = await supabase().auth.signInAnonymously();
    if (error) setError(error.message);
    setBusy(false);
  }

  if (sentTo) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <h1 className="text-2xl font-bold">Check your inbox</h1>
        <p className="mt-3 max-w-xs text-ink/55">
          We sent a link to <span className="text-ink">{sentTo}</span>. Open it on this device to finish signing up.
        </p>
        <button type="button" className="mt-8 text-sm text-ink/45 hover:text-ink/70" onClick={() => setSentTo(null)}>
          Back to sign in
        </button>
      </main>
    );
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-8 py-12">
      <div className="w-full max-w-sm">
        <div className="text-center">
          <h1 className="text-6xl font-bold tracking-tight">No.</h1>
          <p className="mt-3 text-lg text-ink/50">Every no counts.</p>
        </div>

        <form onSubmit={submit} className="mt-12 flex flex-col gap-3">
          <div className="mb-1 grid grid-cols-2 rounded-xl bg-ink/5 p-1 text-sm">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`rounded-lg py-2.5 transition ${mode === m ? "bg-white font-bold text-bloom shadow-sm" : "text-ink/45"}`}
              >
                {m === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-xl border border-ink/15 px-4 py-3.5 text-base outline-none placeholder:text-ink/30 focus:border-accent"
          />
          <input
            type="password"
            required
            minLength={6}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-xl border border-ink/15 px-4 py-3.5 text-base outline-none placeholder:text-ink/30 focus:border-accent"
          />
          {error && <p className="text-center text-sm text-red-700">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="mt-2 rounded-xl bg-accent py-4 font-bold text-white transition hover:bg-bloom disabled:opacity-60"
          >
            {mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div className="mt-10 text-center">
          <button type="button" onClick={guest} disabled={busy} className="text-ink/55 underline-offset-4 hover:underline">
            Start without an account
          </button>
          <p className="mt-1 text-xs text-ink/35">You can add an email later and keep everything.</p>
        </div>
      </div>
    </main>
  );
}
