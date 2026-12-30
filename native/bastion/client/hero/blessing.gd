# The priest lends one thread and the petals of Bloom to a single wound. The other ministers keep their own signs.
extends RefCounted
const Socket=preload("res://hero/socket.gd")
const Bloom=preload("res://skills/bloom.gd")
const STAFF=10169
const FULL=12
const LIMIT=48
const TRAVEL=.12
const THREAD=.44
const LIFE=.72
const OPEN=.21
const FALL=.32
const PETALS=5
const SEED=79
const THREAD_WIDTH=.024
const LIFT=.185
const COLLAR=.32
const SHOULDER=.68
const PETAL=.24
const VISIBLE_PRIEST=4
const REACH=.42
var staff:=Socket.new()
var tips:={}
var flowers:={}
var starts:=PackedVector3Array()
var targets:=PackedVector3Array()
var times:=PackedFloat64Array()
var count:=0
var full:=0

func prepare(b)->void:
 b.layer("ivory",b.bands(PETALS,12,6),preload("res://hero/ivory.gdshader"),FULL,2)
 b.layer("suture",b.bands(1,21,2),preload("res://hero/suture.gdshader"),LIMIT,3,b.bands(1,13,2))
 b.batches.ivory.material_override.set_shader_parameter("spacing",TAU/PETALS)
 staff.read(b.world,"priest",STAFF)
 starts.resize(LIMIT)
 targets.resize(LIMIT)
 times.resize(LIMIT)

## The priest can heal while walking or attacking. Read his staff from the visible pose on this delivery only.
func gather(world)->void:
 var rows:PackedFloat32Array=world.sim.batch(world.Ids.unit("priest"))
 for i in range(0,rows.size(),Socket.ROW):
  var place:=Socket.place(rows,i,0.)
  var arm:=staff.point(rows[i+12])*rows[i+5]
  var tip:=place+arm.rotated(Vector3.UP,Socket.bearing(rows,i,0.))
  var before:=Socket.place(rows,i,1.)
  tips[Vector2(before.x,before.z)]=tip
  tips[Vector2(place.x,place.z)]=tip

# A moving priest can already be partway into the next step when his heal reaches the client.
func find_tip(at:Vector2)->Vector3:
 if tips.has(at):return tips[at]
 var best:=REACH*REACH
 var found:=Vector3.INF
 for p:Vector2 in tips:
  var d:=p.distance_squared_to(at)
  if d>=best:continue
  best=d
  found=tips[p]
 return found

func receive(world,s:Array,foot:Vector3)->void:
 if count>=LIMIT:return
 var tip:=Vector3.INF
 if int(s[0])==VISIBLE_PRIEST:
  if tips.is_empty():gather(world)
  tip=find_tip(Vector2(s[3],s[4]))
 starts[count]=tip
 var shoulder:Vector3=world.cam.global_basis.x*COLLAR
 shoulder.y=s[6]*SHOULDER
 targets[count]=foot+shoulder
 times[count]=s[5]*Socket.STEP
 count+=1

func draw(b,now:float)->void:
 full=0
 flowers.clear()
 b.tint=Color.WHITE
 var kept:=0
 for i in count:
  var t:=now-times[i]
  if t>=LIFE:continue
  var q:=targets[i]
  var p:=starts[i]
  if kept!=i:
   targets[kept]=q
   starts[kept]=p
   times[kept]=times[i]
  kept+=1
  if t<0.:continue
  if t>=THREAD and full>=FULL:continue
  var thread:=p.is_finite() and t<THREAD
  if b.outside(q,Basis.IDENTITY):
   if not thread or b.outside((q+p)*.5,Basis(q-p,Vector3.UP,Vector3.RIGHT)):continue
  b.distant=full>=FULL or flowers.has(q) or b.use_lod(q,1.)
  if thread and p.distance_squared_to(q)>.001:
   var chord:=q-p
   var shape:=Bloom.Glow.Motion.along(chord,THREAD_WIDTH)
   b.emit("suture",p,shape,Color(t/TRAVEL,t/THREAD,LIFT,0.))
  if not b.distant:
   flowers[q]=true
   full+=1
   flower(b,q,t,abs(roundi(q.x*SEED+q.z)))
  elif not p.is_finite() and t<THREAD:
   Bloom.Glow.shine(b,q,PETAL,1.-smoothstep(0.,THREAD,t),Bloom.Glow.MINT)
 count=kept

func flower(b,at:Vector3,t:float,seed:int)->void:
 var open:=smoothstep(TRAVEL*.59,OPEN,t)
 var fade:=1.-smoothstep(LIFE-OPEN,LIFE,t)
 var fall:=clampf((t-FALL)/(LIFE-FALL),0.,1.)
 b.emit("ivory",at,Basis.IDENTITY,Color(seed,open,fall,PETAL*fade))
 Bloom.Glow.shine(b,at,PETAL,fade*open*.36,Bloom.Glow.MINT)
