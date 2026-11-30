#!/usr/bin/env bash
# Regenerate every sound on the site with Helium itself, then the data the
# page draws from it. Run from the repository root:
#
#   site/tools/make-audio.sh
#
# Needs Go, ffmpeg (with libmp3lame), python3 and node. Writes:
#   site/web/audio/voices/<id>.mp3   one sample per voice
#   site/web/audio/hero.mp3          Heart reads the introduction
#   site/web/audio/story.mp3         Fable reads the story
#   site/web/data/hero-bands.json    seven speech bands per frame, for the spectrum
#   site/tools/data/*.json           waveform peaks, rendered into index.html
# Then re-renders the voice list. Phrase timings in index.html (data-t on
# #spoken spans) come from `ffmpeg -af silencedetect` on hero.wav; check them
# if the introduction changes.
set -euo pipefail

repo="$(cd "$(dirname "$0")/../.." && pwd)"
site="$repo/site"
work="$(mktemp -d)"
trap 'command rm -rf "$work"' EXIT

go build -o "$work/helium" "$repo/cmd/helium"
H="$work/helium"
mkdir -p "$work/voices" "$site/web/audio/voices" "$site/web/data" "$site/tools/data"

while read -r id name; do
  "$H" tts --voice "$id" -o "$work/voices/$id.wav" \
    "Hi, I'm $name. Every word you hear was generated on-device, by Helium." >/dev/null
done <<'LIST'
af_heart Heart
af_alloy Alloy
af_aoede Aoede
af_bella Bella
af_jessica Jessica
af_kore Kore
af_nicole Nicole
af_nova Nova
af_river River
af_sarah Sarah
af_sky Sky
am_adam Adam
am_echo Echo
am_eric Eric
am_fenrir Fenrir
am_liam Liam
am_michael Michael
am_onyx Onyx
am_puck Puck
bf_alice Alice
bf_emma Emma
bf_isabella Isabella
bf_lily Lily
bm_daniel Daniel
bm_fable Fable
bm_george George
bm_lewis Lewis
LIST

"$H" tts --voice af_heart -o "$work/hero.wav" \
  "This is Helium. Speech, transcription, and a local language model, in one small Go binary. No Python. No cloud. No accounts. Just your machine, talking." >/dev/null
"$H" tts --voice bm_fable -o "$work/story.wav" \
  "In eighteen sixty-eight, astronomers watching a solar eclipse saw a bright yellow line in the light of the sun. No known element could explain it. They named the mystery after the sun itself: helium. It was the first element found in the sky before it was found on Earth." >/dev/null

echo "What helium stt heard (update the Listen section if it changed):"
"$H" stt "$work/story.wav"

for f in "$work"/voices/*.wav; do
  ffmpeg -v error -y -i "$f" -ac 1 -ar 24000 -c:a libmp3lame -b:a 48k "$site/web/audio/voices/$(basename "${f%.wav}").mp3"
done
for f in hero story; do
  ffmpeg -v error -y -i "$work/$f.wav" -ac 1 -ar 24000 -c:a libmp3lame -b:a 64k "$site/web/audio/$f.mp3"
done

python3 -I "$site/tools/peaks.py" 56 "$work"/voices/*.wav >"$site/tools/data/voice-peaks.json"
python3 -I "$site/tools/peaks.py" 160 "$work/hero.wav" "$work/story.wav" >"$site/tools/data/demo-peaks.json"
python3 -I "$site/tools/bands.py" "$work/hero.wav" 30 >"$site/web/data/hero-bands.json"
(cd "$site" && node tools/render.mjs)

echo "Phrase pauses in hero.wav (for data-t in index.html):"
ffmpeg -hide_banner -nostats -i "$work/hero.wav" -af silencedetect=noise=-38dB:d=0.12 -f null - 2>&1 \
  | grep -o "silence_\(start\|end\): [0-9.]*" | paste - -
