export const el = <T extends HTMLElement>(id: string): T => {
  const found = document.getElementById(id)
  if (found === null) throw new Error(`Missing #${id}`)
  return found as T
}

/** Per-browser conveniences only; the page works the same without storage. */
export const store = {
  read(key: string): string | null {
    try {
      return localStorage.getItem(`nissefarm:${key}`)
    } catch {
      return null
    }
  },
  write(key: string, value: string) {
    try {
      localStorage.setItem(`nissefarm:${key}`, value)
    } catch {
      // Storage is optional.
    }
  }
}
