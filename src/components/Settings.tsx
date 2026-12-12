"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import PageHeader from "./PageHeader";
import { useAuth } from "./AuthProvider";
import { appUrl, supabase } from "@/lib/supabase";

export default function Settings() {
  const { session } = useAuth();
  const router = useRouter();
  const user = session?.user;
  const guest = user?.is_anonymous ?? false;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function addEmail(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await supabase().auth.updateUser({ email }, { emailRedirectTo: appUrl() });
    setBusy(false);
    setMessage(
      error
        ? { ok: false, text: error.message }
        : { ok: true, text: `Check ${email} for a link. Once you open it, come back here to set a password.` },
    );
  }

  async function setNewPassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const { error } = await supabase().auth.updateUser({ password });
    setBusy(false);
    setPassword("");
    setMessage(error ? { ok: false, text: error.message } : { ok: true, text: "Password saved." });
  }

  async function signOut() {
    await supabase().auth.signOut();
    router.push("/");
  }

  const input =
    "w-full rounded-xl border border-ink/15 px-4 py-3 text-base outline-none placeholder:text-ink/30 focus:border-accent";
  const button =
    "rounded-xl bg-accent px-5 py-3 font-bold text-white transition hover:bg-bloom disabled:opacity-60";

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-6 pb-12 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <PageHeader title="Settings" />

      <section>
        <h2 className="text-[11px] uppercase tracking-[0.3em] text-ink/40">Account</h2>
        <div className="mt-3 flex items-center justify-between border-b border-ink/10 py-3">
          <span className="text-ink/60">Signed in as</span>
          <span className="truncate pl-4">{guest ? "Guest" : user?.email}</span>
        </div>
      </section>

      {guest ? (
        <form onSubmit={addEmail} className="mt-8 flex flex-col gap-3">
          <h2 className="font-bold">Keep your history safe</h2>
          <p className="text-sm text-ink/55">
            Add an email so you can sign in on other devices. Everything you&apos;ve logged stays with you.
          </p>
          <input type="email" required placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          <button type="submit" disabled={busy} className={button}>
            Add email
          </button>
        </form>
      ) : (
        <form onSubmit={setNewPassword} className="mt-8 flex flex-col gap-3">
          <h2 className="font-bold">Password</h2>
          <input type="password" required minLength={6} placeholder="New password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
          <button type="submit" disabled={busy} className={button}>
            Save password
          </button>
        </form>
      )}

      {message && <p className={`mt-4 text-sm ${message.ok ? "text-bloom" : "text-red-700"}`}>{message.text}</p>}

      <button type="button" onClick={signOut} className="mt-12 w-full rounded-xl border border-ink/15 py-3 text-ink/60 transition hover:border-ink/30">
        Sign out
      </button>
      {guest && (
        <p className="mt-2 text-center text-xs text-ink/35">
          Signing out of a guest account without an email loses access to its history.
        </p>
      )}
    </main>
  );
}
