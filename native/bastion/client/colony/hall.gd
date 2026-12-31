# The seats, houses and gates of the factions: what glows on each, where its glass is, and how its pieces turn.
# Smoke, motes and halos of the same buildings are in src/deeds/show/home/halls.rs.
extends RefCounted
const SKIN=preload("res://colony/hall.gdshader")
const GATES=["sky-gate","arcane-gate"]
## `core`: blue, violet or red stones, in `stones`. `panes_lo`, `panes_hi`: lit by night. The shader says more.
const ROWS={
 "sky-keep":{"core":1,"stones":[Vector4(.6,13.6,1.,1.5),Vector4(1.68,11.14,.75,.3)],"folds":true,
  "hinge_l":Vector3(-1.17,11.2,0.),"hinge_r":Vector3(2.2,11.05,0.)},
 "sky-house":{"core":1,"stones":[Vector4(0.,4.2,.32,.4),Vector4(0.,1.55,.25,.45)],
  "panes_lo":[Vector3(2.2,1.4,-6.),Vector3(0.,3.3,4.)],"panes_hi":[Vector3(3.4,3.1,6.),Vector3(.95,5.1,6.)]},
 "sky-gate":{"core":1,"stones":[Vector4(0.,3.72,.42,.85),Vector4(4.57,3.95,.36,1.5)],
  "hinge_l":Vector3(-2.95,0.,0.),"hinge_r":Vector3(2.95,0.,0.)},
 "arcane-keep":{"core":2,"stones":[Vector4(.03,4.6,.45,.75)],
  "panes_lo":[Vector3(0.,1.45,-9.),Vector3(0.,5.8,-9.)],"panes_hi":[Vector3(9.,3.4,9.),Vector3(9.,8.2,9.)]},
 "arcane-house":{"panes_lo":[Vector3(1.8,.95,-4.),Vector3(0.,3.,-4.),Vector3(1.5,3.7,-.5)],
  "panes_hi":[Vector3(2.6,2.72,4.),Vector3(.6,4.4,4.),Vector3(2.6,4.7,.03)]},
 "arcane-gate":{"panes_lo":[Vector3(3.9,1.6,-2.)],"panes_hi":[Vector3(5.4,5.6,2.)],
  "hinge_l":Vector3(-3.2,0.,-.14),"hinge_r":Vector3(3.2,0.,0.)},
 "calamity-spire":{"core":3,"stones":[Vector4(0.,7.8,.6,1.3)]},
 "calamity-sorrow-well":{"pool":Vector3(-.02,2.49,.28),"broad":Vector2(2.02,1.72)},
}
## How far a leaf stands open and a wing spreads, in radians.
const WIDE:=1.68
const SPREAD:=.24
## Seconds from one spreading of the wings to the next.
const ROUND:=9.

static func dress(m:ShaderMaterial,key:String)->void:
 m.shader=SKIN
 var row:Dictionary=ROWS[key]
 for name in row:m.set_shader_parameter(name,row[name])

## `lift`: how far a gate has opened, 0 to 1.
static func swing(key:String,now:float,lift:float)->float:
 if key in GATES:return WIDE*smoothstep(0.,1.,lift)
 if key!="sky-keep":return 0.
 var u:=fposmod(now,ROUND)
 var out:=smoothstep(0.,1.7,u)*(1.-smoothstep(4.6,6.9,u))
 return SPREAD*out+.012*sin(now*1.3)
