#!/usr/bin/env python3
"""Check the English site: store buttons, links, structured data, sitemap and the pages that forward old language links."""
import html, json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STORES = {"ios": "https://apps.apple.com/app/id6761775005", "android": "https://play.google.com/store/apps/details?id=com.sjgoodapps.glpzy"}
problems = []
tracked = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "*.html"], cwd=ROOT, capture_output=True, text=True).stdout.split("\n")
files = [f for f in tracked if f and (ROOT / f).exists()]
FORWARD = 'http-equiv="refresh"'

def resolve(page: str, link: str):
    path = link.split("#")[0].split("?")[0]
    if not path:
        return ROOT / page
    base = ROOT if path.startswith("/") else (ROOT / page).parent
    found = (base / path.lstrip("/")).resolve()
    return found / "index.html" if found.is_dir() else found

pages, forwards = [], 0
texts = {f: (ROOT / f).read_text(encoding="utf-8") for f in files}
for f, s in texts.items():
    if FORWARD in s:
        forwards += 1
        target = re.search(r"content=\"0;url=([^\"]+)\"", s)[1]
        goal = resolve(f, target)
        if not goal.is_file() or FORWARD in goal.read_text(encoding="utf-8"):
            problems.append(f"{f}: forwards to a missing or forwarding page {target}")
    else:
        pages.append(f)
for f in pages:
    s = texts[f]
    for place in ("header", "footer"):
        block = re.search(rf'data-store-links="{place}">(.*?)</div>', s, re.S)
        if not block or any(html.unescape(block[1]).count(url) != 1 for url in STORES.values()):
            problems.append(f"{f}: {place} needs one App Store and one Google Play button")
    if s.count(STORES["ios"] + "?ct=") != s.count('data-store="android"'):
        problems.append(f"{f}: an App Store button has no Google Play button beside it")
    for left in ("hreflang", "language-picker", "data-i18n", "languages.html", "@@"):
        if left in s:
            problems.append(f"{f}: still contains {left}")
    for block in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', s, re.S):
        try:
            json.loads(block)
        except ValueError as error:
            problems.append(f"{f}: structured data {error}")
    ids = set(re.findall(r'\bid="([^"]+)"', s))
    for link in re.findall(r'(?:href|src)="([^"]+)"', s):
        link = html.unescape(link)
        if re.match(r"(https?:|mailto:|data:|tel:)", link):
            continue
        if link.startswith("#") and link[1:] and link[1:] not in ids:
            problems.append(f"{f}: no section {link}")
        goal = resolve(f, link)
        if not goal.is_file():
            problems.append(f"{f}: broken link {link}")
        elif goal.suffix == ".html" and FORWARD in goal.read_text(encoding="utf-8"):
            problems.append(f"{f}: links to a forwarding page {link}")
listed = re.findall(r"<loc>https://oneglp\.app(/[^<]*)</loc>", (ROOT / "sitemap.xml").read_text())
wanted = {"/" + (f[:-10] if f.endswith("index.html") else f) for f in pages}
if set(listed) != wanted or len(listed) != len(set(listed)):
    problems.append(f"sitemap differs: {sorted(set(listed) ^ wanted)}")
print(f"{len(pages)} pages, {forwards} forwarding pages, {len(listed)} in the sitemap")
print("\n".join(problems) or "OK")
sys.exit(bool(problems))
