#!/usr/bin/env python3
"""Draws the animated SVGs on the JTL Growth and Jamz Jamorol GitHub profiles. Stdlib only, no network for `static`.

  python3 .github/profile/build.py static [--out .github/profile]   header, keys, toolkit, personal header
                   [--case upper]                                   the capital-letter version (default: lowercase)
  python3 .github/profile/build.py org                              org/README.md, for the .github repo of an organization
  python3 .github/profile/build.py stats  --out dist                 the log card (nightly, needs GH_TOKEN)

Every image comes in a dark and a light variant; the README picks one with
<picture> and prefers-color-scheme. Animation is CSS inside the SVG, so it runs
in an <img> with no script. prefers-reduced-motion jumps to the final frame.
An <img> cannot load a web font, so the headers and keys draw their words as
outlines from glyphs.json (TeX Gyre Heros Bold, a free Helvetica; see glyphs.py).
The nightly log card keeps system fonts.
"""
import argparse
import datetime as dt
import functools
import json
import os
import pathlib
import re
import urllib.request
from xml.sax.saxutils import escape

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ORG = "jtlgrowth"  # the organization that holds the repos
PERSON = "jamzjamorol"  # the founder: only a person has a contribution graph
TYPE_SIZE, TYPE_TRACK, TYPE_START = 52, -0.045, 3.6

THEMES = {
    "dark": dict(bg="#101010", ink="#E2E2E2", mark="#FCFCFC", mute="#8A8A8A", faint="#333333",
                 line="#2A2A2A", face="#1C1C1C", edge="#3A3A3A", base="#000000", glow=0.30, sweep=0.95),
    "light": dict(bg="#E2E2E2", ink="#121212", mark="#121212", mute="#5E5E5E", faint="#BDBDBD",
                  line="#C8C8C8", face="#FCFCFC", edge="#121212", base="#121212", glow=0.07, sweep=0.22),
}
SANS = "'Archivo',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
MONO = "'Space Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"
REDUCED = ("@media (prefers-reduced-motion:reduce){*{animation-duration:1ms!important;"
           "animation-delay:0s!important;animation-iteration-count:1!important}}")

# The homepage boot mark (index.html #boot .bt-mark), same paths and stroke.
MARK_BOX = (288, 703, 1315, 626)
MARK_PATHS = [  # (d, draw start s, draw end s)
    ("M846 706V1122A134.5 134.5 0 0 1 711.5 1256.5H494A134.5 134.5 0 0 1 359.5 1122", 0.15, 1.05),
    ("M1195 706V1122A134.5 134.5 0 0 0 1329.5 1256.5H1602", 0.35, 1.25),
    ("M624 774H1267", 0.85, 1.40),
]
# What we build. Glyphs are Lucide (ISC): smartphone, app-window, workflow.
BUILDS = [
    ("APPS", '<rect width="14" height="20" x="5" y="2" rx="2" ry="2" pathLength="1"/><path d="M12 18h.01" pathLength="1"/>'),
    ("WEBSITES", '<rect x="2" y="4" width="20" height="16" rx="2" pathLength="1"/><path d="M10 4v4" pathLength="1"/>'
                 '<path d="M2 8h20" pathLength="1"/><path d="M6 4v4" pathLength="1"/>'),
    ("SYSTEMS", '<rect width="8" height="8" x="3" y="3" rx="2" pathLength="1"/><path d="M7 11v4a2 2 0 0 0 2 2h4" pathLength="1"/>'
                '<rect width="8" height="8" x="13" y="13" rx="2" pathLength="1"/>'),
]

# The words of jtlgrowth.com, cut short enough to read on a phone.
TYPED = [
    "We build apps, websites and systems.",
    "They grow your business.",
    "Growth, engineered.",
    "You name the outcome. We quote the build.",
]

