---
updated_at: "30 Nov 2026 | 09:30 PM IST"
---

# Helium — State

Go runtime for tiny local models: TTS (Kokoro-82M), STT (Moonshine-tiny) and LLM
(Qwen3.5-4B) over ONNX Runtime, as a CLI, a REST server and a Go module. v0.9.1.
Direction since 2026-11-05: one pure-Go monolith for any model type, hard 250 MiB
RSS ceiling, no cgo, one additive-only API ([ROADMAP.md](ROADMAP.md) *Design parameters*).
Website: <https://helium.zyt.app> (source `site/`).

Reference files, read when the task needs them:
- [PROJECT.md](PROJECT.md): overview, stack, architecture, CLI, downloads, performance
- [DECISIONS.md](DECISIONS.md): key decisions; **zero external dependencies** is non-negotiable
- [ROADMAP.md](ROADMAP.md): design parameters 1–12, model survey, gaps, open decisions
- [issues/README.md](issues/README.md): every issue with its status

## Past

- 2026-03: TTS, STT, LLM, REST server with auth, OpenAI-compatible API, streaming
  and bounded memory, artefacts self-hosted in `cattery-artefacts`.
- 2026-10-31: renamed cattery → helium; v0.9.1 is the first release as helium.
- 2026-11-04: model survey, license policy, remote worker VMs
  ([plans/38](plans/38_remote_worker_vm.md), `scripts/hvm`).
- 2026-11-05: **bake-off** ([plans/39](plans/39_model_bakeoff/README.md)): Phonon
  ~11x faster than Kokoro, Parakeet 110M int8 conditional yes, keep Qwen3.5-4B
  non-thinking. **$6-droplet test** ([research/04](research/04_small_vps.md)):
  stock helium OOMs on 1 GB (Kokoro's 480-token chunks). **Design parameters**
  recorded. **Plan 40 (API v1)** drafted; Astra review **FAIL (11 P1, 5 P2)**
  at `reviews/040_api_v1/01_astra.md`.
- 2026-11-06: **CLA** (`CLA.md`, `CLA-CORPORATE.md`, `CONTRIBUTING.md`, workflow);
  `main` pushed the same day, PR #2 merged.
- 2026-11-30 (this close): **website live at helium.zyt.app** (`site/`, `24b8d1c`):
  every sound is helium 0.9.1 output (27 voices, hero spectrum synced to Heart,
  STT round trip 0.73 s / 49 of 50 words, peak-memory chart: TTS 265–511 MiB,
  STT 233 MiB on this ARM VM). Rebuild: `site/tools/make-audio.sh`; deploy:
  `site/README.md`. Owner's call: no feedback widget, no host-platform link.

## Present

- `main` is 2 ahead of `origin/main` (site + this close), **not pushed**. The
  footer's "Site source" link 404s until it is.
- CLA live except branch chores: `chore/cla` still on origin; no
  `cla-signatures` branch yet for the bot.
- VMs `hvm-helium` and `hvm-do6` **deallocated**, disks kept. Foundry key
  `4rn4pmnn53rx` has ~$74; top-ups only on the owner's go.
- Private notes live in ignored `koder/scratch/` (retention ledger
  `SCRATCH_RETAIN.jsonl`). Never copy them out.
- Today's binary fails parameters 3–5 (peaks over 250 MiB, cgo, ORT/espeak).
- Known bugs: LLM output shows `<think>` tags raw; chat endpoint keeps only the
  last system and user message (`server/llm.go:260-284`); `helium serve`
  downloads every model at start, the 2.9 GB LLM included (`server/server.go:273`).
- Docs drift: README still documents `helium listen` (now `helium stt`) and
  claims Intel macOS, but `download/download.go` fetches arm64 ORT only on darwin.

| # | Open issue | Pri |
|---|---|---|
| [05](issues/05_cross_platform_build.md) | Cross-platform build (Linux-only today) | P2 |
| [07](issues/07_license_audit.md) | License audit follow-through | P1 |
| [12](issues/12_llm_proxy.md) | LLM proxy (propose drop) | P2 |
| [14](issues/14_web_ui.md) | Embedded web UI | P3 |
| [23](issues/23_openai_remote_engines.md) | OpenAI remote engines (propose drop) | P2 |
| [33](issues/33_gh_actions_pr_permission.md) | GH Actions PR permission | P3 |
| [36](issues/36_serve_memory_semantics.md) | Serve `--memory` semantics | P3 |

## Future

On the owner's go: **push `main`** (publishes `site/`), then the CLA chores:
delete `chore/cla`, create an unprotected `cla-signatures` branch.

Start here, in order:
1. **Revise plan 40 with fresh eyes** against Astra's review; write the
   response as `reviews/040_api_v1/02_claude.md`. Earlier leanings,
   non-binding: accept nearly all findings; memory enforced by engines
   allocating from a pre-checked budget (RSS check last resort); watchdog
   last resort = daemon exits and restarts; run returns the job at once,
   `Prefer: wait=N`, `Accept: text/event-stream`, opt-in lease; explicit
   `POST /v1/jobs/{id}/retry` with attempt CAS; per-job event log as the
   source of truth; media streamed in committed chunks; key tombstones
   outlive results; v1 HTTP in its own cgo-free package; narrow first slice.
2. Second Astra pass for convergence: a paid Foundry call, owner's go first.
3. Owner decisions in plan 40: defaults, job core in parallel with the engine
   spike or after, no auto-pull.
4. Then per ROADMAP: pure-Go engine spike on Moonshine-tiny (plan 41) →
   shared chunking/stage layers → Phonon in pure Go → model-file format →
   daemon on v1 → tiny-LLM survey.

Housekeeping when convenient:
- Fix the README drift above; its License links use `../`, which break on
  the GitHub home page (`/LICENSE` style works in both places).
- When engines change, re-run `site/tools/make-audio.sh` and re-measure the
  site's memory chart and STT timing.
- Unused feedback-tracker project "Helium" (`fvwdit44`): delete if not wanted.
- VM disks: destroy or keep (`scripts/hvm destroy do6`); candidate `hvm shape`
  verb for mem=/nr_cpus= box emulation (plan 38 log).
- Tracker drift: 15 issue files say `Status: open` though done;
  `download/download.go:5` still says ORT comes from Microsoft.
- Optionally `koder-pattern init` for repo-local `open`/`close` copies.
