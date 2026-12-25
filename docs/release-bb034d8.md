# Abyss Aglow · Cloudflare release

**[Play the practice game](https://abyss.alivekiwi.com)** · Opened 24 December 2026 at 23:02:10 UTC

The server uses simulated credits. There are no deposits, withdrawals or cash prizes. Anyone with the link can play. Each browser needs its guest cookie to resume. The game runs on Cloudflare even when the development computer is off.

[Hosting and recovery](hosting.md) · [Start locally](../README.md#run-locally) · [Credits and licences](credits.md) · [Previous review](release-9eb2e22.md)

## Identify the game

| Item | Live release |
|---|---|
| Game and rules | `abyss-aglow` · client 1.0.0 · math 1.0.0 |
| Playable revision | `bb034d8` |
| Verified archive | `abyss-aglow-bb034d8.tar.gz` · 16,998,762 bytes · 183 client files |
| Archive SHA-256 | `e7571a9cec6c5fc193b493bffcb80a9b8df6d97f5f1157838e3d98b797af9162` |
| Worker SHA-256 | `249c92a18cd681f53903db8efb760b1a7748be72cfb9da591cec5e91820bc5d5` |
| Sorted client manifest SHA-256 | `782323f2059d38430ccf02d96a1230d54300b6610ec226793000d29cd31bf963` |
| Production | Worker `abyss-aglow` · `AA_ACCESS=open` · separate SQLite-backed save storage |
| Preview | Worker `abyss-aglow-preview` · private service binding only |

The [packager](../tools/package-release.ts) uses the last first-parent commit affecting files outside `docs/` and the root `README.md`. The [deployer](../tools/deploy.ts) compared the package, Worker and client with the successful private preview record. The live deployment at 100% traffic carried the expected build tag and archive digest. The local package and private deployment records stay outside Git.

**Reproducing this release.** The clean checkout at `fbaf13f` contains the signed-off reports for playable revision `bb034d8`. A correction to the local [systemd installer](../tools/monitor/install.sh) after opening changed the source ID used to prepare a future package. It changed no deployed file. The approved archive passed a second production dry run from `fbaf13f`. The [hosting guide](hosting.md#close-play-or-roll-back) explains how to use that checkout for recovery. A newer ID requires its own evidence.

## Review environment

Ubuntu 26.04.1, Node.js 26.13.0, npm 11.20.0, Git 2.53.0, GNU tar 1.35 and desktop Chromium 159.0.8154.6 via Playwright. The layout checks used 960 × 540 and 540 × 960 CSS pixels with touch input. Both ran on Linux. The release owner skipped physical phone testing and the 1,000-spin endurance test.

## Evidence for this build

| Check | Observation |
|---|---|
| Clean build | Boot, 873 Vitest tests, TypeScript and production build passed. The clean package passed the browser smoke checks and file verification. |
| [Landscape](qa/landscape-bb034d8.md) and [portrait](qa/portrait-bb034d8.md) | 24 scenarios in each direction, 48/48 passed. [Playback events](qa/AA-139/checks.json) and annotated reports cover wins, near misses, Deep Dive and extra free spins. Forced outcomes stayed local. |
| [Recovery and paytable](qa/release-bb034d8.json) | Five reload points matched uninterrupted play through a 20-spin bonus. Final multiplier ×6, WIN $15, balance $1,264. All 132 payout cells matched over three bets. The busy review machine used a 30-second assertion deadline. |
| [Return simulation](walkthroughs/measurements/AA-122.json) | Seed 20261219, 100 million paid rounds in 40 consecutive batches. Prizes were 96.08335425% of stakes. The combined report matched the reference byte for byte. No component flags. |
| [Timed playthrough](qa/AA-140/playthrough.json) · [rounds](qa/AA-140/rounds.csv) | Two desktop sessions totalled 20 min 10.180 s including review pauses. The first stopped after 23 verified rounds. The second completed 46 and reloaded. Both reconciled. No natural bonus or console issues. |
| Private preview | One run reported two failed image requests. Direct downloads matched the package. An unchanged repeat passed the full hosted check. |
| [Domain](qa/AA-141.json) | HTTP 308 to HTTPS. Managed certificate covers the name. While closed, the game, startup and sample asset returned 503. Health returned 200. |
| Published files | All 183 client paths responded. The 95 non-audio files matched the archive byte for byte. All 88 audio paths returned 200 to HEAD requests. |
| [Live play](qa/AA-142/launch.json) | Chromium spent $1 and won $0. [The $1,249 screen](qa/AA-142/settled.png) and a single completed round agreed after reload. The second guest kept $1,250 and empty History. Artwork, input-triggered playback and resizing worked. No missing requests, mixed content, console errors or test controls. |

## Open checks

**Endurance was skipped.** The [release record](qa/release-bb034d8.json) contains a build-specific waiver. The checker reports the omission separately. Long-session frame rate, memory use and physical mobile behaviour remain unverified. The two desktop viewports establish layout coverage only. An earlier [phone investigation](walkthroughs/AA-118.md) belongs to a different revision.

**Operational follow-up.** During propagation some resolvers retained the earlier negative answer. Initial external checks used public DNS with normal certificate validation. At 23:25:37 UTC the ordinary Linux resolver also succeeded. The local five-minute timer is active. Its first check returned 200 on both routes and zero reported Worker errors. Two readings without SQLite storage samples triggered a local telemetry notice. Check the [monitor log and account analytics](hosting.md#monitoring) for the next measurement. A missing value is unknown. No external notification recipient was configured.

## Repeat the checks

Run `npm run check:release -- bb034d8` to verify the live release record. To repeat the package checks, start with a full clone of `fbaf13f` after [setup](../README.md#set-up). The last command below uses two new guest sessions on the public service and spends one simulated stake.

```sh
build=$(git log -1 --first-parent --format=%h -- . ':(exclude)docs/**' ':(exclude)README.md')
npm run check
npm run check:release -- "$build"
npm run e2e -- tests/browser/reload.spec.ts tests/browser/controls.spec.ts \
  --grep 'reload matches|paytable matches' --workers=1 --timeout=90000 --reporter=list
npm run package:release
npm run smoke:release
AA_HOSTED_URL=https://abyss.alivekiwi.com npx playwright test tests/browser/hosted.spec.ts --workers=1 --reporter=list
```

To compare the [simulation](../README.md#check-the-return-over-100-million-rounds), keep output outside the repository.

```sh
report=$(mktemp)
npm run --silent simulate > "$report" && cmp "$report" docs/walkthroughs/measurements/AA-122.json
```

## If play fails

Check the live deployment tag and message against the table above. Close access using the saved maintenance version in the [rollback instructions](hosting.md#close-play-or-roll-back). Verify the maintenance response and health independently. Preserve the current save namespace. A [code rollback](walkthroughs/AA-138.md) and a database restore have different effects on newer rounds. The rehearsal restored a disposable guest in 1.052 seconds and rolled back a failed preview update in 9.225 seconds. These are observations from one drill.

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
