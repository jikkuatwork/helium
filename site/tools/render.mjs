// Fill web/index.html with the voice list and the story waveform.
// Usage: node tools/render.mjs   (from site/)
// Reads tools/data/voice-peaks.json and tools/data/demo-peaks.json, which
// tools/make-audio.sh writes. Rewrites only the marked regions.
import { readFileSync, writeFileSync } from "node:fs";

const VOICES = [
  ["af_heart", "Heart", "female", "American", "Warm, expressive"],
  ["af_alloy", "Alloy", "female", "American", "Balanced, versatile"],
  ["af_aoede", "Aoede", "female", "American", "Melodic, clear"],
  ["af_bella", "Bella", "female", "American", "Bright, friendly"],
  ["af_jessica", "Jessica", "female", "American", "Professional, neutral"],
  ["af_kore", "Kore", "female", "American", "Youthful, energetic"],
  ["af_nicole", "Nicole", "female", "American", "Smooth, conversational"],
  ["af_nova", "Nova", "female", "American", "Modern, dynamic"],
  ["af_river", "River", "female", "American", "Calm, flowing"],
  ["af_sarah", "Sarah", "female", "American", "Warm, natural"],
  ["af_sky", "Sky", "female", "American", "Light, airy"],
  ["am_adam", "Adam", "male", "American", "Deep, authoritative"],
  ["am_echo", "Echo", "male", "American", "Resonant, clear"],
  ["am_eric", "Eric", "male", "American", "Friendly, approachable"],
  ["am_fenrir", "Fenrir", "male", "American", "Strong, commanding"],
  ["am_liam", "Liam", "male", "American", "Young, casual"],
  ["am_michael", "Michael", "male", "American", "Professional, steady"],
  ["am_onyx", "Onyx", "male", "American", "Rich, deep"],
  ["am_puck", "Puck", "male", "American", "Playful, lively"],
  ["bf_alice", "Alice", "female", "British", "Elegant, refined"],
  ["bf_emma", "Emma", "female", "British", "Warm, classic"],
  ["bf_isabella", "Isabella", "female", "British", "Sophisticated, poised"],
  ["bf_lily", "Lily", "female", "British", "Gentle, soft"],
  ["bm_daniel", "Daniel", "male", "British", "Crisp, articulate"],
  ["bm_fable", "Fable", "male", "British", "Storytelling, warm"],
  ["bm_george", "George", "male", "British", "Distinguished, formal"],
  ["bm_lewis", "Lewis", "male", "British", "Relaxed, modern"],
];

const GROUPS = [
  ["American", "female"],
  ["American", "male"],
  ["British", "female"],
  ["British", "male"],
];

const root = new URL("..", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const peaks = JSON.parse(read("tools/data/voice-peaks.json"));
const demo = JSON.parse(read("tools/data/demo-peaks.json"));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const compact = (list) => list.map((v) => (v === 0 ? "0" : String(v).replace(/^0\./, "."))).join(",");

const row = ([id, name, gender, accent, desc]) => {
  const p = peaks[id];
  if (!p) throw new Error(`no peaks for ${id}`);
  const secs = p.duration.toFixed(1);
  const label = `${name}. ${desc}. ${accent}, ${gender}. ${secs} seconds.`;
  return `        <li><button class="voice" type="button" aria-pressed="false" aria-label="${esc(label)}" data-id="${id}" data-name="${name}" data-desc="${esc(desc)}" data-accent="${accent}" data-gender="${gender}" data-src="/audio/voices/${id}.mp3" data-duration="${p.duration}" data-peaks="${compact(p.peaks)}">
          <span class="play" aria-hidden="true"><svg class="i-play"><use href="#i-play"/></svg><svg class="i-pause"><use href="#i-pause"/></svg></span>
          <span class="voice-text"><span class="voice-name">${name}</span><span class="voice-desc">${esc(desc)}</span></span>
          <span class="voice-right"><span class="wave"></span><span class="voice-dur">${secs} s</span></span>
        </button></li>`;
};

const groups = GROUPS.map(([accent, gender]) => {
  const list = VOICES.filter((v) => v[3] === accent && v[2] === gender);
  const slug = `${accent}-${gender}`.toLowerCase();
  return `      <div class="voice-group" role="group" aria-labelledby="vg-${slug}">
        <h3 id="vg-${slug}">${accent}, ${gender}<span class="n">${list.length}</span></h3>
        <ul class="voices">
${list.map(row).join("\n")}
        </ul>
      </div>`;
}).join("\n");

let html = read("web/index.html");
const start = "<!-- voices:start -->";
const end = "<!-- voices:end -->";
const a = html.indexOf(start);
const b = html.indexOf(end);
if (a < 0 || b < a) throw new Error("voice markers missing");
html = html.slice(0, a + start.length) + "\n" + groups + "\n" + html.slice(b);
html = html.replace(/data-peaks="(@story|[0-9.,]+)" data-for="story"|data-peaks="@story"/, `data-peaks="${compact(demo.story.peaks)}" data-for="story"`);
writeFileSync(new URL("web/index.html", root), html);
console.log(`rendered ${VOICES.length} voices`);
