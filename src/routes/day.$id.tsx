import { createClientOnlyFn } from "@tanstack/react-start"
import { createFileRoute, Link, notFound, Outlet, useLocation, useMatch, useNavigate, useRouter } from "@tanstack/react-router"
import { memo, useEffect, useMemo, useRef, useState } from "react"
import { store } from "../dom.ts"
import { FarmContext, type Farm } from "../farm.ts"
import { loadDay, signOut, submitRun } from "../functions.ts"
import type { Game as Controller, Host } from "../play.ts"
import { better, keepLocal, localRuns, signInUrl, type Entry } from "../scores/scores.ts"
import type { Day } from "../sim/types.ts"
import stage from "../stage.html?raw"

/** A day's page. Its leaderboard is a page laid over it, so the farm keeps running underneath. */
export const Route = createFileRoute("/day/$id")({
  // ?by=<person> makes the link a challenge from that person.
  validateSearch: (search: Record<string, unknown>): { by?: string } => typeof search.by === "string" ? { by: search.by } : {},
  loaderDeps: ({ search }) => ({ by: search.by }),
  loader: async ({ params, deps }) => {
    if (!/^\d{1,2}$/.test(params.id)) throw notFound()
    const page = await loadDay({ data: { id: Number(params.id), by: deps.by } })
    if (page.answer.kind === "none") throw notFound()
    return page
  },
  head: ({ loaderData, params }) => {
    const title = `Nissefarm, day ${params.id}`
    const site = loaderData?.site ?? ""
    const image = `${site}/og/day-${params.id}.jpg`
    const dare = loaderData?.challenge ?? null
    const carrots = dare === null ? "" : dare.carrots === 1 ? "1 carrot" : `${dare.carrots} carrots`
    // A challenge link previews as the challenge: who, and the run to beat.
    const shown = dare === null ? title : `${dare.name} harvested ${carrots} in ${dare.ticks} ticks on day ${params.id}. Beat that.`
    return {
      meta: [
        { title },
        { property: "og:title", content: shown },
        { property: "og:url", content: `${site}/day/${params.id}` },
        { property: "og:image", content: image },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        // Slack and X size the picture from the card tags, and want the picture named there too.
        { name: "twitter:title", content: shown },
        { name: "twitter:image", content: image },
        ...(dare === null ? [] : [
          { name: "twitter:label1", content: "Carrots" },
          { name: "twitter:data1", content: String(dare.carrots) },
          { name: "twitter:label2", content: "Ticks" },
          { name: "twitter:data2", content: String(dare.ticks) }
        ])
      ]
    }
  },
  component: DayPage
})

// Monaco, PixiJS and the program worker only exist in a browser, so the server never loads them.
const loadGame = createClientOnlyFn(() => import("../play.ts"))

