# duo-battle

Single-page web app for managing a three-team challenge with independent timers and a live ranking.

## Public URL

The application will be available at:

`https://duo-battle.peri-polytech.com`

## Overview

`duo-battle` is a React + Vite application designed for a challenge between three teams at a time.
The interface is focused on a single main screen:

- three compact team timers
- three team panels with selectors loaded from Supabase
- start and stop buttons for each team
- a ranking panel on the left with saved results

## Main Features

- Start and stop each team timer independently
- Automatically save results in the ranking
- Sort the ranking by time in ascending order
- Show the ranking position from `1` to `n`
- Prevent starting a team timer if that team already exists in the ranking
- Delete ranking rows with confirmation modal
- Persist ranking data in Supabase

## Ranking Behavior

Each saved row contains:

- ranking position
- team name
- final time

The ranking is automatically:

- restored from Supabase
- ordered by best time first
- updated after deletions

When a row is deleted from the UI, it is also removed from Supabase.

## Tech Stack

- React
- Vite
- React Router
- Supabase REST API for shared JSON documents

## Supabase JSON Storage

The app can load and save the shared `people`, `1`, and `timer-history` JSON documents from Supabase.
Without Supabase environment variables or network access, shared people, team, and ranking data are not loaded.

1. Open the Supabase SQL editor.
2. Run [`supabase-json-documents.sql`](./supabase-json-documents.sql).
3. Copy `.env.example` to `.env`.
4. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from Project Settings > API.

The SQL intentionally allows public read/write for only these document ids:

- `people`
- `1`
- `timer-history`

That matches the current request, but anyone with the deployed app can edit them.

## Local Development

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Create a production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Project Structure

```text
src/
  App.jsx
  App.css
  main.jsx
  lib/
    jsonDocuments.js
  pages/
    InitPage.jsx
    TimerPage.jsx
```

## Notes

- The app uses Supabase for shared `people`, `1`, and `timer-history` data.
- The timer screen is the only application page exposed to users.
