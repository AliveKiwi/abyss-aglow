# Landscape playtest

**24 passed · 0 failed · 23 December 2026**

Game build `43c2206` from a clean Git archive. Ubuntu 26.04, Intel HD Graphics 630, Chromium 159.0.8154.6 with touch enabled at 960 × 540 CSS pixels. Normal speed, music and effects on. Desktop review with an emulated turn in case 18.

[View one frame per case](landscape.jpg) · [Play the stereo recording](landscape.mp3) · [Follow the walkthrough](../walkthroughs/AA-119.md)

Each play started with $1,250 and a $1 stake. The [test server](../../tests/browser/game.ts) used the [named stops](../../tests/fixtures/qa-forcing.json). For cases 16–24, `base_trigger_3` first awarded $2 and ten free spins at ×1. WIN includes that $2. We compared the rendered pictures, displayed amounts, decoded sound starts and stops, and the recorded browser mix. The sound check covered cue timing and playback in Chromium. No physical speaker or headphone check was made.

Times are minutes and seconds into the recording. A second time marks the repeat. Free-spin clips omit the repeated setup. Short fades separate the excerpts.

| # | Scenario ID | Verdict | Picture and result | Sound | Clip |
|---:|---|---|---|---|---|
| 01 | `base_no_win` | Passed | Five reels stopped with no gold frames. WIN $0.00 and balance $1,249.00. | Five stops, no win cue. | 0:00 |
| 02 | `base_wild_substitutes` | Passed | The Angler joined two A symbols on line 16. Three cells glowed for one $0.50 prize. | Wild landing, small win and one line tick. | 0:03 |
| 03 | `base_win_below_bet` | Passed | Both plays credited $0.50. With below-bet celebrations off, no frames or count. Balance $1,249.50 both times. | Small jingle on the first play only. | 0:08 · 0:13 |
| 04 | `base_win_medium` | Passed | Seven lines together, then 1, 4, 7, 10, 12, 17 and 20. The next Spin cleared the $2.75 display and paths. | Medium cue, then seven line ticks. | 0:17 |
| 05 | `base_win_large` | Passed | Three lines paid $5.00. The count ran for about 1.6 s with no title or coins. | Large cue. Count loop ran 1,614 ms. | 0:31 |
| 06 | `base_win_19_75x` | Passed | Seven lines paid $19.75. Ordinary count with no BIG title or shower. | Large cue and count ending. No BIG hit. | 0:38 |
| 07 | `base_win_20x` | Passed | Four Jack lines, BIG and coins. One tap showed $20. A second closed the title. Balance $1,269. | One BIG hit. The coin loop ended first, then the title music. | 0:45 |
| 08 | `base_big_win` | Passed | Three lines, BIG and falling coins. The title cleared at $20.25. | Base music dipped under the celebration and returned. Both extra loops ended. | 0:52 |
| 09 | `base_mega_win` | Passed | BIG became MEGA as the count crossed $50. Both full and skipped runs ended at $53 with $1,302 in the wallet. | One tier change on the full count. Skip went straight to the ending. | 1:03 · 1:18 |
| 10 | `base_tease_12` | Passed | Reels 3, 4 and 5 glowed in turn. Pressing Stop during reel 3 cancelled the remaining waits. No win. | Three rises ended at the landings. The repeat cut the first rise and played one combined stop. | 1:25 · 1:33 |
| 11 | `base_tease_34` | Passed | Only reel 5 held after Scatters on 3 and 4. Three lines paid $0.75. | One rise on reel 5, then a small win. | 1:36 |
| 12 | `base_tease_15` | Passed | The second Scatter landed on reel 5 at normal pace. Line 15 paid $2. | No rise. Two Scatter sounds and a medium win. | 1:43 |
| 13 | `base_trigger_3` | Passed | Reels 4 and 5 held. Three Scatters paid $2. The 10-spin panel led to the underwater scene at ×1. | Two rises, one trigger, dive and free-spin music. | 1:49 |
| 14 | `base_trigger_3_early` | Passed | Three Scatters landed by reel 3. Reels 4 and 5 still held. The $2 award and group pulse finished before the 10-spin panel. | Three rises and a single trigger. | 2:02 |
| 15 | `base_trigger_4` | Passed | Four Scatters paid $10. The panel offered 15 spins. The base Wild left the opening meter at ×1. | Wild landing, four Scatter landings and one trigger. | 2:17 |
| 16 | `free_no_win_no_wild` | Passed | The counter moved from 1/10 to 2/10. WIN stayed $2 and the meter stayed ×1. | The next spin started without a count. | 2:30 |
| 17 | `free_wild_no_win` | Passed | One orb raised ×1 to ×2 on a loss. WIN stayed $2. | One flight and one step. No win cue. | 2:34 |
| 18 | `free_two_wilds_win` | Passed | Two staggered orbs reached ×3 before $0.50 × 3 paid $1.50. Turning the viewport mid-flight gave the same $3.50 total. | Two flight sounds and two steps before the medium cue. | 2:39 · 2:46 |
| 19 | `free_three_wilds` | Passed | Three flights raised the meter to ×4 before $0.25 × 4 paid $1. WIN reached $3. | Three rising steps, then the medium cue. | 2:53 |
| 20 | `free_tease` | Passed | Reels 4 and 5 held. $2.75 brought WIN to $4.75. The counter advanced to 2/10 at ×1. | Two rises and a medium win. No retrigger. | 3:01 |
| 21 | `free_retrigger` | Passed | The $2 prize raised WIN to $4 before +10 appeared. Counter 1/20, meter ×1. | One retrigger after the count. | 3:10 |
| 22 | `free_retrigger_5` | Passed | Five Scatters paid $50. Then +25 and 1/35 appeared at ×1. WIN reached $52 with no BIG title. | Large win and one retrigger. No title music. | 3:19 |
| 23 | `free_largest_screen` | Passed | Five flights, then eight lines paid $181 × 6 = $1,086. WIN reached $1,088 without a title. | Five steps and a large count. No BIG hit. | 3:32 |
| 24 | `free_five_wilds_line` | Passed | Five middle-row Anglers raised ×1 to ×6 and paid $1,078.50. Three plays after a fresh trigger reached the $5,000 cap. | Five steps on spin one. One maximum-win cue on spin three, then the total. | 3:41 · 3:50 |

**Defects.** None reproduced in the 29 completed playthroughs. No console warnings or errors in these runs. The cap check used `base_trigger_3` followed by `free_five_wilds_line` three times. The server credited $1,942.25 of the last $2,876 prize to end at exactly $5,000. The total panel showed three free spins.

This report covers landscape presentation on this build. Long-session performance and the portrait review are separate checks.
