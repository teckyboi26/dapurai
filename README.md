# DapurAI — Your Intelligent Kitchen Companion

> **Don't buy more. Cook what's already there.**

DapurAI is an AI-powered kitchen assistant built for the **ILMU Hackathon Jom Bina** (YTL AI Labs). Photograph your fridge, pantry or kitchen counter — AI identifies the ingredients and recommends Malaysian dishes matched to what you already have, your budget, your time and your energy level.

## How it works

1. **Scan** — take photos of your kitchen; Gemini Vision identifies visible ingredients (with honest confidence levels, no hallucinated items).
2. **Confirm** — correct anything the AI got wrong, add missing items, set expiry dates and storage locations.
3. **Discover** — get ~5 recipe recommendations ranked by ingredient match, time, cost and difficulty. Budget mode ("I have RM10") and Lazy Cooking mode (bare minimum / easy / adventurous) tune the suggestions.
4. **Cook** — step-by-step cooking mode with progress tracking, tips and equipment list.
5. **Shop** — missing ingredients go to a shopping list with estimated costs.

Every user action is recorded as a usage event in Supabase — visible on the `/dashboard` activity page as proof of real usage.

## Tech stack

- **Next.js 16** (App Router) · React 19 · TypeScript
- **Tailwind CSS v4** + **shadcn/ui** (Base UI) + Lucide icons
- **Google Gemini API** — vision model for ingredient recognition, text model for structured recipe generation (all calls server-side, Zod-validated)
- **Supabase** (PostgreSQL) — sessions, ingredients, recipes, usage events, shopping list (RLS enabled; service-role access only)
- **Zod** — validation of all API inputs and AI outputs

## Setup

```bash
npm install
cp .env.example .env.local   # fill in GEMINI_API_KEY + Supabase keys
npm run dev
```

Database schema: run `supabase/migrations/0001_initial_schema.sql` in the Supabase SQL editor.

## Environment variables

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Google AI Studio key — powers both AI services |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase access (never exposed to browser) |

## Architecture notes

- **AI calls are server-side only** (`src/app/api/scan`, `src/app/api/recipes`); the API key never reaches the browser.
- **Images are never stored** — photos are sent to Gemini as base64 and discarded; only extracted ingredient data is persisted.
- **AI output is validated with Zod** — raw model responses are never trusted.
- **Anonymous-first** — a client-generated session UUID scopes activity; no login required for the demo.
- **Rate limiting** — in-memory per-IP limiter on AI endpoints (5 calls/minute).
- **Cost estimates are labelled as estimates** — no fabricated exact prices.

## Activity tracking events

`scan_started` · `ingredient_detection_completed` · `ingredients_confirmed` · `ingredient_added` / `removed` · `recipe_generation_started` / `recipes_generated` · `recipe_selected` · `cooking_started` / `cooking_step_completed` / `cooking_completed` · `shopping_item_added` / `removed` / `purchased`

All events are persisted to the `usage_events` table and summarised at `/dashboard`.
