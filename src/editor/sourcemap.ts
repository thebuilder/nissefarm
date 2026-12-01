/** Maps positions in compiled JavaScript back to the TypeScript the player wrote. */
import type { Location } from "../runtime/execute.ts"

const base64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

const decodeSegment = (segment: string): Array<number> => {
  const values: Array<number> = []
  let value = 0
  let shift = 0
  for (const char of segment) {
    const digit = base64.indexOf(char)
    value += (digit & 31) << shift
    if (digit & 32) {
      shift += 5
    } else {
      values.push(value & 1 ? -(value >> 1) : value >> 1)
      value = 0
      shift = 0
    }
  }
  return values
}

interface Segment {
  readonly column: number
  readonly sourceLine: number
  readonly sourceColumn: number
}

export type SourceLookup = (generated: Location) => Location

/** Reads a version 3 source map and returns a lookup from generated to original positions (both 1-based). */
export const sourceLookup = (mapJson: string | undefined): SourceLookup => {
  if (mapJson === undefined) return (location) => location
  const lines: Array<Array<Segment>> = []
  let sourceLine = 0
  let sourceColumn = 0
  for (const line of (JSON.parse(mapJson) as { mappings: string }).mappings.split(";")) {
    const segments: Array<Segment> = []
    let column = 0
    for (const text of line.split(",")) {
      if (text === "") continue
      const fields = decodeSegment(text)
      column += fields[0] ?? 0
      if (fields.length < 4) continue
      sourceLine += fields[2] ?? 0
      sourceColumn += fields[3] ?? 0
      segments.push({ column, sourceLine, sourceColumn })
    }
    lines.push(segments)
  }
  return ({ line, column }) => {
    const segments = lines[line - 1] ?? []
    let found = segments[0]
    for (const segment of segments) {
      if (segment.column <= column - 1) found = segment
    }
    return found === undefined ? { line, column } : { line: found.sourceLine + 1, column: found.sourceColumn + 1 }
  }
}
