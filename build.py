"""Builds index.html with the logo artwork inlined so it takes the page's colour."""
from pathlib import Path

root = Path(__file__).parent
lockup = (root / "assets/lockup.svg").read_text()
symbol = (root / "assets/symbol.svg").read_text()
wordmark = (root / "assets/wordmark.svg").read_text()
strip = lambda v: v.replace(' role="img" aria-label="The Collectif"', ' aria-hidden="true" focusable="false"')
lockup, symbol, wordmark = strip(lockup), strip(symbol), strip(wordmark)

import hashlib
# Version tags on CSS and JS, so browsers fetch a file again whenever it changes.
def v(path):
    return hashlib.sha256((root / path).read_bytes()).hexdigest()[:8]

html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>The Collectif — Creative development</title>
  <meta name="description" content="The Collectif works in creative development, in Stockholm and Los Angeles.">
  <meta property="og:title" content="The Collectif">
  <meta property="og:description" content="Creative development. Stockholm, Los Angeles.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://thecollectif.com/">
  <meta name="theme-color" content="#0b0b0a">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="preload" href="fonts/Plain-Regular.woff" as="font" type="font/woff" crossorigin>
  <link rel="stylesheet" href="css/site.css?v={v('css/site.css')}">
</head>
<body>
  <main class="stage">
    <h1 class="mark">
      <span class="visually-hidden">The Collectif</span>
      <span class="lockup" aria-hidden="true">{lockup}</span>
      <span class="stacked" aria-hidden="true">
        <span class="stacked-symbol">{symbol}</span>
        <span class="stacked-wordmark">{wordmark}</span>
      </span>
    </h1>

    <p class="tagline">Creative development</p>

    <p class="cities">
      <span>Stockholm</span>
      <span class="rule" aria-hidden="true"></span>
      <span>Los Angeles</span>
    </p>
  </main>

  <a class="contact-link" href="#contact" data-contact>Contact</a>
  <a class="login-link" href="portal/" data-login>Client login</a>

  <div class="grain" aria-hidden="true"></div>

  <script src="js/contact.js?v={v('js/contact.js')}"></script>
  <script src="js/vault.js?v={v('js/vault.js')}"></script>
  <script src="js/login.js?v={v('js/login.js')}"></script>
</body>
</html>
"""
(root / "index.html").write_text(html)
print("index.html written", len(html))

# The client pages: an empty shell. Everything on them is decrypted in the
# browser after login (see js/vault.js and tools/vault.py).
def portal_shell(up, css, js, nav, title):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>{title}</title>
  <meta name="theme-color" content="#0b0b0a">
  <link rel="icon" href="{up}favicon.svg" type="image/svg+xml">
  <link rel="preload" href="{up}fonts/Plain-Regular.woff" as="font" type="font/woff" crossorigin>
  <link rel="stylesheet" href="{up}css/site.css?v={v('css/site.css')}">
  <link rel="stylesheet" href="{up}{css}?v={v(css)}">
</head>
<body class="portal">
  <header class="p-head">
    <div class="p-head-in">
      <a class="p-mark" href="{'#' if up == '../' else up + 'portal/'}" aria-label="The Collectif, client area">{symbol}</a>
      <nav class="p-nav" aria-label="Sections" hidden>{nav}</nav>
      <div class="p-user" hidden>
        <span class="p-who"></span>
        <a class="p-link" href="#contact" data-contact>Contact</a>
        <button type="button" class="p-logout">Log out</button>
      </div>
    </div>
  </header>

  <main id="portal" class="p-main" aria-live="polite">
    <p class="p-loading">Opening…</p>
  </main>

  <div class="grain" aria-hidden="true"></div>
  <div id="ov-root"></div>

  <script src="{up}js/contact.js?v={v('js/contact.js')}"></script>
  <script src="{up}js/vault.js?v={v('js/vault.js')}"></script>
  <script src="{up}{js}?v={v(js)}"></script>
</body>
</html>
"""

(root / "portal").mkdir(exist_ok=True)
portal = portal_shell("../", "css/portal.css", "js/portal.js", "", "The Collectif — Client area")
(root / "portal" / "index.html").write_text(portal)
print("portal/index.html written", len(portal))

# Draft 1 of the client area (one long page), kept as a backup.
draft_nav = """
        <a href="#services">Services</a>
        <a href="#pricing">Pricing</a>
        <a href="#terms">Terms</a>
        <a href="#work">Work</a>
      """
(root / "portal" / "draft-1").mkdir(exist_ok=True)
(root / "portal" / "draft-1" / "index.html").write_text(
    portal_shell("../../", "css/portal-draft-1.css", "js/portal-draft-1.js", draft_nav, "The Collectif — Client area (draft 1)"))
print("portal/draft-1/index.html written")
