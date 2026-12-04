# CLAUDE.md: Twin Trainer

## What this is
Troubleshooting training on a digital twin, built by Knowledge (platform) and Mikey (machines and troubleshooting).
A trainee walks a first-person 3D shop floor, starts a machine, gets an error on its control screen (HMI), and works it:
"locate" steps (click the right part on the twin) and "choice" steps (pick an action; wrong ones are dead ends).
Every click is logged; a score rewards good reasoning: check mechanical, then electrical, then software; never bypass safety.
Leaders see a dashboard of who is ready. The first customer target is manufacturing, starting with printing presses.

The machine (Arden AW-4) and the 3 scenarios are **fictional drafts**. Mikey replaces them with real errors.
Earlier browser prototypes (single HTML pages) proved the flow. This repo is the real app.

## Stack
- Next.js App Router, TypeScript strict, plain CSS in `src/app/globals.css` (no Tailwind yet)
- React Three Fiber + drei for 3D (client-only via `next/dynamic` with `ssr:false`)
- Supabase: magic-link auth, Postgres with RLS (`supabase/migrations`), `@supabase/ssr` cookies + `src/middleware.ts`
- Vercel hosting
- Local mode: with no Supabase env vars, everything still runs; runs are saved to localStorage

## Rules for this codebase
- `src/lib/**` logic files (scenarios, scoring, twin geometry, nav) are framework-free and import each other with
  relative paths **with `.ts` extensions**, so `npm test` can run them under `node --experimental-strip-types`.
  No constructor parameter properties or enums in those files (strip-types can't run them).
- Scenarios are data (`src/lib/scenarios/types.ts`). Never hard-code scenario logic in components.
- Part ids in `src/lib/twin/parts.ts` are a contract with scenario data. Keep them stable when the press model changes.
- The server recomputes the score from events (`src/app/api/runs/route.ts`). Never trust a client score.
- Every change to scoring must keep raw events, so old runs can be re-scored.
- Keep user-facing copy plain, shop-floor language.

## First tasks for a new session
1. `npm install`, then `npm run typecheck`, `npm run build` and `npm test`. This code was written without being able to
   install packages, so expect a few type errors (R3F/drei/Supabase typings, Next 15 APIs). Fix them without changing behaviour.
2. `npm run dev` and play E-112 end to end on /train in guided and unguided mode. Check: walking (WASD, drag-look,
   click floor to walk), the guided walk to the cabinet in E-207 goes around the press, the "Look here" badge, results, dashboard.
3. Set up Supabase (README), run the migration and seed, sign in, play a run, and confirm it lands in `runs` and `run_events`.
   The SQL has not been run against a real database yet.
4. Deploy to Vercel.

## Next features (rough order)
- Scenario editor for Mikey (admin-only page writing to `scenarios`) so he doesn't edit JSON by hand
- Leaders invite trainees into their organization (replace the "everyone joins demo" trigger)
- Replay a run from `run_events` on the dashboard (see exactly where a trainee went wrong)
- Swap primitive geometry for a real glTF model (keep part ids by naming meshes after them)
- Dark theme for the 3D scene, mobile polish, VR later (WebXR via @react-three/xr)

## Open questions (decide with Mikey)
- Score formula v0 weights in `src/lib/scoring.ts` (RULE)
- Module pass rule: currently 2 different errors passed with an average of 75+
- Which real printing press to model first, and how to get its drawings (needs a data-use clause in client contracts)
- Employer IP and side-work terms for Knowledge before anything goes to a customer
