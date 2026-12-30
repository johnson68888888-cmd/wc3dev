# The chapter transition is authoritative even after a seek into the middle of a kneel.
extends RefCounted
const Stand=preload("res://deeds/father/stand.gd")
const Ids=preload("res://identity.gd")
const FIRST=40.
const HELD=50.45
const DOWN=1.5/19.
const HEIGHT=6.4
const ROW=16
const STEP=.05
const TURNS=6.
const GREAT=1.17
const WAIT=.04
var clock:=Stand.new()
var who:=-1
var broke:=-1
var previous:=-1
var winding:=false
var before:=-1
var cached:=-1
var packet:=PackedFloat32Array()
var none:=PackedFloat32Array()

# Synchronous scenes have no worker frame for raid(). The visible actor batch still carries his kneeling pose.
func recover(w)->PackedFloat32Array:
 var step:=int(w.current.step)
 if cached==step and before<step:return packet
 cached=step
 var k:=Ids.unit("horde-father")
 var rows:PackedFloat32Array=w.sim.batch(k)
 for j in range(0,rows.size(),ROW):
  if rows[j+12]<FIRST or rows[j+12]>HELD+.001:continue
  if before<0 or step<before:before=step-1-roundi((rows[j+12]-FIRST)*DOWN/STEP)
  var age:=maxf(.0,(step-before-1)*STEP)
  packet=PackedFloat32Array([1.,rows[j+3],rows[j+11],age,HEIGHT,k])
  return packet
 packet=none
 return none

static func angle(t:float,opens:float)->float:
 var u:=clampf(t/opens,0.,1.)
 return TAU*TURNS*(u*u*u-1.)

func appear(b,rows:PackedFloat32Array,i:int)->void:
 var w=b.world
 var chapter:Dictionary=w.current.chapter
 if not chapter.get("kneeling",false):return
 var t:=rows[i+3]
 var step:=int(w.current.step)
 var id:=int(rows[i+5])
 if who!=id or step<previous or t<STEP and step!=previous:
  who=id
  broke=-1
  winding=false
  var foot:Vector3=b.on_ground(Vector3(rows[i+1],0.,rows[i+2]))
  clock.plant(b,foot,rows[i+4]*GREAT,true)
 var previous_step:=previous
 previous=step
 var opens:float=w.rules.unsealed.rewind.opens
 if chapter.rewound:
  if not winding:return
  if broke<0:broke=step-clampi(roundi((t-opens)/STEP),0,step-previous_step)
  t=opens+maxf(0.,(step-broke-w.rewind)*STEP)
 else:
  broke=-1
  winding=true
  t=minf(t,opens-WAIT)
 b.distant=w.cam.position.distance_squared_to(clock.mount.origin)>pow(clock.radius*6.,2.)
 b.salt=id
 clock.draw(b,t,opens-t,angle(t,opens),angle(t-Stand.TRAIL,opens))
