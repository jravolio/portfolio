"""Run with Playwright for Python and Chrome after pnpm build."""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

SITE = (Path(__file__).parents[1] / "dist/index.html").resolve().as_uri()


def sample(page):
    return page.evaluate("""() => {
      const canvas = document.querySelector("canvas");
      const ctx = canvas.getContext("2d");
      const bounds = canvas.getBoundingClientRect();
      const scale = canvas.width / bounds.width;
      const hash = (selector, x, y, w, h) => {
        const r = document.querySelector(selector).getBoundingClientRect();
        const pixels = ctx.getImageData((r.x - bounds.x + r.width*x)*scale,
          (r.y - bounds.y + r.height*y)*scale, r.width*w*scale, r.height*h*scale).data;
        return new Uint32Array(pixels.buffer).reduce((a,b) => Math.imul(a,31) + b, 0);
      };
      return {
        stars: hash("main", 0, 0, .06, 900 / document.querySelector("main").offsetHeight),
        margin: hash("canvas", 0, 0, .16, 1),
        fire: hash("h1", .22, 0, .56, .34),
        julio: hash("h1", .18, 0, .29, .38),
        avolio: hash("h1", .5, 0, .32, .38),
        letters: hash("h1", .22, .58, .56, .28),
        leftWick: hash("h1", .062, .29, .022, .11),
        rightWick: hash("h1", .916, .29, .022, .11),
        leftSmoke: hash("h1", .067, .055, .074, .18),
        rightSmoke: hash("h1", .859, .055, .074, .18),
        leftSkull: hash("h1", .02, .5, .11, .44),
        rightSkull: hash("h1", .87, .5, .11, .44),
        frog: hash(".studio", .1, .25, .48, .55),
        die: hash(".studio", .58, .73, .1, .14),
        crt: hash(".studio", .58, .34, .15, .16)
      };
    }""")


def point_at_title(page, x, y):
    # Coordinates on the 330 by 104 fire grid, relative to the centre of the name.
    box = page.locator("main h1").bounding_box()
    scale = box["height"] / 104
    page.mouse.move(round(box["x"] + box["width"] / 2 + x * scale), round(box["y"] + y * scale))


def check_letters(browser):
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.clock.install(time=1000)
    page.clock.pause_at(1001)
    page.goto(SITE)
    page.wait_for_selector("body.ready", state="attached", timeout=3000)
    page.evaluate("document.fonts.ready")
    bands = """() => {
      const ctx = document.querySelector("canvas").getContext("2d");
      const r = document.querySelector("h1").getBoundingClientRect();
      const scale = r.height / 416;
      return [116,181,306,414,473,670,780,905,1030,1140,1203].map(x => {
        const pixels = ctx.getImageData(r.x + r.width/2 + (x-10-660)*scale,
          r.y+240*scale,20*scale,90*scale).data;
        let light = 0;
        for (let i = 2; i < pixels.length; i += 4) light += pixels[i] * pixels[i+1] / 255;
        return Math.round(4 * light / pixels.length);
      });
    }"""
    before = page.evaluate(bands)
    starts = [None] * 11
    for frame in range(36):
        page.clock.run_for(32)
        for i, value in enumerate(page.evaluate(bands)):
            if starts[i] is None and value > before[i] + 4:
                starts[i] = frame
    assert None not in starts and starts == sorted(set(starts)), starts
    final = page.evaluate(bands)
    page.clock.run_for(400)
    assert page.evaluate(bands) == final
    point_at_title(page, -136.5, 67.5)
    page.clock.run_for(190)
    lit = page.evaluate(bands)
    assert lit[0] > final[0] and lit[1:] == final[1:]
    page.clock.run_for(400)
    assert page.evaluate(bands) == final
    page.emulate_media(reduced_motion="reduce")
    page.reload()
    page.wait_for_selector("body.ready", state="attached", timeout=3000)
    page.evaluate("document.fonts.ready")
    assert all(abs(a - b) <= 3 for a, b in zip(page.evaluate(bands), final))
    page.close()


def arrow_colors(pointer):
    # Read the rendered metal at the tail, centre and tip, clear of the flames.
    return pointer.evaluate("""async svg => {
      svg = svg.cloneNode(true);
      svg.removeAttribute('style');
      svg.setAttribute('width', 24);
      svg.setAttribute('height', 24);
      const image = new Image();
      image.src = "data:image/svg+xml," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await image.decode();
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.drawImage(image, 0, 0, 24, 24);
      return [[6,14], [2,8], [2,3]].map(([x,y]) => [...ctx.getImageData(x,y,1,1).data]);
    }""")


def check_fire(browser):
    # Compare identical animation frames so the normal flicker cancels out.
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page, reference = context.new_page(), context.new_page()
    context.clock.install(time=1000)
    context.clock.pause_at(1001)
    for tab in (page, reference):
        tab.goto(SITE)
        tab.wait_for_selector("body.ready", state="attached", timeout=3000)
        tab.evaluate("document.fonts.ready")
        sample(tab)

    def changes(ms):
        context.clock.run_for(ms)
        actual, expected = sample(page), sample(reference)
        return {key for key in actual if actual[key] != expected[key]}

    def unchanged(ms):
        diff = changes(ms)
        assert not diff, diff

    unchanged(1500)
    pointer = page.locator(".pointer")
    page.mouse.move(60, 780)
    page.mouse.move(1100, 800)
    cold = pointer.inner_html()
    unchanged(96)
    point_at_title(page, -15.5, 27)  # Air between the two words.
    unchanged(160)
    assert pointer.inner_html() == cold
    lilac = arrow_colors(pointer)
    point_at_title(page, -114, 36)
    altered = changes(220)
    assert "julio" in altered and altered <= {"fire", "julio"}, altered
    tail = arrow_colors(pointer)
    assert tail[0] != lilac[0] and tail[1:] == lilac[1:], (lilac, tail)
    changes(300)
    middle = arrow_colors(pointer)
    assert middle[0] != tail[0] and middle[1] != lilac[1] and middle[2] == lilac[2], middle
    changes(1000)
    hot = arrow_colors(pointer)
    assert all(r > b and g > 200 for r, g, b, _ in hot), hot
    point_at_title(page, -54.5, 36)
    swept = changes(64)
    assert "julio" in swept and swept <= {"fire", "julio"}, swept
    page.mouse.move(195, 425)
    unchanged(960)
    cooling = arrow_colors(pointer)
    assert cooling[0] != lilac[0] and cooling[2] == lilac[2], cooling
    unchanged(2000)
    assert pointer.inner_html() == cold
    point_at_title(page, -221.5, 34)
    altered = changes(320)
    assert "leftWick" in altered and altered <= {"leftWick", "leftSmoke"}, altered
    assert pointer.inner_html() != cold
    point_at_title(page, 222, 34)
    altered = changes(650)
    assert "rightWick" in altered and altered <= {"rightWick", "rightSmoke"}, altered
    page.emulate_media(reduced_motion="reduce")
    page.clock.run_for(100)
    point_at_title(page, -114, 36)
    frozen = sample(page)
    page.clock.run_for(600)
    assert pointer.inner_html() == cold and sample(page) == frozen
    context.close()


def check_scroll_paint(page):
    paints = page.evaluate("""() => {
      const ctx = document.querySelector("canvas").getContext("2d");
      const clear = ctx.clearRect;
      let count = 0;
      ctx.clearRect = function(...args) { count++; clear.apply(this, args); };
      for (let i = 0; i < 10; i++) window.dispatchEvent(new Event("scroll"));
      ctx.clearRect = clear;
      return count;
    }""")
    assert paints == 0, f"{paints} synchronous canvas repaints during a scroll burst"


