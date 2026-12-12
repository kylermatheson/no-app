# No.

A press-and-hold button for the moment an urge shows up. Hold for one breath, watch the bloom, and the moment is logged. Slips are recorded as data, never as a reset.

Built with Next.js 16 (static export), Tailwind CSS 4 and Supabase.

## Run locally

```bash
cp .env.example .env.local   # fill in the Supabase URL and anon key
npm install
npm run dev
```

## Supabase setup

1. Run `supabase/migrations/20261212000000_web_rebuild.sql` in the SQL editor. It drops the old Expo-era tables.
2. Authentication → Sign In / Providers: turn on **Allow anonymous sign-ins** (powers "Start without an account").
3. Authentication → URL Configuration: add `https://kylermatheson.github.io/no-app/` and `http://localhost:3000/` to the redirect URLs.

## Deploy

Pushing to `main` builds a static export and publishes it to GitHub Pages under `/no-app`. The workflow needs two repository secrets: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Where things live

| Path | What |
| --- | --- |
| `src/components/Home.tsx` | Counts, hold, bloom phases, milestone and slip entry |
| `src/components/HoldButton.tsx` | 1.5 s press-and-hold (pointer and keyboard) |
| `src/components/SlipSheet.tsx` | Slip logging with optional trigger |
| `src/components/MilestoneOverlay.tsx` | Milestone moment and shareable PNG card |
| `src/lib/data.ts` | All Supabase reads and writes |
| `src/app/globals.css` | Brand tokens and the hold, bloom and confetti animations |
