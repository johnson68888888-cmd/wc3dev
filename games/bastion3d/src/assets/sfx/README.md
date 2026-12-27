# Battlefield recordings

The game installs the following MP3 banks alongside the original atlas (`sfx-atlas`: field recordings and the four
music loops). Each matching TypeScript manifest stores start time and duration in seconds. The mixer selects one
complete take at a time. A bank is a storage format. No performance is assembled from words from different recordings.

| Bank | Recordings | Contents |
| --- | ---: | --- |
| `sfx-voices-en` | 133 | English acknowledgements, hero and boss lines, battlefield reports |
| `sfx-landscape` | 13 | Stereo wildlife, wind, trees, weather, settlement, water, fire, nursery and horde loops |
| `sfx-works` | 131 | Building selections, construction, damage, gates, garrisons and production |
| `sfx-bodies` | 279 | Creature calls, wings, hovering, feet, equipment, wounds and falls |
| `sfx-combat` | 263 | Weapon releases, hits, hero skills and boss abilities |
| `sfx-signals` | 59 | Commands, resources, research, alerts, loot and outcomes |
| `sfx-casts` | 35 | Volcanic lord and the sunken court, including shield dents and water impacts |
| `sfx-sky` | 57 | Sky forge, its emperor and mechanical troops |
| `sfx-calamity` | 112 | Five calamities across their seven forms |

## Sources and mastering

- Sound supplied the original English performances and original effects. The bank includes 132 lines plus
  the original uncut English Knell audition. The Nightwatcher, Blademaster, Firebrand, Ranger, Star Archer
  and Storm Adept have complete English takes. The ogre answers with breath and guttural calls.
  The legacy Chinese and English speech was removed from the field atlas. See [credits](CC0-SOURCES.txt).
- The effects combine original recordings, existing game sound effects, procedural sound design and offline
  processing. Repeated bow shots, projectiles, impacts and falls rotate takes without immediate repeats.
  Hired troops and lords use the same movement budget as other units. The four hovering forms skip ground
  contact and use their own recordings. The music is unchanged.
- F02's two breaths, weighted footfalls and harness movement follow his body and swing. The widow uses a single
  English performance with a falling cadence, with her veil and parasol recorded separately. The winged form
  has no spoken lines.
- English, location, building, body, combat and signal masters run at 48 kHz. Positional sounds in these
  banks use mono. Landscape and sustained combat loops wrap into the padding. Other takes leave 96 ms of
  silence on either side. Padding lies outside the manifest ranges.
- Rebuild the last three banks with `npm run sfx:casts -w @wc3dev/bastion3d` and FFmpeg. The offline mixer
  combines the original atlas with synthesized layers and the dry effects in `tools/cast-foley.mp3`.
  The `cast-layers*` recipes select materials and timing. `cast-master.ts` measures each take before encoding.
  The production reel stays outside the runtime.

## Routing

- `audio/replies.ts` checks the actual order, target, weather, terrain and nearby injuries when choosing a reply.
  For an action with no matching line, `unit-<role>-<kind>` plays the equipment or body sound.
  Only the Father speaks among the base horde. The masked emperor resonates through metal and crystal. The dragon uses
  layered beast calls. The human half of the spider queen can speak. A transformed guard resolves to its current form.
- `audio/landscape.ts` follows the camera. Explored trees and streams contribute by proximity. Flames, enemy
  settlements and active horde members require current sight. The depot's pack animal reacts at its own position
  as the site changes hands. The courtyard moves from trade to night patrol or siege. Nearby combat, large fires,
  snow cover and scenario weather suppress wildlife. Music still follows the global situation.
- `audio/battle.ts` lets a hit or collapse sound before the guard reports an attack. A breach takes precedence.
  Fire and lightning still play material damage sounds. They carry no enemy warning.
- `audio/feedback.ts` listens to the existing event dispatcher. `legion/sound.ts` follows the visible release
  clock and consumes contact events at the actual impact point, including later puddles.
- All 12 active hero skills have a spoken invocation and separate caster and release cues. Weapon unveiling at +10
  uses the animation callback. Ordinary enchanted attacks have their own short launches and contacts.
- Blade Storm follows the remaining status time. Rotation uses the same angular speed as the visible blade.
  Each damage tick plays one of three blade passes. A natural expiry plays the wind-down. Pause, mute,
  stasis and leaving audible range stop the loop. Wind Walk and the nearest visible Fire Rain follow
  their own timers. These loops share the effects voice budget.
- The king's charge, slam, aftershock, guard call and nova follow combat events. The stag uses the same
  strike times in the lab and in battle. The court responds at the actual spear splash and shield rupture.
  Calamity cues follow each form's move clock, including both flights of falling swords. Each form has its
  own wind-up group. An impact ends the wind-up and rings out through the next attack.
- At normal speed the warning begins 3.36 seconds before Knell. The enraged opening has only 1.98 seconds of
  anticipation. Let the complete line continue through the impact and duck competing effects for its duration.
- Game time controls events. Real time controls recording speed, concurrency and cooldowns. Dialogue and impacts
  share the FX volume control. Landscape loops use the ambient control.
