# @wc3dev/sfx

Synthesized sound effects, music and ambience with Web Audio (noise, filters, oscillators, synthetic reverb); no audio
files. Sound starts off; `toggle()` from a click turns it on (browsers need a user gesture). A soft wind bed plays while
on; muted, the audio context is suspended. Music and ambience are scheduled ahead on the audio clock by their own seeded
random stream, so they never touch a simulation.

```ts
new Sfx()
sfx.on: boolean; sfx.toggle(): void
sfx.volume: Record<SfxBus, number>
sfx.setVolume(bus: 'master' | 'fx' | 'ambient' | 'music', v: number) // 0–1, any time
// music and ambience; repeats are ignored, changes crossfade; kept while muted
sfx.setMood(music: 'none' | 'calm' | 'dark' | 'tense' | 'battle', ambience: 'none' | 'day' | 'night')
// weather sound on the ambient bus (rain hiss, snow wind swell; clear / fog: none); kept while muted
sfx.setWeather(kind: 'clear' | 'rain' | 'snow' | 'fog')
sfx.thunder(dist: number) // strike `dist` m away: starts after dist / 340 s, quieter when far; one per 0.8 s
sfx.thump(v = 1)     // footstep / impact, sfx.crack() for a sharp report
sfx.twang(v = 0.4)   // bow string
sfx.crash()          // collapsing building
sfx.slam(bell = false) // ground slam with optional toll. sfx.tickClock() cues the countdown.
sfx.groan()          // zombie
sfx.horn()           // wave horn
sfx.alert()          // under-attack ping
sfx.deny()           // refused command
sfx.step(surface: 'dirt' | 'snow' | 'wet' | 'stone', v = 1) // footfall; tier 0, one per 30 ms
sfx.roar()           // boss roar
sfx.at(spot: Spot, play: () => void) // `play` sounds get the spot (9 pans x 6 gains); gain < 0.01 is skipped
sfx.ack(key, voice: AckVoice, 'select' | 'order') // unit voice blips; one per 250 ms per key
sfx.voices: number   // one-shot sources alive; new sounds are refused past 64 (ambient chatter at 50%, alert at 75%)
```

```ts
import { Sfx, spatial } from '@wc3dev/sfx';
export const Snd = new Sfx();
button.onclick = () => Snd.toggle();
Snd.thump(0.5);
Snd.at(spatial(dx, dz, 80), () => Snd.thump()); // dx: metres along the listener's right, dz: the other way
Snd.setMood('dark', 'night'); // every frame is fine
```
