/** One day of the farm: the brief, the editor, the world, the result and the leaderboard. */
import { el, store } from "./dom.ts"
import { createEditor } from "./editor/editor.ts"
import { blocks } from "./editor/snippets.ts"
import type { Frame, RunResult } from "./runtime/execute.ts"
import { replay } from "./runtime/execute.ts"
import { runProgram } from "./runtime/run.ts"
import { better, connect, signInUrl, signOut, type Entry } from "./scores/scores.ts"
import type { Day } from "./sim/types.ts"
import { createFarmView } from "./view/farm-view.ts"

export const play = async (day: Day, redrawDoors: () => void): Promise<void> => {
  const speeds = [1, 4, 16] as const
  /** Ticks per second at 1x. */
  const pace = 5

  const starsFor = (carrots: number) => day.stars.filter((needed) => carrots >= needed).length
  const icons = {
    play: '<svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z"/></svg>',
    pause: '<svg viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg>',
    star: '<path d="M8 1l2.2 4.5 4.8.7-3.5 3.4.8 4.9L8 12.2l-4.3 2.3.8-4.9L1 6.2l4.800-.7z"/>'
  }

  // Day, score meter and its three stars
  el("day-number").textContent = String(day.id)
  el("day-title").textContent = day.title
  // The meter is full exactly at the goal, with the third star on its end.
  const meterMax = day.stars[2]
  const meter = document.querySelector("ui-meter")!
  meter.max = meterMax
  const goal = el("goal")
  const stars = day.stars.map((needed) => {
    const star = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    star.setAttribute("viewBox", "0 0 16 16")
    star.setAttribute("class", "star")
    star.innerHTML = `<title>${needed === 1 ? "1 carrot" : `${needed} carrots`}</title>${icons.star}`
    star.style.left = `${(needed / meterMax) * 100}%`
    goal.append(star)
    return { needed, star }
  })

  // The day's brief: the goal, what each star takes, and the rules that matter today.
  el("goal-text").textContent = `Harvest ${day.stars[2]} carrots in ${day.ticks} ticks`
  el("tiers").replaceChildren(...day.stars.map((needed, index) => {
    const tier = document.createElement("span")
    tier.innerHTML = `<i>${"★".repeat(index + 1)}</i>${needed}`
    tier.title = needed === 1 ? "1 carrot" : `${needed} carrots`
    return tier
  }))
  el("rules").replaceChildren(...day.rules.map((rule) => {
    const item = document.createElement("li")
    // `Backticks` in a rule mark code.
    item.append(...rule.split("`").map((piece, index) => {
      if (index % 2 === 0) return piece
      const code = document.createElement("code")
      code.textContent = piece
      return code
    }))
    return item
  }))
  const brief = document.querySelector("ui-collapsible")!
  if (store.read("brief") === "closed") brief.open = false
  brief.addEventListener("openchange", (event) => store.write("brief", event.detail.value ? "open" : "closed"))

  const editor = createEditor(el("editor"), store.read(`code:${day.id}`) ?? day.starter)
  editor.onChange(() => store.write(`code:${day.id}`, editor.value()))

  // Building blocks: press one to write it at the cursor, hover to see what it writes.
  const palette = el("blocks")
  const hint = document.querySelector("ui-tooltip")!
  hint.addEventListener("payloadchange", (event) => {
    const block = blocks.find((item) => item.name === event.detail.value)
    if (block === undefined) return
    el("hint-shows").textContent = block.shows
    el("hint-about").textContent = block.about
  })
  blocks.forEach((block, index) => {
    if (index > 0 && blocks[index - 1]?.kind !== block.kind) palette.append(document.createElement("ui-toolbar-separator"))
    const chip = document.createElement("ui-toolbar-button")
    const trigger = document.createElement("ui-tooltip-trigger")
    trigger.setAttribute("for", "hint")
    trigger.setAttribute("payload", block.name)
    const button = document.createElement("button")
    button.textContent = block.name
    button.className = `block-${block.kind}`
    trigger.append(button)
    chip.append(trigger)
    button.addEventListener("click", () => editor.insert(block.body))
    palette.append(chip)
  })

  // Side by side on a wide screen, stacked on a narrow one.
  const stage = document.querySelector("ui-resizable")!
  const narrow = matchMedia("(max-width: 800px)")
  const arrange = () => {
    stage.orientation = narrow.matches ? "vertical" : "horizontal"
  }
  arrange()
  narrow.addEventListener("change", arrange)

  // The world draws its labels with the display face, so give it a moment to arrive first.
  await Promise.race([
    document.fonts?.load("600 16px 'Fredoka'").catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 1500))
  ])
  const farm = await createFarmView(el("farm"), day)

  const count = el("count")
  const scrub = document.querySelector("ui-slider")!
  const ticks = el("ticks")
  const run = document.querySelector<HTMLElementTagNameMap["ui-button"]>("#run")!
  const play = document.querySelector<HTMLElementTagNameMap["ui-button"]>("#play")!
  const playIcon = play.querySelector("button")!
  const speed = document.querySelector("ui-segmented-control")!
  const log = el("log")
  const result = el("result")

  let frames: ReadonlyArray<Frame> = []
  let toSource = (line: number): number => line
  let playhead = 0
  let playing = false
  let speedNow: number = speeds.find((value) => String(value) === store.read("speed")) ?? 4
  let running = false

  speed.value = String(speedNow)

  const draw = () => {
    const frame = frames[Math.min(frames.length - 1, Math.floor(playhead))]
    if (frame === undefined) return
    // The timeline is as long as the run on screen, so its end is the run's last tick and there is nothing to drag past.
    const last = Math.max(1, frames.length - 1)
    if (scrub.max !== last) scrub.max = last
    farm.show(frames, playhead)
    if (count.textContent !== String(frame.carrots)) {
      const gained = Number(count.textContent) < frame.carrots
      count.textContent = String(frame.carrots)
      count.classList.remove("bump")
      if (gained && playing) {
        void count.offsetWidth
        count.classList.add("bump")
      }
    }
    meter.value = Math.min(meterMax, frame.carrots)
    for (const { needed, star } of stars) star.classList.toggle("earned", frame.carrots >= needed)
    scrub.value = frame.tick
    ticks.textContent = `${frame.tick} / ${day.ticks}`
    const next = frames[frame.tick + 1]
    const at = playing ? (next ?? frame).at : frame.at
    editor.showRunning(at === null || frames.length < 2 ? null : toSource(at.line))
  }

  /** Characters of code that count: everything but whitespace. */
  const codeSize = () => editor.value().replace(/\s/g, "").length

  const home = await connect()
  const scores = Promise.resolve(home)

  // Who is playing: a Slack sign-in on a shared board, nothing at all on a local one.
  const who = el("who")
  if (home.shared && home.person !== null) {
    const out = document.createElement("button")
    out.type = "button"
    out.className = "person"
    out.title = "Sign out"
    if (home.person.picture !== null) {
      const face = document.createElement("img")
      face.src = home.person.picture
      face.alt = ""
      face.width = face.height = 28
      out.append(face)
    }
    out.append(home.person.name)
    out.addEventListener("click", () => void signOut())
    who.append(out)
  } else if (home.shared) {
    const sign = document.createElement("a")
    sign.className = "person"
    sign.href = signInUrl()
    sign.textContent = "Sign in with Slack"
    who.append(sign)
  }
  let mine: Entry | null = null
  /** The run on screen, when it finished without an error and is the player's own. */
  let finished: { carrots: number; ticks: number; chars: number; moves: string } | null = null

  const submit = document.querySelector<HTMLElementTagNameMap["ui-button"]>("#submit")!
  const submitLabel = submit.querySelector("button")!

  /** The end of a run: what it earned, and the choice to submit it or keep tuning. */
  const showResult = (run: typeof finished) => {
    result.hidden = run === null
    if (run === null) return
    const earned = starsFor(run.carrots)
    const complete = earned === day.stars.length
    result.classList.toggle("complete", complete)
    el("result-title").textContent = complete ? `Day ${day.id} complete` : ""
    el("result-stars").innerHTML = day.stars.map((_, index) =>
      `<svg viewBox="0 0 16 16" class="${index < earned ? "earned" : ""}" style="--order:${index}">${icons.star}</svg>`).join("")
    el("result-count").textContent = String(run.carrots)
    el("result-ticks").textContent = String(run.ticks)
    el("result-chars").textContent = String(run.chars)
    // Submitting is offered when this run would move you up the board. A shared board needs a name first.
    const improves = run.carrots > 0 && (mine === null || better(run, mine) < 0)
    const does = !improves ? "board" : home.shared && home.person === null ? "sign-in" : "submit"
    submitLabel.textContent = does === "submit" ? "Submit" : does === "sign-in" ? "Sign in with Slack to submit" : "Leaderboard"
    submit.dataset.does = does
    if (complete) farm.celebrate()
  }

  const setPlaying = (next: boolean) => {
    playing = next
    playIcon.innerHTML = playing ? icons.pause : icons.play
    playIcon.setAttribute("aria-label", playing ? "Pause" : "Play")
  }

  const showLog = (result: RunResult) => {
    const lines = result.logs.map(({ tick, text }) => {
      const row = document.createElement("div")
      const stamp = document.createElement("span")
      stamp.className = "tick"
      stamp.textContent = String(tick).padStart(3, " ")
      row.append(stamp, text)
      return row
    })
    // Pulling a carrot before it is ripe throws it away: say how often that happened.
    const lost = result.frames.filter((frame, index) => {
      const before = result.frames[index - 1]?.tiles[frame.y * day.size + frame.x] ?? -1
      return frame.action === "harvest" && frame.gained === 0 && before >= 0
    }).length
    if (lost > 0) {
      const row = document.createElement("div")
      row.className = "warn"
      row.textContent = `${lost} ${lost === 1 ? "carrot was" : "carrots were"} pulled before ripe and lost. canHarvest() checks first.`
      lines.push(row)
    }
    if (result.error !== null) {
      const row = document.createElement("div")
      row.className = "error"
      const at = result.error.at === null ? "" : `Line ${toSource(result.error.at.line)}: `
      row.textContent = `${at}${result.error.message}`
      lines.push(row)
    }
    log.replaceChildren(...lines)
    log.hidden = lines.length === 0
    log.scrollTop = log.scrollHeight
  }

  const start = async () => {
    if (running) return
    running = true
    run.disabled = true
    try {
      const compiled = await editor.compile()
      toSource = (line) => compiled.toSource({ line, column: 1 }).line
      const outcome = await runProgram(compiled.js, day)
      showLog(outcome)
      editor.showError(outcome.error === null ? null : {
        message: outcome.error.message,
        at: outcome.error.at === null ? null : { line: toSource(outcome.error.at.line), column: 1 }
      })
      showResult(null)
      if (outcome.frames.length > 0) {
        frames = outcome.frames
        playhead = 0
        play.disabled = frames.length < 2
        setPlaying(frames.length > 1)
        finished = outcome.error === null && frames.length > 1
          ? { carrots: outcome.carrots, ticks: outcome.ticks, chars: codeSize(), moves: outcome.moves }
          : null
        watch(null)
        if (outcome.error === null && outcome.carrots > Number(store.read(`best:${day.id}`) ?? 0)) {
          store.write(`best:${day.id}`, String(outcome.carrots))
          store.write(`stars:${day.id}`, String(starsFor(outcome.carrots)))
          redrawDoors()
        }
      }
      draw()
    } finally {
      running = false
      run.disabled = false
    }
  }

  // Watching someone else's farm: their moves replayed here, never their code.
  const title = el("day-title")
  const watch = (entry: Entry | null) => {
    title.textContent = entry === null ? day.title : entry.name
    title.classList.toggle("watching", entry !== null)
    if (entry === null) return
    frames = replay(day, entry.moves).frames
    finished = null
    playhead = 0
    toSource = (line) => line
    editor.showRunning(null)
    showResult(null)
    play.disabled = frames.length < 2
    setPlaying(frames.length > 1)
    draw()
  }

  const ranks = el("ranks")
  const note = el("board-note")
  el("board-day").textContent = String(day.id)
  el("board-title").textContent = day.title
  const drawBoard = async () => {
    const home = await scores
    let entries: ReadonlyArray<Entry> = []
    let failed = false
    try {
      entries = await home.list(day)
    } catch {
      failed = true
    }
    mine = entries.find((entry) => entry.mine) ?? null
    const head = document.createElement("li")
    head.className = "head"
    head.setAttribute("aria-hidden", "true")
    for (const label of ["", "carrots", "ticks", "chars", ""]) {
      const cell = document.createElement("span")
      cell.textContent = label
      head.append(cell)
    }
    ranks.replaceChildren(...(entries.length > 0 ? [head] : []), ...entries.map((entry) => {
      const row = document.createElement("li")
      if (entry.mine) row.className = "mine"
      const name = document.createElement("span")
      name.className = "who"
      if (entry.picture !== null) {
        const face = document.createElement("img")
        face.src = entry.picture
        face.alt = ""
        face.width = face.height = 24
        face.loading = "lazy"
        name.append(face)
      }
      name.append(entry.name)
      const figure = (value: number, unit: string) => {
        const cell = document.createElement("span")
        cell.className = "figure"
        cell.textContent = String(value)
        cell.title = `${value} ${unit}`
        return cell
      }
      const view = document.createElement("button")
      view.type = "button"
      view.textContent = "Watch"
      view.addEventListener("click", () => {
        go(farmPath)
        watch(entry)
      })
      row.append(name, figure(entry.carrots, "carrots"), figure(entry.ticks, "ticks"), figure(entry.chars, "characters"), view)
      return row
    }))
    note.hidden = entries.length > 0 && home.shared && !failed
    note.textContent = failed
      ? "The leaderboard could not be reached. Try again in a moment."
      : entries.length === 0
        ? "No runs yet. Finish the day and submit yours."
        : home.shared ? "" : "Only your own runs show here until the shared leaderboard is switched on."
  }
  // Two pages share the header: the farm at /day/N, and its leaderboard at /day/N/leaderboard.
  const farmPath = `/day/${day.id}`
  const boardPath = `${farmPath}/leaderboard`
  const boardPage = el("board-page")
  const boardLink = document.querySelector<HTMLAnchorElement>(".board-open")!
  const backLink = document.querySelector<HTMLAnchorElement>(".board-back")!
  const route = () => {
    const onBoard = location.pathname.replace(/\/$/, "") === boardPath
    boardPage.hidden = !onBoard
    // The farm keeps its place underneath; it only stops drawing while it is covered.
    farm.pause(onBoard)
    boardLink.href = onBoard ? farmPath : boardPath
    if (onBoard) {
      boardLink.setAttribute("aria-current", "page")
      void drawBoard()
    } else {
      boardLink.removeAttribute("aria-current")
    }
  }
  const go = (path: string) => {
    if (location.pathname !== path) history.pushState(null, "", path)
    // Cross-fade between the farm and the board where the browser can.
    const fade = (document as { startViewTransition?: (change: () => void) => unknown }).startViewTransition
    if (fade === undefined) route()
    else fade.call(document, route)
  }
  boardLink.hidden = false
  backLink.href = farmPath
  for (const link of [boardLink, backLink]) {
    link.addEventListener("click", (event) => {
      // Plain clicks stay in the page; modified clicks still open a new tab.
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
      event.preventDefault()
      go(new URL(link.href).pathname)
    })
  }
  addEventListener("popstate", route)
  route()
  await drawBoard()

  // Back from signing in with a run in hand: submit it and show where it landed.
  try {
    const kept = sessionStorage.getItem(`nissefarm:pending:${day.id}`)
    if (kept !== null && home.shared && home.person !== null) {
      sessionStorage.removeItem(`nissefarm:pending:${day.id}`)
      const pending = JSON.parse(kept) as { moves: string; chars: number }
      await home.submit(day, { moves: pending.moves, chars: pending.chars })
      go(boardPath)
    }
  } catch {
    // The run can be made and submitted again.
  }

  submit.addEventListener("action", async () => {
    if (finished === null) return
    if (submit.dataset.does === "sign-in") {
      // Keep the run through the trip to Slack; it is submitted on the way back.
      try {
        sessionStorage.setItem(`nissefarm:pending:${day.id}`, JSON.stringify(finished))
      } catch {
        // Without storage the run has to be made again after signing in.
      }
      location.assign(signInUrl())
      return
    }
    if (submit.dataset.does === "submit") {
      submit.disabled = true
      try {
        await (await scores).submit(day, { moves: finished.moves, chars: finished.chars })
        mine = { id: "me", name: "You", picture: null, mine: true, ...finished }
        store.write(`best:${day.id}`, String(Math.max(finished.carrots, Number(store.read(`best:${day.id}`) ?? 0))))
      } catch {
        submitLabel.textContent = "Could not submit. Try again"
        submit.disabled = false
        return
      }
      submit.disabled = false
      showResult(null)
    }
    go(boardPath)
  })
  document.querySelector("#tune")!.addEventListener("action", () => {
    showResult(null)
    editor.focus()
  })

  run.addEventListener("action", start)
  editor.onRun(start)
  play.addEventListener("action", () => {
    if (!playing && playhead >= frames.length - 1) playhead = 0
    showResult(null)
    setPlaying(!playing)
  })
  speed.addEventListener("valuechange", (event) => {
    speedNow = Number(event.detail.value)
    store.write("speed", String(speedNow))
  })
  scrub.addEventListener("valuechange", (event) => {
    setPlaying(false)
    showResult(null)
    playhead = Math.min(frames.length - 1, Number(event.detail.value))
    draw()
  })

  let before = performance.now()
  const loop = (now: number) => {
    const seconds = Math.min(0.1, (now - before) / 1000)
    before = now
    if (playing) {
      playhead = Math.min(frames.length - 1, playhead + seconds * pace * speedNow)
      if (playhead >= frames.length - 1) {
        setPlaying(false)
        showResult(finished)
      }
      draw()
    }
    requestAnimationFrame(loop)
  }

  // Open on the untouched farm.
  frames = (await runProgram("", day)).frames
  setPlaying(false)
  draw()
  requestAnimationFrame(loop)
}
