# @wc3dev/sfx

Web Audio effects, music and ambience use compressed banks and procedural synthesis. Click to enable audio.
Use `new Sfx({ sampledAmbience: true, ackKey })` for recorded loops. Fade them with `sfx.layers.set(key, level)`.
`ackKey(unit, kind)` picks a default reply. Pass a sample to `ack` for a specific order.
Positive `Cue.priority` ducks effects under speech. Higher priorities can interrupt it. The FX slider sets both levels.

```ts
sfx.on: boolean; sfx.atlasReady: boolean; sfx.toggle(): void
sfx.setAtlas(url: string, slices: SfxAtlas): void // pre-fetches stereo atlas URL; decoded on toggle()
sfx.setAtlasData(bytes: ArrayBuffer, slices: SfxAtlas): Promise<boolean> // inline encoded atlas bytes
sfx.volume: Record<SfxBus, number>
sfx.sustain(key: string, spot: Spot | null, age = 0); sfx.stopSustains() // moving effect; null fades it out
sfx.setVolume(bus: 'master' | 'fx' | 'ambient' | 'music', v: number) // 0–1, any time
sfx.setMood(music: 'none' | 'calm' | 'dark' | 'tense' | 'battle', ambience: 'none' | 'day' | 'night')
sfx.setWeather(kind: 'clear' | 'rain' | 'snow' | 'fog'); sfx.setFire(level: number)
sfx.thunder(dist: number) // delayed by dist / 340 s, quieter when far; one per 0.8 s
sfx.thump(v = 1); sfx.crack(); sfx.twang(v = 0.4) // earth impact, rifle crack, bow / ballista
sfx.slash(v = 1); sfx.hit(crit = false); sfx.splat(fire = false) // blade cleave, hit/crit, rupture
sfx.boom(v = 1); sfx.frost(heavy = false); sfx.zap(); sfx.heal() // detonation, ice, lightning, heal
sfx.cast(kind: 'fire' | 'dark' | 'wind' | 'arcane'); sfx.forge(milestone: boolean) // spells, anvil
sfx.build(upgrade = false); sfx.coin(); sfx.loot(tier: number) // masonry/upgrade, gold, 0–4 rarity
sfx.fanfare(kind: 'level' | 'capture' | 'victory' | 'defeat' | 'dawn' | 'night')
sfx.crash(); sfx.slam(bell = false); sfx.tickClock() // collapse, seismic slam / cathedral bell, clock
sfx.groan(); sfx.roar(); sfx.horn(); sfx.alert(); sfx.deny() // creatures, horn, UI
sfx.step(surface: Surface, v = 1) // 'dirt' | 'snow' | 'wet' | 'stone' footfall; tier 0, 30 ms gap
sfx.playCue(key, cue: Cue) // `solo` cues cut each other. Mixing: addFmHit, addNoise, addSweep, scatter, polish
sfx.at(spot: Spot, play: () => void) // skips gain below MIN_SPOT_GAIN, spatial pan, gain and distance filter
sfx.ack(key, voice: AckVoice, 'select' | 'order', sample?: string) // 250 ms gap per actor key
sfx.speaking: boolean // a reply is in progress, including ordinary acknowledgements
sfx.voices: number // active effects including moving loops, capped at 64 (tier 0 at 50%, tier 1 at 75%)
```

```ts
import { Sfx, spatial } from '@wc3dev/sfx';
export const Snd = new Sfx();
button.onclick = () => Snd.toggle();
Snd.at(spatial(dx, dz, 80), () => Snd.slash()); // dx along listener's right, dz forward
Snd.setMood('dark', 'night');
```
