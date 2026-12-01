import type { HTMLAttributes } from "react"

// The ui-sdk web components, as JSX sees them. The game drives them directly; React only places them.
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "ui-resizable": HTMLAttributes<HTMLElement> & { "auto-save-id"?: string }
    }
  }
}