KEYS = [  # file stem, legend; the README wraps each in its link
    ("key-site", "JTLGROWTH.COM"),
    ("key-book", "BOOK A CALL"),
    ("key-email", "HELLO@JTLGROWTH.COM"),
    ("key-linkedin", "LINKEDIN"),
    ("key-founder", "MEET THE FOUNDER"),
]
TOOLKIT = [["CLAUDE", "GPT-5", "N8N", "GOHIGHLEVEL"], ["SUPABASE", "FASTAPI", "PLAYWRIGHT"]]

ARROW = "M7 17 17 7M7 7h10v10"  # lucide arrow-up-right, 24 grid


def svg(w, h, label, style, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" '
            f'role="img" aria-label="{escape(label)}"><title>{escape(label)}</title>'
            f"<style>{style}{REDUCED}</style>{body}</svg>\n")


@functools.lru_cache(maxsize=None)
def face():
    return json.loads((HERE / "glyphs.json").read_text())


class Type:
    """Words as outlines for one SVG: every letter is drawn once in <defs> and reused."""

    def __init__(self, case="lower"):
        self.case, self.used = case, set()

    def cased(self, text):
        return text.upper() if self.case == "upper" else text.lower()

    def layout(self, text, size, track):
        """x of every letter, plus the run's width as the last item. `track` is in em;
        capitals get a little more air than lowercase."""
        f = face()
        track += 0.02 if self.case == "upper" else 0
        s, x, xs = size / f["upm"], 0.0, []
        for i, ch in enumerate(text):
            xs.append(x)
            x += (f["glyphs"][ch][0] + f["kern"].get(text[i:i + 2], 0)) * s + track * size
        return xs + [x - track * size if text else 0.0]

    def width(self, text, size, track):
        return self.layout(text, size, track)[-1]

    def letter(self, ch, x, y, size, attrs=""):
        if ch == " ":
            return ""
        self.used.add(ch)
        s = size / face()["upm"]
        return f'<use href="#c{ord(ch)}" transform="translate({x:.2f} {y:.2f}) scale({s:.5f} {-s:.5f})"{attrs}/>'

    def run(self, text, x, y, size, track, fill, attrs="", anchor="start"):
        xs = self.layout(text, size, track)
        x -= {"start": 0, "middle": xs[-1] / 2, "end": xs[-1]}[anchor]
        return (f'<g fill="{fill}"{attrs}>'
                + "".join(self.letter(ch, x + cx, y, size) for ch, cx in zip(text, xs)) + "</g>")

    def defs(self):
        g = face()["glyphs"]
        return "<defs>" + "".join(f'<path id="c{ord(c)}" d="{g[c][1]}"/>' for c in sorted(self.used)) + "</defs>"


def pct(t, total):
    return f"{max(0.0, min(100.0, t / total * 100)):.3f}%"


# ---------------------------------------------------------------- header

