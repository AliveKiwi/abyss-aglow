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
come from `gdd/strings.en.json` in the Abyss Aglow studio handoff.
Card 049 added the startup message and the artwork reload instructions.
Card 052 added the accessible names for the two bet buttons.
Card 053 added the accessible Spin label and the message for an unconfirmed spin.
Card 054 added the Deep Dive messages for one or more pending free spins.
Card 066 added the accessible Turbo label.
Card 071 added the accessible Skip count label.
Card 073 added the Big Win status message.
Card 074 added the Mega Win and Epic Win status messages.

## Browser renderer

[PixiJS](https://github.com/pixijs/pixijs) 8.24.0 is installed from npm
through the [project lockfile](../package-lock.json). Copyright (c) 2013-2023
Mathew Groves, Chad Engler. The package includes the MIT license in
`node_modules/pixi.js/LICENSE`.

## Browser tests

[Playwright Test](https://github.com/microsoft/playwright) 1.65.2 by
Microsoft Corporation is a development dependency. Its Apache 2.0 license
and notices are in `node_modules/@playwright/test/LICENSE` and
`node_modules/@playwright/test/NOTICE`. The [comparison images](../tests/browser/screens/)
are Chromium captures of the game's own reel artwork for the named QA scenarios.

## Screen layout

The [landscape and portrait layouts](../src/client/data/layout.json) were
created for Abyss Aglow and copied unchanged from `gdd/layout.json` in the
studio handoff. Device safe-area insets come from the browser.

## Base artwork

The [base artwork](../public/assets/art/) comes from
`art/` in the Abyss Aglow studio handoff. The studio used OpenAI image
generation through Codex for the backgrounds, lettering and symbol art,
then cleaned, resized and composed the images for this practice game.

The [browser's artwork list](../src/client/app/assets.ts) selects the two
base backgrounds in WebP, the wide and stacked logos, the reel panel,
the reel border, the [winning cell frame](../public/assets/art/reels/symbol_win_frame.png)
and the 11 static symbols. Card 055 added the frame from
`art/reels/symbol_win_frame.png`. AA-114 encoded both logos, the reel panel
and the eleven static symbols as WebP at quality 95, retaining the original
dimensions and transparency. The border and winning frame still use PNG.
Check the source terms before using the artwork outside this practice
project.

## Bet controls

The [round button in its normal, pressed and disabled states](../public/assets/art/ui/buttons/)
and the [plus and minus icons](../public/assets/art/ui/icons/) are five
unchanged PNG files from `art/ui/buttons/` and `art/ui/icons/` in the
Abyss Aglow studio handoff. The [button styles](../src/client/controls/bet.css)
use them on the HTML controls.

Card 066 reuses the round button with the unchanged
[Turbo icon](../public/assets/art/ui/icons/icon_turbo.png) from `art/ui/icons/`.

## Spin button

The [Spin icon](../public/assets/art/ui/icons/icon_spin.png) and the
[normal](../public/assets/art/ui/buttons/btn_spin.png),
[pressed](../public/assets/art/ui/buttons/btn_spin_pressed.png) and
[disabled](../public/assets/art/ui/buttons/btn_spin_disabled.png) faces
are unchanged PNG files from `art/ui/icons/` and `art/ui/buttons/` in the
Abyss Aglow studio handoff. The [shared button styles](../src/client/controls/buttons.css)
keep the touch targets in place while the artwork changes. Card 067 adds
the unchanged [Stop icon](../public/assets/art/ui/icons/icon_stop_large.png)
from the same icons folder.

## Motion timings

The [sprite durations, loops and named cues](../src/client/data/motion.json)
are an unchanged copy of `animation/motion.json` from the Abyss Aglow
studio handoff. The [browser clock](../src/client/motion/clock.ts) reads
these times in milliseconds.

## Presentation timings

[Presentation settings](../src/client/data/presentation.json) come from
`gdd/presentation.json` in the Abyss Aglow studio handoff. The normal reel
start uses design pixels, milliseconds and pixels per second.

## Reel blur

The [eleven blurred symbols](../public/assets/art/symbols/blur/) come
from `art/symbols/blur/` in the same studio handoff as the static art.
AA-114 encoded these PNGs as WebP with the same settings as the static symbols.
AA-060 made the suggested blur threshold a numeric
`reels.blurAbove` setting in the project copy of the presentation data.

## Sound

The [audio list](../src/client/data/audio.json) selects the base music
and underwater ambience from the studio's `audio/audio-manifest.json`.
The [Ogg and M4A files](../public/assets/audio/) are unchanged copies
from `audio/music/` and `audio/ambience/`. The studio generated music and
effects with ElevenLabs, then edited, levelled and encoded the clips.
Check the applicable plan terms before use outside this practice game.

AA-063 adds unchanged Ogg and M4A copies of `ui_spin`, `reel_spin_loop`
and `reel_stop_1` through `reel_stop_5` from `audio/sfx/` to the
[game effects](../public/assets/audio/sfx/). Their levels come from the
same manifest.

AA-064 adds `wild_land` and the five rising `scatter_land_1` through
`scatter_land_5` variants in Ogg and M4A from the same `audio/sfx/`
folder, with their supplied levels.

AA-065 uses the original [reel glow](../public/assets/art/reels/reel_anticipation_glow.png)
from `art/reels/` and the `reel_anticipation` riser from `audio/sfx/`.
Both audio formats and the playback level come from the same handoff.

AA-067 adds the supplied `reel_stop_all` effect for a slam stop in both
Ogg and M4A from `audio/sfx/`. It uses the level from the studio manifest.

AA-069 adds unchanged [Ogg](../public/assets/audio/sfx/payline_tick.ogg)
and [M4A](../public/assets/audio/sfx/payline_tick.m4a) copies of
`payline_tick` from `audio/sfx/`. Each award uses the studio playback level of 0.5.

AA-071 uses the supplied [Skip icon](../public/assets/art/ui/icons/icon_skip.png)
from `art/ui/icons/` and the five win effects in [audio/sfx](../public/assets/audio/sfx).
The Ogg and M4A copies of `win_small`, `win_medium`, `win_large`,
`countup_loop` and `countup_end` are unchanged. Playback levels and
loop settings come from the studio audio manifest.

## Big Win

AA-073 uses the studio handoff's original [BIG WIN lettering](../public/assets/art/lettering/title_big_win.png)
from `art/lettering/` and [gold sunburst](../public/assets/art/fx/fx_sunburst.png)
from `art/fx/`. The studio created the effect texture for this game.
The [font description](../public/assets/art/fonts/abyss_gold.fnt) and
[matching image](../public/assets/art/fonts/abyss_gold.png) come from
`art/fonts/`. The studio rendered the digits from Lato by Łukasz Dziedzic.
The [copyright notice and SIL Open Font License](../public/assets/art/fonts/OFL.txt)
accompany the font.

The `bigwin_start` and `bigwin_end` effects from `audio/sfx/` and the
`mus_bigwin_loop` track from `audio/music/` are unchanged Ogg and M4A copies
from the same handoff. The [audio list](../src/client/data/audio.json)
uses the playback levels and loop settings from the studio audio manifest.

AA-074 adds the original [MEGA WIN](../public/assets/art/lettering/title_mega_win.png)
and [EPIC WIN](../public/assets/art/lettering/title_epic_win.png) images
from `art/lettering/` in the same studio handoff. The change sound uses
the unchanged [Ogg](../public/assets/audio/sfx/bigwin_tier_up.ogg) and
[M4A](../public/assets/audio/sfx/bigwin_tier_up.m4a) files from `audio/sfx/`
and the level from the studio audio manifest.

AA-076 pairs the original [coin frame map](../public/assets/animation/coin_spin.json)
with its [matching PNG](../public/assets/animation/coin_spin.png) from
`animation/sequences/`. The [Ogg](../public/assets/audio/sfx/coin_shower_loop.ogg)
and [M4A](../public/assets/audio/sfx/coin_shower_loop.m4a) recordings are
unchanged copies from `audio/sfx/`. The studio manifest sets the loop level
to 0.45. The project copy of the [presentation settings](../src/client/data/presentation.json)
uses the shipped atlas path and includes the frame rate, gravity and coin
limit from section 11 of the design document.

## Deep Dive

AA-077 uses the original [Ogg](../public/assets/audio/sfx/fs_trigger.ogg)
and [M4A](../public/assets/audio/sfx/fs_trigger.m4a) copies of `fs_trigger`
from the studio handoff's `audio/sfx/` folder. The studio audio manifest
sets the volume to 1 and disables looping.

AA-078 adds the [Deep Dive title](../public/assets/art/lettering/title_free_spins.png),
[popup](../public/assets/art/ui/panels/panel_popup.png) and
[teal button](../public/assets/art/ui/buttons/btn_pill_teal.png) from
`art/lettering/`, `art/ui/panels/` and `art/ui/buttons/` in the same studio
handoff. All three PNGs are unchanged. The live award reuses the Big Win
gold font credited above.

AA-079 uses the studio handoff's [landscape](../public/assets/art/backgrounds/bg_freespins_landscape.webp)
and [portrait](../public/assets/art/backgrounds/bg_freespins_portrait.webp)
Deep Dive backgrounds from `art/backgrounds/`. The water animation uses the
[bubble](../public/assets/art/fx/fx_bubble.png), [glow](../public/assets/art/fx/fx_glow.png)
and [ray](../public/assets/art/fx/fx_ray.png) textures from `art/fx/`.
The dive sound ([Ogg](../public/assets/audio/sfx/fs_intro_dive.ogg),
[M4A](../public/assets/audio/sfx/fs_intro_dive.m4a)) and free-spin music
([Ogg](../public/assets/audio/music/mus_freespins_loop.ogg),
[M4A](../public/assets/audio/music/mus_freespins_loop.m4a)) come from
`audio/sfx/` and `audio/music/`. All nine files are unchanged.
The studio audio manifest gives the one-shot effect a level of 0.9
and the looping music a level of 0.6.

AA-080 adds the [Lure meter](../public/assets/art/props/lure_meter.png),
[counter plate](../public/assets/art/ui/panels/plate_counter.png),
[Sound on](../public/assets/art/ui/icons/icon_sound_on.png),
[Sound off](../public/assets/art/ui/icons/icon_sound_off.png) and
[Info](../public/assets/art/ui/icons/icon_info.png) from the studio handoff's
`art/props/`, `art/ui/panels/` and `art/ui/icons/`. The [aqua font description](../public/assets/art/fonts/abyss_aqua.fnt)
and [character image](../public/assets/art/fonts/abyss_aqua.png) come from
`art/fonts/`. The studio rendered the font from Lato by Łukasz Dziedzic
under the [SIL Open Font License](../public/assets/art/fonts/OFL.txt).
All seven files are unchanged.

AA-082 uses the [lure orb](../public/assets/art/fx/fx_lure_orb.png)
and [wisp](../public/assets/art/fx/fx_wisp.png) from the studio handoff's
`art/fx/` folder. The flight sound comes from `audio/sfx/` in
[Ogg](../public/assets/audio/sfx/multiplier_wisp.ogg) and
[M4A](../public/assets/audio/sfx/multiplier_wisp.m4a). All four files are
unchanged. The studio audio manifest sets the volume to 0.6 with looping
off. Section 11 of the design document specifies the gold trail and curve.

AA-083 adds `multiplier_up_1` through `multiplier_up_8` from the studio
handoff's `audio/sfx/` folder. The [sound effects](../public/assets/audio/sfx/)
include all eight notes in Ogg and M4A. All 16 files are unchanged.
The [audio list](../src/client/data/audio.json) follows the studio manifest
with the effects bus, volume 0.9 and looping off for every note.

AA-085 adds the original [Ogg](../public/assets/audio/sfx/fs_retrigger.ogg)
and [M4A](../public/assets/audio/sfx/fs_retrigger.m4a) files for
`fs_retrigger` from the studio handoff's `audio/sfx/` folder. Both are
unchanged. The studio audio manifest puts this one-shot sound on the
effects bus at volume 1.

AA-086 uses the total-win sound from the studio handoff's
`audio/sfx/` folder. Both [Ogg](../public/assets/audio/sfx/fs_total_win.ogg)
and [M4A](../public/assets/audio/sfx/fs_total_win.m4a) are unchanged. The studio
manifest sets `fs_total_win` to volume 1 with looping off.

AA-087 uses the maximum-win sound from the studio handoff's
`audio/sfx/` folder. Both [Ogg](../public/assets/audio/sfx/max_win.ogg)
and [M4A](../public/assets/audio/sfx/max_win.m4a) are unchanged. The studio
manifest sets `max_win` to volume 1 with looping off.

AA-088 uses the surface sound from the studio handoff's
`audio/sfx/` folder. Both [Ogg](../public/assets/audio/sfx/fs_outro_surface.ogg)
and [M4A](../public/assets/audio/sfx/fs_outro_surface.m4a) are unchanged. The studio
manifest sets `fs_outro_surface` to volume 0.9 with looping off.

AA-091 uses the original [Menu icon](../public/assets/art/ui/icons/icon_menu.png)
from the studio handoff's `art/ui/icons/` folder and reuses the popup panel.

AA-096 uses the original [Autoplay icon](../public/assets/art/ui/icons/icon_auto.png)
from the studio handoff's `art/ui/icons/` folder.
