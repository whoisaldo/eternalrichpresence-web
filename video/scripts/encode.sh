#!/bin/sh
# Encode the site's showcase video from the lossless PNG frames that
# `hyperframes render --format png-sequence --output renders/frames` writes.
#
#   sh scripts/encode.sh [frames-dir]
#
# Writes public/media/showcase.mp4 (H.264), showcase.webm (VP9) and
# showcase-poster.png (the frame at 5.0 s) in the site repo. No audio track.
set -eu

cd "$(dirname "$0")/.."
FRAMES="${1:-renders/frames}"
OUT="../public/media"
FFMPEG="${FFMPEG:-/opt/homebrew/bin/ffmpeg}"
FPS=30
POSTER_FRAME=151 # frame_000001 is t = 0, so 5.0 s is frame 151

mkdir -p "$OUT" renders
IN="-framerate $FPS -i $FRAMES/frame_%06d.png"
# PNG frames are full-range RGB; tag and convert to BT.709 limited range.
COLOR="-vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"

# H.264, yuv420p, moov atom at the front so the page can start playing early.
"$FFMPEG" -y -loglevel error $IN $COLOR -an \
  -c:v libx264 -preset veryslow -tune animation -crf 18 -r $FPS \
  -movflags +faststart "$OUT/showcase.mp4"

# VP9, two-pass constant quality.
"$FFMPEG" -y -loglevel error $IN $COLOR -an \
  -c:v libvpx-vp9 -b:v 0 -crf 32 -row-mt 1 -deadline good -cpu-used 1 -r $FPS \
  -pass 1 -passlogfile renders/vp9 -f webm /dev/null
"$FFMPEG" -y -loglevel error $IN $COLOR -an \
  -c:v libvpx-vp9 -b:v 0 -crf 32 -row-mt 1 -deadline good -cpu-used 1 -r $FPS \
  -pass 2 -passlogfile renders/vp9 "$OUT/showcase.webm"

cp "$FRAMES/$(printf 'frame_%06d.png' $POSTER_FRAME)" "$OUT/showcase-poster.png"
ls -l "$OUT"/showcase*
