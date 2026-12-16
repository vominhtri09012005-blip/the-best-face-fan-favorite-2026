# THE BEST FACE – FAN FAVORITE 2026

A React + Vite voting website connected to Supabase.

## Setup

1. Install Node.js (LTS).
2. Copy `.env.example` to `.env.local`.
3. Fill in the Supabase project URL and **Publishable** key.
4. Run `npm install`, then `npm run dev`.
5. Deploy the repository to Vercel as a Vite project.

## Supabase expectations

- `public.leaderboard` is readable by the `anon` role and returns:
  `id`, `country`, `contestant_name`, `photo_url`, `total_votes`.
- `public.cast_vote(uuid, uuid)` is executable by `anon`.
- The function accepts `(p_contestant_id, p_device_id)` and returns JSON
  with `success`, `votes_used`, and `votes_remaining`.

## Important security notes

- Never put a Supabase `service_role` or secret key in this frontend.
- The browser UUID is a soft device identifier, not tamper-proof identity.
- Admin functions are intentionally not implemented with a client-side password.
  Configure Supabase Auth and server-side authorization before adding admin actions.