def header(th, case="lower"):
    W, H = 1280, 440
    c, t = THEMES[th], Type(case)
    css = [
        ".hud{opacity:0;animation:in .6s ease .1s forwards}",
        # an <img> SVG sees its own drawn width: on a phone the corner words grow
        ".big{display:none}@media (max-width:600px){.small{display:none}.big{display:inline}}",
        "@keyframes in{to{opacity:1}}",
        "@keyframes draw{to{stroke-dashoffset:0}}",
        "@keyframes blink{50%{opacity:0}}",
    ]
    b = [f'<rect width="{W}" height="{H}" fill="{c["bg"]}"/>', '<g class="hud">']
    for cls, size in (("small", 30), ("big", 44)):
        b.append(f'<g class="{cls}">'
                 + t.run(t.cased("JTL Growth"), 48, 64, size, -0.03, c["mute"])
                 + t.run(t.cased("Growth, engineered."), W - 48, 64, size, -0.03, c["mute"], anchor="end")
                 + "</g>")
    b.append("</g>")

    # the mark draws in
    mx, my, mw, mh = MARK_BOX
    s = 270 / mw
    tx, ty = W / 2 - (mx + mw / 2) * s, 150 - (my + mh / 2) * s
    b.append(f'<g transform="translate({tx:.2f} {ty:.2f}) scale({s:.5f})" fill="none" '
             f'stroke="{c["mark"]}" stroke-width="141.5" stroke-linecap="butt">')
    for d, t0, t1 in MARK_PATHS:
        b.append(f'<path d="{d}" pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" '
                 f'style="animation:draw {t1 - t0:.2f}s cubic-bezier(.65,0,.35,1) {t0:.2f}s forwards"/>')
    b.append("</g>")

    # apps, websites, systems: each glyph draws itself, its name follows, a rule runs under it
    icon, pad, gap, y, size, track = 56, 16, 80, 280, 52, -0.06
    names = [t.cased(name) for name, _ in BUILDS]
    widths = [icon + pad + t.width(name, size, track) for name in names]
    x = W / 2 - (sum(widths) + gap * (len(BUILDS) - 1)) / 2
    base = y - 6 + size * (0.36 if case == "upper" else 0.28)  # optically centred on the glyph
    for i, ((_, shapes), name, w) in enumerate(zip(BUILDS, names, widths)):
        at = 1.45 + i * 0.6
        drawn = re.sub(r'pathLength="1"', f'pathLength="1" stroke-dasharray="1 2" stroke-dashoffset="1.1" '
                       f'style="animation:draw .7s cubic-bezier(.65,0,.35,1) {at:.2f}s forwards"', shapes)
        b.append(f'<g transform="translate({x:.1f} {y - icon / 2 - 6}) scale({icon / 24:.4f})" fill="none" '
                 f'stroke="{c["mark"]}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{drawn}</g>')
        b.append(t.run(name, x + icon + pad, base, size, track, c["mark"],
                       f' opacity="0" style="animation:in .5s ease {at + 0.45:.2f}s forwards"'))
        b.append(f'<line x1="{x:.1f}" x2="{x + w:.1f}" y1="{y + 34}" y2="{y + 34}" stroke="{c["edge"]}" stroke-width="2" '
                 f'pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" style="animation:draw .6s ease {at + 0.3:.2f}s forwards"/>')
        x += w + gap

    b.append(f'<line x1="48" x2="{W - 48}" y1="348" y2="348" stroke="{c["line"]}" stroke-width="1"/>')
    b.append(typed_lines(t, c, W, base_y=410, start=TYPE_START, css=css))
    # reduced motion: the loop is frozen off, so the first line stands still instead
    css.append(".still{opacity:0}@media (prefers-reduced-motion:reduce){.still{opacity:1}}")
    b.append(t.run(TYPED[0], W / 2, 410, TYPE_SIZE, TYPE_TRACK, c["mark"], ' class="still"', anchor="middle"))
    label = ("JTL Growth. The JTL mark draws in, then apps, websites and systems draw in one by one, "
             "and a line types: " + " ".join(TYPED))
    return svg(W, H, label, "".join(css), t.defs() + "".join(b))


