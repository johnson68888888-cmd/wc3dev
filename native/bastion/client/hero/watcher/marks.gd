# Two blows that belong to no cast: the shield ring's thorns, and a corpse that bursts.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
## Metres from the hero at which the shields stand.
const RING=1.5
## Seconds from the lash until the briars are back in the ground.
const LASH=.8

static func thorns(b,q:Vector3,r:float,t:float)->void:
 var seed:int=b.salt
 if t<LASH+.08:Kit.put(b,"barbs",q,Basis.from_scale(Vector3.ONE*r),Color(t,LASH,seed%97,RING))
 Kit.skirt(b,q,RING*.7,r*.8,t,.6,7,.6,Color(.15,.11,.075,.2),seed)
 Impact.spray(b,q+UP*.3,r*.8,r*.22,t,Impact.SUN,.45,seed)

## Legend: a slain enemy bursts. Blood, bone and rags, no fire.
static func corpse(b,q:Vector3,r:float,t:float)->void:
 var seed:int=b.salt
 Kit.blast(b,q,r*.6,0.,t,.55,seed,Color(.062,.004,.004,1.3))
 Kit.skirt(b,q,r*.1,r*.9,t,.75,9,r*.3,Color(.045,.004,.004,.7),seed)
 b.tint=Color(.3,.012,.008)
 if t<1.1:
  Impact.Debris.toss(b,q,r*.72,t,Impact.SUN,1.1,seed,Impact.Debris.SCATTER,27,1.15,.62)
  b.emit("grit",q,Basis.from_scale(Vector3(r,r*.9,r)),Color(Impact.SUN,t,seed%509,t/1.1))
 b.tint=Color.WHITE
