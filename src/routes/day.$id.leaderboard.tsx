import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router"
import { useFarm } from "../farm.ts"

export const Route = createFileRoute("/day/$id/leaderboard")({
  head: ({ params }) => ({ meta: [{ title: `Nissefarm, day ${params.id} leaderboard` }] }),
  component: Leaderboard
})

function Leaderboard() {
  const { id } = Route.useParams()
  const farm = useFarm()
  const navigate = useNavigate()
  // A day that cannot be played has no board yet.
  if (farm === null) return <Navigate to="/day/$id" params={{ id }} replace />
  const { day, entries, shared, failed } = farm
  const note = failed
    ? "The leaderboard could not be reached. Try again in a moment."
    : entries.length === 0
      ? "No runs yet. Finish the day and submit yours."
      : shared ? null : "Only your own runs show here until the shared leaderboard is switched on."
  return (
    <main className="board-page">
      <div className="board">
        <header>
          <h2><span className="tag">{day.id}</span><span>{day.title}</span></h2>
          <Link className="board-back" to="/day/$id" params={{ id }}>Back to the farm</Link>
        </header>
        <ol className="ranks">
          {entries.length > 0 && (
            <li className="head" aria-hidden="true"><span /><span>carrots</span><span>ticks</span><span>chars</span><span /></li>
          )}
          {entries.map((entry) => (
            <li key={entry.id} className={entry.mine ? "mine" : undefined}>
              <span className="who">
                {entry.picture !== null && <img src={entry.picture} alt="" width={24} height={24} loading="lazy" />}
                {entry.name}
              </span>
              <span className="figure" title={`${entry.carrots} carrots`}>{entry.carrots}</span>
              <span className="figure" title={`${entry.ticks} ticks`}>{entry.ticks}</span>
              <span className="figure" title={`${entry.chars} characters`}>{entry.chars}</span>
              {/* Their moves replayed on your farm, never their code. */}
              <button type="button" onClick={() => void navigate({ to: "/day/$id", params: { id } }).then(() => farm.watch(entry))}>Watch</button>
            </li>
          ))}
        </ol>
        {note !== null && <p className="board-note">{note}</p>}
      </div>
    </main>
  )
}
