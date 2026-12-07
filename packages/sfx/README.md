# @wc3dev/sfx

Synthesized sound effects with Web Audio (noise buffers, filters, oscillators); no audio files, no dependencies.
Sound starts off; `toggle()` from a click turns it on (browsers need a user gesture). A soft wind bed plays while on;
muted, the audio context is suspended.

```ts
new Sfx()
sfx.on: boolean; sfx.toggle(): void
sfx.volume: Record<SfxBus, number>; sfx.setVolume(bus: 'master' | 'fx' | 'ambient', v: number) // 0–1, any time
sfx.thump(v = 1)     // footstep / impact
sfx.twang(v = 0.4)   // bow string
sfx.crash()          // collapsing building
sfx.slam()           // boss ground slam
sfx.groan()          // zombie
sfx.horn()           // wave horn
sfx.roar()           // boss roar
```

```ts
import { Sfx } from '@wc3dev/sfx';
export const Snd = new Sfx();
button.onclick = () => Snd.toggle();
Snd.thump(0.5);
```
