"use client";

import type { ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import AuthScreen from "./AuthScreen";

/** Shows the sign-in screen until there is a Supabase session. */
export default function Gate({ children }: { children: ReactNode }) {
  const { session, ready, configured } = useAuth();

  if (!configured) {
    return (
      <main className="flex flex-1 items-center justify-center px-8 text-center text-ink/60">
        <p className="max-w-sm">
          Supabase isn&apos;t configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY and rebuild.
        </p>
      </main>
    );
  }
  if (!ready) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" aria-label="Loading" />
      </main>
    );
  }
  if (!session) return <AuthScreen />;
  return <>{children}</>;
}
