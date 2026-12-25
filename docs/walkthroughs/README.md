# Abyss Aglow walkthroughs

If this is your first slot game, start with [card 001](AA-001.md). If you've reached the balance screen in [card 012](AA-012.md), start with the spin below.

| Question | Where to start |
|---|---|
| How does the game open and reach the server? | [001–006 · Boot](AA-001.md) |
| Where does the player's balance come from? | [007–012 · First session](AA-007.md) |
| How do five numbers become a screen, a payout and sometimes free spins? | [013–022 · Base rules](AA-013.md) |
| How does the server charge once for a paid spin, even after a retry? | [023–030 · Paid spin](AA-023.md) |
| How do free spins and the Lure Multiplier work in Deep Dive? | [031–039 · Free-spin rules](AA-031.md) |
| How does the server play free spins, pay once and replay a finished round? | [040–046 · Complete round](AA-040.md) |
| How do we play a spin and check the result in the browser? | [047–056 · First playable](AA-047.md) |
| How do the reels move and play sounds in time? | [057–067 · Reels & sound](AA-057.md) |
| How does the browser explain winning lines and let players watch or skip a Big Win? | [068–076 · Wins](AA-068.md) |
| How does Deep Dive show Wilds, wins and extra spins? | [077–089 · Deep Dive](AA-077.md) |
| Which button presses can spend a stake, and how can I replay a round safely? | [090–100 · Controls](AA-090.md) |
| How does the game handle a lost reply, a refused bet, a stale session, a reload, a hidden tab or a screen rotation? | [101–109 · Recovery](AA-101.md) |
| How do we check cues, all 24 named spins, phone layouts, audio, download size, startup time, texture memory, frame rate and long Autoplay sessions? | [110–118 · Device checks](AA-110.md) |
| How do the same 24 cases look and sound when the screen turns? | [119 · Landscape](AA-119.md) · [120 · Portrait](AA-120.md) |
| How much did the game pay back when two bets produced twelve spins? | [121 · Release](AA-121.md) |
| Can the total return look right when the prizes are split incorrectly? | [122 · Check 100 million rounds](AA-122.md) |
| What happens if the browser asks for ten free spins? | [123 · Check the release package](AA-123.md) |
| How can a bonus still open when its title picture is missing? | [124 · Run the checks on a clean build](AA-124.md) |
| Why can two reports with 24 passes each still block release? | [125 · Check the release evidence](AA-125.md) |
| Can I unpack the game elsewhere and play a spin without the project folder? | [126 · Package the practice game](AA-126.md) |
| Does tapping Stop change the prize or charge another stake? | [127 · Play the candidate for 20 minutes](AA-127.md) |
| Can a new reviewer play a round and tell what still blocks release? | [128 · Hand off the practice game](AA-128.md) |
| Where can the game run while the developer’s computer is off? | [129 · Hosting on Cloudflare Free](AA-129.md) |
| How does a reload find my unfinished bonus when everyone sends the same practice label? | [130 · Private practice balances](AA-130.md) |
| Can another browser spend my credits or read the result of a lost spin? | [131 · Check who owns each request](AA-131.md) |
| When the server is busy, how can the game retry a spin without charging twice? | [132 · Traffic limits and retries](AA-132.md) |
| How does Deep Dive survive a restart or a game update? | [133 · Keep SQLite saves across updates](AA-133.md) |
| How can we prove the host received the reviewed game? | [134 · Deploy the verified archive](AA-134.md) |
| How do we try the real cloud game before publishing a link? | [135 · Test a private HTTPS preview](AA-135.md) |
| What if two guests have the same balance? | [136 · Play in two independent browsers](AA-136.md) |
| How can we spot a broken API without creating test guests? | [137 · Detect a page or API outage](AA-137.md) |
| Will undoing an update erase a new win? | [138 · Rehearse restore and rollback](AA-138.md) |
| What should the two-Wild win look and sound like in both layouts? | [139 · Review both layouts](AA-139.md) |
| Which evidence supports this exact package? | [140 · Check the hosted candidate](AA-140.md) |
| Can a healthy site still prevent play? | [141 · Connect the domain and verify HTTPS](AA-141.md) |
| How can I see a specific win, replay it or check the lighting? | [143 · Sandbox](AA-143.md) · [144 · Ocean effects](AA-144.md) |
| How do we know the public game preserves the right balance? | [142 · Launch the practice game](AA-142.md) |

Each card starts with **Understand what we're building**. Follow the example by hand, then compare it with the test, the first failure and the working code. The same spin appears throughout the base rules so you can see how the pieces fit together.

The failures and test counts in each lesson describe that card's original build. File links open your current checkout. See the [setup instructions](../../README.md#set-up) to install the project and [run it locally](../../README.md#run-locally).

## Follow one spin

Imagine a player opens Abyss Aglow and sees **$1,250.00**. That's their simulated **balance**, the money available to play. Card 012 puts it on the page. Cards 013–022 build the calculations behind a future Spin button. You can run them in tests while the page still shows only the balance.

### How much would the player spend?

A **reel** is one vertical column of symbols. A **payline** is a fixed path that picks one symbol from each of the five reels. Paths can bend and overlap, so three visible rows can support 20 different paths. Every paid spin plays all 20.

At the default setting, the **line bet** is 5 cents. The **stake** is the price of one paid spin, 20 × 5 cents = **$1.00**. The rules measure wins in **credits**. In this game one credit is worth one line bet, so 20 credits equal one stake at any allowed bet.

