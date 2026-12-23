# Portrait playtest

**24 passed · 0 failed · 23 December 2026**

Game build `7260ccc` · Ubuntu 26.04 · Intel HD Graphics 630 · Chromium 159.0.8154.6 with mobile touch emulation at 390 × 844 CSS pixels.

[One frame per case](portrait.jpg) · [Two Wilds in three frames](portrait-18.jpg) · [Stereo recording](portrait.mp3) · [Walkthrough](../walkthroughs/AA-120.md)

## What changed when the screen stood upright

WIN sits above BALANCE and TOTAL BET. Spin is centred underneath. In Deep Dive the multiplier and spin counter move from the sides of the reels to the top left and top right. The single line immediately below the reels carries the payline number, calculation or award. The [landscape review](landscape.md) used the same game code and the same 24 stop lists.

These measurements use CSS pixels, with three device pixels per CSS pixel. The safe margins reserve room for phone cutouts and navigation. We checked the eight main controls by tapping them and verifying the response, including the two adjacent bet controls. All money labels fit inside the safe area without overflowing.

| Viewport | Top / bottom margins | Minimum target at this scale | Smallest button side (− and +) | Spin diameter |
|---|---|---:|---:|---:|
| 390 × 844, all cases | 47 / 34 | 27.44 | 30.33 | 101.11 |
| 320 × 640, controls only | 24 / 16 | 22.52 | 24.89 | 82.96 |

## How to replay

Use a fresh $1,250 practice balance and a $1 bet at normal speed with sound on. The [browser test server](../../tests/browser/game.ts) accepts the [scenario IDs](../../tests/fixtures/qa-forcing.json) in order. For 16–24, play `base_trigger_3` first, then tap Continue. WIN starts at $2 with ten free spins and a ×1 multiplier. For the cap repeat, follow that trigger with `free_five_wilds_line` three times.

Clip times are minutes and seconds. A second time marks a repeat. The free-spin clips omit the repeated trigger. The recording uses the browser mix with short fades between excerpts and a common 0.8 gain for export. We checked screenshots, server replies, Web Audio playback events and the recorded waveforms against the game cues. The review used desktop Chromium with simulated touch and rotation. It did not include a physical handset or a listening test on speakers.

## Portrait results