def typed_lines(t, c, W, base_y, start, css):
    """Terminal line under the header: each sentence types, holds, deletes; the cycle loops.
    Letters have their own widths, so each letter and each cursor stop is its own keyframe."""
    size = TYPE_SIZE
    per_char, hold, per_del, gap = 0.045, 1.9, 0.018, 0.35
    total = sum(len(line) * (per_char + per_del) + hold + gap for line in TYPED)
    prompt_w = t.width("> ", size, 0)
    out, at = [], 0.0
    for k, line in enumerate(TYPED):
        n, xs = len(line), t.layout(line, size, TYPE_TRACK)
        x = W / 2 - (xs[-1] + prompt_w) / 2 + prompt_w
        p0, p2 = at, at + n * per_char + hold
        p3 = p2 + n * per_del
        eps = 0.02
        pre = f"{pct(p0 - eps, total)}{{opacity:0}}" if p0 > eps else ""
        css.append(
            f"@keyframes g{k}{{0%{{opacity:0}}{pre}{pct(p0, total)}{{opacity:1}}"
            f"{pct(p3, total)}{{opacity:1}}{pct(p3 + eps, total)}{{opacity:0}}100%{{opacity:0}}}}")
        stops = [(p0 + j * per_char, xs[j]) for j in range(n + 1)] + [(p2 + j * per_del, xs[n - j]) for j in range(1, n + 1)]
        css.append(f"@keyframes m{k}{{0%{{transform:translateX(0)}}"
                   + "".join(f"{pct(when, total)}{{transform:translateX({cx:.1f}px)}}" for when, cx in stops)
                   + "100%{transform:translateX(0)}}")
        anim = f"{total:.3f}s linear {start:.3f}s infinite"
        step = f"{total:.3f}s step-end {start:.3f}s infinite"
        letters = []
        for i, ch in enumerate(line):
            if ch == " ":
                continue
            on, off = p0 + (i + 1) * per_char, p2 + (n - i) * per_del
            css.append(f"@keyframes l{k}-{i}{{0%{{opacity:0}}{pct(on, total)}{{opacity:1}}"
                       f"{pct(off, total)}{{opacity:0}}100%{{opacity:0}}}}")
            letters.append(t.letter(ch, x + xs[i], base_y, size, f' opacity="0" style="animation:l{k}-{i} {step}"'))
        out.append(
            f'<g fill="{c["mark"]}">{"".join(letters)}</g>'
            f'<g opacity="0" style="animation:g{k} {anim}">'
            + t.run(">", x - prompt_w, base_y, size, 0, c["mute"])
            + f'<g style="animation:m{k} {step}"><rect x="{x + 5:.1f}" y="{base_y - 39}" width="12" height="49" fill="{c["ink"]}" '
              f'style="animation:blink 1.06s steps(1) infinite"/></g></g>')
        at = p3 + gap
    return "".join(out)


def personal_header(th, case="lower"):
    """The founder's own profile: the name types once and stays. Black and white, no logo."""
    W, H = 1280, 240
    c, t = THEMES[th], Type(case)
    name = t.cased("Jamz Jamorol")
    size = 144 if case == "upper" else 176
    track = -0.075
    xs, n = t.layout(name, size, track), len(name)
    w = xs[-1]
    x, y = (W - w) / 2, 154 if case == "upper" else 152
    per_char, start = 0.11, 0.4
    dur = n * per_char
    stops = "".join(f"{pct(j * per_char, dur)}{{transform:translateX({cx:.1f}px)}}" for j, cx in enumerate(xs))
    css = [f"@keyframes ride{{{stops}}}", "@keyframes on{from{opacity:0}}", "@keyframes blink{50%{opacity:0}}",
           "@keyframes draw{to{stroke-dashoffset:0}}"]
    letters = "".join(
        t.letter(ch, x + xs[i], y, size, f' style="animation:on .01s step-end {start + (i + 1) * per_char:.2f}s backwards"')
        for i, ch in enumerate(name))
    top, height = (y - 108, 112) if case == "upper" else (y - 130, 148)
    b = (f'<rect width="{W}" height="{H}" fill="{c["bg"]}"/>'
         f'<g fill="{c["mark"]}">{letters}</g>'
         # the cursor steps along the name, one letter's width at a time
         f'<g style="transform:translateX({w:.1f}px);animation:ride {dur:.2f}s step-end {start}s backwards">'
         f'<rect x="{x + 10:.1f}" y="{top}" width="14" height="{height}" fill="{c["ink"]}" '
         f'style="animation:blink 1.06s steps(1) infinite"/></g>'
         f'<line x1="{x:.1f}" x2="{x + w:.1f}" y1="206" y2="206" stroke="{c["edge"]}" stroke-width="3" pathLength="1" '
         f'stroke-dasharray="1 1" stroke-dashoffset="1" style="animation:draw .8s ease {start + dur + 0.2:.2f}s forwards"/>')
    return svg(W, H, "Jamz Jamorol", "".join(css), t.defs() + b)


# ---------------------------------------------------------------- keycaps