### What lands on the reels?

Use **spin 5**, the fifth example in `baseSpins` in [the test data](../../tests/fixtures/test-vectors.json). Each reel has an ordered list of symbols called a **strip**. A **stop** is the position of the top visible symbol on that strip, counting from zero. Read that position and the next two on each reel. The 15 visible symbols together are the **window**.

```text
Reel       1     2     3     4     5
Stop      13    45    11    28    33
Top        J    H3    TEN   SC    H1
Middle    H1    WD    TEN   H2     A
Bottom     A     A    SC    H4    SC
```

The [symbol list](../../src/game-data/abyss-aglow.math.json) uses short names so we can write down a screen before we have artwork. `H1` through `H4` are Octopus, Jellyfish, Turtle and Seahorse. `A`, `J` and `TEN` are playing card ranks. The two special symbols in this example are `WD` (wild) and `SC` (scatter).

### Why does this screen pay?

1. **Read the middle row from the left.** The Octopus (`H1`) is followed by an Angler Wild (`WD`). A wild can stand in for an Octopus. The Ten ends the match. The **paytable**, our list of rewards for matching symbols, pays 5 credits for that pair.
2. **Check the other paths.** Lines 1, 16 and 17 all start on that pair, then take different rows on reel three. No other lines win. That's 3 × 5 = **15 line credits**.
3. **Look across the entire window.** A Bathysphere Scatter (`SC`) counts wherever it lands. Find all three. Together they pay two whole stakes, or **40 credits**, and award **10 free spins**. Those spins can be played without another stake.
4. **Keep the units separate.** The paid spin awards 15 + 40 = **55 credits**, worth **$2.75** at 5 cents per credit. That's the payout for this spin before subtracting any cost. A **round** includes the paid spin and any free spins it awards, so we still need those 10 results to know the final round payout.

