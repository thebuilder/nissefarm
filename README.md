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
- The app is TanStack Start: `src/routes/` holds the pages (`day.$id.tsx` is a day, `day.$id.leaderboard.tsx` its leaderboard, laid over the farm so it keeps running), and `src/functions.ts` holds every server function the pages call.
- `src/play.ts` is one day of the game. It drives the markup in `src/stage.html` directly and only loads in the browser; the route hands it a small `Host` and gets back `watch` and `pause`.
- The controls are [UI SDK](https://ui-sdk.dev) web components. `nissefarm.snapshot()` and `nissefarm.act()` in the console let an agent read and press them.

## Days and the calendar

Every day has its own page, `/day/1` to `/day/24`, and its leaderboard at `/day/1/leaderboard`. The front page sends you to the newest day you can play.

A door opens at midnight in Copenhagen (`server/calendar.ts`), and the server's clock decides. Day content lives in `server/days.ts` and never ships in the page bundle: `server/gate.ts` is the only way it leaves the server, and it answers with a day only once that door is open. Pages are rendered on the server, so a day arrives complete, with its own title and preview image.

Nitro builds the server; on Vercel it becomes functions with no extra setup. `npm run dev` runs everything locally, and `npm run build && npm run preview` runs the production build.

One limit: the rules of the simulation are in the page's code, so a new mechanic can be read there before its day opens. The content of a day (goal, field, budget, brief) cannot.

## Link previews

`public/og` holds one image per day and one for the front page. The build writes a page per day into `dist/day/N` so a shared link previews as that day. To redraw the images after the look changes: start the built site, then `python3 scripts/og.py` (needs Playwright for Python and Chrome).

## Leaderboard and sign-in

A submitted run is stored as its moves, not its code. The server replays the moves to score them (`server/runs.ts`), so a row cannot claim more than it earned, and watching someone's farm replays the same moves in the page.

The shared board needs two things on the deployment. Without them the game still works, and scores stay in each browser.

**Slack sign-in.** Create a Slack app in your workspace (api.slack.com/apps, "From a manifest") with:

```yaml
display_information:
  name: Nissefarm
oauth_config:
  redirect_urls:
    - https://nissefarm.vercel.app/api/auth/callback
  scopes:
    user:
      - openid
      - profile
```

Then set these environment variables on the Vercel project:

- `SLACK_CLIENT_ID` and `SLACK_CLIENT_SECRET`, from the app's Basic Information page
- `SLACK_TEAM_ID` (optional), to turn away sign-ins from any other workspace

The session is a signed cookie holding the person's Slack id, name and picture. Nothing about a session is stored on the server.

**A Postgres database.** Add Neon to the project from Vercel's Storage tab. It sets `DATABASE_URL`, and the `runs` table is created on first use.

## Adding a day

Add an entry to `server/days.ts`, including the `rules` shown in the brief above the editor. New mechanics go in `src/sim/game.ts` as systems, new program functions in `src/runtime/execute.ts` and `api.d.ts`, and a reference solution in `test/farm.test.ts` to calibrate the stars.

A program runs in a throwaway Web Worker with a tick budget. That keeps the page safe from endless loops, but it is not a security sandbox.
