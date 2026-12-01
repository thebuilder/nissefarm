# Nissefarm

An advent calendar for developers: every day opens a new farming puzzle that you solve by programming a nisse in TypeScript.

```sh
npm install
npm run dev      # builds the script runtime, then starts Vite
npm run check    # type check and tests
npm run build    # static site in dist/
```

## How it fits together

- `src/sim` is the game: a headless, deterministic farm built on [Ritmo](https://ritmo.typeonce.dev). Same seed and same commands, same farm.
- `src/runtime` runs a player's program against the sim and records one frame per tick. `execute.ts` is shared by the browser worker and the tests, so a server can replay a program to check a score.
- `src/runtime/api.d.ts` is the single description of what a program can call. The editor reads it for completion and hover docs.
- `src/editor` is Monaco with only TypeScript loaded. `snippets.ts` is the one list behind the building-block buttons, their hints and the editor's snippet completions.
- `src/view` draws frames with [PixiJS 3D](https://pixijs.com). It never touches the sim, so it can show anyone's replay. `props.ts` holds the models, `kit.ts` the helpers they are built from.
- The controls are [UI SDK](https://ui-sdk.dev) web components. `nissefarm.snapshot()` and `nissefarm.act()` in the console let an agent read and press them.

## Leaderboard

`src/scores/scores.ts` stores a submitted run as its moves, not its code. Every score on the board is recomputed by replaying those moves, and watching someone's farm replays them too. `connect()` picks where rows live: the shared store of a published Claude artifact, or this browser alone in local development. To host the game yourself, return the same `Scores` shape from `connect()` backed by your own API.

## Adding a day

Add an entry to `src/sim/days.ts`, including the `rules` shown in the brief above the editor. New mechanics go in `src/sim/game.ts` as systems, new program functions in `src/runtime/execute.ts` and `api.d.ts`, and a reference solution in `test/farm.test.ts` to calibrate the stars.

A program runs in a throwaway Web Worker with a tick budget. That keeps the page safe from endless loops, but it is not a security sandbox: check scores on a server by replaying the program there.
