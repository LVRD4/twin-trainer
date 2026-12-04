# Twin Trainer

Troubleshooting training on a digital twin. A trainee walks a 3D shop floor in first person, starts the machine, gets an error on the control screen, and works it to the fix. Every choice is logged and scored. Leaders see who is ready.

Stack: Next.js (App Router, TypeScript) · React Three Fiber · Supabase (auth, Postgres, row level security) · Vercel.

## Run it locally (no accounts needed)

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # scenario, scoring and walking logic
```

With no Supabase keys the app runs in **local mode**: no sign-in, runs saved in the browser.

## Turn on Supabase

1. Create a project at supabase.com.
2. In the SQL editor, run `supabase/migrations/20261203000000_init.sql`, then `supabase/seed.sql`.
   (Or with the Supabase CLI: `supabase link` then `supabase db push`.)
3. Authentication → URL Configuration: set Site URL to `http://localhost:3000` and add your Vercel URL plus `/auth/callback` to Redirect URLs.
4. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API).
5. Sign in at `/login`. New users join the **demo** organization as trainees.
6. Make yourself a leader so the dashboard shows everyone:
   ```sql
   update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
   ```

## Deploy to Vercel

1. Import the GitHub repo in Vercel (framework: Next.js, no build settings to change).
2. Add the same three environment variables. Set `NEXT_PUBLIC_SITE_URL` to the Vercel URL.
3. Add `https://<your-app>.vercel.app/auth/callback` to Supabase Redirect URLs.

## Where things live

| Path | What |
| --- | --- |
| `src/lib/scenarios/` | Scenario types, validation, the 3 draft errors (`aw4.ts`), loader (DB first, built-in fallback) |
| `src/lib/scoring.ts` | Score v0, metrics from events, module pass rule |
| `src/lib/twin/` | Parts list, shop floor geometry as data, walking/routing (`nav.ts`) |
| `src/components/twin/ShopFloorScene.tsx` | The 3D scene and first-person player |
| `src/components/trainer/TrainerStation.tsx` | The training flow: HMI, steps, dead ends, results |
| `src/components/dashboard/Dashboard.tsx` | Leadership dashboard |
| `src/app/api/runs/route.ts` | Save a run (score recomputed on the server) and list runs |
| `supabase/` | Schema, policies, seed |

## Adding a real error

Write it in the shape shown on `/scenarios`, then either add it to `src/lib/scenarios/aw4.ts` and run `npm run seed:sql > supabase/seed.sql`, or insert it straight into the `scenarios` table with `status = 'published'`.
