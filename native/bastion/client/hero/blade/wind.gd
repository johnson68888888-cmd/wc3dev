# Ink follows only Windwalk rows in the visible blademaster batch. Losing that row retires even the older footprints.
extends RefCounted
const Socket=preload("res://hero/socket.gd")
const Wake=preload("res://skills/wake.gd")
const INK="windwalk"
const WANDERERS=8
const FULL=2
const HIDDEN=4
const POWER=512.
const MARKS=19
const LINGER=.86
const HALF_WIDTH=.96
const GAP=.007
const SNAP=.92
const SPLASH=.46
const QUILL=Color(1.1,.89,.73)
const BEARINGS=[.48,3.53,2.47,5.81]
const UP=Vector3.UP
var runners:=[]
var active:=0
var stamp:=-1
var bursts:=0
var last_pose:=0.

class Runner:
 var seen:=-1
 var at:=Vector3.INF
 var origin:=Vector3.INF
 var places:=PackedVector3Array()
 var poses:=PackedVector4Array()
 var used:=0
 var seed:=0
 var yaw:=0.
 var ends:=PackedVector3Array()
 var lengths:=PackedFloat32Array()
 var travel:=0.

 func _init()->void:
  ends.resize(MARKS)
  places.resize(MARKS)
  poses.resize(MARKS)
  lengths.resize(MARKS)

 func sample(rows:PackedFloat32Array,i:int,step:int)->void:
  var p:=Socket.place(rows,i,0.)
  var before:=Socket.place(rows,i,1.)
  if not at.is_finite():
   used=0
   origin=before
   travel=0.
   seed=posmod(step+roundi(p.x*31.+p.z*17.),713)
   yaw=Socket.bearing(rows,i,0.)
  if before.distance_squared_to(p)>GAP*GAP:
   var j:=used%MARKS
   places[j]=before
   ends[j]=p
   poses[j]=Vector4(step,Socket.bearing(rows,i,0.),rows[i+12],rows[i+5])
   lengths[j]=travel
   travel+=before.distance_to(p)
   used+=1
  at=p
  seen=step

func _init()->void:
 for i in WANDERERS:runners.append(Runner.new())

func setup(b)->void:
 # He can already be running during recovery. Retain that cast pose on the sword and the body.
 var parts:Dictionary=b.world.meshes
 last_pose=minf(parts.blademaster.poses,parts["blade-sword"].poses)-1.
 b.bind_echo(INK,["blademaster","blade-sword"],Vector2(20,39),Vector2(0,last_pose))
 for key in b.doubles[INK].parts:
  var mat:ShaderMaterial=b.batches[key].material_override
  mat.shader=b.world.variant(mat.shader,INK,func(code):
   return b.world.rewrite(code,"skills/stride.gdshaderinc","hero/blade/wash.gdshaderinc"))
 b.layer("ink-drops",b.parts(67),preload("res://hero/blade/drops.gdshader"),WANDERERS,2)
 var capacity:=WANDERERS*(MARKS+BEARINGS.size())
 b.layer("brush",b.sheet(15,5),preload("res://hero/blade/ink.gdshader"),capacity,1,b.sheet(6,2))
 b.batches.brush.material_override.set_shader_parameter("interval",Socket.STEP/LINGER)

func clear()->void:
 stamp=-1
 active=0
 for runner in runners:
  runner.at=Vector3.INF
  runner.seen=-1

## player_visible in view/actor.rs omits a hidden enemy even on a fully lit field. A cast mark has no such guarantee.
func take(rows:PackedFloat32Array,step:int)->void:
 if stamp==step:return
 if step<stamp or step-stamp>MARKS:clear()
 stamp=step
 active=0
 for i in range(0,rows.size(),Socket.ROW):
  var status:=floori(fmod(rows[i+15],POWER)*.5)
  if status!=HIDDEN:continue
  var track:=match_runner(Socket.place(rows,i,1.),step)
  if track==null:continue
  track.sample(rows,i,step)
  active+=1
 for runner in runners:
  if runner.seen!=step:runner.at=Vector3.INF

