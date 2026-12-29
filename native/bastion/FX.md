# Godot battlefield effects

## Skill library

[Wing attachments](client/skills/flight/README.md) use a sampled back socket and their own chapter clock.

| Cast | Material | Source | Ground | Remains |
|---|---|---|---|---|
| Quake | Fractured slate and dry grit | Two fists drive a compression front | Plates tip up from the centre | Rubble falls into cooling seams |
| Gravity | Warped light and suspended stone | A collapsing, tilted accretion flow | Dust spirals towards the well | Fragments scatter and settle |
| Aegis | Translucent amber and gold | A raised hand unfolds a vaulted shell | Pools of reflected light | Struck panes fall in shards |
| Bloom | Vines, petals and pollen | A seed opens and sends sap to allies | Roots uncurl along the slope | Petals drift down as the shoots wilt |
| Sunshot | A shaft of sunlight and compressed air | A drawn bow | The arrow tears a line in the soil | The wake cools behind the head |
| Chains | Iron links and red embers | A cast from the wrist | The captive scores the soil | Slack links break into cinders |
| Tempest | Ionised air and charged rain | Forks from a turbulent cloud connect targets | Water flashes to steam | Blackened strike pits |
| Glacier | Translucent blue ice | A freezing front grows spears around bodies | Dendrites spread along the soil | Facets split and thaw |
| Firestorm | Flame and rotating ash | A sweep draws a travelling funnel | Each patch ignites as the foot passes | Glowing coals cool under smoke |
| Gate | Fossil ribs and ghost light | A gate lifts out of a cleft | Chunks fall as the dead step through | The threshold closes and settles |
| Briar | Living thornwood | A low two-hand pull draws roots together | Bark tears the earth at each foot | Thorns retract and loose leaves fall |
| Rift | Fractured space | Three sword strokes split a sheet of displaced light | Cuts score the ground | Splinters turn, fall and dissolve |
| Seraph | Gold, ivory feathers and sunbeams | Wings open from the shoulders | Shafts reach the wounded | Feathers spiral down and come to rest |
| Blood moon | Crimson mist and blood | A lunar eclipse draws streams from enemies | Red reflections travel beneath them | Droplets return to the caster |
| Mirage | Cold quicksilver and hard edges | Three copies cut in from the sides | Footprints skim the ground | Splinters fall along the last stroke |
| Glaive | Tempered blue steel and bronze | The wrist spins three sickles | Their light passes over the soil | A copper wake cools on return |
| Riposte | Steel under tension | Two blades catch, lock and break away | Boots skid before the rising cut | Hot scales bounce on stone |
| Brand | Clotted blood and violet light | Darts put cracks in the victim | Veins climb out of the shadow | The seal contracts, then sheds dust |
| Miasma | Caustic liquid and gas | A glob bursts and spreads | Froth and rolling vapour follow the front | Dry residue remains |
| Salvo | Powder, iron casing and sparks | Three tumbling bombs bounce before ignition | Blasts shear the soil | Falling metal throws off embers |
| Banner | Red silk and gilded steel | A downward plant pulls the cloth taut | Cracks converge on the pole | Rust coloured dust settles |
| Rewind | Brass, glass and suspended blood | A movement is played in both directions | Steps retract along the route | Fragments return to the wound |
| Phoenix | Feathered flame, charcoal and ash | The fallen body burns and rises in flight | Wingbeats drive radial fire | Embers reveal the living figure |

The lab uses one cast clock for the grip, release, witness reactions, sound and image. The gameplay caller
owns target selection and combat outcomes. No spell is granted by previewing it.

## Sustained auras

