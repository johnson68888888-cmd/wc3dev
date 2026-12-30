# Match visible body rows to the visible seat markers before letting a shield answer a push.
extends RefCounted
const Landing=preload("res://hero/iron/landing.gd")
const Socket=preload("res://hero/socket.gd")
const FIRST=.33
const RATE=[25.,41.]
const ANSWER=.4
const WAVE=.073
const BAND=.21
const EPS=.002
const SHOVE=.43
const BAND_VIEW=Vector2(0.,1e5)
const DOT=3
var at:=Vector3.INF
var motion:=Vector3.ZERO
var drift:=Vector3.ZERO
var lean:=Vector3.ZERO
var seen:=-1
var checked:=-1
var starts:=PackedFloat64Array()
var angles:=PackedFloat32Array()
var arc:float
var speed:float
var great:bool
var first:float
var gap:float
var home:=Vector3.INF
var landing:Landing
var spots:=PackedVector3Array()
var radius:float
var tall:Vector3
var flare:float
var drop:float
var waves:=PackedFloat64Array()
var eye:Vector3
var bearing:float

func _init(b,key:String,anchor:Vector3)->void:
 var rule:Dictionary=b.defs.shield
 var wall:Dictionary=b.defs.wall
 radius=wall[key].out
 tall=Vector3.ONE*float(wall[key].tall)
 flare=wall.fling
 drop=wall.drop
 great=key=="unbowed"
 var n:=int(wall[key].n)
 arc=TAU/n
 speed=deg_to_rad(RATE[int(great)])
 first=rule.land
 gap=wall.gap
 starts.resize(n)
 starts.fill(-INF)
 waves=starts.duplicate()
 angles.resize(n)
 for i in n:spots.append(b.on_ground(anchor+Basis(Vector3.UP,FIRST+i*arc).z*radius))

func turn(t:float)->float:
 return FIRST+speed*maxf(0.,t-first-gap*(starts.size()-1))

func follow(p:Vector3,prev:Vector3,step:int,back:float)->Vector3:
 if step!=seen:
  if step!=seen+1:lean=Vector3.ZERO
  drift=lean
  lean=lean.lerp((p-prev).limit_length(.32),.58)
  seen=step
 at=p
 motion=lean.lerp(drift,back)
 return p.lerp(prev,back)-motion*.66

static func seat(dots:PackedFloat32Array,x:float,z:float)->int:
 var i:=dots.find(x)
 while i>=0:
  if i%DOT==0 and dots[i+1]==z:return int(dots[i+2])
  i=dots.find(x,i+1)
 return -1

## Only cities have a guard hero. The neutral treaty between waves and roaming guards never applies to a city.
func meet(rows:PackedFloat32Array,dots:PackedFloat32Array,flags:Array,owner:int,r:float,t:float)->void:
 for i in range(0,rows.size(),Socket.ROW):
  if rows[i+12]>=40. and rows[i+12]<60.:continue
  var x:=rows[i+3]
  var z:=rows[i+11]
  var toward:=Vector2(x-at.x,z-at.z)
  var d:=toward.length()
  if d>r+EPS or d<r-BAND:continue
  var angle:=atan2(toward.x,toward.y)
  var j:=posmod(roundi((angle-turn(t))/arc),starts.size())
  if t<first+j*gap or t-starts[j]<ANSWER:continue
  if t>=waves[j] and t-waves[j]<ANSWER:continue
  var other:=seat(dots,x,z)
  if owner<0 or other<0 or other==owner:continue
  if flags.size()>0:
   if maxi(owner,other)>=flags.size() or flags[owner].team==flags[other].team:continue
  starts[j]=t
  angles[j]=angle
  if great:propagate(j,t)

func scan(b,key:String,t:float)->void:
 if t<first or checked==seen:return
 checked=seen
 var sim=b.world.sim
 var guard=b.guard
 guard.survey(sim)
 var owner:=seat(guard.dots,at.x,at.z)
 if owner<0:return
 var state:Dictionary=b.world.current
 var flags:Array=state.company.flags if state.has("company") and state.company.multiple else []
 var rule:Dictionary=b.defs.shield[key]
 var extra:float=rule.throw if t-first<b.defs.shield.blast else 0.
 var focus:=Vector2(at.x,at.z)
 for k in guard.kinds:
  if k==guard.king:continue
  var r:float=rule.out+guard.bodies[k]
  if k!=guard.heavy and k!=guard.breaker:r+=extra
  var near:PackedFloat32Array=sim.nearby(k,focus,r+EPS,at,BAND_VIEW)
  if not near.is_empty():meet(near,guard.dots,flags,owner,r,t)

## A direct push can replace a pending ripple. Once it arrives, the neighbour also needs time to recover.
func propagate(j:int,t:float)->void:
 waves[j]=-INF
 for i in waves.size():
  var d:=absi(i-j)
  var due:=t+mini(d,waves.size()-d)*WAVE
  if due-starts[i]<ANSWER or absf(due-waves[i])<ANSWER:continue
  waves[i]=due

func pulse(i:int,t:float)->float:
 var start:=starts[i]
 if t>=waves[i]:start=maxf(start,waves[i])
 return minf(ANSWER,t-start)

static func swing(age:float)->float:
 if age>=ANSWER:return 0.
 var u:=age/ANSWER
 return smoothstep(0.,.19,u)*(1.-smoothstep(.21,.81,u))-.19*sin(PI*smoothstep(.49,1.,u))
