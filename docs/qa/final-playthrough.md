# Practice playthrough for 9eb2e22

This report covers an earlier build. See the [current release](../release.md) for the live checks.

**Candidate** · `9eb2e22` · client `1.0.0` · math `1.0.0` · 24 December 2026

**Playthrough and browser console passed. Release remains on hold.** All 321 rounds reconciled. I found no reproducible game failure requiring a fix card. The [release checks](#release-decision) still need evidence for this build.

## What ran

- I checked the [AA-126 package](../walkthroughs/AA-126.md) with `sha256sum releases/abyss-aglow-9eb2e22.tar.gz`. The archive matched `58751c8a20eb74f2f19a2e3ac7f85da1cd538d744f4b56afd4999d6d267a1ef7`. In a fresh extraction outside the checkout, `node start.mjs --check` passed. I started its practice server with the [isolated launcher](../../tools/package-smoke.ts) and a new save.
- Ubuntu 26.04.1, Node.js 26.13.0, headless Chromium 159.0.8154.6 with GPU rendering. I used Playwright for mouse clicks, taps, typing and resizing in one tab. I reviewed screenshots, browser events, replies and audio levels as the game ran. The packaged server drew the results. I used the game’s Autoplay at real speed without forcing any outcomes.
- Desktop 960 × 540, emulated touch portrait 390 × 844 and landscape 844 × 390, all in CSS pixels. A turn here means resizing the viewport. Physical rotation, low-end phone performance and listening on speakers or headphones remain outside this check.
- The first paid request was at 16:22:59.581 UTC. The last round settled at 16:46:01.896. That is 23 min 02.315 s elapsed, including time spent looking at results and changing options. The [16 runs](AA-127/runs.csv) add up to **20 min 16.528 s** of play. Each row covers one manual spin or Autoplay run, from its first paid request to the final settled WIN and BALANCE. Durations include the game’s Autoplay intervals and exclude gaps between runs. Times in the file are milliseconds from the first paid request. Money is in cents.

## What to try again

Count paid rounds from 1 and reels from 1 on the left to 5 on the right. To repeat a check, use the same controls when the situation arises. The next playthrough will draw different symbols.

| Check | Action and observation |
|---|---|
| Spin feel | Let a loss finish. The first Spin click took 2.25 s to return to ready. From paid request to settlement, the median was 2.296 s on 180 ordinary losses and 0.962 s on 41 Turbo losses. Both exclude Stop taps and extra Scatter waits. Five separate landings were easier to follow at normal speed. |
| Quick stops | Tap the main button again while it shows Stop. On round 2 at 00:04 the second tap came 467 ms after the click. Chromium started the combined stop sound 130 ms later. The control was ready 313 ms after Stop. One paid request, WIN $0.00, balance $1,248.00. On 112, lines 4 and 20 still alternated after Stop. Each paid 50¢. |
| Readable wins | Keep watching after the count. Round 14 broke a run of 13 losses. Four Jack lines paid 25¢ each. The $1.00 total stayed visible as line 4 appeared. On [61](AA-127/061-payout.jpg) the three Kings and 50¢ payout were clear. The short “YOU WON” message describes the prize. Read it beside the $1 stake and the balance, which fell by 50¢. |
| Long Scatter waits | Let the reels run after two Scatters. On [48 at 03:10](AA-127/048-wait.jpg) they landed on reels 1 and 2. The highlight moved right and the last three reels landed at 3.01, 4.81 and 6.61 s. The miss settled at 6.80 s. The third wait dragged, though each highlight showed progress. With two holds, the whole spin took 5.30 s on both 241 (bonus) and 249 (miss). I aimed for Stop during 249, but the tap reached 250. That spin settled its reels 313 ms after Stop and paid $3.25. |
| Autoplay | Cancel a run of 25 while spinning. On 32 the current result finished and seven future starts were cancelled. With a 49¢ win limit, 61 paid 50¢ and stopped a new 25 after three starts. With a $1,182.25 balance limit, 170 landed exactly there and continued. At $1,181.25, 171 stopped. The 100 paid starts from 172 through 271 included two bonuses without using up extra starts. |
| Sound | Switch Sound off while the reels move, turn the screen and switch it back. The sampled peak at the browser output (1 is full scale) went from 0.102 to 0 on 194, stayed 0 in portrait on 195 and returned to 0.318 on 196. With only Music off on 29 the music level was zero while effects stayed enabled. The sampled output was still active. |
| Rotation | Turn mid-spin on 33 and during [free spin 4 of round 52](AA-127/052-turn.jpg). Round 33 settled once at $1,222.00. In round 52 the landscape layout showed 4/10, ×2 and WIN $3.50. Back in portrait the [final panel](AA-127/052-total.jpg) showed $5.50 and 10 spins. Both WILD and SCATTER labels remained legible in the narrow layout. |

## Follow the bonus money

WIN includes the triggering prize. BALANCE stays at the amount after the $1 charge while the browser presents the bonus. Each row below ends with one credit to that balance.

| Round | Trigger | Free spins | Round total | Balance before credit → after | What followed |
|---:|---:|---:|---:|---|---|
| 52 | $2.00 | $3.50 | $5.50 | $1,212.25 → $1,217.75 | Six paid starts left. Autoplay resumed. |
| 119 | $2.50 | $27.25 | $29.75 | $1,182.75 → $1,212.50 | Stop on free spins was on. All ten free spins played and the 18 unused starts were cancelled. |
| 208 | $2.00 | $136.00 | $138.00 | $1,170.75 → $1,308.75 | The final Wild collections came before the count. Autoplay resumed with 63 left. |
| 241 | $2.00 | $1.00 | $3.00 | $1,300.25 → $1,303.25 | Turned on free spin 2. The meter stepped from ×1 to ×2 once. Autoplay resumed with 30 left. |

Try Stop on a free spin. In round 208, the reels settled 312 ms after Stop on free spin 4. The Wild still counted. The meter went from ×2 to ×3 before $1.50 became $4.50. WIN moved from $4.75 to $9.25.

Free spin 10 was the best pacing check. Compare [×5 with a reel still turning](AA-127/208-before.jpg) and [×8 with the six paying paths](AA-127/208-after.jpg). Three Wilds on reels 1, 3 and 4 sent overlapping lights. The meter stepped at 3.18, 3.35 and 3.51 s from the free request. The three steps were quick, but the final equation stayed readable. I’d keep this speed. $10.00 already on WIN plus $16.00 × 8 gave $138.00. The celebration reached EPIC. The balance rose once when the game returned to the surface.

## Browser and balance checks

From before navigation to the [last screen](AA-127/321-final.jpg), Chromium reported **0 console warnings, 0 console errors, 0 uncaught page errors, 0 failed requests and 0 non-success HTTP responses**. One Playwright tap targeted a bonus introduction after it had advanced automatically. The control was already hidden, the tap timed out in the driver and the free spins continued. I counted that as automatic entry.

All 368 game requests had replies. There was one session start, two history reads, 321 paid starts, 40 free spins and four bonus acknowledgements. I deducted 100¢ per paid start, summed each round’s prizes and added them once when the server marked the round complete. I compared the settled WIN and BALANCE before each next paid request and at the end. All 321 pairs matched.

**$1,250.00 − $321.00 + $332.75 = $1,261.75** in simulated credits. This short session says nothing about the long-run return.

## Rare cases reviewed separately

The [landscape](landscape.md) (`43c2206`) and [portrait](portrait.md) (`7260ccc`) reports used deliberately chosen reel stops. These are historical comparisons only.

- Cases 03 and 10 show a 50¢ payout with the celebration disabled and a Stop **during** the first Scatter hold. The payout stayed the same in 03. The remaining holds cleared in 10.
- Case 06 shows an ordinary $19.75 count. Case 07 shows BIG at $20.00. On the $20.00 win, one tap completed the count and a second dismissed the title.
- Case 18 shows two Wilds raising ×1 to ×3 before a 50¢ win became $1.50. Cases 22–24 cover 25 extra spins, the $181 × 6 display and the $5,000 ceiling. Those outcomes did not occur in this run.

## Release decision

`npm run check:release -- 9eb2e22` exited 1. None of the 48 layout verdicts match this build. Recovery, paytable and simulation in the [evidence record](release.json) identify `bfb0f5e`. The phone soak is missing. Keep release on hold until the checks cover the same candidate.
