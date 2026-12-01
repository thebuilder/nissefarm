import "@ui-sdk/core/web.css"
import "./style.css"
import "@ui-sdk/web/button"
import "@ui-sdk/web/collapsible"
import "@ui-sdk/web/meter"
import "@ui-sdk/web/resizable"
import "@ui-sdk/web/segmented-control"
import "@ui-sdk/web/slider"
import "@ui-sdk/web/toolbar"
import "@ui-sdk/web/tooltip"
import { createAgent } from "@ui-sdk/web/agent"
import { loadCalendar, loadDay, type Calendar } from "./calendar.ts"
import { el, store } from "./dom.ts"

// Lets an agent read the controls and press them: nissefarm.snapshot(), nissefarm.act({ steps }).
Object.assign(globalThis, { nissefarm: createAgent() })

/** /day/7 and /day/7/leaderboard are day 7; anything else is the front door. */
const dayInPath = (): number | null => {
  const match = /^\/day\/(\d{1,2})(?:\/|$)/.exec(location.pathname)
  return match === null ? null : Number(match[1])
}

// The calendar: one paper door per day, each a link. Doors that have not opened yet stay shut.
const drawDoors = (calendar: Calendar, current: number | null) => {
  const doors = el("doors")
  const made = calendar.days.map((entry) => {
    const door = document.createElement("li")
    const link = document.createElement("a")
    link.href = `/day/${entry.id}`
    const here = entry.id === current
    door.className = here && entry.open ? "door open" : entry.open ? "door opened" : "door"
    const flap = document.createElement("span")
    flap.className = "flap"
    if (here) link.setAttribute("aria-current", "page")
    if (here && entry.open) {
      const inside = document.createElement("span")
      inside.className = "inside"
      inside.textContent = String(entry.id)
      const earned = document.createElement("small")
      earned.textContent = "★".repeat(Number(store.read(`stars:${entry.id}`) ?? 0))
      inside.append(earned)
      link.append(inside)
    } else {
      flap.textContent = String(entry.id)
    }
    link.setAttribute("aria-label", entry.open ? `Day ${entry.id}` : `Day ${entry.id}, not open yet`)
    link.append(flap)
    door.append(link)
    return door
  })
  doors.replaceChildren(...made)
  doors.querySelector(".open")?.scrollIntoView({ block: "nearest", inline: "nearest" })
}

/** Everything on the page appears together, once it is ready, not piece by piece. */
const reveal = () => document.body.classList.remove("loading")

/** A door that cannot be played: not open yet, not written yet, or out of reach. */
const showClosed = (id: number | null, message: string, opensAt: number | null, serverNow: number) => {
  el("stage").hidden = true
  const closed = el("closed")
  closed.hidden = false
  reveal()
  el("closed-number").textContent = id === null ? "" : String(id)
  el("closed-message").textContent = message
  const clock = el("closed-clock")
  if (opensAt === null) return
  // Count down on the server's clock: the gap between it and this device's is fixed when the page loads.
  const skew = serverNow - Date.now()
  const tick = () => {
    const left = Math.max(0, opensAt - (Date.now() + skew))
    if (left === 0) {
      location.reload()
      return
    }
    const seconds = Math.floor(left / 1000)
    const days = Math.floor(seconds / 86400)
    const pad = (value: number) => String(value).padStart(2, "0")
    clock.textContent = `${days > 0 ? `${days} ${days === 1 ? "day" : "days"} ` : ""}${pad(Math.floor(seconds / 3600) % 24)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
    setTimeout(tick, 1000 - (left % 1000) + 5)
  }
  tick()
}

const boot = async () => {
  let calendar: Calendar
  try {
    calendar = await loadCalendar()
  } catch {
    showClosed(null, "The calendar could not be reached. Reload to try again.", null, Date.now())
    return
  }
  let id = dayInPath()
  if (id === null) {
    // The front door leads to the newest day that can be played.
    const playable = calendar.days.filter((entry) => entry.open && entry.ready).at(-1) ?? calendar.days[0]!
    id = playable.id
    history.replaceState(null, "", `/day/${id}`)
  }
  const current = id
  drawDoors(calendar, current)
  const door = calendar.days.find((entry) => entry.id === current)
  if (door === undefined) {
    showClosed(null, "There are 24 days, numbered 1 to 24.", null, calendar.now)
    return
  }
  const answer = await loadDay(current).catch(() => null)
  if (answer === null) {
    showClosed(current, "This day could not be reached. Reload to try again.", null, calendar.now)
  } else if (answer.kind === "locked") {
    const opens = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Copenhagen" }).format(answer.opensAt)
    showClosed(current, `Opens ${opens}`, answer.opensAt, answer.now)
  } else if (answer.kind === "unwritten") {
    showClosed(current, "This day is still being built.", null, calendar.now)
  } else {
    document.title = `Nissefarm, day ${answer.day.id}`
    const { play } = await import("./play.ts")
    await play(answer.day, () => drawDoors(calendar, current))
    reveal()
  }
}

void boot()