def check_trail(page):
    sparks = page.locator(".trail > i")
    page.mouse.move(70, 340)
    page.mouse.move(70, 536, steps=12)
    assert sparks.count() >= 2
    sparks.first.wait_for(state="detached", timeout=1500)
    assert not sparks.count()

    card = page.locator(".post-card").first
    card.evaluate('el => el.scrollIntoView({block: "center"})')
    page.wait_for_timeout(100)
    box = card.bounding_box()
    x, y = box["x"] + 40, box["y"] + 90
    page.mouse.move(x, y)
    assert not card.evaluate("el => el.getAnimations({subtree:true}).length")
    page.mouse.move(x + 190, y, steps=10)
    # The same point must hit the link normally and the spark when hit testing is enabled.
    assert sparks.evaluate_all("""pixels => pixels.some(pixel => {
      const {x, y} = pixel.getBoundingClientRect();
      if (!document.elementFromPoint(x+1, y+1)?.closest('.post-card')) return false;
      pixel.style.pointerEvents = 'auto';
      const above = document.elementFromPoint(x+1, y+1) === pixel;
      pixel.style.pointerEvents = '';
      return above;
    })""")
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("body:not(.playing)")
    page.mouse.move(x + 10, y, steps=6)
    assert not sparks.count()
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_selector("body.playing")
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(100)


def check_cursor(page):
    pointer = page.locator(".pointer")
    page.mouse.move(14, 14)
    assert pointer.is_visible()
    assert pointer.bounding_box()["width"] <= 30
    assert page.evaluate("getComputedStyle(document.elementFromPoint(14, 14)).cursor") == "none"
    arrow = pointer.inner_html()
    project = page.locator("a.project").first
    project.hover()
    page.wait_for_timeout(185)
    wand = pointer.inner_html()
    assert wand != arrow and pointer.get_attribute("data-shape") == "wand"
    project.locator(".caption").hover()
    assert pointer.inner_html() == wand
    page.locator(".chat .bubble").hover()
    page.wait_for_timeout(160)
    page.mouse.down()
    assert pointer.locator(".glint").evaluate("el => el.getAnimations().length") == 1
    page.mouse.move(14, 14)
    page.mouse.up()
    page.wait_for_timeout(200)
    assert pointer.inner_html() == arrow
    icons = {arrow, wand}
    page.evaluate("window.scrollTo(0,document.body.scrollHeight)")
    page.wait_for_timeout(120)
    positions = []
    for label in ["product engineer", "game master", "rio de janeiro, br"]:
        target = page.locator(".signature [data-cursor]").filter(has_text=label)
        box = target.bounding_box()
        positions.append((box["x"] + box["width"] / 2, box["y"] + box["height"] / 2))
        page.mouse.move(*positions[-1])
        page.wait_for_timeout(75)
        transition = pointer.inner_html()
        page.wait_for_timeout(255)
        icon = pointer.inner_html()
        assert icon and icon not in icons, label
        assert transition not in icons and transition != icon, label
        icons.add(icon)
        if label == "game master":
            page.mouse.move(box["x"] + 6, box["y"] + 8)
            assert pointer.inner_html() == icon
    for point in positions + positions[::-1]:
        page.mouse.move(*point)
        page.wait_for_timeout(35)
    page.mouse.move(14, 14)
    page.wait_for_timeout(240)
    assert pointer.inner_html() == arrow
    assert pointer.bounding_box()["x"] == pointer.bounding_box()["y"] == 13
    page.emulate_media(forced_colors="active")
    assert not pointer.is_visible()
    page.emulate_media(forced_colors="none")
    page.evaluate("window.scrollTo(0,0)")


PROJECTS = ["Scout", "SockPuppet", "RollSummary"]


def check_previews(page):
    images = set()
    for name in PROJECTS:
        link = page.locator(".intro").get_by_role("link", name=name, exact=True)
        preview = link.locator(".preview")
        link.hover(timeout=2000)
        preview.wait_for(state="visible", timeout=1000)
        assert page.locator(".preview:visible").count() == 1
        assert preview.locator("img").evaluate("img => img.complete && img.naturalWidth >= 600")
        images.add(preview.locator("img").get_attribute("src"))
        assert preview.locator(".caption").get_attribute("id") == link.get_attribute("aria-describedby")
        preview.evaluate("el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished))")
        assert preview.evaluate("""el => {
          const r = el.getBoundingClientRect(), desk = document.querySelector("figure").getBoundingClientRect();
          return r.left > document.querySelector(".intro").getBoundingClientRect().right &&
                 Math.abs(r.x + r.width/2 - desk.x - desk.width/2) < 1 &&
                 Math.abs(r.y + r.height/2 - desk.y - desk.height/2) < 1;
        }""")
        preview.hover()
        page.wait_for_timeout(200)
        assert preview.is_visible()
        page.keyboard.press("Escape")
        assert preview.is_hidden()
        page.mouse.move(14, 14)
    assert len(images) == 3
    for name in reversed(PROJECTS):
        page.locator(".intro").get_by_role("link", name=name, exact=True).hover(timeout=1000)
        assert page.locator(".preview:visible").count() == 1
    page.mouse.move(14, 14)
    page.locator(".preview:visible").wait_for(state="hidden", timeout=1000)


def check_history(page, touch=False):
    def activate(selector):
        item = page.locator(selector)
        item.tap(timeout=3000) if touch else item.click(timeout=3000)

    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(140)
    # Chrome can switch rasterizers after canvas reads. Compare occupied pixels after scrolling.
    def coverage():
        return page.evaluate("""() => {
          const canvas = document.querySelector("canvas");
          const ctx = canvas.getContext("2d");
          const scale = canvas.width / innerWidth;
          return ["h1", ".studio"].map(selector => {
            const r = document.querySelector(selector).getBoundingClientRect();
            const pixels = ctx.getImageData(r.x*scale, r.y*scale, r.width*scale, r.height*scale).data;
            let solid = 0;
            for (let i=3; i<pixels.length; i+=4) if (pixels[i]>128) solid++;
            return solid;
          });
        }""")
    still = coverage()
    height = page.evaluate("document.body.scrollHeight")
    closed = page.evaluate("document.querySelector('#experience').offsetHeight")
    assert page.locator("#experience article").count() == 5
    assert page.locator("#experience .role").count() == 6
    assert page.locator("#experience article > .strip").count() == 5
    assert page.locator("article > .strip").evaluate_all("""icons => icons.every(icon => {
      const box = icon.getBoundingClientRect();
      return Math.abs(box.height - box.width * 76 / 104) < 1 &&
        box.right < icon.nextElementSibling.getBoundingClientRect().left;
    })""")
    for log in page.locator("details").all():
        summary = log.locator("summary")
        summary.tap() if touch else summary.click()
        assert log.locator("h4").first.is_visible()
        assert summary.locator(".folder").evaluate("""el => {
          const sprite = getComputedStyle(el, '::before');
          return new DOMMatrixReadOnly(sprite.transform).m41 === -4 * el.clientWidth;
        }""")
    assert page.evaluate("document.querySelector('#experience').offsetHeight") > closed * 2
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    assert page.evaluate("document.querySelector('canvas').height <= innerHeight * devicePixelRatio")
    for log in reversed(page.locator("details").all()):
        summary = log.locator("summary")
        summary.tap() if touch else summary.click()
    assert page.evaluate("document.body.scrollHeight") == height
    for cursor, target in [("terminal", "sockpuppet"), ("d20", "rollsummary")]:
        activate(f'[data-cursor="{cursor}"]')
        assert page.url.endswith("#" + target)
        assert page.locator("#" + target).evaluate("e => Math.abs(e.getBoundingClientRect().top - 48) < 2")
    activate(".signature .city")
    assert page.locator("dialog").is_visible() and page.locator("dialog time").inner_text()
    if touch:
        activate("dialog button")
    else:
        page.keyboard.press("Escape")
    assert not page.locator("dialog").is_visible()
    activate("footer .back")
    page.wait_for_timeout(180)
    assert page.evaluate("window.scrollY") == 0
    for before, after in zip(still, coverage()):
        assert before > 1000 and abs(after - before) < before * .01, (before, after)
    page.evaluate("history.replaceState(null, '', location.href.split('#')[0])")


