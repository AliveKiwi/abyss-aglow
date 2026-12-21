# Credits

## Game math

The [public math configuration](../src/game-data/abyss-aglow.math.json)
is an unchanged copy of `math/abyss-aglow.math.json` from the Abyss Aglow
studio handoff, version 1.0.0. The math was created for Abyss Aglow.
It is uncertified and for simulated play only.

The [math test vectors](../tests/fixtures/test-vectors.json) are an unchanged
copy of `math/test-vectors.json` from the same version 1.0.0 studio handoff.
Only tests use these expected results.

The [named QA scenarios](../tests/fixtures/qa-forcing.json) are an unchanged
copy of `gdd/qa-forcing.json` from the Abyss Aglow studio handoff.
Only tests use these fixed reel stops and expected outcomes.

## English text

The [English labels, messages and rules](../src/client/data/strings.en.json)
were written for this practice game and copied unchanged from
`gdd/strings.en.json` in the Abyss Aglow studio handoff.

## Browser renderer

[PixiJS](https://github.com/pixijs/pixijs) 8.24.0 is installed from npm
through the [project lockfile](../package-lock.json). Copyright (c) 2013-2023
Mathew Groves, Chad Engler. The package includes the MIT license in
`node_modules/pixi.js/LICENSE`.

## Screen layout

The [landscape and portrait layouts](../src/client/data/layout.json) were
created for Abyss Aglow and copied unchanged from `gdd/layout.json` in the
studio handoff. Device safe-area insets come from the browser.
