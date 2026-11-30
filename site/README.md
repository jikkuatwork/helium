# helium.zyt.app

Helium's website: one static page, no build step, no third-party requests at
runtime. Every sound on it is Helium's own output.

```text
site/
  holm.json             app identity: name, title, description, theme colour
  holm.symbol.svg       the "He" mark; icons are generated from it
  holm.generated.json   record of the generated icon files
  web/                  everything public
    index.html          the page (the voice list is rendered into it)
    styles.css, app.js  no dependencies
    sw.js               network-first offline cache
    404.html
    audio/              hero, story and 27 voice samples (MP3)
    data/hero-bands.json  speech bands that drive the spectrum
    fonts/              Bricolage Grotesque, Geist, Geist Mono (OFL)
    social_preview.png  rendered from tools/og.html
  tools/                not deployed
    make-audio.sh       rebuild every sound and data file with Helium
    peaks.py, bands.py  waveform peaks and spectrum bands from WAV
    render.mjs          writes the voice list and story waveform into index.html
    og.html             source of the social card
```

## Change the page

Edit `web/` directly and preview it with any static server:

```bash
python3 -m http.server 7840 --directory site/web
```

Audio seeking needs a server that answers range requests; Python's does not,
so test seeking on the deployed site.

## Rebuild the audio

After a change to the voices, the models or the sample text:

```bash
site/tools/make-audio.sh
```

It prints what `helium stt` heard for the story and the pauses in the
introduction. Update the Listen section and the `data-t` phrase timings in
`index.html` if they moved. The memory and timing figures on the page were
measured with helium 0.9.1 on a 6-core ARM64 VM (`/usr/bin/time -v`); re-measure
them when the engines change.

## Rebuild icons or the social card

- Icons: `holm app identity generate site` after changing `holm.symbol.svg`,
  `themeColor` or `title`.
- Social card: serve `site/` (not `site/web`), open `/tools/og.html` at
  1200×630 and save a screenshot over `web/social_preview.png`.

## Deploy

```bash
holm app validate site --spec-v1
holm @zyt app deploy site --spec-v1 --host helium.zyt.app --force
```

`tools/` and this README are left out of the deploy automatically.

## Check after deploying

- `/` answers 200 and an unknown path the custom 404.
- `curl -sI -H "Range: bytes=0-99" https://helium.zyt.app/audio/story.mp3`
  answers 206.
- In a browser: the introduction plays with the spectrum and phrases in step,
  a voice plays and its command lands in the dock, Play all moves on to the
  next voice, the story's waveform seeks, the tabs and theme menu work.
