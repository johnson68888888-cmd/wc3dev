# Battlefield recordings

The game installs the following MP3 banks alongside the original atlas and regional effects. Each matching
TypeScript manifest stores start time and duration in seconds. The mixer selects one complete take at a time.
A bank is a storage format. No performance is assembled from words from different recordings.

| Bank | Recordings | Contents |
| --- | ---: | --- |
| `sfx-voices-en` | 126 | English acknowledgements, hero and boss lines, battlefield reports |
| `sfx-landscape` | 9 | Stereo day, night, rain, snow, settlement, water, fire, nursery and horde loops |
| `sfx-works` | 131 | Building selections, construction, damage, gates, garrisons and production |
| `sfx-bodies` | 254 | Creature calls, feet, equipment, wounds and falls |
| `sfx-combat` | 126 | Weapon releases, hits, hero skills and boss abilities |
| `sfx-signals` | 59 | Commands, resources, research, alerts, loot and outcomes |

## Sources and mastering

- Original English takes and original effects were made for this game with Sound. The English bank includes 111
  new lines and the original uncut English Knell audition. Fourteen pre-existing English acknowledgements remain
  from the previous bank for the Watcher, Blademaster, ogre and firebearer. See [credits](CC0-SOURCES.txt).
- The effects combine original recordings, existing game sound effects, procedural sound design and offline
  processing. The music is unchanged.
- F02's two breaths, weighted footfalls and harness movement follow his body and swing. The widow uses a single
  English performance with a falling cadence, with her veil and parasol recorded separately. The winged form
  has no spoken lines.
- The source masters run at 48 kHz. Localized effects and speech use mono, positioned through the existing spatial
  buses. Landscape loops keep their stereo field and wrap the ends into the encoder padding. Other slices have
  96 ms of silence on each side. Padding lies outside the manifest ranges.

## Routing

- `audio/sound.ts` maps the current language and role to a reply. The base horde speaks only for the Father.
  The masked emperor resonates through metal and crystal. The three-headed dragon uses layered beast calls.
  The human half of the spider queen can speak. A transformed guard resolves to its current form.
- `audio/feedback.ts` listens to the existing event dispatcher. `legion/sound.ts` follows the visible release
  clock and consumes contact events at the actual impact point, including later puddles.
- At normal speed the warning begins 3.36 seconds before Knell. The enraged opening has only 1.98 seconds of
  anticipation. Let the complete line continue through the impact and duck competing effects for its duration.
- Game time controls events. Real time controls recording speed, concurrency and cooldowns. Dialogue and impacts
  share the FX volume control. Landscape loops use the ambient control.
