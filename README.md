# Abyss Aglow

[**Play Abyss Aglow**](https://abyss.alivekiwi.com) · [**Open the debug sandbox**](https://abyss.alivekiwi.com/?debug=1) · [Hosting guide](docs/hosting.md)

A five-reel browser slot with 20 paylines and a free-spin bonus called Deep Dive.
**Practice only.** The balance is simulated. There are no deposits, withdrawals
or real-money prizes. The server chooses each result, scores it and stores the
balance. The browser draws the reels and explains the payout.

The public game runs on Cloudflare. Each guest has a separate save. Use the
same browser and keep its guest cookie to resume. Clearing it starts a new
game. The Node.js setup below runs locally with its own practice balance.

For quick tests, add `?debug=1` to the game URL. Pick **Epic win** for all
three celebration tiers or **Twin lures** for a Deep Dive. Use **Replay last**
to repeat the animation without changing the test balance. **New session**
clears the sandbox. **Exit sandbox** returns to regular play. Test rounds
stay in the tab and never contact the guest game API. [How it works](docs/walkthroughs/AA-143.md).

[Set up](#set-up) · [Run locally](#run-locally) · [Try one round](#try-one-round) ·
[Play the package](#package-the-practice-game) · [Release status](docs/release.md) ·
[Credits and licences](docs/credits.md) · [Walkthroughs](docs/walkthroughs/README.md)

<a id="setup"></a>

## Set up

Start in the root of a full Git clone, beside [package.json](package.json).
These commands were [tested on Linux](docs/release.md#review-environment).

- Use Node.js 26 with npm and a browser with WebGL, such as Chromium.
  Allow local HTTP connections. Installation may download packages from npm.
- Use a POSIX shell, Git and GNU tar for the checks and packaging.
  Keep the Git history so the packager can find the last game change.
  The extraction example uses `mktemp` to create an empty directory.
- For automated browser checks, install Playwright’s Chromium with
  `npm run browser:install` after setup. On a Linux machine that also needs
  browser system libraries, use `npm run browser:install -- --with-deps`.

The [math](src/game-data/abyss-aglow.math.json), [art and audio](public/assets/)
and [test cases](tests/fixtures/) ship in Git. No account, credentials,
external game service or separate asset download is needed.

```sh
npm ci
npm run check
```

`npm ci` installs the versions in [package-lock.json](package-lock.json).
`npm run check` runs the boot test, Vitest, TypeScript and the production
build. To repeat the tests or build separately, use `npm test` or
`npm run build`. The resulting `dist/` contains browser files. You still
need the game server to play.

## Run locally

Open two terminals in the project root. Leave the first one running while
you start the second.

| Terminal | Run | What to expect |
|---|---|---|
| 1 | `npm run server` | The local API listens on `127.0.0.1:3000`. It can be quiet on startup. |
| 2 | `npm run dev` | Vite prints the address of the game, usually <http://localhost:5173/>. |

Open the **Vite address** in one tab. Vite forwards requests under `/api/`
to the server. If startup stalls, open `/api/health` at the Vite address.
Expect `{"ok":true}`. If terminal 1 reports `EADDRINUSE`, another process
already has port 3000. Stop any other copy of the game you started, restart
the server and reload.

## Try one round

1. On a new save, look for **BALANCE $1,250.00** and **TOTAL BET $1.00**.
   Press **+** to see $2.00 and **−** to return to $1.00. Neither costs credits.
2. Click **Spin**. While the reels move, click **Stop** to land them sooner.
   Both clicks together buy one spin. If three or more Scatters start Deep
   Dive, let the free spins and total panel finish.
3. Compare the settled balance with the starting balance minus one stake
   plus **WIN**. A 50¢ prize would leave $1,249.50. A loss leaves $1,249.00.
   The outcome is random. A bonus counts as part of the same round.
4. Open **Menu → History**, choose the newest round and compare its bet and
   win. Close with Escape and reload. The balance should be unchanged.

**Why can the line message and WIN differ?** In [this packaged spin](docs/walkthroughs/images/AA-128-lines.jpg),
line 4 paid 50¢. Lines 7 and 18 also paid 50¢ each. WIN showed all three
prizes, so the balance became **$1,250.00 − $1.00 + $1.50 = $1,250.50**.

The server keeps the session in `saves/abyss-aglow.sqlite`. Returning players
may see a saved balance or an unfinished round. Keep saves local. To try a
fresh session without losing progress, use a new extraction of the package.
Stop both servers with **Ctrl+C** before starting the package on port 3000.

[See a settled $1 loss](docs/walkthroughs/images/AA-128-practice.jpg) ·
[Reproduce a loss in a test](#reproduce-a-known-screen-in-tests) ·
[Trace a spin by hand](docs/walkthroughs/README.md#follow-one-spin)

## Folder map

| Question | Start here |
|---|---|
| What draws the reels and plays the sounds? | [Browser](src/client/) and [assets](public/assets/) |
| Who charges the stake and saves the result? | [Server](src/server/) and [request and reply types](src/protocol/) |
| What pays and how much? | [Rules](src/rules/) and [game data](src/game-data/) |
| How do I reproduce a result? | [Tests and fixtures](tests/) and [simulation and packaging tools](tools/) |
| What has been reviewed? | [Evidence](docs/qa/), [release notes](docs/release.md) and [lessons](docs/walkthroughs/) |

Jump to [browser checks](#play-known-spins-in-chromium),
[the game rules in code](#learn-how-the-slot-works),
[reels and bonuses](#reels-wins-and-deep-dive) or
[the local API](#local-server-and-saved-rounds).

## Package the practice game

From the repository root after setup, build the **committed** game. The
[packager](tools/package-release.ts) uses Git history to find the last
game change, installs locked dependencies in a temporary copy and writes
`releases/abyss-aglow-<build>.tar.gz`. Documentation commits leave the build
ID unchanged. Local edits and saves stay out. Building a package does not
approve it for release.

```sh
(
  set -e
  npm run package:release
  build=$(git log -1 --first-parent --format=%h -- . ':(exclude)docs/**' ':(exclude)README.md')
  play=$(mktemp -d)
  printf 'Unpacking in %s\n' "$play"
  tar -xzf "releases/abyss-aglow-$build.tar.gz" -C "$play"
  cd "$play/abyss-aglow-$build"
  node start.mjs --check
  node start.mjs
)
```

The temporary copy lives outside the checkout. Check the printed build ID,
then open the printed URL, usually <http://127.0.0.1:3000/>. Look for
**Practice · Simulated credits** and [try one round](#try-one-round).
The package runs its own server and browser files with Node.js 26. It
needs no npm install or project folder. Its `saves/` stays inside the
extraction. Ctrl+C stops the server. The included README covers USB play.

To check the archive automatically, run these from the repository root
after packaging. The [smoke tests](docs/walkthroughs/AA-126.md) use separate
fresh extractions for desktop Chromium and Pixel 5 touch emulation.

```sh
npm run browser:install
npm run smoke:release
```

To include a physical Android phone, put `adb` on your PATH, connect one
authorized USB device with Chrome open and run `AA_ANDROID=1 npm run smoke:release`.
To check a specific archive, set `AA_PACKAGE` to its path.

## Check a release candidate

Run `npm run check:release -- 5bb9c56` to check the latest review. The
[release notes](docs/release.md#identify-the-game) pin the build to the
verified archive.

Check the [release decision and limits](docs/release.md) before sharing a build.
Run the following from a clean clone after setup. Give the checker the same
short Git ID used by the packager. Tag and manual jobs use this command after
saving the simulation result.

```sh
build=$(git log -1 --first-parent --format=%h -- . ':(exclude)docs/**' ':(exclude)README.md')
npm run check:release -- "$build"
```

Read the build ID beside the verdict count. The command exits 1 for
missing, failing or older evidence. Omitting the ID prints the usage
instructions and skips the review.

<details>
<summary>How to record and repeat a release review</summary>

The [release check](docs/walkthroughs/AA-125.md) reads local files only.
Keep the heading and `Game build` line in the [landscape](docs/qa/landscape.md)
and [portrait](docs/qa/portrait.md) reports. Each results table needs one
numbered row marked `Passed` for each of the [24 IDs](tests/fixtures/qa-forcing.json).
Repeat the reviews on each new build before updating the reports.

Record the other checks in [release.json](docs/qa/release.json). A passing check
needs the same `build`, a `verdict` of `Passed` and a short `summary` of the
run or a link to its measurements. Keep large profiles outside Git.

| Entry | What to record |
|---|---|
| `recovery` | Include trigger, mid-spin, mid-collect, last spin and outro in `checkpoints`. |
| `paytable` | Give at least three different valid `lineBets` in cents per line. |
| `soak` | Identify the reference phone in the summary. Record at least 1,000 `paidSpins` and the booleans `frameRatePassed`, `heapPassed` and `balanceMatched`. All three must be true. |
| `simulation` | Copy `rounds` and the unrounded fraction `rtp` from the simulation report. The same limits apply below. |

To repeat the recovery and paytable checks after installing Chromium, run
the [six focused checks](docs/release.md#repeat-the-checks).
The release command checks all 48 verdicts and four supporting records.
The release owner explicitly skipped endurance for `5bb9c56`. The checker
reports that exception separately. It requires a build-specific waiver and
accepts no measurement fields on a skipped check. Mobile performance and
long-session stability remain unverified.

</details>

## Before each commit

Run `npm run check` with access to local ports. The HTTP tests start
temporary servers and storage tests use isolated databases. Both development
servers can stay stopped. Browser tests have their own [instructions](#play-known-spins-in-chromium).

## Run the clean build checks

From a fresh clone with Node.js 26 and a POSIX shell, run
`sh tools/ci/check.sh` or `npm run check:ci`. This replaces `node_modules/`
using `npm ci`, runs `npm run check`, installs Chromium with
`npm run browser:install` and runs `npm run e2e:short` against that build.
The tests include 60 math examples and 24 named presentation scenarios.
Five browser cases cover startup, the first bonus, a loss and a win across
a reload, and two lost-reply cases. A failed asset request fails the job
even if the game can display fallback text.

The [GitHub Actions workflow](.github/workflows/check.yml) runs the short
job on pushes, pull requests and manual runs. It passes `--with-deps` to
Playwright on Ubuntu. For a release candidate, push a tag or choose **Run
workflow** on the candidate revision. The simulation job waits for the short
job, then starts from a separate checkout. Both jobs must pass. Download
`simulation.json` from the run's `simulation-<commit SHA>` artifact.

To [test the job itself](docs/walkthroughs/AA-124.md), run `npm run test:ci`
separately. It exports the Git index (the files staged for commit) to five
temporary directories in turn and checks that each deliberate fault stops
the job for the expected reason. Stage local changes first to include them.

## Check the return over 100 million rounds

Run `npm run simulate` separately from `npm run check`. It uses the game
rules with seed `20261219` and finishes every bonus before counting the
next paid round. No server or browser is needed. Allow several minutes.
To save only the JSON report, run `npm run --silent simulate > simulation.json`.
Progress goes to the terminal every 10 million complete rounds.

The command exits with an error if the count differs from 100,000,000 or
the unrounded return falls outside 95.92%–96.20%. The report shows each
return and the hit rate in percent, with differences in percentage points.
Trigger spacing is measured in paid rounds. The `review` list highlights
individual differences to investigate. See the [worked example and recorded
run](docs/walkthroughs/AA-122.md) for the comparisons and review thresholds.

## Play known spins in Chromium

After `npm ci`, install the browser for the project's version of Playwright.
Repeat this step when the Playwright version changes.

```sh
npm run browser:install
```

Run the browser check separately from `npm run check`.

```sh
npm run e2e
```

<details>
<summary>Individual tests, device setup and the outcomes to expect</summary>

To [check the initial download](docs/walkthroughs/AA-114.md) on its own, run
`npm run e2e -- tests/browser/asset-budget.spec.ts`. The test reports the
compressed bytes on a cold launch and again after enabling sound. Both totals
must stay under 6,000,000 bytes. The per-request list is in
`test-results/asset-budget-*/startup.json` until the next browser run.
The optimized artwork ships in `public/assets/` and needs no conversion.

To [time the first usable Spin](docs/walkthroughs/AA-115.md), run
`npm run e2e -- tests/browser/startup.spec.ts` on its own. Chromium emulates
a Pixel 5 with an empty cache, 9 Mbps down, 1.5 Mbps up and 60 ms latency.
The clock starts at navigation. Spin must be visible and enabled in under
6,000 ms with its images, the session and the reels ready. A trial tap
checks the button without placing a bet. The run writes device details and
timings to `test-results/startup-*/startup.json`.

To [check the phone texture budget](docs/walkthroughs/AA-116.md), run
`npm test -- tools/texture-budget.test.ts` for the byte counter and all
shipped images. Then run `npm run e2e -- tests/browser/texture-budget.spec.ts`
to follow the base game, Deep Dive and the coin shower on an emulated Pixel 5.
The browser test records unique image paths and WebGL texture allocations
separately. Each must stay below 128,000,000 bytes. The three portrait
screenshots and `textures.json` are in `test-results/texture-budget-*/`.

To [profile all 15 winning symbols](docs/walkthroughs/AA-117.md), run
`npm run e2e -- tests/browser/render-budget.spec.ts` on its own. This uses
real time and the host GPU for desktop Chromium and Pixel 5 emulation.
Each `test-results/render-budget-*/render.json` records the renderer,
frame times and WebGL draw calls for idle, spinning and the full win.
Keep the machine free of other graphics tests during the run.

For a physical Android run, put `adb` from Android SDK Platform Tools on
your PATH. Connect one USB phone, authorize debugging, open Chrome in
portrait and keep the phone awake. Run
`AA_ANDROID=1 npm run e2e -- tests/browser/render-budget.spec.ts --grep "USB Android"`.
The test opens a tab for the local game, then closes it and removes its
temporary USB port mappings.

To check [Autoplay accounting and memory measurements](docs/walkthroughs/AA-118.md),
run `npm run e2e -- tests/browser/soak.spec.ts`. The short test uses a
known bonus and advances the game clock to check the counts and amounts.

Run `npm run e2e -- tests/browser/texture-budget.spec.ts --workers=1` to
check the first spin after a long pause. The game keeps 22 symbol images,
the glow and the win frame in graphics memory. The test advances the
clock by 90 seconds, triggers Pixi cleanup and checks that the next
spin lights the glow and the winners without uploading the artwork again.

For a repeatable desktop heap check, run `npm run soak:desktop`. It
accelerates 1,200 warm-up starts and another 1,000 paid spins in Chromium
with a scripted bonus every 100 starts. The same heap limits apply.
The test saves `test-results/soak-*/desktop.json` before checking the
trend. This clock cannot measure frame rates or verify Android performance.

Run `npm run soak` separately for the full Android session. Use the USB
setup above and keep Chrome in front for roughly 45 minutes. The test
requests a screen wake lock, turns on Turbo and mutes the in-game sound.
It first exercises 1,200 practice starts with an accelerated animation
clock so that late-loading bonus scenes and frequently used code have
time to warm up. These rounds have their own ledger totals and heap
samples in the report. Pixi resumes the real browser clock before the
test measures ten batches of 100 additional paid spins with all optional
Autoplay stops off. One tab and one in-memory SQLite database keep these
practice rounds separate from your saves. The server draws ordinary
random stops throughout, so the opening balance after warm-up, free
spin counts, prizes and duration will vary.

After each batch, `test-results/soak-*/soak.json` records cumulative
counts, the displayed and saved balances, heap bytes after garbage
collection, frame timing and console output. A gap over 33⅓ ms during
reel motion or winning lines fails even if the median rate rounds to
60 fps. Each miss includes the round ID, spin index and frame number,
plus the time before and inside Pixi’s current and preceding updates.
The latter measurements end when Pixi submits the drawing commands.

Allow two timed batches for the real clock to settle. Compare the medians for
batches 3–6 and 7–10. The later median and last sample must each stay
within 2% above the earlier median, with no uninterrupted rise across
all eight samples. Batches 3 and 10 also report memory by category.
Only the totals are saved, and compiled code still counts toward the
heap check. Save the JSON before starting another browser run.
Playwright clears its results on startup. The
[recorded measurements](docs/walkthroughs/measurements/AA-118.json)
keep real-time runs and accelerated diagnostics separate.

The full suite builds the game, starts a local preview and a test server, then closes
both when the test ends. Playwright clicks Spin for a $1.00 loss and presses
Space for a $0.50 Wild win. It checks the controls, amounts and
[reel pictures](tests/browser/screens), then reloads and plays the pair
again. On the second run it also presses Stop before the loss arrives
and checks for exactly four paid requests across the four spins.
The [seven-line test](tests/browser/winning-lines.spec.ts) rotates the
screen during a $2.75 win, skips the count at $1.37,
checks each line's number and amount, then
checks the next loss for leftover markings.
The [quiet-win test](tests/browser/quiet-win.spec.ts) turns off below-bet
celebrations in the test session and checks a $1.00 payout at two stakes.
The [Big Win tests](tests/browser/big-win.spec.ts) play $19.75, $20.00
and $20.25 wins on a $1.00 bet, then follow $53.00 and $120.00 wins
through MEGA and EPIC. They check both screen layouts and the music levels.
A touchscreen test skips a $120.00 win and counts paid requests to check
that only a new press on Spin buys the next spin.
The [Deep Dive tests](tests/browser/deep-dive.spec.ts) watch the trigger
sound start once for three, four and five Scatters. They compare the
10, 15 and 25 free-spin panels with screenshots and check that tapping,
using the keyboard or waiting for the panel to close buys no extra spin.
They delay the background and the music separately, check that the dive
waits for each and compare both layouts after the scene changes.
The tests also compare a four-Scatter trigger with a saved round, fitting
×1 and ×123 inside the same meter in landscape and portrait. They check
that Sound and Info work while the bet and Spin stay locked. They follow
a blank free spin and a two-Scatter tease, and check that a saved last
spin finishes once. On a losing Wild they check flight sound playback,
compare the gold trail in both layouts and confirm the meter changes
while WIN stays at $10.00. With five Anglers they turn the screen during
the flights, check each note and compare all five meter readings with
screenshots. On winning spins they check that the last meter note comes
before the win sound, then read WIN halfway through the count and at
the end. They give spin 10 three different extra-spin awards, rotate
the phone during each banner and check that spin 11 keeps the multiplier.
The browser tests use their own in-memory sessions
and leave your normal practice balance and random spins alone.

The [complete Deep Dive walkthrough](docs/walkthroughs/AA-089.md)
shows three screenshots from spin 2. The meter reaches ×4 before WIN
moves from $2.00 to $4.00. The [script](tests/fixtures/deep-dive.ts) plays all 20
free spins, checks the $1,264.00 balance against the server and buys
another paid spin.
Run just this sequence with the following command.

```sh
npm run e2e -- tests/browser/deep-dive.spec.ts --grep 'a complete Deep Dive'
```

</details>

## Learn how the slot works

<details>
<summary>Follow the stake from the browser through the server and rules</summary>

Start with the [walkthroughs](docs/walkthroughs/README.md) to follow a
player from opening the page to understanding a spin. If you already have
the balance on screen, [work through one spin by hand](docs/walkthroughs/README.md#follow-one-spin)
and continue with [the cost of a spin](docs/walkthroughs/AA-013.md).
The browser shows the balance. In code, the server can
[check the stake](docs/walkthroughs/AA-024.md) before it
[draws five stops](docs/walkthroughs/AA-023.md). The rules can
[score those stops](docs/walkthroughs/AA-022.md). The server can
[pay a finished round](docs/walkthroughs/AA-025.md) or
[keep a round open](docs/walkthroughs/AA-026.md) when free spins remain.
You can [send a paid spin over HTTP](docs/walkthroughs/AA-027.md) and
[retry it after a lost reply](docs/walkthroughs/AA-028.md).
In tests, the rules can [play a quiet free spin](docs/walkthroughs/AA-032.md),
[raise the multiplier on a loss](docs/walkthroughs/AA-033.md),
[apply it to the current win](docs/walkthroughs/AA-034.md) and
[keep it when scatters add more turns](docs/walkthroughs/AA-035.md).
The rules [track free-spin winnings and the whole round separately](docs/walkthroughs/AA-036.md).
At the [round payout limit](docs/walkthroughs/AA-037.md), Deep Dive ends
and the last spin pays only the amount that still fits. The result
[keeps the scatter positions and awards no extra turns](docs/walkthroughs/AA-038.md).
The tests [replay six complete rounds](docs/walkthroughs/AA-039.md) from
the paid spin through the last free spin.
The server can [play the next free spin](docs/walkthroughs/AA-040.md)
at the saved bet and [pay the whole round once](docs/walkthroughs/AA-041.md)
when the turns run out or the win reaches the limit. A client can
[dismiss the finished result](docs/walkthroughs/AA-042.md) without changing
the balance. The server [keeps the session across restarts](docs/walkthroughs/AA-043.md)
and [saves each reply with its balance change](docs/walkthroughs/AA-044.md).
It can [read back every spin of a recorded round](docs/walkthroughs/AA-045.md)
even after the player closes the summary.
The [full HTTP test](docs/walkthroughs/AA-046.md) follows a player through
20 free spins, a lost final reply, a server restart and dismissal.
The browser [opens one PixiJS canvas](docs/walkthroughs/AA-047.md)
behind the balance and [fits the game to the safe area](docs/walkthroughs/AA-048.md)
on resize. It [loads the base artwork](docs/walkthroughs/AA-049.md),
[draws the reel frame](docs/walkthroughs/AA-050.md) and
[places all 15 returned symbols](docs/walkthroughs/AA-051.md).
You can [choose a bet with plus and minus](docs/walkthroughs/AA-052.md),
[send one spin by tapping or pressing Space](docs/walkthroughs/AA-053.md),
[see the win alongside the balance](docs/walkthroughs/AA-054.md)
and [spot the winning symbols](docs/walkthroughs/AA-055.md).
You can [replay a loss and an Angler win in Chromium](docs/walkthroughs/AA-056.md)
and compare both sets of reels with the expected pictures.
Then [step the browser's motion clock by hand](docs/walkthroughs/AA-057.md#5-replay-the-release)
to see why a slow frame still sends one signal to release the Angler's orb.

</details>

## Reels, wins and Deep Dive

<details>
<summary>Controls, timing, prizes, free spins and recovery</summary>

The progress bar counts the base pictures as they load. Once they're
ready, the page shows **STARTING GAME…** until the session and canvas
are ready. A new session shows **$1,250.00** under **BALANCE** and
**$1.00** under **TOTAL BET**. If a base picture or the API is unavailable,
the page shows an error and hides the controls. Restore the missing file
or restart the API and reload.

Press **+** once for $2.00, then **−** to return to $1.00. The 15 choices
run from $0.20 to $100.00. Choosing a bet leaves the balance alone.
A fresh page uses the default again unless the server returns a round.
In that case, the controls stay disabled at the stake that started it.

Tap the round **Spin** button or press **Space** on the game page.
When a bet button or Turbo has keyboard focus, Space activates that button.
The balance shows one stake less, the bet and Turbo lock and **WIN** resets
to $0.00. A double tap or held Space sends just one request. The reels
[start 70 ms apart](docs/walkthroughs/AA-059.md) and
[blur at speed](docs/walkthroughs/AA-060.md). At normal speed the first impact waits
for both the reply and 900 ms. The next four normally follow at 300 ms intervals.

Select [Turbo](docs/walkthroughs/AA-066.md) before spinning for a first
impact at 320 ms and four gaps of 110 ms. A gold ring shows when it’s on.
The browser remembers this choice when storage is available. A session
can hide Turbo or set a minimum time to the last impact. Both speeds
wait for the reply and give each remaining reel [1,500 ms extra](docs/walkthroughs/AA-065.md)
after two Scatters land.

When the session allows it, **Spin** becomes [Stop](docs/walkthroughs/AA-067.md).
Tap again or press **Space** to land the remaining reels together. This
ends the glow and waits for the reply and session minimum. Stop uses the
same request and stake. Wilds and Scatters still play their own sounds.

After the [last reel settles](docs/walkthroughs/AA-061.md), a win normally shows
[all winning paths together](docs/walkthroughs/AA-068.md) for 1.2 seconds.
The lines trace all five reels. Only the symbols that paid stay bright
above the paths. A Scatter award lights its cells without a line.
The browser then shows the amount won and the balance available to spend.
A loss skips the display.

The browser [chooses a win tier](docs/walkthroughs/AA-070.md) using the
whole payout and the total bet. For a paid win below 20 times the bet
with no free spins pending, [WIN counts up](docs/walkthroughs/AA-071.md)
for 400, 900 or 1,600 ms. The balance already includes the full payout.
Press **Space** or the double-arrow **Skip count** button to finish
immediately. Skipping uses the same result and costs nothing.

Once the count finishes, the browser waits 300 ms, then
[explains one award at a time](docs/walkthroughs/AA-069.md).
Each turn starts with a tick and lasts 1.3 seconds. The message shows
the line number and amount while WIN keeps the total. Pressing Spin
immediately clears the line and stops the tick.

A $1.00 spin that pays $0.50 leaves a fresh practice balance at $1,249.50.
If the session sets `celebrateWinsBelowBet` to `false`, the browser
[shows that payout quietly](docs/walkthroughs/AA-072.md). WIN and BALANCE
update immediately, without frames, win sounds, counting or line messages.
The usual presentation resumes when the payout equals the total bet.

The local server enables celebrations by default.
Gold frames mark the cells that paid. If several paylines share a Wild,
it gets one frame. The frames clear as the next spin starts.
[Replay the Angler win followed by a loss](docs/walkthroughs/AA-055.md#5-replay-the-win-and-the-loss)
to see both screens.

A completed paid spin worth at least 20 times the bet opens
[BIG WIN](docs/walkthroughs/AA-073.md) after the winning lines.
The [title changes to MEGA at 50× and EPIC at 100×](docs/walkthroughs/AA-074.md).
A 120× payout spends four seconds in BIG, four in MEGA and five in EPIC.
The [coin shower](docs/walkthroughs/AA-076.md) adds 18, 30 and 45 coins
per second respectively, up to 120 at once. If the system requests
reduced motion when the win opens, the browser omits the coins and their sound.
The final title stays for 1.8 seconds, then fades out over 450 ms. The base
music returns to its usual level and Spin becomes available.

To [skip a Big Win](docs/walkthroughs/AA-075.md), tap or click anywhere on
the celebration. The first tap clears the coins, stops their sound and
shows the final title and exact amount.
Tap again to close it. If the total is already showing, one tap closes it.
With a keyboard, focus **Skip count** with Tab and use Space or Enter.
The same button changes to **CLOSE** when the count finishes.

When three, four or five Scatters trigger Deep Dive, the browser shows
the Scatter payout while the symbols [pulse together](docs/walkthroughs/AA-077.md).
One sound plays 700 ms into the pulse. After 1,800 ms of motion and a
400 ms hold, the [intro panel](docs/walkthroughs/AA-078.md) shows the
server's award of 10, 15 or 25 free spins. After 1,200 ms, tap anywhere
or focus **CONTINUE** with Tab and press Enter. Earlier taps are ignored.
The panel closes automatically after four seconds.

The [dive](docs/walkthroughs/AA-079.md) waits for its pictures and audio.
At 800 ms, water covers the reels while the browser switches the background,
reel strips and music. At 1,800 ms, the original symbols are visible in
Deep Dive and the message below them shows the pending free spins.
If a required download fails, the original scene stays visible with the award pending.

The [Lure Multiplier and free-spin counter](docs/walkthroughs/AA-080.md)
show ×1 and 0/15 after four Scatters, even if a Wild landed on the paid spin.
The counter reads **played / awarded**. Reloading an open feature restores
the saved multiplier, count and whole round WIN. Between spins, **Sound**
mutes or restores audio for this page and **Info** opens the Deep Dive rules.
Close them with **CLOSE** or Escape. The paid controls stay locked.

The browser [requests one free spin at a time](docs/walkthroughs/AA-081.md).
It waits 450 ms after the dive or previous result finishes. Reading Info
pauses that wait. The counter ticks as the reels start. When allowed,
**STOP** or Space brings the reels down early and keeps the same result.
The last spin shows **LAST FREE SPIN**. If it awards more spins, play
continues with the new total.

When a free spin lands [one Angler Wild](docs/walkthroughs/AA-082.md),
its lure flies to the meter even if the spin pays zero. After the last
landing motion, the Angler tips for 300 ms and the orb flies for 480 ms.
With [several Wilds](docs/walkthroughs/AA-083.md), the lures leave from
left to right, then top to bottom within a reel, 160 ms apart. Each
arrival makes the meter pulse. Its number advances 100 ms later with
a rising note. The eighth note repeats for higher steps while the
multiplier keeps climbing.

After the [last meter change](docs/walkthroughs/AA-084.md), the game
shows the winning lines and the calculation for that spin. For example,
`$0.50 x3 = $1.50` adds $1.50 to the $2.00 already in WIN. After the
1,200 ms line display, WIN counts up to $3.50. **Skip count** finishes
at the same total. Even the largest free spin uses at most the large
win sound and 1,600 ms count. If the round reaches its limit, the message
reads **MAXIMUM WIN REACHED** and WIN stops at the server's capped total.

When Scatters award [more free spins](docs/walkthroughs/AA-085.md),
WIN finishes counting before the banner appears. The Scatters pulse
together with one sound. The banner shows **+10**, **+15** or **+25 FREE
SPINS** for 1,800 ms. On spin 10 of 10, a +15 award takes the counter to
10/25. The next spin starts at 11/25 with the same Lure Multiplier.

The [TOTAL WIN panel](docs/walkthroughs/AA-086.md) includes the triggering
spin and shows how many free spins were played. From 20× the bet, the
whole round gets one Big Win sequence before the panel opens. At the
[maximum win](docs/walkthroughs/AA-087.md) the game holds EPIC at the
credited total for three seconds, then shows the spins played. Tap
**Continue** after 1.5 seconds or wait five seconds. The browser
[acknowledges the result](docs/walkthroughs/AA-088.md) once and returns
to the paid reels under cover. When the water clears, the balance shows
the amount already credited by the server and Spin unlocks.
[Replay all three examples](docs/walkthroughs/AA-054.md#5-replay-the-three-results)
on a temporary server to see how the original paid results were selected.

If the reply cannot be confirmed, the game keeps the controls locked.
Reload to check the saved balance and round before trying another spin.

The reels start empty when there is no saved round. To see a known result,
[replay the three-scatter example](docs/walkthroughs/AA-051.md#5-replay-the-three-scatter-screen)
with a temporary server. Resize the window from
[landscape](docs/walkthroughs/images/AA-051-landscape.jpg) to
[portrait](docs/walkthroughs/images/AA-051-portrait.jpg). The logo changes,
and the same three Bathyspheres stay on reels 1, 3 and 5.
Try the [display restart exercise](docs/walkthroughs/AA-047.md#5-restart-the-display-in-the-browser)
or [simulate a phone cutout](docs/walkthroughs/AA-048.md#5-try-the-same-phone-without-insets).

</details>

## Local server and saved rounds

<details>
<summary>Inspect a session, retry a request and read a saved result</summary>

With [both development servers running](#run-locally), append
`/api/health` to the Vite address to check the connection to the API.
You should see `{"ok":true}`. The API itself listens on
<http://127.0.0.1:3000/health>.

For this optional example, use curl in a third terminal. The browser and
this request share the fixed local demo identifier `practice-a`.
Use the port printed by Vite if it differs from 5173.

```sh
curl -fsS http://localhost:5173/api/init \
  -H 'Content-Type: application/json' \
  -d '{"sessionToken":"practice-a","gameId":"abyss-aglow","clientVersion":"1.0.0"}'
```

The first reply on a new save includes a session ID, a balance of 125,000 cents,
the game settings and `round: null`. Repeat the request to retrieve the
same session's current balance and any open or unacknowledged round.
Changing the token opens a separate session.

`npm run server` uses Node's built-in SQLite and creates
`saves/abyss-aglow.sqlite` on first use. Stop the API with Ctrl+C,
start it again and repeat the request with the same token. The session
ID, available balance and any pending round survive, including the
original line bet and every spin played so far. The database stays local.
[Try a restart with nine free spins left](docs/walkthroughs/AA-043.md#5-reopen-the-game-yourself).

For a paid spin, send `POST /spin` to the API or `POST /api/spin` through
Vite. Send the `sessionId` returned by startup, a fresh `requestId` for
the press and the `lineBet` in cents. The server chooses the symbols.
If the reply is lost, send the same request again with the same IDs.
SQLite saves the result and balance change together. Even after an API
restart, retrying a saved request returns its original reply without
another charge. Use a fresh request ID for each new action in the session,
including free spins and acknowledgements. A late reply shows the balance
at the time of that action. Use `/init` for the current balance and round.
[Compare a retry with a new press](docs/walkthroughs/AA-044.md#5-retry-a-spin-after-restarting).

Databases from card 043 keep their existing sessions. Replies from before
the upgrade were held in memory, so use `/init` to recover those games.
[Replay one spin on a temporary server](docs/walkthroughs/AA-027.md#6-replay-the-requests)
to see the result without changing the page's practice balance.

When testing the API separately from the browser, send `POST /freespin`
or `POST /api/freespin` through Vite after a free-spin award. Include the same `sessionId`, a new
`requestId` and the paid reply's `round.id` as `roundId`. Reuse all three
IDs to retry that turn. The server keeps the original line bet. While
the round is open, `round.totalWin` includes the paid win and all free
wins so far. The available balance stays at its value after the stake.
[Try a free spin and a wrong round ID](docs/walkthroughs/AA-040.md#5-replay-the-requests).

The final free spin returns `round.complete: true`. Its `balance` already
includes `round.totalWin`. Retrying the final request returns the same
reply. Sending a fresh free-spin request for that round returns
`NO_ROUND_IN_PROGRESS`. Reopening the session with `/init` still shows
the finished result with `acknowledged: false`.
[Replay a lost final reply](docs/walkthroughs/AA-041.md#5-replay-a-lost-reply).

When the player dismisses the result, send `POST /ack` to the API or
`POST /api/ack` through Vite. Include the same `sessionId`, a fresh
`requestId` and the finished result's `round.id` as `roundId`. The reply
contains the request ID and unchanged balance. Now `/init` returns
`round: null`. If the reply gets lost, retry with the same three IDs.
Starting a new paid spin also dismisses the previous result once the
server accepts the bet.
[Replay a lost acknowledgement](docs/walkthroughs/AA-042.md#5-replay-a-lost-acknowledgement).

The server's [round log](src/server/storage/round-log.ts) keeps one record
per spin. `readRoundLog(db, sessionId, roundId)` reads those records in
play order without changing the balance. History starts with spins played
on card 045 or later. The lookup is local to the server.
[Try a replay with 20 free spins](docs/walkthroughs/AA-045.md#5-replay-the-round-from-storage-alone).

Press Ctrl+C in each terminal to stop the servers.

</details>

## Reproduce a known screen in tests

To [follow one losing spin](docs/walkthroughs/AA-030.md) without starting
the browser or either development server, run this from the repository root.

```sh
SHOW_SPIN=1 npm test -- tests/acceptance/paid-round.test.ts --silent=false
```

The test prints the spin reply and checks all five columns of three symbols.
It reopens the same session to verify that the server kept 124,900 cents
after the $1.00 stake. The test closes its temporary server automatically.

Run `npm test -- src/server/http/forced-stops.test.ts` to check a loss,
an Angler Wild win and a three-scatter trigger. The tests start their
own listeners. Only the test server accepts `force.stops`. The regular
server rejects it with HTTP 400 before taking a stake.
[Compare both servers with the same request](docs/walkthroughs/AA-029.md#6-replay-the-three-requests).

To check all 24 screens, 30 paid spins and six complete rounds against
the [supplied examples](tests/fixtures/test-vectors.json), run the rules tests together.

```sh
npm test -- src/rules/score-window.test.ts src/rules/paid-spin.test.ts tests/acceptance/round-vectors.test.ts
```

In the round tests, spin 0 is the paid spin. Spin 1 is the first free spin.

To play scripted round 2 through the HTTP routes, run the
[feature round test](tests/acceptance/feature-round.test.ts). It starts its own
local servers and reopens one temporary SQLite file.

```sh
npm test -- tests/acceptance/feature-round.test.ts
```

After the restart the same player has 138,475 cents and all 21 screens.
After dismissal the balance stays the same and `/init` returns
`round: null`. [Trace the last win and its retry](docs/walkthroughs/AA-046.md).
