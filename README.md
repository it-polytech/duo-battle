# duo-battle

Single-page web app for managing a three-team challenge with a shared timer and a live ranking.

## Public URL

The application will be available at:

`https://duo-battle.peri-polytech.com`

## Overview

`duo-battle` is a React + Vite application designed for a challenge between three teams at a time.
The interface is focused on a single main screen:

- three compact team timers
- three team panels with selectors loaded from Supabase
- one stop button for each team
- a ranking panel on the left with saved results

## Main Features

- Start a new challenge with the `Start` button
- Stop the time independently for each team
- Automatically save results in the ranking
- Sort the ranking by time in ascending order
- Show the ranking position from `1` to `n`
- Show the match identifier next to each team name
- Prevent starting a challenge if one of the selected teams already exists in the ranking
- Delete ranking rows with confirmation modal
- Persist ranking data in `localStorage`

## Ranking Behavior

Each saved row contains:

- ranking position
- team name
- match id
- final time

The ranking is automatically:

- restored from browser `localStorage`
- ordered by best time first
- updated after deletions

When a row is deleted from the UI, it is also removed from `localStorage`.

## Tech Stack

- React
- Vite
- React Router
- Supabase REST API for shared JSON documents

## Supabase JSON Storage

The app can load and save the shared `people` and `1` JSON documents from Supabase.
Without Supabase environment variables or network access, shared people and team data are not loaded.

1. Open the Supabase SQL editor.
2. Run [`supabase-json-documents.sql`](./supabase-json-documents.sql).
3. Copy `.env.example` to `.env`.
4. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from Project Settings > API.

The SQL intentionally allows public read/write for only these two document ids:

- `people`
- `1`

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

- The app uses Supabase for shared `people` and `1` data.
- Ranking history still uses the browser's local storage.
- The timer screen is the only application page exposed to users.
