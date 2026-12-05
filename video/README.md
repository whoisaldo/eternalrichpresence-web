# Showcase video

The 22-second loop on the site, under the hero: the owner's Discord profile
card showing a song from Apple Music, the song changing to one from Spotify, and
a friend clicking Join so the song starts on their own Spotify. It is a [HyperFrames](https://hyperframes.heygen.com) composition:
one HTML file, `index.html`, animated with GSAP and rendered frame by frame in
headless Chrome.

1920 × 1080, 30 fps, 22.0 s, no audio. The profile (avatar, banner, names) is
the owner's own; the songs are real Don Toliver tracks with their real covers and
lengths; the friend, "mira", is invented.

## What is here

- `index.html`: the composition (layout, the logo and the cards as inline SVG
  and HTML, and the timeline).
- `assets/`: the avatar and banner, the two covers, and Discord's logos.
  `assets/SOURCES.md` says where each came from.
- `assets/fonts/`: Geist and Geist Mono, from the `geist` package, under the
  SIL Open Font License (`OFL.txt`).
- `vendor/`: GSAP 3.15.0 and its CustomEase plugin, so a render makes no
  network requests.
- `scripts/encode.sh`: encodes the site files from the rendered frames.

## Render

Needs Node 22 or newer and FFmpeg (`/opt/homebrew/bin/ffmpeg` by default, or set
`FFMPEG`). From this folder:

```sh
npm install
export HYPERFRAMES_NO_TELEMETRY=1

npx hyperframes check                                         # lint, layout, contrast
npx hyperframes render --format png-sequence --output renders/frames
sh scripts/encode.sh renders/frames
```

`encode.sh` writes three files to `../public/media/`:

- `showcase.mp4`: H.264, yuv420p, `+faststart`, no audio
- `showcase.webm`: VP9, two-pass, no audio
- `showcase-poster.png`: the frame at 5.0 s

The first and last frames are the same black frame, so the video loops without
a jump.

To look at it while editing, run `npx hyperframes preview`. For a quick single
MP4, run `npx hyperframes render --quality delivery --output renders/showcase-master.mp4`.
`renders/` is ignored by git.
