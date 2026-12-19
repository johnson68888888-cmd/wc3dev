# @wc3dev/figure

Instanced crowds plus the humanoid rig that the character bake and the pose-table checks share.

- `new Crowd(geo, mat, max, { shadow?: false })` (`.group` into the scene); per frame `begin()`, fill `next`
  (x, y, z, yaw, s, ph, mode, mt, vr, r, g, b, b0..b3), `add()`, `end()`: one draw call. `shadowFrom(index)` casts
  from a coarse triangle list over the crowd's own vertices with its current material (a shadow-layer mesh).
- Rig: `PART` 0 torso, 1 head, 2/3 upper arm L/R, 4/5 thigh L/R, 6 weapon, 7/8 forearm + hand, 9/10 shin + boot,
  11 cape, 12/13 shoulder plate; 11 pivots `FIG_PIV`, joints `JOINT`, weapon grip offsets `WEAPON_ANCHOR`;
  `figureRig(build)` rescales the bones (`FigureBuild`) and returns its `piv`.
- FK: `evalPosePoint(zeroPose(angles), piv, part, p)` poses a rest-space point; `armClash` measures how far an upper
  arm sinks into the chest.
