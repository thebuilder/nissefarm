import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router"
import uiCss from "@ui-sdk/core/web.css?url"
import appCss from "../style.css?url"

const description = "An advent calendar for developers. Program a nisse to run the farm, one door a day."

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Nissefarm" },
      { name: "description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Nissefarm" },
      { property: "og:description", content: description },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:description", content: description }
    ],
    links: [
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;600&family=Fredoka:wght@400..700&display=swap" },
      { rel: "stylesheet", href: uiCss },
      { rel: "stylesheet", href: appCss }
    ]
  }),
  component: Root,
  notFoundComponent: () => (
    <main className="closed">
      <p>There are 24 days, numbered 1 to 24.</p>
      <a className="board-back" href="/">To the farm</a>
    </main>
  )
})

function Root() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  )
}
