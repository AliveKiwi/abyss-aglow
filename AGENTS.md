# Abyss Aglow card workflow

When the user says “let’s move to card 13”, “start AA-013”, “next card”
or the equivalent for any card, carry out the full workflow below.
The chat walkthrough, Markdown copy, Git commit and Airtable updates are
automatic. Respect any narrower request. Discussing a card or the workflow
doesn’t start work on it.

## Teach every card to a first-time slot developer

Assume the reader is building their first slot game. Teach the game as well
as the code. Apply these instructions to **every card** in the live chat and
the saved walkthrough, including setup and manual reviews. Write for readers
of a public repository. Keep personal goals, interview questions and scripted
answers out of the lessons.

1. **Before the first test or review**, start the lesson with
   `## 1. Understand what we're building`. Describe a situation from the
   player's point of view. Explain what the previous card made possible, what
   is still missing and why this card matters. For invisible work, describe
   the player-facing problem it prevents. Say what will still have to wait.
2. Define new slot and programming terms in plain English as they appear.
   Trace one small example by hand from input through the rule to the expected
   result. Use a labelled grid, diagram or table when it helps. Name the units
   and explain any indexes. Say which part owns the decision (browser, server,
   rules or tooling) and where the result goes next. Distinguish examples and
   future behaviour from what runs today.
3. Carry that example through Red, Green and Refactor. Explain what each
   important assertion and code decision means for the game, which mistake it
   catches and why the design works. For manual reviews, connect each
   observation to the behaviour it verifies. A list of edits and passing
   commands alone is insufficient.
4. Show the consequence of changing one input or making a plausible mistake.
   Work it out in the lesson itself. Close with what now works, the TDD
   lesson and **Next up**. Make clear how the next card uses this one.

Use [card 012](docs/walkthroughs/AA-012.md) for a browser example and
[card 022](docs/walkthroughs/AA-022.md) for a rules example. Before saving,
check that someone new can explain what changed, trace the example and say
how we know it works without reading the implementation first.

## Work through one card

Keep a card history comment above each function, including methods, nested
helpers, tests and callbacks. Record the creating card and preserve it across
moves and renames. Add each later card that changes the function once, in
order. For example, `readReel` has `Created by AA-014. Modified by AA-015, AA-029.`
Omit “Modified by” until a later card changes the function.

1. Open **Tasks** on the [Abyss Aglow board](https://airtable.com/appMMHcBNVCevLa7Z/pagOYHJVVvDPk4DCT).
   Match the requested number to its three-digit ID (`13` → `AA-013`).
   For “next card”, use **Progress → Next**. Check Git and the card’s
   **Commit SHA** first so a retry resumes unfinished steps without
   duplicating a commit. Read the full card, including **Done when**, **Run**
   and **Git subject**. Consult `reference/ARCHITECTURE.md` when available.
2. Teach the opening section above in chat, then walk through each step as it happens.
   Update **Progress** as you enter each phase. For a manual review card,
   document the actual checks and evidence in place of an automated test.
   - 🔴 **Red** — Write the test first. Run the card’s **Run** command,
     show the actual failure and explain why it proves the behaviour is missing.
   - 🟢 **Green** — Make the smallest change that passes the same test.
     Rerun it and show what changed.
   - 🔵 **Refactor** — Explain any cleanup and rerun the focused check.
3. Verify **Done when** and run `npm run check`. Follow the card’s
   browser or fresh-clone checks where applicable. Keep the project usable
   without the local `reference/` folder.

## Save the lesson and finish

1. Before committing, save the full step-by-step chat walkthrough in
   `docs/walkthroughs/AA-NNN.md`. Include the teaching sections above, the goal,
   test and implementation snippets, real commands and results, design choices,
   TDD lesson and next card. Keep useful diagrams and tables. Use relative
   links and add the card to its milestone
   in the [walkthrough index](docs/walkthroughs/README.md).
2. Review the staged diff. Include the card’s tests, implementation, required
   assets or evidence, walkthrough and index in **one passing local commit**
   using **Git subject** exactly. Keep unrelated changes out. Verify the
   commit contains both Markdown files. Never commit a failing card.
3. Read `git rev-parse --short HEAD` after committing. Put that hash in the
   card’s **Commit SHA**, set **Progress** to **Committed**, and promote only
   the following card to **Next** if there is one. Verify the saved values.
   If Airtable is unavailable, report the pending sync and reuse the existing
   commit on retry.
4. Present the same full Markdown lesson in chat and link its saved copy.
   Report the verified hash and board state separately in chat. Keep those
   post-commit details out of the saved file. Stop before starting the next card.