| Aura | Material | Source | Ground | Remains |
|---|---|---|---|---|
| Sunward | Amber glass and gold | Sunlight condenses into moving shields | Broken rays catch in the grain | Glints fade |
| Verdure | Sap, petals and pollen | New roots draw moisture | Leaves and flowers open along the path | Flowers fold |
| Hoarfrost | Ice and snow | A cold draught freezes dew | Branching frost pushes up crystal fans | Ice thaws in place |
| Cinder | Coals, flame and soot | Heat escapes through the crust | Tongues grow on hot seams | Embers cool to ash |
| Dynamo | Charged air | Three moving poles exchange branching arcs | Electric tracks split under them | Sparks fall |
| Tailwind | Air, down and dust | Rising eddies pick up pinions | Gusts scour loose dust | Pale feathers tumble |
| Sanguine | Blood | A heartbeat draws up dark rivulets | Pools gather into streams | A wet stain dries |
| Haunting | Violet vapour | Lost souls circle their keeper | Low shadows break into threads | Ghost light disperses |

Light and airborne fields follow the bearer. The soil, plants, ice and fire sample the bearer's recent path
at fixed game times. A retired source keeps its last marks until the final sample cools.

## Watcher

- **Material** — A narrow hot shaft, scattered embers, carbon and shafts of dawn light.
- **Energy** — The drawn bow releases one line of light. A descending cinder ignites the flare.
  Dawn reaches the wounded and the attackers in a single sunburst.
- **Ground** — A few dense burning patches feed ragged flame tongues and lift black smoke.
  Dawn briefly warms the ground between the rays.
- **Remains** — Scorched soil and small flying sparks cool in place. The arrow leaves a short, fading wake.

## Iron guard

- **Material** — Metal shield plates, basalt, split slate, ember seams and rock dust.
- **Energy** — A hammer blow fractures the ground. Deflected rubble flies off the moving shield wall.
- **Ground** — Lift slabs once at the strike and again on the delayed echo. Keep the scorch at each impact.
- **Remains** — Chips land, dust spreads outwards, hot fractures go dark. Shield plates settle below grade.

## Blademaster

- **Material** — Steel, windblown dust, sheared air, a fine line of light on the blade edge.
- **Energy** — Footwork kicks grit off the ground. Rotation carries layered cutting arcs around the moving sword.
- **Ground** — Each hit leaves a separate, short-lived scuff where it happened. The dash stops at the resolved landing.
- **Remains** — The slash folds away, grit settles at the impact, the outer edge loses the last of its light.

## Frost knight

- **Material** — Frozen soil, fractured ice, mist, fragments of shale and cold vapor.
- **Energy** — A descending frost shock grows crystals outwards. The dragon exhales from its animated mouth.
- **Ground** — The cold front splinters the soil. Raised ghouls throw up clods. Breath chills the strike location.
- **Remains** — Jagged spires subside into the frost, fragments tumble back and the fractured ground slowly thaws.

## Clocks

The simulation saves each resolved origin, target, release tick, radius and lifespan. Presentation uses the same
interpolated combat time for light, mesh motion and the jaw joint. Only the active shield and blades move with a hero.
A displaced hero leaves previous ground marks behind. All short sounds use the original effect atlas.

## City fires and night watch

- **Material** — Dry conifer needles, splintered planks, glowing coals and slow brown smoke.
- **Energy** — Incendiary pots and burning arrows light nearby fuel. A brazier keeps a steady core above its bowl.
- **Ground** — Broken streaks of orange follow the exact hot cells. Local warm pools contrast with cool moonlight.
- **Remains** — Flames recede with the simulation and the last embers fade. Spent trees disappear from the grove.

## Acid spit

- **Material** — A viscous sac of luminous green bile, most opaque along its leading edge.
- **Energy** — A spitter's windup propels it in a high arc along the server's projectile path.
- **Ground** — The sac bursts into ragged green drops where it lands and splashes the target.
- **Remains** — A short-lived acidic stain marks impact. Outside the hit area the soil keeps its normal color.

## Calamities in live combat

- **Material** — Emperor's four-joint ivory fingers and turf slabs, glassy fault walls, red crystalline spears,
  segmented stone petals lined with teeth and the iron ribs of a recoiling cannon.
- **Energy** — Track the hand and weapon sockets through the full animation. Hold a committed target
  when the caster stops aiming. Charge the heart, release the missile, then send a second force back along its path.
- **Ground** — Warm up only each threatened area. The bones lift a block, the fault closes over the flanks,
  the spires land at a point, the maw draws its victims in and the shot ploughs a trench.
