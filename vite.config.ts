import { mkdir, readFile, writeFile } from "node:fs/promises"
import type { IncomingMessage, ServerResponse } from "node:http"
import { join } from "node:path"
import { createServer, defineConfig, type Plugin, type ViteDevServer } from "vite"

/** Where the site lives, for the absolute URLs link previews need. Vercel sets this while building. */
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : ""

/** Each day gets a page of its own, so a link to /day/7 previews as day 7. */
const dayPages = (): Plugin => ({
  name: "nissefarm:day-pages",
  // The 24 doors are in the page from the first paint, so the header never changes size while the calendar loads.
  transformIndexHtml: (html) => html
    .replaceAll("__SITE__", site)
    .replace("<!-- doors -->", Array.from({ length: 24 }, (_, index) => `<li class="door"><a href="/day/${index + 1}"><span class="flap">${index + 1}</span></a></li>`).join("")),
  async closeBundle() {
    const html = await readFile("dist/index.html", "utf8").catch(() => null)
    if (html === null) return
    for (let day = 1; day <= 24; day++) {
      const page = html
        .replace("<title>Nissefarm</title>", `<title>Nissefarm, day ${day}</title>`)
        .replace('property="og:title" content="Nissefarm"', `property="og:title" content="Nissefarm, day ${day}"`)
        .replace(`content="${site}/"`, `content="${site}/day/${day}"`)
        .replace("/og/nissefarm.jpg", `/og/day-${day}.jpg`)
        .replace('class="board-open" href="/" hidden', `class="board-open" href="/day/${day}/leaderboard"`)
      await mkdir(join("dist", "day", String(day)), { recursive: true })
      await writeFile(join("dist", "day", String(day), "index.html"), page)
    }
  }
})

/** Runs the functions in api/ on the local dev and preview servers, the way Vercel runs them when deployed. */
const localApi = (): Plugin => {
  let loader: ViteDevServer | undefined
  const serve = async (request: IncomingMessage, response: ServerResponse, next: () => void) => {
    const url = new URL(request.url ?? "/", "http://localhost")
    const name = /^\/api\/([a-z-]+(?:\/[a-z-]+)?)$/.exec(url.pathname)?.[1]
    if (name === undefined || loader === undefined) return next()
    try {
      const handler = (await loader.ssrLoadModule(`/api/${name}.ts`)).default as { fetch(request: Request): Response | Promise<Response> }
      const chunks: Array<Buffer> = []
      for await (const chunk of request) chunks.push(chunk as Buffer)
      const sending = request.method !== undefined && request.method !== "GET" && request.method !== "HEAD"
      const answer = await handler.fetch(new Request(url, {
        method: request.method ?? "GET",
        headers: Object.entries(request.headers).flatMap(([key, value]) => typeof value === "string" ? [[key, value] as [string, string]] : []),
        ...(sending ? { body: Buffer.concat(chunks) } : {})
      }))
      response.statusCode = answer.status
      answer.headers.forEach((value, key) => key === "set-cookie" ? response.appendHeader(key, value) : response.setHeader(key, value))
      response.end(await answer.text())
    } catch (error) {
      response.statusCode = 500
      response.end(String(error))
    }
  }
  return {
    name: "nissefarm:local-api",
    configureServer(server) {
      loader = server
      server.middlewares.use(serve)
    },
    async configurePreviewServer(server) {
      loader = await createServer({ configFile: false, server: { middlewareMode: true }, appType: "custom", logLevel: "silent" })
      server.middlewares.use(serve)
      // A built day page lives at /day/N/index.html; its leaderboard is the same page.
      server.middlewares.use((request, _response, next) => {
        request.url = request.url?.replace(/^\/day\/(\d+)(\/leaderboard)?\/?(\?|$)/, "/day/$1/index.html$3")
        next()
      })
    }
  }
}

export default defineConfig({
  plugins: [dayPages(), localApi()],
  worker: { format: "es" },
  build: {
    target: "es2023",
    // Monaco's icon font is inlined so the page needs no font files of its own.
    assetsInlineLimit: 200_000,
    chunkSizeWarningLimit: 6000
  }
})
