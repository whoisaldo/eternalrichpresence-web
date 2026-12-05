# Sources of third-party assets

Everything here was fetched or made once, on 2026-12-04, and is committed so a
render makes no network requests.

## From the owner's Discord profile

Cropped from a screenshot of his own profile (display name "noenemies",
username "whoisaldoexe"), 642 × 1662 px, supplied by him for this video.

- `avatar-noenemies.png`: the round avatar. A 154 × 154 px square centred on
  the picture circle at (128, 228), inside its 80 px radius so the dark ring
  is outside it. The status badge that overlaps its lower right was painted
  out from the surrounding pixels (the card's own status dot covers that
  corner anyway). Upscaled to 432 × 432 with Lanczos. The card shows it as a
  circle.
- `banner-noenemies.jpg`: the banner. The clean full-width strip
  (x 24–616, y 38–134) above the avatar and the "Shower thought?" bubble,
  upscaled to 1440 × 234 with Lanczos. Same aspect ratio as the crop; the card
  shows it with `object-fit: cover`.

## Covers, from the iTunes Search API

`https://itunes.apple.com/search?term=<title+artist>&entity=song&limit=5`,
taking the matching track's `artworkUrl100` and requesting `600x600bb`.

- `cover-party-with-the-boys.jpg`: "Party With The Boys", Don Toliver,
  from "Party With The Boys - Single", trackId 6834171328,
  `trackTimeMillis` 155493 (02:35).
  https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/85/64/bd/8564bd8e-91f4-e197-ea6b-277d3e942215/075679549990.jpg/600x600bb.jpg
- `cover-no-idea.jpg`: "No Idea", Don Toliver, from "Heaven Or Hell",
  trackId 1502319171, `trackTimeMillis` 154424 (02:34).
  https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/a5/c2/a5/a5c2a541-9f56-7c98-eb01-3c3198267851/075679823908.jpg/600x600bb.jpg
  ("CENTERSTAGE" by Don Toliver, the first choice, is not in the catalogue.)

## Discord logos

From Discord's brand page, https://discord.com/branding, unmodified. They are
shown through `<img>`, so each SVG renders exactly as published.

- `Discord-Symbol-Blurple.svg`: the symbol, blurple. From
  https://cdn.discordapp.com/assets/content/a736b95923ddbc155e828651c92471292e40727655d770a06cec89c48ba0b41f.zip
  (`Discord_Symbol_Color/Discord-Symbol-Blurple.svg`).
- `Discord-Logo-White.svg`: the full logo with the wordmark, white. From
  https://cdn.discordapp.com/assets/content/061dbac3ba20669ec7e5cce279692835f4077ab26174b9cd73fea32fa7c70a6d.zip
  (`DIscord_Logo_White/Discord-Logo-White.svg`).

## Fonts

`fonts/`: Geist and Geist Mono from the `geist` npm package (1.9.2), SIL Open
Font License (`fonts/OFL.txt`).
