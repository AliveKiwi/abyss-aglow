# Abyss Aglow · Cloudflare release

[Play](https://abyss.alivekiwi.com/) · [Debug sandbox](https://abyss.alivekiwi.com/?debug=1) · [Hosting and recovery](hosting.md) · [Launch archive](release-bb034d8.md) · [Credits and licences](credits.md)

The practice game runs on Cloudflare with simulated credits. The normal game uses the guest cookie and server-side saves. The optional [debug drawer](walkthroughs/AA-143.md) runs 13 precomputed examples in the tab. Exiting the sandbox returns to the guest game. Both modes use the same [ocean effects](walkthroughs/AA-144.md).

## Identify the game

| Item | Verified release |
|---|---|
| Game and rules | `abyss-aglow` · client 1.0.0 · math 1.0.0 |
| Playable revision | `5bb9c56` |
| Verified archive | `abyss-aglow-5bb9c56.tar.gz` · 17,011,082 bytes · 185 client files |
| Archive SHA-256 | `022490536cb362df403885c9dc4e3d5ae1128940b60456c258eccc12ded2891b` |
| Worker SHA-256 | `249c92a18cd681f53903db8efb760b1a7748be72cfb9da591cec5e91820bc5d5` |
| Sorted client manifest SHA-256 | `6ba12b388c54c75fdb3c461e6826d0801480d7ca6dbf7f98184d4d7415debe48` |
| Production | Worker `abyss-aglow` · `AA_ACCESS=open` · SQLite-backed Durable Objects |
| Preview | Worker `abyss-aglow-preview` · private service binding only |

The [packager](../tools/package-release.ts) uses the last first-parent commit affecting files outside `docs/` and the root `README.md`. The [deployer](../tools/deploy.ts) verifies the archive, Worker and client against the private preview receipt. The Worker hash matches the [previous release](qa/release-bb034d8.json).

## Evidence for this build

| Check | Observation |
|---|---|
| Clean build | Boot, 880 Vitest tests, TypeScript and production build passed from a clean clone. The unpacked package passed both desktop Chromium smoke checks, including the emulated touch viewport. |
| [Landscape](qa/landscape.md) and [portrait](qa/portrait.md) | All 48 desktop Chromium scenarios passed. [Recorded events and results](qa/AA-144/checks.json) cover wins, near misses, free spins and retriggers. |
| [Recovery and paytable](qa/release.json) | Five reloads matched an uninterrupted 20-spin feature at ×6, WIN $15 and balance $1,264. All 132 paytable cells matched across three bets. |
| [Return simulation](walkthroughs/measurements/AA-122.json) | Reused the existing 100-million-round result of 96.08335425%. A Git comparison against `bb034d8` found identical rules, game data, server, protocol, simulation code and dependencies. |
| Private preview | One $1 round won $0.25. A reload restored $1,249.25 and one history entry. A second isolated guest had $1,250 and no entries. |
| [Brave sandbox](qa/AA-144/epic.jpg) | The $139.75 example reached all three tiers without any guest API requests. Exiting initialized regular play at $1,250. The screenshot uses a paused browser clock, so its FPS label does not measure performance. |

## Open checks

The owner skipped the 1,000-spin run and physical phone testing. Long-session stability and device performance remain unverified. The [launch playthrough](qa/AA-140/playthrough.json) belongs to the earlier build.

## Repeat the checks

Use a full checkout with the release evidence and follow [setup](../README.md#set-up). The last command uses two temporary guest sessions and one simulated stake.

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