def icon_frames(page):
    return page.locator(".strip:not(#radio .strip)").evaluate_all("""strips => strips.filter(strip => strip.offsetWidth).map(strip => {
      const width = parseFloat(getComputedStyle(strip).width);
      const frames = [...strip.querySelectorAll('img')].map(img => {
        const style = getComputedStyle(img);
        const count = Number(style.getPropertyValue('--frames'));
        const frame = -new DOMMatrixReadOnly(style.transform).m41 / width;
        if (!img.complete || count < 2 || img.naturalWidth !== 104 * count || img.naturalHeight !== 76 ||
            Math.abs(frame - Math.round(frame)) > .01 || frame < 0 || frame >= count) {
          throw Error('Invalid frame for ' + strip.parentElement.textContent);
        }
        return Math.round(frame);
      });
      if (new Set(frames).size !== 1) throw Error('Layers out of sync');
      return frames[0];
    })""")


def check_contacts(page):
    page.locator("nav").evaluate("nav => nav.scrollIntoView({block: 'center'})")
    for link in page.locator("nav a").all():
        bounds = link.bounding_box()
        for side in (-1, 1):
            page.mouse.move(bounds["x"] + bounds["width"] * (.5 + .35 * side),
                            bounds["y"] + bounds["height"] * (.5 + .35 * side))
            page.wait_for_timeout(175)
            assert link.bounding_box() == bounds
            assert link.evaluate("""(link, side) => {
              const pose = el => new DOMMatrixReadOnly(getComputedStyle(el).transform);
              const art = pose(link.querySelector('.strip'));
              const layers = [...link.querySelectorAll('.plane')].map(pose);
              return art.m41 * side > 4 && layers[0].m31 * side > .1 && layers[0].m32 * side > .1 &&
                new Set(layers.map(m => m.m43)).size >= 3;
            }""", side)
            icon_frames(page)
    page.mouse.move(10, 10)
    page.wait_for_timeout(340)
    assert page.locator("nav .strip, nav .plane").evaluate_all(
        "els => els.every(el => getComputedStyle(el).transform === 'none')")
    page.evaluate("window.scrollTo(0, 0)")


