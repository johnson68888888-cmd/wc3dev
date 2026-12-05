// The demo's boss: rig on the stage, driven by the director, slams cracking the ground and roars sounding.
import { BruteRig } from '@wc3dev/brute';
import { createDirector } from './director.ts';
import { breath, footstep, impact } from './fx.ts';
import { M } from './mats.ts';
import { Snd } from './sound.ts';
import { scene } from './stage.ts';
import { GU } from './uniforms.ts';

export const rig = new BruteRig({ step: footstep, breath }, { mats: M, uTime: GU.uTime, uRage: GU.uRage });
scene.add(rig.root);

export const { ui, choose, toggleAuto, step: stepDemo } = createDirector(rig, { impact, roar: () => Snd.roar() });