def keycap(t, x, y, w, h, legend, c, size, track, arrow=False, press=None):
    """One key: a base slab and a face that sits 5px above it. `press` = CSS animation for the face."""
    tw = t.width(legend, size, track)
    face_style = f' style="animation:{press}"' if press else ""
    aw = 18 if arrow else 0
    lx = x + (w - tw - (aw + 10 if arrow else 0)) / 2
    baseline = y + (h - 6) / 2 + size * (0.36 if t.case == "upper" else 0.31)
    parts = [f'<rect x="{x + 1}" y="{y + 6}" width="{w - 2}" height="{h - 6}" rx="7" fill="{c["base"]}"/>',
             f'<g{face_style}><rect x="{x + 0.75}" y="{y + 0.75}" width="{w - 1.5}" height="{h - 7.5}" rx="7" '
             f'fill="{c["face"]}" stroke="{c["edge"]}" stroke-width="1.5"/>',
             t.run(legend, lx, baseline, size, track, c["mark"])]
    if arrow:
        ax, ay = lx + tw + 10, y + (h - 6) / 2 - aw / 2
        parts.append(f'<path d="{ARROW}" transform="translate({ax:.1f} {ay:.1f}) scale({aw / 24:.4f})" fill="none" '
                     f'stroke="{c["ink"]}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')
    parts.append("</g>")
    return "".join(parts)


def key_file(th, legend, idx, case="lower"):
    c, t = THEMES[th], Type(case)
    size, track, text = 23, -0.02, t.cased(legend)
    w = round(t.width(text, size, track) + 28 + 56)
    h = 62
    css = ("@keyframes press{0%,100%{transform:translateY(0)}40%{transform:translateY(4px)}}")
    face_press = f"press .34s ease {0.35 + idx * 0.16:.2f}s 1"
    body = keycap(t, 0, 0, w, h, text, c, size, track, arrow=True, press=face_press)
    return svg(w, h, legend.lower().capitalize(), css, t.defs() + body)


def toolkit(th, case="lower"):
    c, t = THEMES[th], Type(case)
    size, track, h, gap, W = 27, -0.03, 62, 14, 760  # narrow canvas: the letters stay legible on a phone
    css = ["@keyframes wave{0%,100%{transform:translateY(0)}2.5%{transform:translateY(4px)}5%{transform:translateY(0)}}"]
    body, k = [], 0
    for r, row in enumerate(TOOLKIT):
        texts = [t.cased(name) for name in row]
        widths = [round(t.width(text, size, track) + 48) for text in texts]
        x = (W - (sum(widths) + gap * (len(row) - 1))) / 2
        for text, w in zip(texts, widths):
            press = f"wave 8s ease {0.6 + k * 0.12:.2f}s infinite"
            body.append(keycap(t, round(x), r * (h + gap), w, h, text, c, size, track, press=press))
            x += w + gap
            k += 1
    H = len(TOOLKIT) * h + (len(TOOLKIT) - 1) * gap
    label = "Toolkit: " + ", ".join(name.title() for row in TOOLKIT for name in row)
    return svg(W, H, label, "".join(css), t.defs() + "".join(body))


# ---------------------------------------------------------------- the log (nightly)

def fetch_calendar(token):
    q = ('{user(login:"%s"){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}'
         'organization(login:"%s"){repositories(privacy:PUBLIC,isFork:false){totalCount}}}') % (PERSON, ORG)
    req = urllib.request.Request("https://api.github.com/graphql", data=json.dumps({"query": q}).encode(),
                                 headers={"Authorization": f"bearer {token}", "User-Agent": "jtlgrowth-profile"})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.load(r)
    if "errors" in data:
        raise SystemExit(f"graphql: {data['errors']}")
    cal = data["data"]["user"]["contributionsCollection"]["contributionCalendar"]
    days = [d["contributionCount"] for w in cal["weeks"] for d in w["contributionDays"]]
    return dict(total=cal["totalContributions"], days=days, repos=data["data"]["organization"]["repositories"]["totalCount"])


def streaks(days):
    """Current streak counts through yesterday when today has nothing yet; longest is within the window."""
    seq = days[:-1] if days and days[-1] == 0 else days
    cur = 0
    for n in reversed(seq):
        if not n:
            break
        cur += 1
    best = run = 0
    for n in days:
        run = run + 1 if n else 0
        best = max(best, run)
    return cur, best


