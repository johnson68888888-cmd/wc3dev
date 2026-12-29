# The knight's two casts of the skill library: the ground that freezes over, and the door his ghouls come through.
extends RefCounted
const Pace=preload("res://skills/pace.gd")
const Tomb=preload("res://skills/gate.gd")
const Impact=preload("res://skills/impact.gd")
const NOVA=15
## The light of the door, paler and colder than the library's.
const COLD=Color(.62,.72,1.35)
## Metres of the door, and how far from him it stands.
const WIDE=2.7
const APART=2.9
## Seconds after the call at which it stands, sinks and is gone. The dead cross the ground between in `WALK`.
const STANDS=.34
const SINKS=1.35
const WALK=.62
const NEAREST=3
# Who stood in the frost as it broke out, and which way each door looks. Both stay as they were at the first sight.
var frozen:={}
var doors:={}

func keep(from:Dictionary,key:int,make:Callable):
 if not from.has(key):
  if from.size()>23:from.erase(from.keys()[0])
  from[key]=make.call()
 return from[key]

## `t` counts from the first gesture, `lead` is the second it goes off.
func glacier(b,p:Vector3,q:Vector3,r:float,t:float,lead:float,start:float,seed:int)->void:
 var key:=roundi(start*8.)*97+seed
 var points:PackedVector3Array=PackedVector3Array() if t<lead else keep(frozen,key,func():return chests(b,q,r))
 b.cast("glacier",p,q,r,Pace.fit("glacier",t,[lead,lead+.3,lead+stays(b,r)]),seed,Color.WHITE,-1.,
  p+Vector3(.3,.12,0.),p+Vector3(-.3,.12,0.),points)
 b.tint=Color.WHITE

## The ice bursts when the frozen can move again.
static func stays(b,r:float)->float:
 var ranks:Array=b.world.rules.champion.spells[NOVA].ranks
 var best:Dictionary=ranks[0]
 for row in ranks:
  if absf(row.r-r)<absf(best.r-r):best=row
 return best.stun

static func chests(b,q:Vector3,r:float)->PackedVector3Array:
 var out:=PackedVector3Array()
 for v in b.world.sim.closest(Vector2(q.x,q.z),r,NEAREST):out.append(b.on_ground(Vector3(v.x,0.,v.y))+Vector3.UP*1.1)
 return out

## Behind him as the player sees him, so that it never stands before anyone.
static func away(b,p:Vector3)->Vector3:
 var way:Vector3=p-b.world.cam.position
 way.y=0.
 return way.normalized().rotated(Vector3.UP,.42)

static func earth(b,p:Vector3,t:float,end:float,seed:int)->void:
 Impact.scatter(b,p,WIDE*.4,t,Impact.ICE,1.2,seed,.9,1.1)
 Impact.smoke(b,p,WIDE*.45,WIDE*.3,t,Impact.ICE,1.3,seed)
 Impact.smoke(b,p,WIDE*.5,WIDE*.35,end,Impact.ICE,1.5,seed)

## `t` counts from the call itself, below 0 while he makes it.
func call_up(b,p:Vector3,t:float,start:float,seed:int)->void:
 var way:Vector3=keep(doors,roundi(start*8.)*97+seed,func():return away(b,p))
 var q:Vector3=b.on_ground(p+way*APART)
 var arch:=Tomb.passage(q,p)
 var end:=t-SINKS
 var lift:=smoothstep(-.28,STANDS,t)-smoothstep(0.,.8,end)
 var light:=smoothstep(-.1,.3,t)*(1.-smoothstep(-.05,.5,end))
 var power:=smoothstep(-.28,.1,t)*(1.-smoothstep(.2,1.,end))
 b.salt=seed
 b.tint=COLD
 Tomb.stand(b,q,arch,WIDE,t-STANDS,end,Vector3(power,lift,light))
 for i in 2:earth(b,q+arch.x*WIDE*(.49 if i else -.49),t+.2,end,seed+137*i)
 if t<0.:
  b.tint=Color.WHITE
  return
 var graves:=PackedVector3Array()
 for e in b.world.current.effects:
  if e.key!="summon":continue
  var at:Vector3=b.world.visual.ground(e.p)
  if at.distance_squared_to(p)<16.:graves.append(at)
 for i in graves.size():Tomb.emerge(b,q,arch,WIDE,(t-.1*i)*2.33/WALK,i,graves)
 b.tint=Color.WHITE