To see this exact example in code, [replay spin 5](AA-022.md#5-replay-spin-5). To learn how to build it, start at [card 013](AA-013.md).

**Through card 056**, the browser can open a practice session, [prepare a drawing surface](AA-047.md), [fit the game to the screen](AA-048.md), [load the base artwork](AA-049.md), [draw the frame](AA-050.md) and [place the latest 15 symbols](AA-051.md). The player can [choose a stake](AA-052.md), [send one spin](AA-053.md) with a tap or Space, [read WIN and BALANCE separately](AA-054.md) and [see which cells paid](AA-055.md). A [browser test](AA-056.md) now plays a loss and an Angler win twice, checking both the money and the pictures.

A client can [send a paid spin over HTTP](AA-027.md) and [retry the same request](AA-028.md) if the reply gets lost. The server [checks the bet](AA-024.md), [draws fresh stops](AA-023.md) and [pays a finished spin](AA-025.md). For spin 5 it [keeps the round open](AA-026.md). The $1.00 stake leaves $1,249.00 available. The $2.75 award stays in the round while 10 free spins remain.

The Angler helped three lines pay on spin 5. Does it also double the next win? [Deep Dive starts at ×1](AA-031.md). The player keeps the 5-cent line bet and all 10 spins. Only Anglers that land during free spins can raise the multiplier.

Try two free spins on the feature's own strips. First, [an Angler lands on a loss](AA-033.md). The multiplier rises to ×2 with nine spins left. Then [a quiet free spin](AA-032.md) leaves the multiplier at ×2 with eight spins left. Neither spin pays, so the round still holds $2.75.

How will the player see that first increase? The Angler will send an orb to the meter. [Step the browser clock](AA-057.md) from 250 to 350 milliseconds to catch the release signal at 300. Drawing the flight comes later.

On the third free spin, try [two Anglers and three Aces](AA-034.md). Starting at ×2, the two new Anglers take the meter to ×4. The Aces pay 10 × 4 = 40 credits, worth $2.00. Seven spins remain. The same screen on the first free spin would start at ×1 and pay $1.50.

On the fourth free spin, [three scatters add 10 more turns](AA-035.md). The meter stays at ×4, so the scatters pay 40 × 4 = 160 credits, worth $8.00. Of the 20 spins awarded so far, the player has used four and has 7 − 1 + 10 = **16 spins left**.

[Compare the two totals](AA-036.md). Deep Dive has earned 0 + 0 + 40 + 160 = **200 credits** ($10.00). The whole round includes the original 55 credits too, bringing it to **255 credits** ($12.75) so far.

Now try [five Anglers across the middle](AA-037.md) on free spins 5, 6 and 7. Starting at ×4, the meter climbs to ×9, ×14 and ×19. The first two screens add 32,355 and 50,330 credits, bringing the round to 82,940. The last screen is worth 68,305 credits, but only **17,060** fit under the 100,000-credit limit. Deep Dive ends on spin 7 with the round worth $5,000 at this bet.

Go back to the end of spin 6 at 82,940 credits and ×14. This time land [five scatters](AA-038.md) twice in a row. On spin 7 they pay 14,000 credits and add 25 turns, leaving 38 turns and 96,940 credits in the round. On spin 8 the same five symbols pay the last 3,060 credits. The result keeps all five scatter positions and awards zero extra turns. The round ends at 100,000 credits.

Four of the [six scripted rounds](AA-039.md) start with our 55-credit paid spin. Try round 2. Three scatters on free spin 7 leave 13 turns at ×5. The next three Anglers take the meter to ×8, so five winning lines worth 170 credits pay **1,360 credits**. Round 2 ends at 2,715 credits. Round 6 starts the same way and ends with just the original 55 credits.

A [separate test server](AA-029.md) can reproduce a paid or free screen from five chosen stops. The regular server refuses requests that choose stops. A [clean loss](AA-030.md) also leaves $1,249.00 available, but reopening that session shows no round to resume.

Now [ask the server for the first free spin](AA-040.md). Two Anglers and three Aces add $1.50. After spin 5 that would bring the round to $2.75 + $1.50 = $4.25. Card 040 starts with a different paid screen where only the scatters win, so its round reaches $2.00 + $1.50 = **$3.50**. Both leave $1,249.00 available and nine free spins remaining.

Keep card 040's $3.50 and let all nine remaining spins pay zero. The [last spin settles the round](AA-041.md), bringing the balance to **$1,252.50**. If the final reply gets lost, retrying it still shows $1,252.50. An extra payout would put the balance at $1,256.00.

Reload before dismissing that $3.50 result and the server returns all 11 spins. [Acknowledge the result](AA-042.md) and reload again. The balance stays at **$1,252.50** and there’s no round left to show.

Replay that example from a fresh $1,250.00 session. Double the line bet to 10 cents and stop the server just after the first free spin. The stake doubles to $2.00 and the round has earned $7.00. [Reopen the session after a restart](AA-043.md). The player still has **$1,248.00** available, nine free spins left and a ×3 multiplier.

What if the server restarts after charging for a spin but before the reply reaches the player? Try a $2.00 losing spin in a fresh session. [Retry the same press](AA-044.md) and the balance stays at **$1,248.00**. A new press that also loses brings it to $1,246.00.

Return to scripted round 2 at 5 cents per line. After dismissing the result, [read the 21 recorded spins](AA-045.md). Free spin 7 added ten turns and $10.00 to the round. The wallet stayed at $1,249.00 until free spin 20 paid the whole $135.75, bringing it to **$1,384.75**.

Now [lose the last reply and restart the server](AA-046.md). Two Octopuses on line 20 earned $3.50. The recovered $1,384.75 already includes that win. Retry the last turn, dismiss the summary and check that the player is ready for another spin at the same balance.

## Milestone 01 — Boot

Follow a request from the page to the local service. By the end you can tell whether a blank game comes from a missing file, an unreachable server or a request going to the wrong place.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-001 | [Scaffold a blank browser app](AA-001.md) | The page could name a script that didn’t exist. |
| AA-002 | [Display the game name with Vitest](AA-002.md) | The function returned the right title while the browser tab stayed blank. |
| AA-003 | [Answer a health check on a local server](AA-003.md) | `GET /health` returned `404`. |
| AA-004 | [Reach the server from the browser](AA-004.md) | Vite returned HTML with `200 OK` instead of the health JSON. |
| AA-005 | [Keep browser and server imports separate](AA-005.md) | The browser could import server code. |
| AA-006 | [Run the same checks before each commit](AA-006.md) | A broken assertion had to stop the build. |

## Milestone 02 — First session

Trace `125000` from the server's session store through the startup reply to `$1,250.00` on screen. See why a missing reply and a confirmed zero balance need different displays.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-007 | [Read the public bet settings](AA-007.md) | The public response exposed internal fields and shared a mutable array. |
| AA-008 | [Open a practice session](AA-008.md) | A second player inherited the first player’s balance. |
| AA-009 | [Serve the initial game settings](AA-009.md) | The same token received a different session ID on each request. |
| AA-010 | [Reject the wrong math version](AA-010.md) | The client accepted incompatible math after a successful request. |
| AA-011 | [Format money once](AA-011.md) | Formatting the largest safe integer lost one cent. |
| AA-012 | [Show a real balance on the blank page](AA-012.md) | The unit tests passed while the page still made no startup request. |

## Milestone 03 — Base rules

Use the same example throughout. Cards 013–015 establish the cost and screen, 016–019 explain each line win, and 020–022 complete the paid spin. The individual tests also use smaller examples so you can isolate each rule.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-013 | [Convert a line bet to a total stake](AA-013.md) | Both a fraction and a bet between levels produced whole totals, so we had to check the input first. |
| AA-014 | [Read three symbols from one reel](AA-014.md) | A slice at the final stop returned one symbol. Wrapping the starting stop also hid invalid input. |
| AA-015 | [Build the five-reel window](AA-015.md) | The first column matched, but four were missing. Each reel needed its own stop. |
| AA-016 | [Trace one of the 20 paylines](AA-016.md) | Using the line number as an index selected the next path and left line 20 with no path. |
| AA-017 | [Pay a matching run from the left](AA-017.md) | Returning zero passed both misses. The Octopus pair exposed the missing payout. |
| AA-018 | [Choose the better wild payout](AA-018.md) | A tie paid 10 credits correctly but left the third winning cell out of the result. |
| AA-019 | [Add all winning lines once](AA-019.md) | Three lines paid on the same two Octopuses. Combining wins by position would lose 10 credits. |
| AA-020 | [Count scatters anywhere](AA-020.md) | Two scatters paid zero, but an empty result lost both positions. Five aligned scatters paid once for the screen. |
| AA-021 | [Check the 24 supplied windows](AA-021.md) | Window 21 had all three line wins, but its 40-credit scatter award and 100-credit total were missing. |
| AA-022 | [Resolve a paid spin from its five stops](AA-022.md) | Two spins paid 55 credits through different combinations of symbols. Only one awarded free spins. |

## Milestone 04 — Paid spin

Follow the server's part of a paid spin, starting with how it chooses the five positions that the rules will score.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-023 | [Draw a stop for each reel on the server](AA-023.md) | Five valid stops could come from one draw copied five times. Recording each request exposed the other four missing draws. |
| AA-024 | [Refuse an unaffordable spin](AA-024.md) | With 99 cents left, the server drew five stops and returned −1 cent. Checking the balance first protects those 99 cents while letting exactly 100 cents play. |
| AA-025 | [Pay a normal spin in minor units](AA-025.md) | A loss passed even with the wrong units. Adding 10 credits as 10 cents underpaid line 16 by 40 cents. |
| AA-026 | [Keep a triggering round open](AA-026.md) | The first balance was right, but the server forgot the free spins and charged another dollar. A second request exposed the missing round. |
| AA-027 | [Expose the paid spin endpoint](AA-027.md) | The server could already pay line 16, but a client asking for a spin got HTTP 404. Reopening the session after a successful request checked that the new balance stuck. |
| AA-028 | [Repeat a request without a second debit](AA-028.md) | One press sent twice caused ten draws and two balance changes. Saving the result per session lets a retry return the same five stops without taking another stake. |
| AA-029 | [Allow scripted outcomes only in tests](AA-029.md) | The test server ignored a sixth stop and still charged a dollar. Validating the entire list first protects the balance. |
| AA-030 | [Read a spin from the running service](AA-030.md) | Two losing spins left the same balance. Checking all 15 cells caught a wild where we expected a queen. |

## Milestone 05 — Free-spin rules

Follow the paid spin into Deep Dive. Start with the original bet, count how many spins are still available and keep the free-spin winnings separate from the paid win.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-031 | [Start Deep Dive at one](AA-031.md) | Counting paid Anglers still passed the five-scatter example. The four-scatter screen exposed a starting multiplier of ×2 instead of ×1. |
| AA-032 | [Play one free spin without charging](AA-032.md) | Both sets of strips paid zero at the same stops. Checking the symbols caught an Ace in place of a Seahorse and an extra Angler. |
| AA-033 | [Raise the meter on a losing wild](AA-033.md) | The scorer found the Angler, but the meter stayed at ×1. Playing a second spin checked that the new ×2 survived. |
| AA-034 | [Use every new wild on the current win](AA-034.md) | The meter reached ×3 while three Aces still paid 10 credits. Checking both the line and the total caught the missing 20 credits. |
| AA-035 | [Keep the meter on a retrigger](AA-035.md) | Three scatters paid 120 credits and awarded 10 turns, yet the counter showed zero. Playing spin 11 proved the player could use the extra turns at ×3. |
| AA-036 | [Keep the trigger in the round total](AA-036.md) | Ten losing turns left the feature at zero and the 55-credit round total missing. A winning replay showed why only the latest win belongs in each update. |
| AA-037 | [Credit only the space below the cap](AA-037.md) | All eight lines were right, but only 38,830 of their 57,520 credits fit. A separate example caught seven extra turns when the win reached the limit exactly. |
| AA-038 | [Cancel a retrigger at maximum win](AA-038.md) | The round ended with zero turns left, yet the spin promised 25 more. Checking both counters caught the false award and kept the original 10 turns on record. |
| AA-039 | [Prove all six scripted rounds](AA-039.md) | Resetting the meter after the retrigger would halve the next win. Checking the state after every turn caught the mistake one spin earlier. |

## Milestone 06 — Complete round

Follow the open round on the server. Check what the player can spend, what the round has earned and which turn comes next.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-040 | [Serve the next free spin](AA-040.md) | Treating 200 cents as 200 credits left the first free win correct at 150 cents and inflated the round from 350 to 1,150 cents. Reopening after a wrong round ID confirmed nine turns remained. |
| AA-041 | [Settle the last spin once](AA-041.md) | Both replies said the round was complete but the balance was 350 cents short. Recording each balance change also caught a duplicate payout hidden behind an identical reply. |
| AA-042 | [Dismiss a finished feature](AA-042.md) | With two completed rounds, a late retry returned the original 125,250 cents while the second result stayed available at 125,500. Removing the round ID check let the old ID dismiss the new result. |
| AA-043 | [Save a session across a server restart](AA-043.md) | The original store reset the balance to 125,000 cents and lost nine turns. Reopening SQLite restored 124,800 cents, the 10-cent line bet and both spins. |
| AA-044 | [Commit a reply and wallet change together](AA-044.md) | A failed spin left a 200-cent charge on disk. Retrying a successful spin after restart charged twice. Saving the balance and reply in one transaction fixed both cases. |
| AA-045 | [Record a round for replay](AA-045.md) | When the clock moved back, sorting by time put spin 8 in position 4. Sorting by the spin index restored all 21 screens, including the retrigger, in play order. |
| AA-046 | [Make a full round work over HTTP](AA-046.md) | A fresh test server returned 125,000 cents after the final reply was lost. Reopening the same database restored 138,475 cents and all 21 screens before the retry. |

## Milestone 07 — First playable

Start with the surface that will hold the reels. Follow the same player through a resize and a display restart, then place the symbols, choose a bet, send a spin and read the result. Finish by replaying two known outcomes in Chromium.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-047 | [Open one Pixi canvas](AA-047.md) | A second mount left two canvases. Even a late first startup tried to run its ticker. Giving the latest mount control kept one drawing loop and the same balance. |
| AA-048 | [Fit the stage to the screen](AA-048.md) | Ignoring the phone's margins put the bottom of Spin nearly 5 pixels into the gesture area. Fitting the game inside the safe rectangle left 21 pixels clear. |
| AA-049 | [Load just the base artwork](AA-049.md) | Holding back the Wild left the bar at 94%. Removing its file stopped startup, and a late Octopus could no longer hide the reload message. |
| AA-050 | [Draw the empty reel frame](AA-050.md) | Measuring from the gold border shifted every cell by 40 pixels in landscape and 36 in portrait. The opening has its own top-left corner. |
| AA-051 | [Place the 15 returned symbols](AA-051.md) | Reading columns straight across put an Ace where the third scatter belonged. Looking up each reel and row restored the three scatters, even after rotating the phone. |
| AA-052 | [Choose a bet with plus and minus](AA-052.md) | One press takes the line bet from 5 to 10 cents. Both buttons freeze at $2.00 while the request is pending. Reopening a feature keeps its original stake. |
| AA-053 | [Send one spin from the browser](AA-053.md) | A fast answer can arrive between two taps. We counted requests and every balance change to catch duplicate bets, even when Space stayed down across the reply. |
| AA-054 | [Show the result and settle the balance](AA-054.md) | A loss and a three-scatter trigger both left $1,249.00 available. Only the loss allowed another paid spin. The trigger showed $2.00 won and 10 free spins pending. |
| AA-055 | [Highlight a winning line](AA-055.md) | Line 16 paid two Aces and a Wild. The extra Ace on reel 5 stayed dark. All three frames cleared as the next spin started. |
| AA-056 | [Play a loss and a win in the browser](AA-056.md) | Reloading kept $1,248.50. A fresh test session restored $1,250.00. A second 50-cent win passed the money checks but failed the picture check. |

## Milestone 08 — Reels & sound

Start with the clock that tells the browser when to move a picture or play a sound.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-057 | [Advance motions with one clock](AA-057.md) | A frame jumped from 250 to 350 ms. Checking which cues it crossed caught the Angler's release at 300 ms exactly once. |
| AA-058 | [Scroll one strip behind a mask](AA-058.md) | The first reel wraps from 49 to 0. Resizing after it stopped caught the mask coming back. |
| AA-059 | [Start five reels in sequence](AA-059.md) | Reel 2 waits at 69 ms and starts at 70. A five-second wait still leaves all five rolling. |
| AA-060 | [Switch to blur only at speed](AA-060.md) | At 1,400 pixels per second a jump is refused. At 1,401 the same sprites can move to a distant stop under blur. |
| AA-061 | [Land on the server window](AA-061.md) | A 100 ms reply changed a sharp Ten early. Keeping the old starting position until settlement prevented the swap. |
| AA-062 | [Unlock audio on the first gesture](AA-062.md) | Two gestures opened one mixer. The Web Audio ramp reached 0.55 in 0.6 seconds. |
| AA-063 | [Time the reel sounds to impact](AA-063.md) | Jumping straight from 900 to 2099 ms played three more thuds. The loop lasted one more millisecond. |
| AA-064 | [Give wilds and scatters distinct landings](AA-064.md) | A Wild between two Scatters leaves pitch 2 for the second Scatter. The next spin starts at pitch 1. |
| AA-065 | [Delay only reels after two scatters](AA-065.md) | Scatters on reels 1 and 2 added three holds. Moving the second Scatter to reel 5 removed all three. |
| AA-066 | [Add Turbo stops](AA-066.md) | With four 110 ms gaps, a 1,000 ms minimum moved the first Turbo impact to 560 ms. |
| AA-067 | [Queue a slam stop until the response arrives](AA-067.md) | A Stop at 100 ms waited for the reply at 800 ms. All 15 symbols landed at 920 ms for one stake. |

## Milestone 09 — Wins

Follow the server’s awards onto the settled reels, starting with a spin where seven lines share seven cells.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-068 | [Show all winning paths together](AA-068.md) | Lines 1 and 17 covered each other between two Queens. Separating the strokes between shared centres kept both colours visible. |
| AA-069 | [Explain each line while idle](AA-069.md) | At 300 ms the total message gives way to the first line. Spin must stop the current tick and prevent the next one. |
| AA-070 | [Choose the correct win tier](AA-070.md) | A 19.75× payout still cycles through the lines. Exactly 20× reaches Big. Zero needs its own quiet result. |
| AA-071 | [Count to the exact credited amount](AA-071.md) | Skipping at $9.87 finishes at $19.75. Releasing Skip after it turns back into Spin must never buy another spin. |
| AA-072 | [Show below-bet wins quietly when required](AA-072.md) | With below-bet celebrations off, a $1.00 payout gets the usual count on a $1.00 bet and stays quiet on a $2.00 bet. |
| AA-073 | [Open a Big Win at exactly 20×](AA-073.md) | Seven lines paying $19.75 stay ordinary. Four paying $20.00 open BIG WIN. The base music drops to 35% and returns without restarting. |
| AA-074 | [Climb from Big to Mega and Epic](AA-074.md) | At six seconds a 53× win shows $51.50 and a 120× win shows $75.00 on a $1.00 bet. Both say MEGA. Only the second reaches EPIC. |
| AA-075 | [Skip a big win in two taps](AA-075.md) | The first tap jumps from BIG at $25.00 to EPIC at $120.00. The second restores music and controls. A third tap on the reels leaves the paid request count at one. |
| AA-076 | [Add a bounded coin shower](AA-076.md) | Three seconds of EPIC can send 135 coins through the screen. The browser keeps at most 120 live, reuses fallen coins and clears the shower on the first tap. |

## Milestone 10 — Deep Dive

Follow a paid spin into Deep Dive. Watch the multiplier grow one Wild at a time, then see how WIN and the free-spin counter change when Scatters land again.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-077 | [Play one trigger cue for all scatters](AA-077.md) | Three, four or five Scatters pulse together. One sound plays at 700 ms and the invitation waits until 2,200 ms. |
| AA-078 | [Show the actual free-spin award](AA-078.md) | Four Scatters pay $10.00 and award 15 spins on a $1.00 bet. A tap at 1,199 ms is forgotten. A new tap at 1,200 ms closes the panel and cancels the four-second exit. |
| AA-079 | [Change scenes while the dive covers the reels](AA-079.md) | A slow frame jumped past 800 ms and left the water only 75.1% opaque. Covering the reels first hides the switch of background, strips and music. |
| AA-080 | [Display the meter and free-spin counter](AA-080.md) | A paid Wild leaves the meter at ×1 and the counter at 0/15. A saved ×123 fits both layouts. With one spin left out of ten, the counter reads 9/10. |
| AA-081 | [Request one free spin at a time](AA-081.md) | At 449 ms the counter still reads 0/15. At 450 ms it ticks to 1/15. Holding the reply for five seconds leaves exactly one request in flight. |
| AA-082 | [Launch a lure even on a losing spin](AA-082.md) | One Wild pays $0.00. Its lure leaves 300 ms after landing motions finish and reaches the meter 480 ms later. The meter rises from ×1 to ×2 while WIN stays at $10.00. |
| AA-083 | [Collect multiple wilds in order](AA-083.md) | Five Wilds take the meter from ×1 to ×6 in five visible steps, 160 ms apart. The first number changes at 880 ms and the last at 1,520 ms. |
| AA-084 | [Pay only after the final meter change](AA-084.md) | Two Wilds take the meter to ×3 before line 8 appears. A 50-cent line pays $1.50 and WIN counts from $2.00 to $3.50. |
| AA-085 | [Announce a retrigger with the right count](AA-085.md) | Spin 10 stays at 10/10 until WIN reaches $9.50. The +10 banner changes the counter to 10/20. Spin 11 keeps ×3. |
| AA-086 | [Celebrate the full round once](AA-086.md) | A $2 trigger takes $18 in free spins to the $20 Big Win threshold. One celebration leads to the round summary. |
| AA-087 | [Show a truthful maximum win](AA-087.md) | Five Scatters worth $750 add only $504.25 at the cap. EPIC holds $5,000 for three seconds and the feature ends on spin 7. |
| AA-088 | [Return to the surface after acknowledgement](AA-088.md) | A tap and a five-second timeout share one acknowledgement. The $1,252.50 balance appears once the paid reels are ready. |
| AA-089 | [Play a complete feature in the browser](AA-089.md) | A losing Wild raises the next 50¢ line to $2. The 20-spin round pays $15 and the browser matches the server at $1,264. |

## Milestone 11 — Controls

Start with the $1 bet in [AA-090](AA-090.md). A cancelled press leaves it alone. A completed click can change the selection, which updates [the prices in Info](AA-092.md). Only a paid start asks the server to take a stake.

Try following the number **21** through the last few cards. In [autoplay](AA-096.md) it counts ten paid requests, ten free requests and one acknowledgement. In [the recording](AA-099.md) it counts one paid result and twenty free results from a different round. [Replaying those 21 pictures](AA-100.md) costs zero stakes. The two counters answer different questions.

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-090 | [Make buttons safe to press](AA-090.md) | A 76-pixel target stays 76 while its picture shrinks to 72.96. Cancelling leaves the $1 bet alone. |
| AA-091 | [Keep menu taps away from the reels](AA-091.md) | Space and a tap over Spin leave $1,250 alone. Closing Menu restores a single $1 spin. |
| AA-092 | [Calculate paytable amounts for the current bet](AA-092.md) | Two Wilds pay 50¢ at the default stake. Three Scatters use the full $1 and pay $2. |
| AA-093 | [Open the rules and line diagrams](AA-093.md) | Line 4 runs top to bottom and back. Both layouts show all 20 paths and 96.06% RTP without spending a bet. |
| AA-094 | [Remember sound and Turbo choices](AA-094.md) | Muting music leaves effects audible. Reload restores master mute before playback and respects Turbo restrictions. |
| AA-095 | [Respect reduced motion](AA-095.md) | At 149 ms the old scene remains. At 150 ms it changes once. A $20 win still counts through $10 without coins. |
| AA-096 | [Count only paid autoplay spins](AA-096.md) | Ten free spins leave nine paid starts. A 350 ms wait separates settled rounds. The tenth reply unlocks the bet. |
| AA-097 | [Stop autoplay on request or on error](AA-097.md) | Stop at 349 ms removes the next paid action. An in-flight round still finishes. |
| AA-098 | [Apply optional autoplay limits](AA-098.md) | A $2 win limit allows $2 and stops at $2.01. The feature option waits for the final panel. |
| AA-099 | [List only this session’s past rounds](AA-099.md) | A foreign ID and an unfinished feature both give zero steps. A dismissed $15 win retains all 21 spins. |
| AA-100 | [Replay a selected round without a new bet](AA-100.md) | The recorded $1 round ends at $15 after 21 windows. Two history reads leave the live $2 bet and $1,264 balance intact. |

## Milestone 12 — Recovery

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-101 | [Retry the same request after a lost reply](AA-101.md) | Two identical sends drew five reel stops and cost $1 once. Losing all four replies stopped autoplay. Reloading confirmed $1,249.00. |
| AA-102 | [Restore the prior screen on a refused bet](AA-102.md) | Both refusals brought back the same 15 symbols and 50¢ win. Insufficient funds kept the $2 selection with $1.50 available. Only an invalid bet reset to $1. |
| AA-103 | [Handle a stale session or mismatched round](AA-103.md) | A stale tab recovered 9/10 free spins, then read the settled $1,252.50 balance without another stake. An expired session waited for the player to reload. |
| AA-104 | [Resume from the triggering screen](AA-104.md) | At 0/10 the three Scatters stayed on screen for a full minute. Continue opened the 10-spin invitation. The server charged $2 once. |
| AA-105 | [Resume mid-spin or mid-collect](AA-105.md) | A reload at ×2 restored the saved ×3 and $3.50. Welcome Back waited for a tap before spin 2 on the same round. |
| AA-106 | [Recover the last spin and outro](AA-106.md) | Reloading the last spin and TOTAL WIN showed the same $3.50. The server paid once and dismissal left $1,252.50 ready for the next bet. |
| AA-107 | [Pause a hidden tab without losing a win](AA-107.md) | A delayed 50¢ win waited for the player. A second switch at 25¢ preserved the count and the speaker stayed muted. |
| AA-108 | [Keep the round intact on rotation](AA-108.md) | The first upright frame showed both lures on course. WIN reached $3.50, and watching or skipping MEGA paid the same $53 once. |
| AA-109 | [Verify all five reload points in a browser](AA-109.md) | Five interrupted rounds matched the uninterrupted one across all 15 symbols, the ×6 meter, $15 total and $1,264 balance. |

## Milestone 13 — Device checks

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-110 | [Record the order of visual and audio cues](AA-110.md) | Both 16 ms and 360 ms frames kept ×2 and ×3 ahead of the $1.50 win. Swapping the final chime and the equation failed at cue 11. |
| AA-111 | [Cover every named spin automatically](AA-111.md) | All 24 spins matched their cues and amounts. Moving BIG from 20× to 20.25× broke only `base_win_20x` at cue 12. |
| AA-112 | [Verify the first phone layout and comfort settings](AA-112.md) | The landscape menu hid Close and History crossed the safe edge. Both now fit. Reduce motion removed the coins and kept the $120 win. |
| AA-113 | [Check the mix through a complete feature](AA-113.md) | Panels lowered scene music to 0.4 and Big Wins to 0.35. Both mute choices held. Only the base music and underwater ambience remained at idle. |
| AA-114 | [Keep the first download under 6 MB](AA-114.md) | A cold launch used 2,763,070 bytes. With sound it used 4,962,075. The first free spin waited for the final lure image. |
| AA-115 | [Measure time to the first spin](AA-115.md) | Spin accepted taps before its pictures arrived. Preloading both images made Spin visible and usable at 2,870.1 ms on emulated fast 4G. |
| AA-116 | [Measure the phone texture budget](AA-116.md) | Live WebGL textures peaked at 73,753,704 bytes during EPIC. All the falling coins shared one 786,432-byte image. |
| AA-117 | [Profile a full screen of winners](AA-117.md) | The Redmi took 50.1 ms for one winning frame. Preparing 12 hidden lines during the spin kept all 15 symbols pulsing within budget in both final portrait runs. |
| AA-118 | [Soak the game for 1,000 paid spins](AA-118.md) | Endurance rerun skipped by the release owner. The earlier Redmi run missed 28 of 92,815 frames. A separate fix removed 24 repeated artwork uploads. |
| AA-119 | [Review all 24 cases in landscape](AA-119.md) | All 24 cases passed in Chromium. Five extra plays checked quiet wins, skipping, Stop, turning the screen and the $5,000 cap. |
| AA-120 | [Review all 24 cases in portrait](AA-120.md) | Two Wilds raised the meter to ×3 before WIN reached $3.50, even through a turn. All 24 cases passed and all eight controls responded at both phone widths. |

## Milestone 14 — Release

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-121 | [Summarise returns from complete rounds](AA-121.md) | The last free spin raised the payout from 55 to 85 credits. Both paid spins together cost 40 credits. Two 1,000-round runs with the same seed matched in every field. |
| AA-122 | [Enforce the 100-million-round acceptance band](AA-122.md) | The full run returned 96.08335425%. Shifting 20 million credits between two prizes in a test left the total unchanged and flagged both parts. |
| AA-123 | [Verify the packaged game rejects test inputs](AA-123.md) | The server refused chosen stops before drawing or taking a cent. Vite copied all five planted files until the build selected only the game's media and font licence. |
| AA-124 | [Run the checks on a clean build](AA-124.md) | Fallback text let Deep Dive open after its title disappeared from the build. Watching asset requests caught the missing picture. All 60 math examples and 24 scenarios passed in a clean copy. |
| AA-125 | [Block release when evidence is missing](AA-125.md) | One empty portrait verdict left 47 of 48 passes. The two saved sets of 24 passes belonged to earlier builds, and the candidate still needed a phone soak. |
| AA-126 | [Package a reproducible practice build](AA-126.md) | Two builds produced identical archives. The unpacked game served all 183 browser files, settled real spins on desktop and an emulated Pixel 5, and refused to start with a damaged bonus title. |
| AA-127 | [Play the candidate for 20 minutes](AA-127.md) | All 321 rounds matched the server, including 40 free spins. Stop preserved a $4.50 prize. The console stayed clean. Release still needs evidence for this build. |
| AA-128 | [Write the handoff for your future self](AA-128.md) | A clean clone and the unpacked game both played. Three 50¢ lines explained a $1.50 win. The [earlier release record](../release-9eb2e22.md) separates the current checks from the two older layout reviews and missing phone run. |

## Milestone 15 — Hosting

| Card | Walkthrough | What the review revealed |
|---|---|---|
| AA-129 | [Choose a host for abyss.alivekiwi.com](AA-129.md) | The page loaded from static files but could not open a session. A local Cloudflare Worker trial kept $1,249.50 and one saved reply through a restart and retry. [Hosting guide](../hosting.md) |
| AA-130 | [Give each visitor a private practice balance](AA-130.md) | One browser resumed Deep Dive with $1,249.00 and 10 free spins. A second browser started at $1,250.00. Clearing the first cookie opened a fresh session. |
| AA-131 | [Keep spins and history tied to their owner](AA-131.md) | A second guest could spend the first guest's $1. Checking ownership before any saved reply kept the ten free spins private and let the owner retry for one charge. |
| AA-132 | [Limit traffic to the public game API](AA-132.md) | Request 31 had to wait. The browser previewed $1,249.00 while the server held $1,250.00. Retrying the same spin cost $1 once and the bonus finished at $1,251.00. |
| AA-133 | [Keep SQLite saves across game updates](AA-133.md) | A fresh package lost a $1,249.00 balance and ten free spins. Separate storage restored the bonus and History. Retrying a paid or free spin returned the same result. |
| AA-134 | [Deploy the verified archive](AA-134.md) | Changing one byte stopped deployment. The unchanged archive kept one loss and $1,249 after restart. |
| AA-135 | [Test a private HTTPS preview](AA-135.md) | The remote service restored the same round after redeployment without exposing the preview publicly. |
| AA-136 | [Play in two independent browsers](AA-136.md) | A 75¢ prize left one guest with $1,249.75 after reload. The other still had $1,250 and no History. |
| AA-137 | [Detect a page or API outage](AA-137.md) | Failure two triggered an alert. A good reading cleared it. Missing storage data remained unknown. |
| AA-138 | [Rehearse restore and rollback](AA-138.md) | The disposable guest returned to one round in 1.052 seconds. Rolling back code kept a subsequent $2 prize and two rounds. |
| AA-139 | [Review both layouts](AA-139.md) | The multiplier rose to ×3 and WIN to $3.50. All 48 desktop layout observations passed. |
| AA-140 | [Check the hosted candidate](AA-140.md) | Five reloads led to $1,264. All 132 paytable cells matched. The endurance check was explicitly skipped. |
| AA-141 | [Connect the domain and verify HTTPS](AA-141.md) | HTTP redirected to HTTPS. Maintenance returned 503 and health returned 200. |
| AA-142 | [Launch the practice game](AA-142.md) | The live game restored $1,249 and one round for the first guest. The second kept $1,250 and no rounds. [Play](https://abyss.alivekiwi.com) |
| AA-143 | [Open the QA sandbox](AA-143.md) | Repeated a $139.75 win and retried a lost reply with one simulated stake. |
| AA-144 | [Follow the ocean lights](AA-144.md) | Traced winning symbols and checked Big, Mega and Epic bursts across two layouts. |

## Find a card in Git

The commit IDs marked **original** come from an earlier version of the project history. To see the current IDs, run this from the repository root.

```sh
git log --reverse --oneline --diff-filter=A -- 'docs/walkthroughs/AA-*.md'
```

File links open the version in the checkout you’re reading. To see a file exactly as it was on card 001 without switching branches, run the following command.

```sh
git show 'HEAD^{/^AA-001 }:src/client/main.ts'
```

## Add the next card

Teach each card in chat and save the same full lesson in `docs/walkthroughs/AA-NNN.md`. Use [card 012](AA-012.md) and [card 022](AA-022.md) as examples.

- Start with `## 1. Understand what we're building` before any test or review. Explain the player's situation, the previous step, the gap this card fills and what comes later. Assume this is the reader's first slot game.
- Define new terms and work through one input, decision and result by hand. Show who owns it and name the units, coordinates or states. Connect the example to the important code, actual failures, fixes, checks and TDD lesson. For a manual review, show what you observed and why it matters.
- Write for a public repository. Use a second example or a mistake to illustrate the design choice. Close with what now works and how the next card builds on it. Keep useful diagrams, use relative links, add a milestone row here and commit both documents with the card's work.
