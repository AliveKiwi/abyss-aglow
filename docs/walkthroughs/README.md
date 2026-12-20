# Abyss Aglow walkthroughs

Start with [card 001](AA-001.md). Each walkthrough follows the original chat through the failing test, the fix, the refactor and the checks we ran. The code samples and results describe the project at that commit.

## Milestone 01 — Boot

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-001 | [Scaffold a blank browser app](AA-001.md) | The page could name a script that didn’t exist. |
| AA-002 | [Display the game name with Vitest](AA-002.md) | The function returned the right title while the browser tab stayed blank. |
| AA-003 | [Answer a health check on a local server](AA-003.md) | `GET /health` returned `404`. |
| AA-004 | [Reach the server from the browser](AA-004.md) | Vite returned HTML with `200 OK` instead of the health JSON. |
| AA-005 | [Keep browser and server imports separate](AA-005.md) | The browser could import server code. |
| AA-006 | [Run the same checks before each commit](AA-006.md) | A broken assertion had to stop the build. |

## Milestone 02 — First session

| Card | Walkthrough | What the test revealed |
|---|---|---|
| AA-007 | [Read the public bet settings](AA-007.md) | The public response exposed internal fields and shared a mutable array. |
| AA-008 | [Open a practice session](AA-008.md) | A second player inherited the first player’s balance. |
| AA-009 | [Serve the initial game settings](AA-009.md) | The same token received a different session ID on each request. |
| AA-010 | [Reject the wrong math version](AA-010.md) | The client accepted incompatible math after a successful request. |
| AA-011 | [Format money once](AA-011.md) | Formatting the largest safe integer lost one cent. |
| AA-012 | [Show a real balance on the blank page](AA-012.md) | The unit tests passed while the page still made no startup request. |

## Milestone 03 — Base rules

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

## Find a card in Git

The commit IDs marked **original** are the ones recorded in chat. To see the current IDs, run this from the repository root.

```sh
git log --reverse --oneline --diff-filter=A -- 'docs/walkthroughs/AA-*.md'
```

File links open the version in the checkout you’re reading. To see a file exactly as it was on card 001 without switching branches, run the following command.

```sh
git show 'HEAD^{/^AA-001 }:src/client/main.ts'
```

## Add the next card

Save the full chat walkthrough in `docs/walkthroughs/AA-NNN.md` with the card’s three-digit number. Keep the Markdown headings, examples, failures, diagrams, test results and TDD lesson. Use relative file links. Add a row here and commit both documents with the card’s code and tests.