- **Remains** — Rigid chunks fall under gravity. Vapor, embers and cracks disperse after contact.
  Lifted victims land on the same clock as the caster, including pause and save restoration.
## Supplies and trophies

* Glass holds a bright healing draught. Blood-red spray gathers at the wounded hero and burns down into warm flecks.
* The haste scroll sheds sparks from its bearer. A recall draws a column of blue glints from each end of the trip.
* The hero's former position keeps the departure streaks. The landing lights the actual return point near the keep.
* Sparks cool and disappear. A dropped item stays at its physical landing site, lit by its quality-colored glint.

## Worn legends

* Lightning arcs use a bright core and forked discharge. An icy trail breaks into splinters. The ground tears
  under a stomp.
* The wearer's hit starts each chain. Ground effects originate on the actual stomp, dragon impact or dying target.
* Reflected blows arrive after a delay at the old hit position. Scorch and ice fields occupy their own collision radii.
* Sparks decay after the electrical contact. Cracks linger exactly as long as the field that slows the walkers.

## Coasts, snow and weather

* Shallow mineral water reveals the shelf below. Snow settles on the upper faces of grass, stone and pine needles.
* Wind sends crossing ripples toward shore and blows rain or flurries past the camera. Day and night change their light.
* Only wet cells hold water. The contact band follows the bed, with foam at the shallows and darkening under rain.
* Rain beads break up the surface. Snow and mist soften distance. Explored ground stays dim when the garrison leaves.

## Frontier sites

- **Material** — Soot from the beacon basket, resin flames at the camp, timber and quarried stone in the pass.
- **Energy** — A burning bed feeds turbulent flames and buoyant cinders. The ruined tower shoots a physical bolt.
  The release of the trap drops loose rock from above the protected ground.
- **Ground** — Fire light flickers on the masonry. Stone chips and settling dust spread out from each impact.
- **Remains** — Sparks cool in the air. Stone sinks into the dust. An opened chest leaves its footprint free.

## Travel gates

- **Material** — A rotating blue film spans the stone aperture. Tiny ridges of light follow its curved surface.
- **Energy** — The paired gates pull light towards the centre. The home portal draws it upward through the arch.
- **Ground** — An arriving squad briefly lights the paving beneath its feet. The source flickers as it closes.
- **Remains** — The two columns of light contract and fade. The idle film stays inside the arch.

## Contract buildings

- **Material** — Heavy stone floats above the pool. Six cloth panels are pinned to their timber supports.
- **Energy** — A restrained blue tether pulses as the inner shrine rises. Wind moves from each tie to the loose edge.
- **Ground** — Only the suspended temple moves. The outer foundation stays planted and casts onto the paving.
- **Remains** — Recruitment feeds the light until the unit emerges. Cancelling removes this pulse immediately.
## Mountain lord

- **Material** — Basalt plates split into bright molten faces. Dark ejecta roll through smoke and ember sprays.
- **Energy** — The raised fist starts a travelling rift. Two raised arms call three bolides. The core inhales and vents.
- **Ground** — Slabs lever along the real strike strip. Falling stones cast shadows on the three hot impact sites.
- **Remains** — Crust sinks as the channels cool. Stunned bodies reel, and the core blast hurls them away from the vent.

## Crown stag

- **Material** — Woody spines split wet soil. Sap glints at the tips. Blood beads trace back toward the antlers.
- **Energy** — The crown drives a closing thorn wave, a radial bloom and a low charge that ends in a head toss.
- **Ground** — Roots break from the soil in the advancing damage band. The rush ploughs two tracks behind the hooves.
- **Remains** — Thorns shrivel into splinters. Stagger, flung bodies and broken armor mark the victims of each strike.

## Horde camp

- **Material** — Churned soil, bile, blood, torn feathers, basalt and hot iron links. Stamps come from the web sheet.
- **Energy** — Fists, claws and blades drag light along their baked paths. Shots leave the muzzle or the raised hand.
- **Ground** — Fists crack it, the worm swells it, chains plough it. Pools spread and spit until their last tick.
- **Remains** — Clods sink, splats dry from the rim. Bloaters and stone breakers burst where they fall.