def log_card(th, stats, today):
    c = THEMES[th]
    W, H = 900, 176
    cur, best = streaks(stats["days"])
    tiles = [(f"{stats['total']:,}", "CONTRIBUTIONS"), (str(cur), "DAY STREAK"),
             (str(best), "LONGEST STREAK"), (str(stats["repos"]), "PUBLIC REPOS")]
    css = ["@keyframes up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}"]
    gap = 14
    tw = (W - gap * 3) / 4
    body = []
    for i, (num, lab) in enumerate(tiles):
        x = i * (tw + gap)
        body.append(f'<g style="opacity:0;animation:up .5s cubic-bezier(.2,.7,.2,1) {0.15 + i * 0.12:.2f}s forwards">'
                    f'<rect x="{x + 0.75:.1f}" y="0.75" width="{tw - 1.5:.1f}" height="138" fill="{c["bg"]}" stroke="{c["line"]}" stroke-width="1.5"/>'
                    f'<text x="{x + 22:.1f}" y="76" style="font:700 46px/1 {SANS};letter-spacing:-1px;fill:{c["ink"]}">{escape(num)}</text>'
                    f'<text x="{x + 22:.1f}" y="112" style="font:400 13px/1 {MONO};letter-spacing:1.6px;fill:{c["mute"]}">{lab}</text></g>')
    body.append(f'<text x="0" y="168" style="font:400 12px/1 {MONO};letter-spacing:1.4px;fill:{c["mute"]}">'
                f'PAST 12 MONTHS · REFRESHED {today} BY .github/workflows/profile.yml</text>')
    label = (f"The log: {stats['total']:,} contributions in the last 12 months, a {cur}-day streak, "
             f"longest streak {best} days, {stats['repos']} public repos. Refreshed {today}.")
    return svg(W, H, label, "".join(css), "".join(body))


# ---------------------------------------------------------------- organization

def org_readme(readme):
    """An organization has no contribution graph, so its profile drops the log block. Its README
    lives in another repo (.github/profile/), so image paths become absolute."""
    out, n = re.subn(r"<!-- user-only -->.*?<!-- /user-only -->\n*", "", readme, flags=re.S)
    if not n:
        raise SystemExit("README has no user-only block: check the markers")
    raw = f"https://raw.githubusercontent.com/{ORG}/{ORG}/main/"
    return re.sub(r'(src|srcset)=".github/', rf'\1="{raw}.github/', out)


# ---------------------------------------------------------------- cli

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("what", choices=["static", "stats", "org"])
    ap.add_argument("--out", default=str(HERE))
    ap.add_argument("--case", choices=["lower", "upper"], default="lower")
    a = ap.parse_args()
    if a.what == "org":
        dest = HERE / "org" / "README.md"
        dest.parent.mkdir(exist_ok=True)
        dest.write_text(org_readme((ROOT / "README.md").read_text()))
        print(f"wrote {dest}")
        return
    out = pathlib.Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    written = []

    def put(name, text):
        (out / name).write_text(text)
        written.append(name)

    if a.what == "static":
        for th in THEMES:
            put(f"header-{th}.svg", header(th, a.case))
            put(f"toolkit-{th}.svg", toolkit(th, a.case))
            for i, (stem, legend) in enumerate(KEYS):
                put(f"{stem}-{th}.svg", key_file(th, legend, i % 4, a.case))
            (out / "personal").mkdir(exist_ok=True)
            put(f"personal/header-{th}.svg", personal_header(th, a.case))
    else:
        token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
        if not token:
            raise SystemExit("stats needs GH_TOKEN")
        stats = fetch_calendar(token)
        today = dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).strftime("%Y-%m-%d")
        for th in THEMES:
            put(f"log-{th}.svg", log_card(th, stats, today))
    print(f"wrote {len(written)} files to {out}: {', '.join(written)}")


if __name__ == "__main__":
    main()
