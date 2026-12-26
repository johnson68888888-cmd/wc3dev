# Battlefield recordings

The game installs the following MP3 banks alongside the original atlas (`sfx-atlas`: field recordings, the four
music loops and the first wordless calls of 15 creatures, listed in `sfx-creatures.ts`). Each matching
TypeScript manifest stores start time and duration in seconds. The mixer selects one complete take at a time.
A bank is a storage format. No performance is assembled from words from different recordings.

| Bank | Recordings | Contents |
| --- | ---: | --- |
| `sfx-voices-en` | 112 | English acknowledgements, hero and boss lines, battlefield reports |
| `sfx-landscape` | 9 | Stereo day, night, rain, snow, settlement, water, fire, nursery and horde loops |
| `sfx-works` | 131 | Building selections, construction, damage, gates, garrisons and production |
| `sfx-bodies` | 254 | Creature calls, feet, equipment, wounds and falls |
| `sfx-combat` | 248 | Weapon releases, hits, hero skills and boss abilities |
| `sfx-signals` | 59 | Commands, resources, research, alerts, loot and outcomes |
| `sfx-casts` | 35 | Volcanic lord and the sunken court, including shield dents and water impacts |
| `sfx-sky` | 57 | Sky forge, its emperor and mechanical troops |
| `sfx-calamity` | 112 | Five calamities across their seven forms |

## Sources and mastering

- Original English takes and original effects were made for this game with Sound. The English bank includes 111
  new lines and the original uncut English Knell audition. No synthesized (text to speech) line is left in any bank:
  the old Chinese lines and the last fourteen old English ones were cut out on 2026-12-26, and the frames around
  them were kept as they were, without encoding again. The Nightwatcher (`hero`), the Blademaster and the ogre have
  no spoken replies until new ones are recorded, and the Firebrand (`firebearer`) speaks on orders only; they answer
  with their body and equipment sounds. See [credits](CC0-SOURCES.txt).
- The effects combine original recordings, existing game sound effects, procedural sound design and offline
  processing. The music is unchanged.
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

- `audio/sound.ts` maps a role to its reply: the English line where one is recorded, else `unit-<role>-<kind>` from
  `sfx-bodies`. Creatures answer from `sfx-bodies` too, so the first calls in the atlas are not played now. The base
  horde speaks only for the Father. The masked emperor resonates through metal and crystal. The three-headed dragon uses
  layered beast calls. The human half of the spider queen can speak. A transformed guard resolves to its current form.
- `audio/feedback.ts` listens to the existing event dispatcher. `legion/sound.ts` follows the visible release
  clock and consumes contact events at the actual impact point, including later puddles.
- The 12 active hero skills use separate caster and release cues. Weapon unveiling at +10 uses the
  animation callback. Ordinary enchanted attacks have their own short launches and contacts.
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
