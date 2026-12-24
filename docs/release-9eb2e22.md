# Abyss Aglow practice build · 24 December 2026

**Historical decision for 9eb2e22 — Hold release.** [Current live release](release.md). The practice game is playable from a clone or
a separate archive. The two layout reviews still cover older builds, and
the reference phone needs a full endurance test. See [open checks](#open-checks)
before deciding whether to share a candidate.

[Start the game](../README.md#run-locally) · [Try the demo](../README.md#try-one-round) ·
[Build the archive](../README.md#package-the-practice-game) · [Credits](credits.md)

## Identify the game

| Item | Reviewed value |
|---|---|
| Game ID | `abyss-aglow` · simulated credits only |
| Build | `9eb2e22` |
| Client / math | [1.0.0](../src/client/session/load.ts) / [1.0.0](../src/game-data/abyss-aglow.math.json) |
| Archive | `abyss-aglow-9eb2e22.tar.gz` · 16,982,882 bytes |
| SHA-256 | `58751c8a20eb74f2f19a2e3ac7f85da1cd538d744f4b56afd4999d6d267a1ef7` |

The archive is generated locally. Its checksum matched the file used in
[the playthrough](qa/final-playthrough.md). Inside a fresh extraction,
`node start.mjs --check` verified the files listed in `version.json`.
The [packager](../tools/package-release.ts) and [CI workflow](../.github/workflows/check.yml)
select the last first-parent change outside `docs/` and the root `README.md`.
A later documentation commit can have a different Git ID from the playable build.

## Review environment

Ubuntu 26.04.1, Git 2.53.0, GNU tar 1.35, Node.js 26.13.0, npm 11.20.0
and Chromium 159.0.8154.6 through Playwright. The clones had the public
[game files](../public/assets/) and [lockfile](../package-lock.json).
No local saves, private source files or external game service were needed.

## Evidence for this build

The [playthrough](qa/final-playthrough.md) records the evidence available
at the time of AA-127. During this handoff I repeated recovery, paytable
and simulation on the same game build and updated the release record at that revision.

| Check | Observation |
|---|---|
| Fresh clone | `npm ci` and `npm run check` passed the boot check, 814 tests in 96 files, TypeScript and the production build. |
| Local demo | With both development servers running, the health request returned `{"ok":true}`. Changing the stake to $2 and back cost nothing. Spin followed by Stop made one paid request. History and reload preserved $1,249.00 after the $1 loss. |
| Separate package | Two identical archives played outside the checkout. Each opened with the practice label and $1,250.00. [A $1 loss](walkthroughs/images/AA-128-practice.jpg) left $1,249.00. In the second copy, [three 50¢ lines](walkthroughs/images/AA-128-lines.jpg) left $1,250.50. Both balances survived replay and reload. |
| Browser checks | All five [short checks](../README.md#run-the-clean-build-checks) passed. Both [package checks](../tests/browser/package.spec.ts) passed with fresh saves. A $2.00 prize left $1,251.00 on desktop. A 75¢ prize left $1,249.75 on an emulated Pixel 5. |
| [Recovery](../tests/browser/reload.spec.ts) | Reload at the trigger, mid-spin, mid-collection, on the last spin and at the summary matched uninterrupted play. Each finished at ×6 with $15.00 won and $1,264.00 available. |
| [Paytable](../tests/browser/controls.spec.ts) | The payout guide matched all 132 cells. That covers 11 symbols, four match lengths and line bets of 1¢, 5¢ and 500¢. The total stakes were $0.20, $1 and $100. |
| [Simulation](walkthroughs/measurements/AA-122.json) | Seed `20261219` reproduced the saved report byte for byte. Across 100,000,000 completed paid rounds, prizes were 96.08335425% of stakes. This falls within the 95.92%–96.20% band. No component needed review. |
| [Playthrough and console](qa/final-playthrough.md) | 321 paid rounds and 40 free spins across four bonuses. The browser matched every settled balance and win. No console warnings, errors or failed requests. Audio was measured in the browser, with phone dimensions emulated. |

## Open checks

From the root after [setup](../README.md#set-up), use the build argument.
Running `npm run check:release` alone prints usage and exits 1 without
examining the reports.

```sh
build=$(git log -1 --first-parent --format=%h -- . ':(exclude)docs/**' ':(exclude)README.md')
npm run check:release -- "$build"
```

The [checker](../tools/check-release.ts) reads the two layout reports and
[release.json](qa/release.json). On `9eb2e22` it exited 1 with the following
open issues, even though `npm run check` passed.

- **Layout reviews.** [Landscape](qa/landscape-43c2206.md) passed 24 cases on `43c2206`
  and [portrait](qa/portrait-7260ccc.md) passed 24 on `7260ccc`. That gives **0/48**
  accepted for `9eb2e22`. Replay the [24 named cases](../tests/fixtures/qa-forcing.json)
  in both layouts on the candidate. Record the pictures, audio and verdicts
  against the tested ID.
- **Phone endurance.** A soak is a long play session. The candidate needs
  at least 1,000 paid spins on the reference phone with passing frame timing,
  memory and balance checks. The [short phone profile](walkthroughs/AA-117.md)
  and the 321-round desktop playthrough do not establish this.

Run the checker again after recording the actual results. If the game changes,
build a new package and repeat the reviews for its ID. A passing evidence check
still leaves the playthrough and console to review.

## Repeat the checks

After [setup](../README.md#set-up), run these from the root. The first
browser command assumes the system libraries are installed. Build the
archive before running the two package tests.

```sh
npm run browser:install
npm run e2e:short
npm run e2e -- tests/browser/reload.spec.ts tests/browser/controls.spec.ts \
  --grep 'reload matches|paytable matches' --workers=1 --timeout=90000 --reporter=list
npm run package:release
npm run smoke:release
```

Run [the full simulation](../README.md#check-the-return-over-100-million-rounds)
separately. The command writes the report outside the repository. Compare
the result with the saved run for this math version.

```sh
report=$(mktemp)
npm run --silent simulate > "$report" && cmp "$report" docs/walkthroughs/measurements/AA-122.json
```

## Decisions that affect a replay

- The [server](../src/server/) saves the result and balance together. Retrying
  one request returns the same result. Stop changes how fast the reels land.
- A round includes all its free spins. The [rules](../src/rules/) include a
  newly landed Wild in that spin’s multiplier. The browser can show a growing
  WIN while the spendable balance waits for the round to finish.
- The [test fixtures](../tests/fixtures/) let reviewers replay rare outcomes.
  The [practice server](walkthroughs/AA-123.md) refuses chosen stops. An
  ordinary demo can pay a different prize each time.
- The browser [loads bonus artwork on demand](walkthroughs/AA-114.md) to limit
  startup downloads. The first bonus can therefore wait for assets.
  The [short browser checks](../README.md#run-the-clean-build-checks) exercise
  that transition as well as startup.

## Time spent

One timed run with the npm cache available took 13.6 s to install, 41.8 s
to check and build, and 10.0 s to start both servers, play, replay, reload
and shut down. The five short browser tests took 47.0 s and the two package
tests took 16.5 s. The six recovery and paytable tests took 2.4 min.
The 100-million-round simulation took 16 min 22 s.
[AA-127’s 16 runs](qa/AA-127/runs.csv) took 20 min 16.528 s of play over
23 min 02.315 s elapsed. These measurements cover individual activities.
The repository has no complete log of hands-on development hours.