function DayPage() {
  const page = Route.useLoaderData()
  const router = useRouter()
  const navigate = useNavigate()
  const path = useLocation({ select: (location) => location.pathname })
  const onBoard = useMatch({ from: "/day/$id/leaderboard", shouldThrow: false }) !== undefined
  const day = page.answer.kind === "open" ? page.answer.day : null

  // Without a shared board, a player's runs live in this browser.
  const [local, setLocal] = useState<ReadonlyArray<Entry>>([])
  useEffect(() => {
    if (day !== null && !page.shared) setLocal(localRuns(day))
  }, [day?.id, page.shared])
  const entries = useMemo<ReadonlyArray<Entry>>(
    () => page.shared
      ? (page.board ?? []).map((row) => ({ ...row, picture: row.picture?.startsWith("https://") ? row.picture : null })).sort(better)
      : local,
    [page.shared, page.board, local]
  )

  // Stars are kept per browser, so they join the door after the page has loaded.
  const [stars, setStars] = useState(0)
  const readStars = () => setStars(Number(store.read(`stars:${page.id}`) ?? 0))
  useEffect(readStars, [page.id])

  const [game, setGame] = useState<Controller | null>(null)
  useEffect(() => game?.pause(onBoard), [game, onBoard])

  // The game is started once and outlives every render, so it reads the page through this.
  const live = useRef({ page, entries })
  live.current = { page, entries }
  const [host] = useState<Host>(() => ({
    shared: () => live.current.page.shared,
    signedIn: () => live.current.page.person !== null,
    mine: () => live.current.entries.find((entry) => entry.mine) ?? null,
    submit: async (run) => {
      const { page } = live.current
      if (page.answer.kind !== "open") return
      if (page.shared) {
        await submitRun({ data: { day: page.id, ...run } })
        await router.invalidate()
      } else {
        keepLocal(page.answer.day, run)
        setLocal(localRuns(page.answer.day))
      }
    },
    openBoard: () => void navigate({ to: "/day/$id/leaderboard", params: { id: String(live.current.page.id) } }),
    starred: readStars
  }))

  const farm = useMemo<Farm | null>(
    () => day === null ? null : { day, entries, shared: page.shared, failed: page.board === null, watch: (entry) => game?.watch(entry) },
    [day, entries, page.shared, page.board, game]
  )

  const doors = useRef<HTMLOListElement>(null)
  useEffect(() => doors.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" }), [])

  return (
    <FarmContext value={farm}>
      <header className="top">
        <h1 className="mark">
          <a href="/">
            <svg viewBox="0 0 28 28" aria-hidden="true"><path d="M5 22c2-9 6-16 12-18 3-1 6 1 7 4l-4-1c-2 4-3 9-3 15z" fill="#c8322b" /><path d="M3 21h16v4H3z" fill="#f6ecd9" /><circle cx="24" cy="9" r="3" fill="#f6ecd9" /></svg>
            Nissefarm
          </a>
        </h1>
        <ol className="doors" id="doors" aria-label="Days" ref={doors}>
          {page.doors.map((door) => {
            const here = door.id === page.id
            const inside = here && door.open
            return (
              <li key={door.id} className={inside ? "door open" : door.open ? "door opened" : "door"}>
                {/* A day is a page of its own: a door loads it fresh. */}
                <a href={`/day/${door.id}`} aria-current={here ? "page" : undefined} aria-label={door.open ? `Day ${door.id}` : `Day ${door.id}, not open yet`}>
                  {inside && <span className="inside">{door.id}<small>{"★".repeat(stars)}</small></span>}
                  <span className="flap">{inside ? null : door.id}</span>
                </a>
              </li>
            )
          })}
        </ol>
        {day !== null && (
          <Link className="board-open" to={onBoard ? "/day/$id" : "/day/$id/leaderboard"} params={{ id: String(page.id) }} aria-current={onBoard ? "page" : undefined}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1h8v2h3v2a3 3 0 0 1-3 3 4 4 0 0 1-3 2.9V13h2v2H5v-2h2v-2.1A4 4 0 0 1 4 8a3 3 0 0 1-3-3V3h3zm8 5a1 1 0 0 0 1-1V5h-1zM4 6V5H3a1 1 0 0 0 1 1z" /></svg>
            Leaderboard
          </Link>
        )}
        <div className="who">
          {page.shared && (page.person === null
            ? <a className="person" href={signInUrl(path)}>Sign in with Slack</a>
            : (
              <button type="button" className="person" title="Sign out" onClick={() => void signOut().then(() => router.invalidate())}>
                {page.person.picture !== null && <img src={page.person.picture} alt="" width={28} height={28} />}
                {page.person.name}
              </button>
            ))}
        </div>
      </header>
      {day === null
        ? <Closed id={page.id} answer={page.answer} now={page.now} />
        : <Stage day={day} host={host} onReady={setGame} />}
      <Outlet />
    </FarmContext>
  )
}

/** The game's own markup, which play.ts drives directly. React places it and then leaves it alone. */
const Stage = memo(function Stage({ day, host, onReady }: { day: Day; host: Host; onReady: (game: Controller) => void }) {
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    void loadGame().then(({ play }) => play(day, host)).then(onReady)
  }, [])
  return <ui-resizable className="stage" id="stage" auto-save-id="nissefarm-split" dangerouslySetInnerHTML={{ __html: stage }} />
}, () => true)

type Shut = Exclude<ReturnType<typeof Route.useLoaderData>["answer"], { kind: "open" }>

/** A door that cannot be played: not open yet, or open before its day was written. */
function Closed({ id, answer, now }: { id: number; answer: Shut; now: number }) {
  const router = useRouter()
  const opensAt = answer.kind === "locked" ? answer.opensAt : null
  const [left, setLeft] = useState(opensAt === null ? null : Math.max(0, opensAt - now))
  useEffect(() => {
    if (opensAt === null) return
    // Count down on the server's clock: the gap between it and this device's is fixed when the page loads.
    const skew = now - Date.now()
    let timer: ReturnType<typeof setTimeout>
    const tick = () => {
      const remaining = Math.max(0, opensAt - (Date.now() + skew))
      setLeft(remaining)
      if (remaining === 0) void router.invalidate()
      else timer = setTimeout(tick, 1000 - (remaining % 1000) + 5)
    }
    tick()
    return () => clearTimeout(timer)
  }, [opensAt, now])

  const pad = (value: number) => String(value).padStart(2, "0")
  const seconds = left === null ? 0 : Math.floor(left / 1000)
  const days = Math.floor(seconds / 86400)
  return (
    <main className="closed">
      <div className="closed-door"><span>{id}</span></div>
      <p>
        {opensAt === null
          ? "This day is still being built."
          : `Opens ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Copenhagen" }).format(opensAt)}`}
      </p>
      {left !== null && (
        <time>
          {days > 0 && `${days} ${days === 1 ? "day" : "days"} `}
          {pad(Math.floor(seconds / 3600) % 24)}:{pad(Math.floor(seconds / 60) % 60)}:{pad(seconds % 60)}
        </time>
      )}
    </main>
  )
}