| # | Scenario ID | Verdict | Portrait picture and controls | Sound | Clip |
|---:|---|---|---|---|---|
| 01 | `base_no_win` | Passed | Five reels settled without lit cells. WIN cleared to $0.00 above the $1,249.00 balance and $1 bet. | Five reel stops. No win cue. | 0:00 |
| 02 | `base_wild_substitutes` | Passed | The Angler joined two A symbols. Three frames lit above LINE 16 PAYS $0.50. The balance rose once to $1,249.50. | Wild landing, small win and one line tick. | 0:03 |
| 03 | `base_win_below_bet` | Passed | The first play showed line 12 under the reels. Turning off below-bet celebrations removed frames and the count. Both showed $0.50 and a $1,249.50 balance. | Small jingle and count only on the first play. | 0:08 · 0:13 |
| 04 | `base_win_medium` | Passed | Seven paths together, then lines 1, 4, 7, 10, 12, 17 and 20 one at a time. Spin cleared the paths and $2.75. | Medium win, then seven line ticks. | 0:17 |
| 05 | `base_win_large` | Passed | Three paths and a $5 count above the controls. No title or coins covered the reels. | Large cue. The count loop ran for 1,595 ms. | 0:31 |
| 06 | `base_win_19_75x` | Passed | Seven paths paid $19.75. The ordinary count fit between the reels and the balance. No BIG title or coins. | Large win and count ending. No BIG hit. | 0:38 |
| 07 | `base_win_20x` | Passed | BIG appeared at $20 over four Jack lines. One tap revealed $20 and a second dismissed the title. Balance stayed $1,269. | One BIG hit. Coins stopped on the first tap and title music on the second. | 0:45 |
| 08 | `base_big_win` | Passed | The centred BIG title and falling coins cleared at $20.25. All three winning paths had shown first. | Base music dipped and returned. Both celebration loops ended. | 0:53 |
| 09 | `base_mega_win` | Passed | BIG changed to MEGA as the count passed $50. Both the full count and the skip showed $53 and a $1,302 balance. | One tier change on the full count. The skip went straight to the ending. | 1:05 · 1:21 |
| 10 | `base_tease_12` | Passed | Reels 3, 4 and 5 glowed in turn. Tapping Stop below the reels during the first hold cancelled the rest. WIN stayed $0. | Three rises ended at the landings. Stop cut the first rise and gave one combined stop. | 1:29 · 1:37 |
| 11 | `base_tease_34` | Passed | Only the rightmost reel held after Scatters on 3 and 4. Three lines paid $0.75. | One rise for reel 5, then a small win. | 1:40 |
| 12 | `base_tease_15` | Passed | Scatters at opposite edges left no reel to hold. LINE 15 PAYS $2.00 fit under the reels. | Two Scatter landings and a medium win. No rise. | 1:47 |
| 13 | `base_trigger_3` | Passed | Reels 4 and 5 held. Three Scatters paid $2. Continue on the 10-spin panel opened Deep Dive with ×1 above the reels. | Two rises, one trigger, dive and free-spin music. | 1:53 |
| 14 | `base_trigger_3_early` | Passed | Three Scatters landed by reel 3. Reels 4 and 5 still held. All three Scatters pulsed and $2 showed before the 10-spin panel. | Three rises and one trigger. | 2:06 |
| 15 | `base_trigger_4` | Passed | Four Scatters paid $10. The 15-spin panel led to 0/15 above the right edge. The base Wild left the meter at ×1. | Four Scatter landings, a Wild and one trigger. | 2:21 |
| 16 | `free_no_win_no_wild` | Passed | The top-right counter advanced from 1/10 to 2/10. The left meter stayed at ×1 and WIN stayed $2. | The next spin started without a count or win cue. | 2:34 |
| 17 | `free_wild_no_win` | Passed | One orb travelled from reel 3 to the upper-left meter. It reached ×2 on a loss. WIN stayed $2. | One flight and one step. No win cue. | 2:38 |
| 18 | `free_two_wilds_win` | Passed | Two staggered orbs raised ×1 to ×3 before WIN counted from $2 to $3.50. The $0.50 × 3 calculation fit below the reels, including after a mid-flight turn. | Two flights and two steps before the medium cue on both plays. | 2:43 · 2:50 |
| 19 | `free_three_wilds` | Passed | Three orbs reached the upper-left meter. At ×4 the strip showed $0.25 × 4 = $1.00. WIN reached $3. | Three rising steps before the medium win. | 2:57 |
| 20 | `free_tease` | Passed | Reels 4 and 5 held. Two paths paid $2.75, bringing WIN to $4.75. The counter advanced to 2/10 at ×1. | Two rises and a medium cue. No retrigger. | 3:05 |
| 21 | `free_retrigger` | Passed | The $2 prize brought WIN to $4 before +10 FREE SPINS appeared below the reels. Counter 1/20 and meter ×1. | One retrigger after the count. | 3:14 |
| 22 | `free_retrigger_5` | Passed | Five Scatters paid $50 before the +25 banner. The top row showed ×1 and 1/35. WIN reached $52 without a BIG title. | Large win and one retrigger. No title music. | 3:24 |
| 23 | `free_largest_screen` | Passed | Five flights took the meter to ×6. The full $181.00 × 6 = $1,086.00 calculation fit on one line. WIN reached $1,088 without a title. | Five steps and a large count. No BIG hit. | 3:37 |
| 24 | `free_five_wilds_line` | Passed | Five centre-row Anglers paid $1,078.50 at ×6. Repeating the screen three times after a fresh trigger ended with EPIC and a $5,000 total panel showing three spins. | Five steps on the first spin. One maximum-win cue on the third, then the total cue. | 3:46 · 3:55 |

**Rotation check.** In case 18, the first simulation applied the new margins after the resize, leaving the previous side margins in portrait. Setting the margins before each resize let the game read the correct space. Turning to 844 × 390 during the first flight and back to 390 × 844 restored the full portrait width. The two meter steps and the $3.50 total agreed in both runs.

**Findings.** All 24 portrait cases matched their expected outcomes. No game defect, console error or warning reproduced in the 29 indexed plays. No follow-up fix was needed.
