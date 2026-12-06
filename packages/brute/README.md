# @wc3dev/brute

The procedural 尸王 boss: model built from code (no assets), its materials, keyframed poses
(idle / walk / attack / roar), crossfades, two-bone leg IK and swinging wrist chains. Used by bastion3d and the
boss demo. Depends on core, procgeo, render, three.

```ts
bruteMats(U: { uTime, uRage }): BruteMats            // one set per rig (the rig animates eye / pus)
new BruteRig(ev: BossEvents, { mats, uTime, uRage, detail? }) // ev.step(footPos), ev.breath(mouthPos, forward);
                                                        // detail: segment factor (0.5 ≈ ¼ of the triangles)
rig.root: Group                                         // add to the scene; parts are one skinned mesh per material
rig.play(act: 'idle' | 'walk' | 'attack' | 'roar')     // crossfades; idle / walk keep running
rig.update(dt, moved)                                   // moved = metres walked since last update (walk phase)
rig.act; rig.actT; rig.walkW; rig.hurt; rig.restart(); rig.hands(out): Vector3
rig.shown = false                                       // hide this way, not root.visible: the eye light stays (off)
trophySkull(mats, parent, [x, y, z]): Group             // the skull used on the hips, as a prop
B_STRIDE                                                // walk stride, m
BRUTE_SURF; BREATH_POOL                                 // surfMat settings per material; breath pointPools def
```

```ts
const rig = new BruteRig({ step: (p) => dust(p), breath: () => {} }, { mats: bruteMats(GU), ...GU });
scene.add(rig.root);
rig.play('walk');
rig.update(dt, speed * dt);
```