def check_chat(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.clock.install(time=1000)
    page.clock.pause_at(1001)
    page.goto(SITE)
    page.wait_for_selector(".chat:enabled", state="attached", timeout=3000)
    page.evaluate("document.fonts.ready")
    chat = page.get_by_role("button", name="Next message and photo")
    message = chat.locator("#chat-message")
    typed = chat.locator(".typed")
    greeting = message.inner_text()
    initial = page.locator(".bio").first.bounding_box()
    assert typed.inner_text() == greeting[0]
    page.clock.run_for(650)
    assert 0 < len(typed.inner_text()) < len(greeting) and greeting.startswith(typed.inner_text())
    page.clock.run_for(1900)
    assert not page.locator(".typing").count() and message.inner_text() == greeting
    page.clock.fast_forward(9100)
    assert message.inner_text() != greeting and page.locator(".typing").count()
    assert chat.locator("img").first.is_visible()
    page.clock.run_for(400)
    chat.locator(".photo").click(timeout=2500)
    assert chat.locator("img").nth(1).is_visible() and page.locator(".pressed").count()
    assert typed.inner_text() == message.inner_text()[0]
    page.clock.run_for(440)
    assert typed.inner_text() and not page.locator(".pressed").count()
    assert page.locator(".bio").first.bounding_box() == initial
    chat.locator(".bubble").click(timeout=2500)
    assert chat.locator("img").nth(2).is_visible()
    last = message.inner_text()
    page.clock.run_for(2600)
    assert not page.locator(".typing").count() and message.inner_text() == last
    assert page.locator(".bio").first.bounding_box() == initial
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("body.ready:not(.playing)", state="attached", timeout=2500)
    page.clock.fast_forward(12000)
    assert message.inner_text() == last
    page.set_viewport_size({"width": 320, "height": 568})
    # Finish the interrupted round and check one complete shuffle.
    for _ in range(10):
        chat.evaluate("button => button.click()")
        if message.inner_text() == greeting:
            break
    assert message.inner_text() == greeting
    lines = set()
    portraits = set()
    for _ in range(10):
        chat.evaluate("button => button.click()")
        portraits.add(chat.locator(".portrait:visible").evaluate("""img => {
          if (img.naturalWidth !== 384 || img.naturalHeight !== 384) throw Error("Bad portrait");
          return [...img.parentElement.children].indexOf(img);
        }"""))
        lines.add(message.inner_text())
        assert not page.locator(".typing").count()
        assert message.evaluate("el => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1")
    assert len(lines) == 10 and message.inner_text() == greeting
    assert len(portraits) == 4
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.close()


def check_homepage(browser):
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    methods = []
    total = {"visits": 1234}

    def count(route):
        methods.append(route.request.method)
        route.fulfill(json=total)

    context.route("https://portfolio.test/", lambda route: route.fulfill(
        path=Path(__file__).parents[1] / "dist/index.html", content_type="text/html"))
    context.route("**/api/*", lambda route: route.fulfill(json={"offline": True}))
    context.route("**/api/visits", count)
    page = context.new_page()
    page.set_default_timeout(4000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("https://portfolio.test/")
    counter = page.locator(".counter")
    counter.wait_for(state="visible")
    assert counter.locator(".sr").text_content() == "1,234"
    assert not page.locator(".rolling").count()
    page.locator(".back").scroll_into_view_if_needed()
    page.locator(".rolling").wait_for()
    shown = """wheels => wheels.map(wheel => {
      const strip = getComputedStyle(wheel, "::before");
      return Math.round(-new DOMMatrixReadOnly(strip.transform).m42 / wheel.clientHeight) % 10;
    }).join("")"""
    page.locator(".odometer").evaluate("el => Promise.all(el.getAnimations({subtree: true}).map(a => a.finished))")
    assert page.locator(".odometer i").evaluate_all(shown) == "0001234"

    paper = "getComputedStyle(document.body).backgroundImage"
    papers = {page.evaluate(paper)}
    for name in ["Dungeon", "Space", "Pond"]:
        page.get_by_role("button", name=name, exact=True).click()
        papers.add(page.evaluate(paper))
    assert len(papers) == 4
    pond = page.evaluate(paper)
    page.reload()
    counter.wait_for(state="visible")
    assert page.evaluate(paper) == pond
    assert page.locator('.papers [aria-pressed="true"]').get_attribute("aria-label") == "Pond"
    assert methods == ["POST", "GET"], methods

    ring = page.locator(".webring a").evaluate_all("links => links.map(link => link.href)")
    assert ring[1] in page.locator("a.project").evaluate_all("links => links.map(link => link.href)")
    page.locator(".badge.city").click()
    assert page.locator("dialog").is_visible() and page.locator("dialog time").inner_text()
    page.keyboard.press("Escape")

    loops = ".wave i, .ticker span, .badge img, .new img"
    moving = "els => els.every(el => el.getAnimations().length === 1)"
    assert page.locator(loops).evaluate_all(moving)
    page.locator(".parade").scroll_into_view_if_needed()
    march = """() => {
      const canvas = document.querySelector("canvas"), box = document.querySelector(".parade").getBoundingClientRect();
      const scale = canvas.width / innerWidth;
      const pixels = canvas.getContext("2d").getImageData(box.x*scale, box.y*scale, box.width*scale, box.height*scale).data;
      return new Uint32Array(pixels.buffer).reduce((a, b) => Math.imul(a, 31) + b, 0);
    }"""
    before = page.evaluate(march)
    page.wait_for_timeout(200)
    assert page.evaluate(march) != before
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("body:not(.playing)")
    assert page.locator(loops).evaluate_all("els => els.every(el => !el.getAnimations().length)")
    before = page.evaluate(march)
    page.wait_for_timeout(200)
    assert page.evaluate(march) == before

    # A host without the counter leaves it out, and a visitor it never counted is not marked as counted.
    total.clear()
    total["offline"] = True
    page.evaluate("localStorage.clear()")
    page.reload()
    page.wait_for_load_state("networkidle")
    assert not counter.is_visible() and page.evaluate("localStorage.length") == 0
    assert not errors, errors
    context.close()


def check_lately(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.set_default_timeout(4000)
    page.clock.install()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    song = {"id": "0123456789abcdefghijkL", "title": "A < B", "artist": "Artist & friends"}
    playback = {"song": song}
    post = {"id": "2132729132467306896", "date": "2026-12-15", "text": "Test <script> & text"}
    feed = [post]
    page.route("https://portfolio.test/", lambda route: route.fulfill(
        path=Path(__file__).parents[1] / "dist/index.html", content_type="text/html"))
    page.route("**/api/visits", lambda route: route.fulfill(json={"offline": True}))
    page.route("**/api/now-playing", lambda route: route.fulfill(json=playback))
    page.route("**/api/posts", lambda route: route.fulfill(json={"posts": feed}))
    page.route("https://pbs.twimg.com/media/photo.jpg", lambda route: route.fulfill(
        path=Path(__file__).parents[1] / "src/assets/julio-x.jpg", content_type="image/jpeg"))
    page.route("https://pbs.twimg.com/media/missing.jpg", lambda route: route.abort())
    page.goto("https://portfolio.test/")
    page.locator("#lately").scroll_into_view_if_needed()
    track = page.locator("#listener a")
    assert track.inner_text() == song["title"]
    assert track.get_attribute("href") == "https://open.spotify.com/track/" + song["id"]
    player = page.locator("#radio")
    pose = player.locator(".strip img:visible")
    assert pose.evaluate("img => [img.naturalWidth, img.getAnimations().length]") == [16 * 104, 1]
    assert player.locator(".strip").bounding_box()["x"] < track.bounding_box()["x"]
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("body:not(.playing)")
    assert pose.evaluate("img => [img.naturalWidth, img.getAnimations().length]") == [16 * 104, 0]
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_selector("body.playing")
    page.wait_for_function("document.querySelectorAll('#posts li').length === 1")
    assert page.locator("#posts .post-text").inner_text() == post["text"]
    assert not page.locator("#posts .post-media").is_visible()
    assert page.locator("#posts a").get_attribute("href").endswith("/status/" + post["id"])
    playback["song"] = None
    page.clock.fast_forward(16000)
    page.get_by_text("Between songs.").wait_for()
    assert not page.locator("#radio.on-air").count()
    assert pose.evaluate("img => [img.naturalWidth, img.getAnimations().length]") == [32 * 104, 1]
    assert page.locator("#spotify").get_attribute("href") == "https://open.spotify.com/"
    playback.clear()
    page.clock.fast_forward(16000)
    page.get_by_text("Spotify is offline here.").wait_for()
    assert pose.evaluate("img => img.naturalWidth") == 32 * 104
    feed.extend([
        {**post, "id": "2132729132467306897", "media": {"url": "https://pbs.twimg.com/media/photo.jpg",
                                                           "alt": "Test photo", "video": False}},
        {**post, "id": "2132729132467306898", "media": {"url": "https://pbs.twimg.com/media/missing.jpg",
                                                           "video": True, "duration": "1:23"}},
    ])
    page.clock.fast_forward(1800000)
    page.get_by_alt_text("Test photo").wait_for()
    page.wait_for_function("document.querySelectorAll('#posts .post-media:not([hidden])').length === 1")
    assert page.locator("#posts .post-card").count() == 3
    assert not page.locator("#posts .post-video:visible").count()
    assert page.locator("#posts .post-text").last.inner_text() == post["text"]
    assert not errors, errors
    page.close()


def check_sounds(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    page.set_default_timeout(3500)
    page.add_init_script("""
      window.clicks = [];
      window.Audio = class extends Audio {
        constructor(...args) { super(...args); window.hush = this; }
      };
      window.AudioContext = class extends AudioContext {
        constructor() { super(); window.mixer = this; window.warm = window.hush?.muted && hush.readyState === 4; }
        createBufferSource() {
          const node = super.createBufferSource();
          const start = node.start.bind(node);
          node.start = (...args) => {
            const samples = node.buffer.getChannelData(0);
            window.clicks.push({length: samples.length, offset: args[1] || 0, duration: args[2],
              peak: samples.reduce((max,v) => Math.max(max, Math.abs(v)), 0)});
            start(...args);
          };
          return node;
        }
      };
    """)
    page.goto(SITE)
    sound = page.get_by_role("button", name="Sound effects", exact=True)
    chat = page.locator(".chat")
    assert sound.get_attribute("aria-pressed") == "true"
    page.keyboard.press("Tab")
    assert page.locator("#hammer:focus-visible").count() == 1
    page.keyboard.press("Tab")
    assert sound.evaluate("button => button.matches(':focus-visible')")
    assert page.evaluate("!window.mixer && !clicks.length")
    chat.tap()
    page.wait_for_function("window.mixer?.state === 'running' && clicks.length")
    assert page.evaluate("clicks.length === 1 && clicks[0].peak > 0.02 && clicks[0].peak < 0.6")
    assert page.evaluate("warm && hush.paused")
    sound.tap()
    assert sound.get_attribute("aria-pressed") == "false"
    chat.tap()
    assert page.evaluate("clicks.length") == 1
    page.reload()
    assert sound.get_attribute("aria-pressed") == "false"
    chat.tap()
    assert page.evaluate("!window.mixer")
    sound.focus()
    page.keyboard.press("Enter")
    chat.focus()
    page.keyboard.press("Space")
    page.locator("summary").first.tap()
    page.locator("summary").first.tap()
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("body.ready:not(.playing)")
    page.get_by_role("button", name="Roll a d20").tap()
    assert page.evaluate("clicks.length") == 5
    assert page.evaluate("new Set(clicks.map(clip=>clip.length)).size === 1 && clicks.every(n=>n.offset===0)")
    page.locator("summary").first.hover()
    page.wait_for_timeout(175)
    assert page.evaluate("clicks.length") == 5
    page.mouse.down()
    page.wait_for_timeout(200)
    assert page.evaluate("clicks.length === 6 && clicks.at(-1).duration === .08")
    page.mouse.up()
    assert page.evaluate("clicks.length === 7 && clicks.at(-1).offset === .08")
    # A silent player that never starts must not keep the sounds waiting.
    page.reload()
    page.evaluate("void (HTMLMediaElement.prototype.play = () => new Promise(() => {}))")
    # Clicks that pile up behind it play once.
    for _ in range(3):
        chat.tap()
    assert page.evaluate("!window.mixer")
    page.wait_for_function("window.mixer?.state === 'running' && clicks.length === 1")
    # Browsers that don't stop the page for the speakers have no use for one.
    page.reload()
    page.evaluate("delete window.AudioSinkInfo")
    chat.tap()
    page.wait_for_function("window.mixer?.state === 'running' && clicks.length === 1")
    assert not page.evaluate("window.hush")
    page.close()


def resting(tooth):
    last = None
    for _ in range(40):
        box = tooth.bounding_box()
        if last and abs(last["x"] - box["x"]) + abs(last["y"] - box["y"]) < 3:
            return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        last = box
        tooth.page.wait_for_timeout(400)
    raise AssertionError("the tooth never came to rest")


def difference(page, before, after):
    # The mean distance between two screenshots, from 0 to 255.
    return page.evaluate("""async shots => {
      const [a, b] = await Promise.all(shots.map(async shot => {
        const image = await createImageBitmap(await (await fetch("data:image/png;base64," + shot)).blob());
        const ink = new OffscreenCanvas(image.width, image.height).getContext("2d");
        ink.drawImage(image, 0, 0);
        return ink.getImageData(0, 0, image.width, image.height).data;
      }));
      return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;
    }""", [base64.b64encode(shot).decode() for shot in (before, after)])


def check_metal(browser):
    # A small window keeps the shaders quick without a graphics card.
    page = browser.new_page(viewport={"width": 600, "height": 400})
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""
      window.played = 0;
      for (const kind of [AudioBufferSourceNode, OscillatorNode]) {
        const start = kind.prototype.start;
        kind.prototype.start = function (...args) { window.played++; return start.apply(this, args); };
      }
      window.said = [];
      addEventListener("DOMContentLoaded", () => {
        const status = document.querySelector("#damage");
        new MutationObserver(() => window.said.push(status.value)).observe(status, { childList: true, characterData: true, subtree: true });
      });
    """)
    page.goto(SITE)
    page.wait_for_selector("body.ready", state="attached")
    hammer = page.locator("#hammer")
    side = page.locator("#chrome")
    teeth = side.locator(".grill button")
    label = "text => document.querySelectorAll('.grill button')[7].getAttribute('aria-label') === text"
    # The homepage carries none of it. A download that fails puts the hammer back.
    parts = "[...document.scripts].map(script => script.src.split('/').pop()).filter(Boolean).join()"
    assert page.evaluate(parts) == "" and not page.evaluate("window.metal")
    page.evaluate("""() => {
      const append = document.head.append;
      document.head.append = script => { script.src = "gone.js"; append.call(document.head, script); };
      window.mend = () => { document.head.append = append; };
      window.presses = [];
      const hammer = document.querySelector("#hammer");
      new MutationObserver(() => presses.push(hammer.getAttribute("aria-pressed"))).observe(hammer, { attributeFilter: ["aria-pressed"] });
    }""")
    hammer.click()
    page.wait_for_function("presses.join() === 'true,false'")
    assert not page.locator(".shield").count() and page.evaluate(parts) == ""
    page.evaluate("mend()")
    page.mouse.move(300, 200)
    hammer.click()
    page.locator(".shield").wait_for()
    page.keyboard.press("Escape")
    assert not page.locator(".shield").count() and side.is_hidden()
    assert page.evaluate("document.activeElement.id") == "hammer" and page.evaluate("document.querySelector('#damage').value") == ""
    hammer.click()
    # The way back has to find the spot where the page broke.
    page.evaluate("scrollTo(0, 260)")
    # A phone's address bar resizes the window, and the hammer stays in hand.
    page.set_viewport_size({"width": 600, "height": 440})
    page.wait_for_function("document.querySelector('#metal').height === 440")
    assert page.locator(".shield").count() == 1
    page.evaluate("document.querySelector('.ticker span').getAnimations()[0].currentTime = 20000")
    for line in ["Cracked. Two more hits.", "Badly cracked. One more hit."]:
        page.mouse.click(290, 200)
        page.wait_for_function("text => document.querySelector('#damage').value === text", arg=line)
        # The page holds its breath from the first hit.
        ticker = page.evaluate("document.querySelector('.ticker span').getAnimations()[0].currentTime")
        page.wait_for_timeout(200)
        assert page.evaluate("document.querySelector('.ticker span').getAnimations()[0].currentTime") == ticker
    page.mouse.click(290, 200)
    page.wait_for_selector("body.broken", state="attached")
    assert page.url.endswith("#chrome") and not page.locator("main").is_visible()
    said = page.locator("#chat-message").text_content()
    assert page.get_by_role("heading", name="Run your mouth").evaluate("h => document.activeElement === h")
    # The beat goes on by itself, rests while the tab is hidden and returns with it.
    beating = "count => played > count + 12"
    page.wait_for_function(beating, arg=page.evaluate("played"))
    hide = """hidden => {
      Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      return played;
    }"""
    quiet = page.evaluate(hide, True)
    page.wait_for_timeout(500)
    assert page.evaluate("played") == quiet
    page.wait_for_function(beating, arg=page.evaluate(hide, False))

    assert teeth.count() == 32
    page.wait_for_function(label, arg="Step 8, top, bare")
    teeth.nth(7).focus()
    page.keyboard.press("Enter")
    page.wait_for_function(label, arg="Step 8, top, chrome hat")
    # A blow between two teeth still lands on one of them.
    assert page.evaluate("""() => {
      const [a, b] = [...document.querySelectorAll('.grill button')].slice(8).map(el => el.getBoundingClientRect());
      return Math.abs(a.right - b.left) < 2;
    }""")
    jaw = page.get_by_role("slider", name="Jaw")
    jaw.focus()
    for _ in range(9):
        page.keyboard.press("ArrowUp")
    assert jaw.get_attribute("aria-valuenow") == "0"
    page.get_by_role("button", name="Knock them all out").click()
    page.wait_for_function("[...document.querySelectorAll('.grill button')].every(b => b.getAttribute('aria-label').endsWith('bare'))")
    # A new grill arrives whole, even while the old one is still being knocked out.
    page.evaluate("""() => {
      const [fresh, bare] = document.querySelectorAll('.tools button');
      fresh.click(); bare.click(); fresh.click();
    }""")
    page.wait_for_timeout(500)
    assert teeth.evaluate_all("all => all.filter(b => b.getAttribute('aria-label').endsWith('bare')).length") == 17
    jaw.evaluate("el => el.blur()")
    drop = "depth => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * depth / 8)"
    page.evaluate(drop, 1)
    page.wait_for_function("document.querySelector('.jaw').hidden")
    side.locator(".tools").wait_for(state="hidden")
    before = teeth.nth(7).get_attribute("aria-label")
    page.mouse.click(*resting(teeth.nth(7)))
    page.wait_for_function("text => document.querySelectorAll('.grill button')[7].getAttribute('aria-label') !== text", arg=before)
    # The beat turns with the record, and a blow still changes a step.
    # A frame can carry an older time than the moment that asked for it.
    page.evaluate("""() => {
      const now = performance.now.bind(performance);
      performance.now = () => now() + 5000;
      scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * 5 / 8);
      document.dispatchEvent(new Event("visibilitychange"));
      delete performance.now;
    }""")
    page.wait_for_function("document.querySelector('#damage').value.startsWith('The pool froze into a record.')")
    assert "undefined" not in page.evaluate("said")
    # Twelve frames in a row, so the record has stopped arriving.
    page.wait_for_function("(window.held = document.elementFromPoint(300, 62).closest('.grill') ? (window.held || 0) + 1 : 0) > 12")
    names = "() => [...document.querySelectorAll('.grill button')].map(b => b.getAttribute('aria-label')).join()"
    before = page.evaluate(names)
    page.mouse.click(300, 62)
    page.wait_for_function(f"before => ({names})() !== before", arg=before)
    page.evaluate(drop, 7)
    page.wait_for_function("document.querySelector('#damage').value === 'The pieces line up into the page you broke.'")
    page.wait_for_function("""() => {
      const boxes = [...document.querySelectorAll('.grill button')].map(el => el.getBoundingClientRect());
      return new Set(boxes.map(box => Math.round(box.x))).size === 8 && new Set(boxes.map(box => Math.round(box.y))).size === 4;
    }""")
    # The page behind the glass holds still for its picture.
    assert page.locator("#chat-message").text_content() == said
    side.locator(".repair").click()
    page.wait_for_function("document.activeElement?.id === 'hammer'")
    assert page.locator("main").is_visible() and side.is_hidden() and "#" not in page.url
    assert page.evaluate("scrollY") == 260
    assert page.evaluate("document.querySelector('.ticker span').getAnimations()[0].currentTime") >= ticker >= 20000
    # From here on the browser no longer helps to find it.
    page.evaluate("history.scrollRestoration = 'manual'")
    page.go_forward()
    page.wait_for_selector("body.broken", state="attached")
    # Forward again before the page has finished mending.
    page.evaluate(drop, 2)
    page.wait_for_function("document.querySelector('#damage').value.startsWith('The teeth twist')")
    page.evaluate("""() => {
      said.length = 0;
      addEventListener("popstate", () => history.forward(), { once: true });
      history.back();
    }""")
    page.wait_for_function("said.includes('The page shattered. You are on the metal side.') && document.body.classList.contains('broken')")
    assert page.url.endswith("#chrome") and not page.locator("main").is_visible()
    page.go_back()
    page.wait_for_selector("body:not(.broken)", state="attached")
    assert page.evaluate("scrollY") == 260
    # At the end of the scroll the page grows to its own size, and the real one takes over without a jump.
    page.go_forward()
    page.wait_for_selector("body.broken", state="attached")
    page.evaluate(drop, 7.95)
    page.wait_for_function("document.body.style.getPropertyValue('--home') === '1'")
    page.wait_for_timeout(500)
    assert page.evaluate("!document.elementsFromPoint(300, 200).some(part => part.closest('.grill button'))")
    glass = page.screenshot()
    # The glass goes along with a visitor who keeps scrolling. The page is held again as soon as it is let go.
    page.evaluate("""() => {
      const metal = document.querySelector("#metal"), sheet = document.querySelector(".print");
      new MutationObserver((_, watch) => {
        if (metal.style.position !== "absolute") return;
        watch.disconnect();
        const tops = () => [metal, sheet].map(glass => glass.getBoundingClientRect().top), from = tops();
        scrollBy(0, 40);
        window.carried = tops().map((top, i) => from[i] - top).join();
        scrollBy(0, -40);
      }).observe(metal, { attributeFilter: ["style"] });
      new MutationObserver((_, watch) => {
        if (document.body.classList.contains("held")) return;
        watch.disconnect();
        document.body.classList.add("held");
      }).observe(document.body, { attributeFilter: ["class"] });
    }""")
    page.evaluate(drop, 8)
    page.wait_for_function("document.querySelector('#damage').value === 'The site is back together.'")
    assert page.evaluate("carried") == "40,40"
    assert not page.locator("#metal").get_attribute("style") and not page.locator(".print").count()
    assert "#" not in page.url and page.evaluate("scrollY") == 260
    assert difference(page, glass, page.screenshot()) < .5
    beat = page.evaluate("""() => {
      document.body.classList.remove("held");
      return document.querySelector(".strip img").getAnimations()[0].currentTime;
    }""")
    page.wait_for_function("beat => document.querySelector('.strip img').getAnimations()[0].currentTime > beat", arg=beat)
    # Coming back starts at the mouth, not at the end that would leave again.
    page.go_forward()
    page.wait_for_selector("body.broken", state="attached")
    page.wait_for_timeout(1500)
    assert page.locator("body.broken").count() and page.evaluate("scrollY") == 0
    page.go_back()
    page.wait_for_selector("body:not(.broken)", state="attached")

    # Without motion one hit opens it, and a direct visit works too.
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_function("document.activeElement?.id === 'hammer'")
    hammer.click()
    page.locator(".shield").wait_for()
    page.mouse.click(290, 200)
    page.wait_for_selector("body.broken", state="attached")
    page.reload()
    page.wait_for_selector("body.broken.ready", state="attached")
    page.wait_for_function(label, arg="Step 8, top, bare")
    # A bare tooth looks the same before it was ever capped and after its last cap.
    box = teeth.nth(7).bounding_box()
    face = {"x": box["x"] + box["width"] * .3, "y": box["y"] + box["height"] * .3, "width": box["width"] * .4, "height": box["height"] * .4}
    looks = []
    # The mouse lights the metal, and a still page takes its place only when it redraws.
    page.mouse.move(300, 20)
    page.evaluate("dispatchEvent(new Event('scroll'))")
    for metal in ["bare", "chrome hat", "ice roll", "gold clap", "blood 808", "bare"]:
        page.wait_for_function(label, arg=f"Step 8, top, {metal}")
        page.wait_for_timeout(100)
        looks.append(page.screenshot(clip=face))
        teeth.nth(7).evaluate("el => el.click()")
    assert looks[0] == looks[5] != looks[1]
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_function("document.querySelector('.grill button').getBoundingClientRect().right > 0 && document.querySelector('#metal').width === 390")
    assert page.evaluate("document.documentElement.scrollWidth") == 390
    assert teeth.evaluate_all("""all => all.every(el => {
      const box = el.getBoundingClientRect();
      return box.left > -8 && box.right < innerWidth + 8 && box.width > 15 && box.height > 44;
    })""")
    page.evaluate(drop, 6.9)
    page.wait_for_function("document.querySelector('#damage').value === 'The pieces line up into the page you broke.'")
    assert page.evaluate("document.documentElement.scrollWidth") == 390
    # Turning the phone keeps the place in the story, and nothing covers the lower teeth.
    page.set_viewport_size({"width": 640, "height": 360})
    page.wait_for_function("document.querySelector('#metal').width === 640")
    depth = "scrollY / (document.documentElement.scrollHeight - innerHeight) * 8"
    page.wait_for_function(f"Math.abs({depth} - 6.9) < .02")
    page.evaluate(drop, 0)
    page.wait_for_function("!document.querySelector('.jaw').hidden")
    side.locator(".liner").wait_for()
    assert teeth.evaluate_all("""all => all.slice(16, 20).every(el => {
      const box = el.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el;
    })""")
    page.evaluate(drop, 8)
    page.wait_for_function("document.querySelector('#damage').value === 'The site is back together.'")
    assert page.locator("main").is_visible() and side.is_hidden()
    # Without a graphics context the way in is closed, not blank.
    hammer.click()
    page.mouse.click(290, 200)
    page.wait_for_selector("body.broken", state="attached")
    page.evaluate("document.querySelector('#metal').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    page.wait_for_selector("body:not(.broken)", state="attached")
    page.go_back()
    page.go_forward()
    page.set_viewport_size({"width": 600, "height": 400})
    page.wait_for_timeout(300)
    assert page.locator("main").is_visible() and side.is_hidden() and hammer.is_hidden()
    assert not errors, errors
    page.close()

    context = browser.new_context(viewport={"width": 390, "height": 600}, has_touch=True, is_mobile=True)
    page = context.new_page()
    page.set_default_timeout(20000)
    page.goto(SITE + "#chrome")
    page.wait_for_selector("body.broken.ready", state="attached")
    tooth = page.locator(".grill button").nth(8)
    page.wait_for_function("document.querySelectorAll('.grill button')[8].getAttribute('aria-label') === 'Step 9, top, chrome hat'")
    x, y = resting(tooth)
    touch = context.new_cdp_session(page)
    touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
    for step in range(1, 10):
        touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y - step * 20}]})
    touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait_for_function("scrollY > 60")
    page.wait_for_timeout(300)
    assert tooth.get_attribute("aria-label") == "Step 9, top, chrome hat"
    page.evaluate("scrollTo(0, 0)")
    page.wait_for_function("!document.querySelector('.jaw').hidden")
    page.touchscreen.tap(*resting(tooth))
    page.wait_for_function("document.querySelectorAll('.grill button')[8].getAttribute('aria-label') === 'Step 9, top, ice roll'")
    context.close()


def check_waiting(browser):
    page = browser.new_page(viewport={"width": 600, "height": 400})
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # The code waits for late(), and the graphics card is not done before window.compiled. The glass can come first.
    page.add_init_script("""{
      const { getExtension, getProgramParameter, linkProgram } = WebGL2RenderingContext.prototype, linked = [];
      WebGL2RenderingContext.prototype.linkProgram = function (program) {
        linked.push(program);
        linkProgram.call(this, program);
      };
      WebGL2RenderingContext.prototype.getExtension = function (name) {
        if (name !== "KHR_parallel_shader_compile") return getExtension.call(this, name);
        return window.blind ? null : { COMPLETION_STATUS_KHR: 0x91B1 };
      };
      window.asked = new Set();
      WebGL2RenderingContext.prototype.getProgramParameter = function (program, name) {
        if (name === this.LINK_STATUS) asked.add(program);
        return name === 0x91B1 ? !!window.compiled || !!window.glassy && linked.indexOf(program) < 2 : getProgramParameter.call(this, program, name);
      };
      window.built = new Set();
      for (const name of ["drawArrays", "drawArraysInstanced", "drawElements", "drawElementsInstanced"]) {
        const draw = WebGL2RenderingContext.prototype[name];
        WebGL2RenderingContext.prototype[name] = function (...args) {
          built.add(this.getParameter(this.CURRENT_PROGRAM));
          draw.apply(this, args);
        };
      }
      window.hold = () => { document.head.append = script => {
        window.late = () => { delete document.head.append; document.head.append(script); };
      }; };
      window.gone = name => { document.head.append = script => {
        if (script.src.endsWith(name)) { script.src = "gone.js"; delete document.head.append; }
        HTMLHeadElement.prototype.append.call(document.head, script);
      }; };
    }""")
    page.goto(SITE)
    page.wait_for_selector("body.ready", state="attached")
    hammer, shield, main = (page.locator(name) for name in ("#hammer", ".shield", "main"))
    # A click by hand would scroll up to the hammer first.
    press, pressed = lambda: hammer.evaluate("el => el.click()"), lambda: hammer.get_attribute("aria-pressed")
    home = "document.querySelector('main').checkVisibility({ visibilityProperty: true }) && !location.hash && scrollY === 260"
    page.evaluate("hold(); scrollTo(0, 260)")
    # Leaving a visit before it has loaded anything brings the homepage back where it was.
    page.evaluate("location.hash = '#chrome'")
    page.wait_for_function("!document.querySelector('main').checkVisibility({ visibilityProperty: true })")
    assert page.evaluate("getComputedStyle(document.body, '::before').visibility") == "hidden"
    page.go_back()
    page.wait_for_function(home)
    page.evaluate("location.hash = '#chrome'")
    page.wait_for_function("!document.querySelector('main').checkVisibility({ visibilityProperty: true })")
    press()
    page.wait_for_function(home)
    # The hammer can be put down again while its code is on the way.
    press()
    assert pressed() == "true"
    press()
    assert pressed() == "false"
    press()
    page.keyboard.press("Escape")
    assert pressed() == "false"
    page.evaluate("late()")
    page.wait_for_function("document.querySelector('#metal')")
    page.wait_for_timeout(100)
    assert not shield.count() and main.is_visible()
    # The same goes for a visit that waits for the graphics card.
    page.evaluate("location.hash = '#chrome'")
    page.wait_for_function("!document.querySelector('main').checkVisibility({ visibilityProperty: true })")
    page.go_back()
    page.wait_for_function(home)
    page.evaluate("location.hash = '#chrome'")
    page.wait_for_function("!document.querySelector('main').checkVisibility({ visibilityProperty: true })")
    press()
    page.wait_for_function(home)
    assert not shield.count()

    # The page keeps still between the first hit and its crack, and turning the phone takes the hit back.
    page.evaluate("gone('song.js')")
    press()
    page.mouse.click(290, 200)
    page.wait_for_selector("body.held", state="attached")
    page.mouse.wheel(0, 300)
    page.wait_for_timeout(200)
    assert page.evaluate("scrollY") == 260
    page.set_viewport_size({"width": 500, "height": 400})
    shield.wait_for(state="detached")
    assert main.is_visible() and not page.locator("body.held").count()
    # So does Escape. Picking the hammer up again asks for a new hit.
    page.evaluate("""() => {
      const { decode } = HTMLImageElement.prototype;
      HTMLImageElement.prototype.decode = async () => { throw new Error("No picture this time"); };
      window.develop = () => { HTMLImageElement.prototype.decode = decode; };
    }""")
    press()
    page.wait_for_timeout(100)
    page.evaluate("develop()")
    page.mouse.click(290, 200)
    page.keyboard.press("Escape")
    press()
    page.evaluate("window.compiled = true")
    page.wait_for_function("!document.querySelector('#metal').style.visibility")
    page.wait_for_timeout(300)
    assert shield.count() and main.is_visible() and not page.locator("body.held").count()
    # A picture or a song that failed is asked for again.
    page.mouse.click(290, 200)
    page.wait_for_function("document.querySelector('#damage').value.startsWith('Cracked')")
    assert page.locator(".print").count() == 1
    # Without motion the next hit opens the metal side with no glass in the way.
    page.emulate_media(reduced_motion="reduce")
    page.mouse.click(290, 200)
    page.wait_for_selector("body.broken", state="attached")
    page.wait_for_function("window.song")
    page.mouse.move(300, 20)
    looks = []
    for _ in range(2):
        page.wait_for_function("document.querySelectorAll('.grill button')[7].getAttribute('aria-label') === 'Step 8, top, bare'")
        page.wait_for_timeout(400)
        page.evaluate("dispatchEvent(new Event('scroll'))")
        looks.append(page.screenshot())
        page.go_back()
        page.wait_for_function("document.querySelector('#damage').value === 'The site is back together.'")
        page.go_forward()
        page.wait_for_selector("body.broken", state="attached")
    assert difference(page, *looks) < 1
    page.go_back()
    page.wait_for_function("document.querySelector('#damage').value === 'The site is back together.'")

    # Coming forward after a reload still finds the spot where the page broke.
    page.emulate_media(reduced_motion="no-preference")
    page.reload()
    page.wait_for_selector("body.ready", state="attached")
    page.evaluate("window.compiled = true; scrollTo(0, 260)")
    page.go_forward()
    page.wait_for_selector("body.broken", state="attached")
    page.go_back()
    page.wait_for_function(home)

    # The first two hits need nothing but the glass. The last one waits for the mouth behind it.
    page.reload()
    page.wait_for_selector("body.ready", state="attached")
    page.evaluate("window.glassy = true")
    press()
    shield.wait_for()
    for line in ["Cracked. Two more hits.", "Badly cracked. One more hit."]:
        page.mouse.click(290, 200)
        page.wait_for_function("text => document.querySelector('#damage').value === text", arg=line)
        assert page.locator("#metal").is_visible()
    page.mouse.click(290, 200)
    page.wait_for_timeout(400)
    assert main.is_visible() and not page.locator("body.broken").count()
    page.evaluate("window.compiled = true")
    page.wait_for_selector("body.broken", state="attached")
    page.wait_for_function("document.querySelectorAll('.grill button')[8].getAttribute('aria-label') === 'Step 9, top, chrome hat'")

    # No other shader is built between the first hit and its crack, because that would hold the crack back.
    page.go_back()
    page.wait_for_function("document.querySelector('#damage').value === 'The site is back together.'")
    # Firefox can't say when a shader is ready, and asking for one waits for it.
    for blind in (False, True):
        page.reload()
        page.wait_for_selector("body.ready", state="attached")
        shaders, waits = page.evaluate("""async blind => {
          Object.assign(window, { glassy: true, blind });
          const until = async test => { while (!test()) await new Promise(done => setTimeout(done)); };
          document.querySelector("#hammer").click();
          await until(() => document.querySelector(".shield"));
          document.querySelector(".shield").dispatchEvent(new PointerEvent("click", { bubbles: true, clientX: 290, clientY: 200 }));
          window.compiled = true;
          await until(() => document.querySelector("#damage").value.startsWith("Cracked"));
          return [built.size, asked.size];
        }""", blind)
        assert shaders == 2 and (waits == 2 or not blind)
        page.wait_for_function("built.size > 15")
    assert not errors, errors
    page.close()


def verify(browser):
    check_sounds(browser)
    check_metal(browser)
    check_waiting(browser)
    check_homepage(browser)
    check_lately(browser)
    check_chat(browser)
    check_letters(browser)
    check_fire(browser)
    errors = []
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
    page.goto(SITE)
    page.wait_for_selector("body.ready.playing", state="attached", timeout=5000)
    assert page.locator("header button").count() == 0
    assert page.get_by_role("heading", name="Julio Avolio").count() == 1
    page.evaluate("document.fonts.ready")
    sample(page)  # Chrome can switch renderers on the first canvas readback.
    page.wait_for_timeout(1300)
    first = sample(page)
    frames = icon_frames(page)
    page.wait_for_timeout(450)
    second = sample(page)
    assert len(frames) == 16 and all(a != b for a, b in zip(frames, icon_frames(page)))
    for key in ["letters", "leftSkull", "rightSkull"]:
        assert first[key] == second[key], key
    for key in ["stars", "fire", "leftWick", "rightWick", "leftSmoke", "rightSmoke", "frog", "crt"]:
        assert first[key] != second[key], key
    assert second["margin"] == 0, "stars over the wallpaper"

    check_scroll_paint(page)
    check_trail(page)
    check_cursor(page)
    check_previews(page)
    check_contacts(page)
    page.locator(".photo").hover()
    assert page.locator(".portrait").first.is_visible()
    page.mouse.move(14, 14)
    page.locator("main h1").click()
    page.mouse.move(14, 14)
    running = sample(page)
    page.wait_for_timeout(350)
    assert sample(page)["fire"] != running["fire"]
    page.keyboard.press("Tab")
    assert page.locator(".chat:focus-visible").count() == 1
    page.keyboard.press("Space")
    assert page.locator(".portrait").nth(1).is_visible()
    for label in PROJECTS:
        page.keyboard.press("Tab")
        assert page.locator(".intro").get_by_role("link", name=label, exact=True).evaluate("a => a.matches(':focus-visible')")
        assert page.locator(".preview:visible").count() == int(label in PROJECTS)
    page.wait_for_timeout(300)
    assert sample(page)["crt"] != running["crt"]
    page.keyboard.press("Tab")
    die = page.get_by_role("button", name="Roll a d20")
    assert die.evaluate("b => document.activeElement === b")
    page.evaluate("Math.random = () => .99")
    resting = sample(page)["die"]
    page.keyboard.press("Enter")
    page.wait_for_timeout(125)
    assert sample(page)["die"] != resting
    page.wait_for_timeout(500)
    assert sample(page)["die"] == resting
    assert "20" in page.locator(".studio").get_by_role("status").inner_text()
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_selector("body.ready:not(.playing)", state="attached", timeout=2000)
    still = sample(page)
    assert icon_frames(page) == [0] * 16
    page.wait_for_timeout(350)
    assert sample(page) == still and icon_frames(page) == [0] * 16
    faces = page.evaluate("""() => {
      const pointer = document.querySelector(".pointer");
      const move = selector => document.querySelector(selector).dispatchEvent(
        new PointerEvent("pointermove", {pointerType: "mouse", bubbles: true}));
      const originalRandom = Math.random;
      const faces = new Set();
      try {
        for (let i = 0; i < 20; i++) {
          Math.random = () => (i + .5) / 20;
          move('[data-cursor="d20"]');
          faces.add(pointer.innerHTML);
          move("body");
        }
      } finally { Math.random = originalRandom; }
      return faces.size;
    }""")
    assert faces == 20
    assert sample(page) == still

    page.locator("nav a").first.hover()
    assert sample(page)["crt"] != still["crt"]
    assert page.locator("nav .strip, nav .plane").evaluate_all(
        "els => els.every(el => getComputedStyle(el).transform === 'none')")
    page.mouse.move(10, 10)
    for label in ["GitHub", "LinkedIn", "Email me"]:
        page.keyboard.press("Tab")
        assert page.get_by_role("link", name=label, exact=True).evaluate("a => a.matches(':focus-visible')")
    page.keyboard.press("Tab")
    assert page.locator("summary").first.evaluate("s => document.activeElement === s")
    page.keyboard.press("Enter")
    assert page.locator("details").first.evaluate("d => d.open")
    page.keyboard.press("Enter")
    assert not page.locator("details").first.evaluate("d => d.open")

    for w, h in [(320, 568), (360, 800), (375, 667), (390, 844), (430, 932),
                 (768, 1024), (800, 700), (801, 700), (1024, 768), (1200, 716), (1440, 900), (1920, 1080)]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_function("document.querySelector('canvas').height === innerHeight", timeout=2500)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), w
        assert page.evaluate("""() => {
          const bounds = selector => document.querySelector(selector).getBoundingClientRect();
          const intro = bounds(".intro"), desk = bounds(".studio"), contacts = bounds("nav");
          const photo = bounds(".photo"), greeting = bounds(".bubble");
          const history = bounds("#experience"), lately = bounds("#lately"), roles = bounds(".signature");
          const links = [...document.querySelectorAll("nav a")].map(el => el.getBoundingClientRect());
          const [job, hobby, city] = [...document.querySelectorAll(".signature [data-cursor]")].map(el => el.getBoundingClientRect());
          const bio = bounds(".bio");
          const layout = innerWidth > 800
            ? intro.right < desk.left && Math.abs(intro.y + intro.height/2 - desk.y - desk.height/2) < 24
            : intro.bottom < desk.top && Math.abs(desk.x + desk.width/2 - innerWidth/2) < 1;
          return layout && photo.right < greeting.left && greeting.right <= intro.right &&
            Math.max(photo.bottom, greeting.bottom) < bio.top && greeting.top < photo.bottom &&
            Math.abs(bio.left - intro.left) < 1 && Math.max(intro.bottom, desk.bottom) < contacts.top &&
            contacts.bottom < history.top && history.bottom < lately.top && lately.bottom < roles.top &&
            Math.abs(contacts.x + contacts.width / 2 - innerWidth / 2) <= 1 &&
            links.every(link => Math.abs(link.top - links[0].top) < 1) &&
            job.right <= hobby.left+1 && hobby.right <= city.left+1 &&
            document.querySelector("canvas").height <= innerHeight;
        }"""), w
    check_history(page)
    page.close()
    phone = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True,
                             device_scale_factor=2, reduced_motion="reduce")
    phone.goto(SITE)
    phone.wait_for_selector("body.ready",state="attached")
    phone.evaluate("document.fonts.ready")
    for name in PROJECTS:
        link = phone.locator(".intro").get_by_role("link", name=name, exact=True)
        preview = link.locator(".preview")
        link.tap(timeout=3000)
        assert preview.is_visible() and phone.url == SITE
        assert preview.locator(".visit").is_visible()
        assert preview.evaluate("el => el.getAnimations({subtree:true}).length === 0")
        assert preview.evaluate("""el => {
          const r = el.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && r.top >= 0 &&
                 r.bottom <= innerHeight && (r.bottom <= document.querySelector(".bio").getBoundingClientRect().top ||
                   r.top >= document.querySelector(".intro").getBoundingClientRect().bottom);
        }""")
        phone.touchscreen.tap(6, 6)
        assert preview.is_hidden()
    phone.locator(".intro").get_by_role("link", name="RollSummary", exact=True).tap()
    phone.locator(".intro").get_by_role("link", name="Scout", exact=True).tap()
    assert phone.locator(".preview:visible").count() == 1
    assert phone.locator("#scout-note").is_visible()
    phone.touchscreen.tap(6, 6)
    assert not phone.locator(".pointer").is_visible()
    assert not phone.locator(".trail > i").count()
    greeting = phone.locator("#chat-message").inner_text()
    phone.locator(".photo").tap()
    assert phone.locator(".portrait").nth(1).is_visible()
    assert phone.locator("#chat-message").inner_text() != greeting
    assert not phone.locator(".chat.typing").count()
    phone.evaluate("Math.random = () => 0")
    phone.get_by_role("button", name="Roll a d20").tap(timeout=3000)
    assert phone.locator(".studio").get_by_role("status").inner_text() == "You rolled 1 on a d20."
    check_history(phone, touch=True)
    assert icon_frames(phone) == [0] * 15  # The second heading GIF is hidden on phones.
    phone.emulate_media(reduced_motion="no-preference")
    phone.wait_for_selector("body.playing", state="attached")
    phone.locator("main h1").tap()
    assert phone.locator("body.playing").count() == 1
    phone.wait_for_timeout(240)
    assert all(icon_frames(phone))
    link = phone.locator(".intro").get_by_role("link", name="RollSummary", exact=True)
    destination = link.get_attribute("href")
    phone.route("https://**", lambda route: route.fulfill(body="Destination"))
    link.tap()
    assert phone.url == SITE
    link.locator(".visit").tap(timeout=2500)
    phone.wait_for_url(destination + "/", timeout=2500)
    phone.close()
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as pw:
        verify(pw.chromium.launch(channel="chrome"))
        print("Hero motion, keyboard, touch and responsive layouts passed.")
