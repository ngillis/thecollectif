"""Builds index.html with the logo artwork inlined so it takes the page's colour."""
from pathlib import Path

root = Path(__file__).parent
lockup = (root / "assets/lockup.svg").read_text()
symbol = (root / "assets/symbol.svg").read_text()
wordmark = (root / "assets/wordmark.svg").read_text()
strip = lambda v: v.replace(' role="img" aria-label="The Collectif"', ' aria-hidden="true" focusable="false"')
lockup, symbol, wordmark = strip(lockup), strip(symbol), strip(wordmark)

html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>The Collectif — Creative development studio</title>
  <meta name="description" content="The Collectif is a creative development studio in Stockholm and Los Angeles.">
  <meta property="og:title" content="The Collectif">
  <meta property="og:description" content="Creative development studio. Stockholm, Los Angeles.">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://thecollectif.com/">
  <meta name="theme-color" content="#0b0b0a">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="preload" href="fonts/Plain-Regular.woff" as="font" type="font/woff" crossorigin>
  <link rel="stylesheet" href="css/site.css">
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

    <p class="tagline">Creative development studio</p>

    <p class="cities">
      <span>Stockholm</span>
      <span class="rule" aria-hidden="true"></span>
      <span>Los Angeles</span>
    </p>
  </main>

  <a class="contact-link" href="#contact" data-contact>Contact</a>

  <div class="grain" aria-hidden="true"></div>

  <script src="js/contact.js"></script>
</body>
</html>
"""
(root / "index.html").write_text(html)
print("index.html written", len(html))
