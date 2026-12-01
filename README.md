# Nissefarm

An advent calendar for developers: every day opens a new farming puzzle that you solve by programming a nisse in TypeScript.

```sh
npm install
npm run dev      # builds the script runtime, then starts Vite
npm run check    # type check and tests
npm run build    # static site in dist/
```

## How it fits together

- `src/sim` is the game: a headless, deterministic farm built on [Ritmo](https://ritmo.typeonce.dev). Same commands, same farm.
- `src/runtime` runs a player's program against the sim and records one frame per tick. `execute.ts` is shared by the browser worker and the tests, so a server can replay a run to check a score.
- `src/runtime/api.d.ts` is the single description of what a program can call. The editor reads it for completion and hover docs.
- `src/editor` is Monaco with only TypeScript loaded. `snippets.ts` is the one list behind the building-block buttons, their hints and the editor's snippet completions.
- `src/view` draws frames with [PixiJS 3D](https://pixijs.com). It never touches the sim, so it can show anyone's replay. `props.ts` holds the models, `kit.ts` the helpers they are built from.
- `src/main.ts` boots the calendar and the route; `src/play.ts` is one day of the game.
- The controls are [UI SDK](https://ui-sdk.dev) web components. `nissefarm.snapshot()` and `nissefarm.act()` in the console let an agent read and press them.

## Days and the calendar

Every day has its own page, `/day/1` to `/day/24`, and its leaderboard at `/day/1/leaderboard`. The front page sends you to the newest day you can play.

A door opens at midnight in Copenhagen (`server/calendar.ts`), and the server's clock decides. Day content lives in `server/days.ts` and never ships in the page: the page asks `/api/day?id=N`, which answers only once that door is open. `/api/days` lists which doors are open.

The functions in `api/` run on Vercel when deployed. `npm run dev` and `npm run preview` run the same functions locally.

One limit: the rules of the simulation are in the page's code, so a new mechanic can be read there before its day opens. The content of a day (goal, field, budget, brief) cannot.

## Link previews

`public/og` holds one image per day and one for the front page. The build writes a page per day into `dist/day/N` so a shared link previews as that day. To redraw the images after the look changes: start the built site, then `python3 scripts/og.py` (needs Playwright for Python and Chrome).

## Leaderboard

`src/scores/scores.ts` stores a submitted run as its moves, not its code. Every score on the board is recomputed by replaying those moves, and watching someone's farm replays them too. Until a shared store is connected, `connect()` keeps scores in this browser. To share them, return the same `Scores` shape from `connect()` backed by an API.

## Adding a day

Add an entry to `server/days.ts`, including the `rules` shown in the brief above the editor. New mechanics go in `src/sim/game.ts` as systems, new program functions in `src/runtime/execute.ts` and `api.d.ts`, and a reference solution in `test/farm.test.ts` to calibrate the stars.

A program runs in a throwaway Web Worker with a tick budget. That keeps the page safe from endless loops, but it is not a security sandbox.
