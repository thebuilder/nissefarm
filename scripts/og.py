"""Renders the link preview images in public/og from the running game.

Needs Python with Playwright and a local Chrome. Start the site first
(npm run build && npm run preview -- --port 4173), then: python3 scripts/og.py
"""
import base64, pathlib, sys
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
out = root / "public" / "og"
out.mkdir(parents=True, exist_ok=True)
site = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173"
font = lambda weight: base64.b64encode((root / f"node_modules/@fontsource/fredoka/files/fredoka-latin-{weight}-normal.woff2").read_bytes()).decode()

program = """for (let y = 0; y < SIZE; y++) {
for (let x = 0; x < SIZE; x++) {
plant()
if (x < SIZE - 1) move(y % 2 === 0 ? "east" : "west")
}
if (y < SIZE - 1) move("north")
}
for (let i = 0; i < SIZE - 1; i++) move("south")
while (!canHarvest()) wait()
for (let y = 0; y < SIZE; y++) {
for (let x = 0; x < SIZE; x++) {
harvest()
if (x < SIZE - 1) move(y % 2 === 0 ? "east" : "west")
}
if (y < SIZE - 1) move("north")
}
"""

card = lambda world, day: f"""<!DOCTYPE html><html><head><style>
@font-face {{ font-family: Fredoka; font-weight: 600; src: url(data:font/woff2;base64,{font(600)}); }}
@font-face {{ font-family: Fredoka; font-weight: 700; src: url(data:font/woff2;base64,{font(700)}); }}
html, body {{ margin: 0; width: 1200px; height: 630px; overflow: hidden; }}
body {{ position: relative; background: linear-gradient(#070d1f, #101c44 45%, #25346f 78%, #3d4690); font-family: Fredoka; color: #f6ecd9; }}
img {{ position: absolute; right: -120px; top: 50%; height: 800px; translate: 0 -50%; -webkit-mask-image: linear-gradient(90deg, transparent, #000 22%); }}
.mark {{ position: absolute; left: 64px; top: 56px; display: flex; align-items: center; gap: 16px; font: 700 54px/1 Fredoka; }}
.mark svg {{ width: 62px; height: 62px; }}
.door {{ position: absolute; left: 70px; bottom: 70px; display: grid; place-items: center; width: 230px; height: 280px; border-radius: 14px;
  background: radial-gradient(circle at 60% 35%, #fff0c4, #ffcf70 60%, #e2a23c); box-shadow: 0 0 80px #ffcf7066, inset 0 0 0 3px #b9781f, 0 24px 60px #0009;
  color: #c8322b; font: 700 170px/1 Fredoka; rotate: -3deg; }}
.flap {{ position: absolute; left: 38px; bottom: 62px; width: 60px; height: 296px; border-radius: 10px; background: linear-gradient(90deg, #cbbd9f, #f6ecd9); box-shadow: 8px 4px 16px #0008; rotate: -3deg; }}
</style></head><body>
<img src="data:image/png;base64,{world}">
<div class="mark"><svg viewBox="0 0 28 28"><path d="M5 22c2-9 6-16 12-18 3-1 6 1 7 4l-4-1c-2 4-3 9-3 15z" fill="#c8322b"/><path d="M3 21h16v4H3z" fill="#f6ecd9"/><circle cx="24" cy="9" r="3" fill="#f6ecd9"/></svg>Nissefarm</div>
{'' if day is None else f'<div class="door">{day}</div><div class="flap"></div>'}
</body></html>"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 2100, "height": 1000})
    page.goto(f"{site}/day/1")
    page.wait_for_timeout(5000)
    page.click(".monaco-editor")
    page.keyboard.press("Control+A")
    page.keyboard.press("Delete")
    page.keyboard.insert_text(program)
    page.wait_for_timeout(600)
    page.click("#run button")
    page.wait_for_timeout(1500)
    # Mid-harvest: some beds pulled, some still ripe, the nisse out in the field.
    page.evaluate("() => globalThis.nissefarm.act({ steps: [{ ref: 'Tick', action: 'setValue', args: [52] }] })")
    page.add_style_tag(content=".hud, .transport, .result { visibility: hidden !important; } .farm::after { display: none; }")
    page.wait_for_timeout(4000)
    world = base64.b64encode(page.locator(".farm").screenshot()).decode()
    sheet = browser.new_page(viewport={"width": 1200, "height": 630})
    for day in [None, *range(1, 25)]:
        sheet.set_content(card(world, day))
        sheet.wait_for_timeout(150)
        sheet.screenshot(path=str(out / ("nissefarm.jpg" if day is None else f"day-{day}.jpg")), type="jpeg", quality=82)
    browser.close()
print("wrote", len(list(out.glob("*.jpg"))), "images to", out)
