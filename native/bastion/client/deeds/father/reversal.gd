# The recorder owns a single cast from first wind to the last flying gear, even if the caster dies after contact.
extends RefCounted
const Stand=preload("res://deeds/father/stand.gd")
const Route=preload("res://deeds/father/route.gd")
const Walker=preload("res://deeds/father/returning.gd")
const MAXIMUM=24
const WIDE=4.97
const DETAIL=39.
const SIZE=16
const FIELD_HEIGHT=1.23
var clock:=Stand.new()
var walkers:Array[Walker]=[]
var marked:={}
var beats:=[0.,0.,0.]
var centre:=Vector3.INF
var last:=-1.
var wind:=0.
var date:=-1
var active:=false
var eye:=Transform3D.IDENTITY
var drawn:=-1
var dirty:=false
var copies:=0
var previous_size:=-1
var projected:=-1
var view:=Transform3D.IDENTITY
var returning:=false

func _init()->void:
 for i in MAXIMUM:walkers.append(Walker.new())

func begin(b,rows:PackedFloat32Array,j:int,p:Vector3,q:Vector3)->void:
 marked.clear()
 drawn=-1
 projected=-1
 centre=q
 wind=rows[j+6]
 var hit:=rows[j+7]
 beats[0]=hit
 beats[1]=hit+Route.PAUSE
 beats[2]=hit+rows[j+8]
 date=b.world.current.step
 clock.plant(b,p,WIDE)

func record(b,rows:PackedFloat32Array,j:int)->void:
 var start:=j+SIZE
 var near_hit:bool=beats[0]-last<=Walker.STEP*4.
 for i in mini(MAXIMUM,int(rows[j+11])):
  var k:=start+i*4
  var now:=Vector2(rows[k],rows[k+1])
  var then:=Vector2(rows[k+2],rows[k+3])
  if not marked.has(then):
   if marked.size()>=MAXIMUM:break
   var added:=walkers[marked.size()]
   added.start(then)
   marked[then]=added
  var body:Walker=marked[then]
  body.sample(b,now,near_hit)
  if body.dirty:
   if body.showing<body.submitted:drawn=-1
   dirty=true
   body.dirty=false

func draw(b,rows:PackedFloat32Array,j:int,low:bool)->void:
 var p:=Vector3(rows[j+1],.0,rows[j+2])
 var q:=Vector3(rows[j+3],.0,rows[j+4])
 var t:=rows[j+5]
 if t<last-Walker.STEP or not centre.is_equal_approx(q) or date<0:begin(b,rows,j,p,q)
 last=t
 active=true
 var r:=rows[j+9]
 var stroke:float=t-beats[0]
 var left:float=beats[2]-t
 if absf(left)<Route.EPS:left=0.
 var share:=Route.fraction(t,beats)
 b.salt=date
 b.distant=low or b.world.cam.position.distance_squared_to(q)>DETAIL*DETAIL
 var was:=t-Stand.TRAIL
 clock.draw(b,t-wind,left,Stand.turn(t,wind,beats,share),Stand.turn(was,wind,beats,Route.fraction(was,beats)))
 if left<=0.:
  if projected>=0:
   for i in marked.size():walkers[i].actor.release(b)
   projected=-1
  if returning and left> -Walker.SMOKE and not marked.is_empty():
   lingering(b,stroke,rows.size()==SIZE and not b.smoke.count)
  else:marked.clear()
  return
 var struck:=rows[j+10]>0.
 if not struck:
  if projected!=b.tick:record(b,rows,j)
 else:
  b.prepare_marks()
  var coverage:=Route.field(stroke)
  if coverage>0.:
   var shell:=Basis.from_scale(Vector3(r,r*2.,r))
   q=b.on_ground(q)
   if not b.outside(q,shell):
    var hub:=clock.mount.origin
    var normal:=clock.mount.basis.z.normalized()
    b.tint=Color(hub.x,hub.y,hub.z)
    b.emit("standstill",q+Vector3.UP*FIELD_HEIGHT,shell,Color(coverage,normal.x,normal.y,normal.z-2.))
 project(b,share,rows.size()<=SIZE+ceili(rows[j+11]/4.)*SIZE and not b.smoke.count,stroke,struck)

# Only the smoke can outlast the pull. No actor transforms are submitted in these frames.
func lingering(b,stroke:float,alone:bool)->void:
 var batch=b.smoke
 var hold:bool=alone and drawn+1==batch.frame and eye==b.world.cam.transform
 drawn=batch.frame if alone else -1
 eye=b.world.cam.transform
 submit(b,hold,false,stroke)

func project(b,share:float,alone:bool,stroke:float,struck:bool)->void:
 # The pulse runs on the same distance as the walker. Rebind only when another silhouette joins or leaves.
 var batch=b.smoke
 var hold:bool=alone and returning==struck and drawn+1==batch.frame and eye==b.world.cam.transform
 var append:bool=hold and not struck and previous_size==marked.size()
 previous_size=marked.size()
 var fresh:bool=projected!=b.tick or not returning or view!=b.eye
 returning=struck
 view=b.eye
 projected=b.tick
 drawn=batch.frame if alone else -1
 eye=b.world.cam.transform
 if struck and (fresh or share>0. or not b.rings.is_empty() or not b.bars.is_empty()):
  var freeze:=1.-clampf((stroke-Route.PAUSE)/(Walker.STEP*4.),0.,1.)
  var note:=clampi(roundi(6.-freeze*4.+b.world.rewind),3,6)
  for i in marked.size():
   var body:=walkers[i]
   body.drag(b,stroke,share,freeze,fresh,note)
   if body.dirty:
    dirty=true
    body.dirty=false
 # Through the dead stop every imprint has the same ink and no return pulse has begun.
 var age:=.0 if stroke<Route.PAUSE else stroke
 submit(b,hold,append,age if struck else -1.)

func submit(b,hold:bool,append:bool,age:float)->void:
 var batch=b.smoke
 if hold and not dirty:
  batch.held=true
  batch.count=copies
 else:
  var available:int=b.FEW if b.distant else b.ECHOES
  var quota:=mini(available,batch.limit-batch.count)
  if append:
   batch.pending=false
   batch.count=copies
  imprint(b,quota,append)
  copies=batch.count
  dirty=false
 batch.progress[batch.index]=age

func imprint(b,quota:int,append:bool)->void:
 var batch=b.smoke
 var space:int=quota-copies if append else quota
 var end:int=batch.count+space
 var duration:float=beats[2]-beats[1]
 # During the wind reserve one slot even for a slow walker who has yet to leave his mark.
 for slot in Walker.COPIES:
  var count:=marked.size()
  if slot and not returning:count=mini(count,maxi(0,quota-count))
  for i in count:
   if batch.count>=end:return
   walkers[i].stamp(b,slot,duration,append)
