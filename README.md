# duo-battle

Single-page web app for managing a two-team challenge with a shared timer and a live ranking.

## Public URL

The application will be available at:

`https://duo-battle.peri-polytech.com`

## Overview

`duo-battle` is a React + Vite application designed for a head-to-head challenge between two teams.
The interface is focused on a single main screen:

- a central challenge timer
- two team panels with editable team names
- one stop button for each team
- a ranking panel on the left with saved results

## Main Features

- Start a new challenge with the `Start` button
- Stop the time independently for each team
- Automatically save results in the ranking
- Sort the ranking by time in ascending order
- Show the ranking position from `1` to `n`
- Show a progressive row identifier next to each team name
- Prevent starting a challenge if one of the entered team names already exists in the ranking
- Delete ranking rows with confirmation modal
- Persist ranking data in `localStorage`

## Ranking Behavior

Each saved row contains:

- ranking position
- team name
- progressive row id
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
  pages/
    TimerPage.jsx
```

## Notes

- The app currently uses the browser's local storage as its persistence layer.
- The timer screen is the only application page exposed to users.
