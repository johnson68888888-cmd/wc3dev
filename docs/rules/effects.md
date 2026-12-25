# Bastion3d skill effects

How to make a spell, aura or boss skill look like real fire, rock, ice or smoke. Read before adding or reworking
one. Reference: the mountain lord (焚山之主), `games/bastion3d/src/caldera/`. Identity per role and the delivery
checklist are in [models.md](models.md), frame budgets in [performance.md](performance.md).

## 1. Start from the material

Before any code, write one line each: what material this is, where its energy comes from, what it does to the ground,
what is left afterwards. Every layer must follow from those lines. Drop a layer that only decorates.

A strong cast has four phases, each readable with the others hidden:

| Phase | What shows it |
|---|---|
| Warning | The material itself changes inside the exact danger area: rock cracks and heats, ice creeps, dust lifts |
| Impact | One clear moment on the damage step: mass breaks, light peaks, pieces fly |
| Carry | Debris falls, rolls and settles; fire drops from tall to low; smoke leaves the source |
| Aftermath | The ground stays marked and cools, dries or crumbles where it was hit |

## 2. The ground belongs to the world

- Never parent an area effect to a moving unit: it slides like a sticker. Stamp what happened into a field fixed to
  the world and let it fade there (`heat-field.ts`: heat, char and melt, each with its own cooling time).
- Anchor all ground noise to world coordinates. Only a thin active edge may follow the unit, frayed by that noise.
- Let the marks cool after the unit walks off, dies or leaves view. Switching them off at once looks broken.
- Follow the terrain height. Check slopes: no floating sheet, no buried edge.

## 3. Shape

- No even patterns. Equal voronoi cells read as giraffe skin. Use a few wide trunks, finer branches near them, and
  patches where nothing happens.
- No closed bright rings, rune circles or copies of one sprite at equal spacing. An outline the player needs may
  follow the danger area exactly, in broken, uneven light.
- Vary size by a power law: many small pieces, few large. Vary height, lean, turn and start time as well.
- Mix two noise scales that move at different speeds, so no outline repeats.

## 4. Light and colour

- One temperature ramp per element, shared by flame, melt and glowing seams (`blaze` in `caldera-ink.ts`): dull red,
  orange, a small yellow heart. Most of the area stays in the lower half. White is for one instant at most.
- Flames are premultiplied and carry their own body, so stacked sheets deepen. Purely additive stacks burn out to
  white; keep additive for sparks and small halos.
- Dark matter makes fire bright: put ash, crust, soot and cold rock beside it.
- Light the surroundings from the effect: undersides facing the melt, young smoke from below, nearby ground. Borrow
  pooled lights (`borrowFirelight`); never add or remove one. Dim ash and smoke at night (`GU.uNight`).

## 5. Elements

| Element | Do | Avoid |
|---|---|---|
| Flame | Wide low fire on the ground with a few tall tongues; torn tips turning to soot; a faded, rounded foot | Teardrops, bottles, equal heights, a straight bottom edge |
| Melt | Dark crust rafts torn open by flow, in pools and cracks | A flat orange fill |
| Rock | Tripo prop, flat-shaded breaks, thin slabs and chips; seams glow, then go dark; casts a shadow | Smooth boulders, one size, pieces that vanish in the air |
| Smoke | Rolls, widens and thins; lit on one side; stays where it was shed | Grey columns, smoke that follows the projectile |
| Sparks | Small, fast, short-lived, on arcs | Confetti, steady fountains |
| Ice, poison, lightning | The same questions: what grows, breaks, flows, remains | The fire effect in another hue |

Liquid that leaves the ground needs a body: use the curtains and gobs of `fx/melt.ts` (wave, jet, crown, lined cut)
with a skin per liquid (`lava`, `bloodSkin`), not flame cards. Black skin over the glow gives it weight; without it a
sheet reads as orange cream.

A great cast needs rhythm: a charge, a burst in under 0.4 s, a short hang at the top, then the fall. The pause before
the blow is a charge that visibly fills (the stone swells, light and rubble stream in, the glow throbs faster) and the
release comes the instant it is full. Never freeze the picture or the flames: players read it as a hang. Body,
flame clock, camera and damage read one table (`data/caldera-beat.ts`, `data/stag-beat.ts`). The blow
itself is a snap: weapon or hand down in under 0.1 s, the mass on the ground 0.2 s later, one short picture hold.

Give mass weight: gravity on every piece, an overshoot when slabs heave up, a short roll, then sinking. A projectile
burns on its leading face and leaves its trail behind.

## 6. Buildings

Every neutral landmark and horde workshop shows its trade at rest: forge sparks, chimney smoke, spray, spores. Anchor
each effect to a point measured on the model, so it turns with the building. Write neutral ones in
`legion/works-houses.mjs` and draw them from the shared pools of `legion/works-air.mjs`. At rest a workshop runs at
about half strength and an unclaimed landmark at 0.72; work or ownership brings it to full. No floating light balls or
rings.

## 7. Build

- Place every piece from the cast's own age and a seeded hash, with no per-frame state (`caldera-spells.ts`). Pause,
  half speed, loop and scrubbing back then agree. Only world marks keep state.
- Take area, travel and damage time from the skill's data table, so picture and hit cannot drift apart.
- One capped instanced pool per layer and one node graph per kind (`spellFamily`, `showInstances`, `uploadFirst`).
  Skip empty ground early in the shader. Load everything before `compileAhead`: 0 pipelines compiled in play.
- Surfaces and solid pieces come from Tripo. Code makes fire, smoke, light, cracks and motion.

- Random numbers of an effect come from `fxRandom` (`R` in `fx/particles.ts`), never `Math.random`: three draws from
  that for every object's id, so models still arriving would move each spark and no shot could be repeated.

## 8. Accept

- [ ] Compare old and new in the model lab from the same camera: idle, walking, and each cast at five or more ages.
- [ ] Look close, at battle zoom and far; by day and night; at normal and half speed.
- [ ] Hide each layer in turn. Remove it if nothing is missed.
- [ ] Walk the unit in a curve with its aura on: the ground behind stays put and cools.
- [ ] At battle zoom the danger area, the unit's hands and the troops inside stay readable.
- [ ] Play a real match: walking, every cast, retreat, kill, fog. Marks finish cooling after death.
- [ ] Measure frame time old and new back to back on the same GPU and view, and report both numbers.
