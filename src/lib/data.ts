import { supabase } from "./supabase";
import { localDate } from "./dates";

export type Counts = { today: number; lifetime: number };

export type DaySummary = {
  local_date: string;
  no_count: number;
  slip_count: number;
};

export type Slip = {
  id: string;
  created_at: string;
  local_date: string;
  nos_before: number;
  trigger: string | null;
};

async function userId(): Promise<string> {
  const { data, error } = await supabase().auth.getUser();
  if (error || !data.user) throw error ?? new Error("Not signed in");
  return data.user.id;
}

/** Lifetime and today's No counts, computed from event rows. */
export async function fetchCounts(): Promise<Counts> {
  const db = supabase();
  const [lifetime, today] = await Promise.all([
    db.from("no_events").select("id", { count: "exact", head: true }),
    db
      .from("no_events")
      .select("id", { count: "exact", head: true })
      .eq("local_date", localDate()),
  ]);
  if (lifetime.error) throw lifetime.error;
  if (today.error) throw today.error;
  return { lifetime: lifetime.count ?? 0, today: today.count ?? 0 };
}

/** One row per completed hold. */
export async function logNo(): Promise<void> {
  const { error } = await supabase()
    .from("no_events")
    .insert({ user_id: await userId(), local_date: localDate() });
  if (error) throw error;
}

export async function logSlip(nosBefore: number, trigger: string | null): Promise<void> {
  const { error } = await supabase().from("slips").insert({
    user_id: await userId(),
    local_date: localDate(),
    nos_before: nosBefore,
    trigger,
  });
  if (error) throw error;
}

/** Day-by-day summary plus the slips in that window, newest first. */
export async function fetchHistory(days = 90): Promise<{ days: DaySummary[]; slips: Slip[] }> {
  const since = new Date();
  since.setDate(since.getDate() - days);
  const from = localDate(since);
  const db = supabase();
  const [summary, slips] = await Promise.all([
    db
      .from("daily_summary")
      .select("local_date, no_count, slip_count")
      .gte("local_date", from)
      .order("local_date", { ascending: false }),
    db
      .from("slips")
      .select("id, created_at, local_date, nos_before, trigger")
      .gte("local_date", from)
      .order("created_at", { ascending: true }),
  ]);
  if (summary.error) throw summary.error;
  if (slips.error) throw slips.error;
  return { days: (summary.data ?? []) as DaySummary[], slips: (slips.data ?? []) as Slip[] };
}
