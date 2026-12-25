# Landscape playtest

Game build `5bb9c56` · Chromium 159 on Linux · 960 × 540 CSS pixels · desktop browser with touch input

**24 passed.** Review the [24 frames](AA-144/landscape.jpg), [recorded Web Audio events](AA-144/checks.json) and [local test](../../tests/browser/layout-review.spec.ts). The [earlier review](landscape-bb034d8.md) covers the previous build.

Read the frames from left to right, then down. The first five reels show the settled result after the effects clear. See the [win effects walkthrough](../walkthroughs/AA-144.md) for the celebrations in motion.

Every case started with $1,250 and a $1 stake. For cases 16 through 24 the $2 trigger win is already included in WIN. The wallet stays at $1,249 while the bonus is unfinished. The local harness advanced animation time and checked the five landing sounds against the symbols. We reviewed the pictures and checked decoded playback events. No physical handset, speaker listening or frame-rate measurement was involved.

| # | Scenario ID | Verdict | Picture and result | WIN | Balance | Playback events |
|---:|---|---|---|---:|---:|---|
| 01 | `base_no_win` | Passed | No winning frames. Five ordinary landings. | $0.00 | $1,249.00 | Five ordinary landings |
| 02 | `base_wild_substitutes` | Passed | A Wild completed three A symbols. The three winning cells lit up. | $0.50 | $1,249.50 | 4 ordinary, 1 Wild landings · small win |
| 03 | `base_win_below_bet` | Passed | The first three reels lit for a prize below the stake. | $0.50 | $1,249.50 | 4 ordinary, 1 Scatter landings · small win |
| 04 | `base_win_medium` | Passed | Seven lines paid together and the highlighted symbols stayed in the reel frame. | $2.75 | $1,251.75 | 2 ordinary, 1 Wild, 2 Scatter landings · medium win |
| 05 | `base_win_large` | Passed | Three winning paths crossed the Wild. The payout was five times the stake. | $5.00 | $1,254.00 | 4 ordinary, 1 Wild landings · large win |
| 06 | `base_win_19_75x` | Passed | Seven lines paid just below the large celebration threshold. | $19.75 | $1,268.75 | 4 ordinary, 1 Wild landings · large win |
| 07 | `base_win_20x` | Passed | Four Jack lines reached the 20× threshold. | $20.00 | $1,269.00 | 4 ordinary, 1 Wild landings · BIG |
| 08 | `base_big_win` | Passed | Three lines passed the 20× threshold. | $20.25 | $1,269.25 | 3 ordinary, 1 Wild, 1 Scatter landings · BIG |
| 09 | `base_mega_win` | Passed | Jellyfish and Octopus lines paid 53 times the stake. | $53.00 | $1,302.00 | 3 ordinary, 1 Wild, 1 Scatter landings · BIG · MEGA |
| 10 | `base_tease_12` | Passed | The first two Scatters stopped without a third. No win frames remained. | $0.00 | $1,249.00 | 2 ordinary, 1 Wild, 2 Scatter landings |
| 11 | `base_tease_34` | Passed | Two Scatters appeared on reels three and four. Three ordinary lines paid. | $0.75 | $1,249.75 | 2 ordinary, 1 Wild, 2 Scatter landings · small win |
| 12 | `base_tease_15` | Passed | The first and last reels showed Scatters. One line paid. | $2.00 | $1,251.00 | 2 ordinary, 1 Wild, 2 Scatter landings · medium win |
| 13 | `base_trigger_3` | Passed | Three Scatters opened a panel offering ten free spins. | $2.00 | $1,249.00 | 2 ordinary, 3 Scatter landings · bonus opening |
| 14 | `base_trigger_3_early` | Passed | An early third Scatter still offered ten free spins. | $2.00 | $1,249.00 | 2 ordinary, 3 Scatter landings · bonus opening |
| 15 | `base_trigger_4` | Passed | Four Scatters offered fifteen free spins. Continue remained visible. | $10.00 | $1,249.00 | 1 Wild, 4 Scatter landings · bonus opening |
| 16 | `free_no_win_no_wild` | Passed | The first free spin held the meter at ×1 and retained the $2 trigger win. | $2.00 | $1,249.00 | Five ordinary landings |
| 17 | `free_wild_no_win` | Passed | One Wild moved the meter to ×2 without adding a prize. | $2.00 | $1,249.00 | 4 ordinary, 1 Wild landings · 1 meter steps |
| 18 | `free_two_wilds_win` | Passed | Two Wilds raised the meter to ×3. The 50¢ line added $1.50. | $3.50 | $1,249.00 | 2 ordinary, 2 Wild, 1 Scatter landings · medium win · 2 meter steps |
| 19 | `free_three_wilds` | Passed | Three Wilds raised the meter to ×4. A 25¢ line added $1. | $3.00 | $1,249.00 | 2 ordinary, 3 Wild landings · medium win · 3 meter steps |
| 20 | `free_tease` | Passed | Two Scatters stopped short of a retrigger. Two lines added $2.75. | $4.75 | $1,249.00 | 3 ordinary, 2 Scatter landings · medium win |
| 21 | `free_retrigger` | Passed | Three Scatters added ten spins and $2. The counter showed 1/20. | $4.00 | $1,249.00 | 2 ordinary, 3 Scatter landings · medium win · extra spins |
| 22 | `free_retrigger_5` | Passed | Five Scatters added 25 spins and $50. The counter showed 1/35. | $52.00 | $1,249.00 | 5 Scatter landings · large win · extra spins |
| 23 | `free_largest_screen` | Passed | The five Wilds advanced the meter to ×6. The four-digit total fit the display. | $1,088.00 | $1,249.00 | 5 Wild landings · large win · 5 meter steps |
| 24 | `free_five_wilds_line` | Passed | Five Wilds across the middle row paid with a ×6 multiplier. WIN fit the display. | $1,080.50 | $1,249.00 | 5 Wild landings · large win · 5 meter steps |

The initial review stopped before the 700 ms retrigger cue. Two portrait checks also advanced animation time during asset loading. Waiting for the first audio gesture, letting resources load and checking the configured cue time cleared the six affected cases. The same client files and game rules were used for all checks. No forced result was sent to Cloudflare.