func match_runner(previous:Vector3,step:int)->Runner:
 var free:Runner
 var best:Runner
 var near:=INF
 for runner in runners:
  if runner.seen==step:continue
  if not runner.at.is_finite():free=runner
  else:
   var distance:float=runner.at.distance_to(previous)
   var skip:int=step-runner.seen-1
   if distance<GAP+SNAP*skip and distance<near:
    near=distance
    best=runner
 return best if best else free

## The first sweep is pinned to the feet. The ink flies off the sword and lands behind the stroke.
func vanish(b,p:Vector3,t:float)->void:
 if t>=SPLASH or b.outside(p,Basis.from_scale(Vector3.ONE*3.)):return
 for runner in runners:
  if not runner.at.is_finite() or runner.origin.distance_squared_to(p)>.09:continue
  var yaw:float=runner.yaw
  var seed:int=runner.seed
  var axis:=Basis(UP,yaw)
  b.distant=bursts>=FULL or b.use_lod(p,2.)
  if not b.distant:bursts+=1
  b.tint=QUILL
  if not b.distant:b.emit("ink-drops",p,axis,Color(t/SPLASH,0.,seed,0.))
  for i in (2 if b.distant else BEARINGS.size()):
   var v:Vector4=b.randoms[(seed+31*i)%b.randoms.size()]
   var bearing:float=BEARINGS[i]+v.x*.23
   var at:=p+UP*(.72+v.w*.91)
   b.emit("brush",at,axis,Color(t/SPLASH,bearing,seed+i,1.))
  return

func draw(b,step:float)->void:
 if not active:return
 var full:=0
 b.image_set=INK
 b.tint=Color.WHITE
 for runner in runners:
  if not runner.at.is_finite() or not runner.used:continue
  if b.outside(runner.at,Basis.from_scale(Vector3.ONE*8.)):continue
  b.distant=full>=FULL or b.use_lod(runner.at,2.)
  if not b.distant:full+=1
  runner_path(b,runner,step)
 b.image_set=""

func runner_path(b,s:Runner,step:float)->void:
 var echoes:=0
 var travel:=s.travel
 var moved:=minf(step,s.poses[(s.used-1)%MARKS].x)
 for i in mini(s.used,MARKS):
  var j:=(s.used-1-i)%MARKS
  var sample:=s.poses[j]
  var age:=(step-sample.x)*Socket.STEP
  if age>=LINGER:return
  var from:=s.places[j]
  var last:=s.ends[j]
  if age<0.:last=from.lerp(last,clampf(1.+age/Socket.STEP,0.,1.))
  var d:=Vector3(last.x-from.x,0.,last.z-from.z)
  if d.length_squared()<GAP*GAP or d.length_squared()>SNAP*SNAP:continue
  if b.outside(last+UP,Basis.from_scale(Vector3.ONE*1.6)):continue
  var side:=d.normalized().cross(UP)
  var axes:=Basis(d,UP,side*HALF_WIDTH)
  if i==0:travel=s.lengths[j]+d.length()
  b.emit("brush",from,axes,Color(maxf(0.,age)/LINGER,s.lengths[j],s.seed,-travel))
  if echoes>=(1 if b.distant else Wake.LAG.size()):continue
  if (moved-sample.x)*Socket.STEP<Wake.LAG[echoes]:continue
  var fade:=(1.-smoothstep(.38,LINGER,age))*smoothstep(.19,.84,last.distance_to(s.at))
  var phase:=sample.z/last_pose
  var power:=fade*(.96-.16*echoes)
  Wake.Copies.duplicate_at(b,last,sample.y,phase,sample.x*Socket.STEP,power,4,QUILL,
   Basis.from_scale(Vector3.ONE*sample.w))
  echoes+=1
