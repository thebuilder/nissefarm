/** Keeps a block's loop variables from clashing with the loops it is dropped into. */

const spare = ["i", "j", "k", "m", "n", "a", "b", "c"]

/** The variables of every `for (let name ...) {` loop still open at the end of `before`. */
export const openLoopNames = (before: string): Array<string> => {
  // Strings and comments can hold braces that are not code.
  const code = before
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?(\*\/|$)/g, "")
    .replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*(\1|$)/g, '""')
  const open: Array<string | null> = []
  let pending: string | null = null
  const token = /for\s*\(\s*(?:let|const|var)\s+([A-Za-z_$][\w$]*)|[{}]/g
  for (const match of code.matchAll(token)) {
    if (match[0] === "{") {
      open.push(pending)
      pending = null
    } else if (match[0] === "}") {
      open.pop()
      pending = null
    } else {
      pending = match[1] ?? null
    }
  }
  return open.filter((name): name is string => name !== null)
}

/** Renames the loop variables in a snippet that an enclosing loop already uses: i becomes j, then k. */
export const fitToScope = (snippet: string, before: string): string => {
  const taken = new Set(openLoopNames(before))
  const own = [...snippet.matchAll(/for \(let (?:\$\{\d+:)?([A-Za-z_$][\w$]*)/g)].map((match) => match[1] ?? "")
  let fitted = snippet
  for (const name of own) {
    if (!taken.has(name)) {
      taken.add(name)
      continue
    }
    const fresh = spare.find((letter) => !taken.has(letter) && !own.includes(letter))
    if (fresh === undefined) continue
    taken.add(fresh)
    fitted = fitted.replace(new RegExp(`(?<![\\w$"])${name.replace("$", "\\$")}(?![\\w$"])`, "g"), fresh)
  }
  return fitted
}
